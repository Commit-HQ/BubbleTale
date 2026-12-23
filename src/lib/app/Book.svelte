<script lang="ts">
	import Bear from '#lib/components/Bear.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import {
		atEnd,
		bookBox,
		closedShift,
		layoutFor,
		pageWidth,
		sheetOf,
		sheetsFor,
		storyPage,
		talkingSize,
		waitAfter,
		type Layout,
		type Sheet
	} from '#lib/studio/book.ts';
	import type { Rect } from '#lib/studio/geometry.ts';
	import {
		coverOf,
		drawEndpaper,
		drawPage,
		frontOf,
		pageCanvas,
		renderBack,
		type BackWords,
		type Front
	} from '#lib/studio/cover.ts';
	import { opening, type Mouth } from '#lib/studio/mouth.ts';
	import { decodeVoice, soundContext, speak, wake, type Speaking } from '#lib/studio/sound.ts';
	import { getImages, toldVoices, type Story } from '#lib/studio/stories.ts';
	import { betweenVoices } from '#lib/studio/timeline.ts';
	import type { LeafThrough, PageChangeDetail, PageSource } from 'leafthrough';
	import { onMount, tick, untrack } from 'svelte';
	import type { CanvasTexture } from 'three';
	import { whileTalking } from './loop.ts';
	import { brightButton, roundButton } from './ui.ts';

	// The story read as a book, in a dark room with a warm lamp. Its pages are paper that bends as it turns:
	// LeafThrough, drawn with three.js, both loaded only now, so the studio never carries them. The book reads
	// itself: once a page has stopped turning, the voices of the pages in view play in order, and a moment after
	// the last one, or a few seconds on a page with nothing to hear, the page turns. A page with a mouth talks
	// while its voice plays: its picture is a canvas of our own, drawn again as the voice gets louder and quieter.
	// The book has hard covers (cover.ts): the first page is the front cover, read with the story's name, and the
	// back cover makes itself from the other pages; open on two pages, endpapers line the covers (book.ts). The
	// book always lies open as LeafThrough's spread does, so turning the last page closes it on its back cover,
	// which then moves to the middle, where the front cover lies at the start. One page at a time, the page on the
	// right is in the middle of the screen, and the blank back of the page before is mostly off it.
	// Turning a page by hand, or pausing, stops the voice. Where WebGL isn't there, LeafThrough shows flat pages,
	// which still turn and are still read aloud; their mouths stay shut.
	let {
		story,
		t,
		back,
		onclose
	}: { story: Story; t: Messages['app']['book']; back: BackWords; onclose: () => void } = $props();

	/** A page that talks: its picture, the canvas it's drawn on with the mouth of the voice heard, and that
	 * canvas as the book's texture. The front cover's is drawn on its board, under its stickers. */
	type Talking = {
		picture: ImageBitmap;
		canvas: HTMLCanvasElement;
		context: CanvasRenderingContext2D;
		texture: CanvasTexture;
		front?: Front;
	};

	let dialog: HTMLDialogElement;
	let container: HTMLDivElement;
	/** The space between the bars, which the page fills, and where the book's element goes for that (book.ts). */
	let stage: HTMLDivElement;
	let space = $state<Rect>();
	let layout = $state<Layout>('single');
	const place = $derived(space && bookBox(space, story.height / story.width, layout));
	let phase = $state<'loading' | 'ready' | 'failed'>('loading');
	/** Whether the book reads itself, turning its pages as each is told. */
	let playing = $state(true);
	/** Whether the last page has been read, which shows the end. */
	let ended = $state(false);
	/** The sheets in view, in the book's order. */
	let shown = $state<number[]>([0]);

	/** The buttons that turn the pages, on either side of the one that reads. */
	const turnButton =
		'grid size-16 shrink-0 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20 active:scale-90 disabled:opacity-30 motion-reduce:active:scale-100';

	// The story stays as it was opened while the book is open.
	// svelte-ignore state_referenced_locally
	const count = story.pages.length;
	// svelte-ignore state_referenced_locally
	const cover = coverOf(story);
	/** The book's pages: the covers, the story's pages, and endpapers, which depend on how it lies open. */
	const sheets = $derived(sheetsFor(count, layout));
	/** How far the book moves, in pixels, to lie in the middle while it's closed (book.ts). */
	const shift = $derived(
		space
			? closedShift(shown, sheets.length, layout) *
					pageWidth(space, story.height / story.width, layout)
			: 0
	);
	/** Where the book is on its way to `shift`, in pixels. */
	let moved = $state(0);
	/** Counts the moves, so one that starts stops the one before. */
	let moving = 0;
	/** Whether the book has been closed and is going, so nothing moves it or reads into it any more. */
	let gone = false;

	/**
	 * Moves the book to `to`. LeafThrough fits its canvas to the part of the book that's on the screen when it lays
	 * out, which it does when it's resized, not moved; so every step of the move is a resize to it, or the closed
	 * book, which was off the screen, would come in cut off.
	 */
	function move(to: number) {
		const mine = ++moving;
		const from = moved;
		const start = performance.now();
		const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600;
		const step = () => {
			if (mine !== moving) return;
			const t = duration ? Math.min(1, (performance.now() - start) / duration) : 1;
			moved = from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
			void tick().then(() => dispatchEvent(new Event('resize')));
			if (t < 1) later();
		};
		// Between two frames: a resize clears the book's canvas, and LeafThrough draws it again in the next one.
		const later = () => requestAnimationFrame(() => setTimeout(step));
		later();
	}

	// A book that has just closed moves to the middle once its last page has landed; one that opens moves back at
	// once, as its cover turns. Where it starts, it's put straight away.
	$effect(() => {
		const to = shift;
		untrack(() => {
			if (phase !== 'ready' || !magazine) {
				moved = to;
				return;
			}
			if (to === moved) return;
			if (to === 0) return move(0);
			void landed().then(() => !gone && move(shift));
		});
	});

	/** Settles once no page is turning. */
	function landed() {
		return new Promise<void>((resolve) => {
			const check = () => (magazine?.turning ? requestAnimationFrame(check) : resolve());
			requestAnimationFrame(check);
		});
	}
	let magazine: LeafThrough | undefined;
	/** The pages that talk, by their place in the story; the front cover is the first. */
	const talking = new Map<number, Talking>();
	let addresses: string[] = [];
	/** The sheets drawn for the book, by their kind: the front cover where it doesn't talk, the endpaper, the blank
	 * back of a page (unprinted paper, LeafThrough's), and the back cover. */
	const drawn: Partial<Record<Sheet['kind'], HTMLCanvasElement>> = {};

	/** The story's pages after the cover, which the counter counts. */
	const inside = count - 1;
	/** The story's page shown first among those in view, by its place in the story. */
	const first = $derived(
		shown.map((at) => storyPage(sheets[at])).find((index) => index !== undefined)
	);

	/** The reading in progress: each new one, and anything that stops it, takes a new number. */
	let reading = 0;
	let voice: { speaking: Speaking; quiet: () => void } | undefined;
	let wait: ReturnType<typeof setTimeout> | undefined;

	/** Stops the voice that's playing and the reading that was going on. */
	function hush() {
		reading++;
		clearTimeout(wait);
		voice?.speaking.stop();
		voice?.quiet();
		voice = undefined;
	}

	/**
	 * LeafThrough 0.1.8 draws a frame only when its pages move or something it knows of changed, and has no
	 * public way to say a page's picture did. Its private flag does that; the version is pinned (package.json),
	 * so the flag is where it's expected, and if a later version drops it the mouth just stays shut.
	 */
	function redraw() {
		const internals = magazine as unknown as { needsRender?: boolean } | undefined;
		if (internals && 'needsRender' in internals) internals.needsRender = true;
	}

	function paint(page: Talking, mouth?: Mouth, open = 0) {
		const { canvas, context } = page;
		const area = { width: canvas.width, height: canvas.height };
		drawPage(context, area, page.front, page.picture, mouth, open);
		page.texture.needsUpdate = true;
		redraw();
	}

	/** Moves a mouth on a page with its voice until the returned function shuts it. */
	function talk(index: number, mouth: Mouth | undefined, speaking: Speaking) {
		const page = talking.get(index);
		if (!page || !mouth) return () => {};
		const stop = whileTalking(
			() => opening(speaking.loudness()),
			(open) => paint(page, mouth, open)
		);
		return () => {
			stop();
			paint(page);
		};
	}

	/** Settles once the pages have lain still for a moment, or the reading `mine` has been stopped meanwhile. */
	async function still(mine: number) {
		do {
			await landed();
			if (mine !== reading) return;
			await pause(150);
		} while (magazine?.turning);
	}

	/** Waits `ms` milliseconds, as a reading does; a hush leaves it waiting for good. */
	function pause(ms: number) {
		return new Promise((resolve) => (wait = setTimeout(resolve, ms)));
	}

	/** Reads the pages in view aloud, each voice of each in order, then turns to the next ones, or ends the book. */
	async function read() {
		hush();
		const mine = reading;
		if (!playing || !magazine) return;
		await still(mine);
		if (mine !== reading || !magazine) return;
		let told = false;
		for (const at of magazine.visiblePages) {
			const index = storyPage(sheets[at]);
			if (index === undefined) continue;
			for (const heard of toldVoices(story.pages[index])) {
				const buffer = await decodeVoice(heard.sound);
				if (mine !== reading) return;
				if (!buffer) continue;
				// A moment between one character and the next, as they answer each other.
				if (told) await pause(betweenVoices * 1000);
				if (mine !== reading) return;
				told = true;
				const speaking = speak(buffer);
				voice = { speaking, quiet: talk(index, heard.mouth, speaking) };
				await speaking.ended;
				// A hush has shut the mouth already.
				if (mine !== reading) return;
				voice?.quiet();
				voice = undefined;
			}
		}
		await pause(waitAfter(told));
		if (mine !== reading || !magazine) return;
		if (atEnd(magazine.visiblePages, sheets.length)) {
			ended = true;
			playing = false;
			return;
		}
		magazine.next();
	}

	function toggle() {
		if (playing) {
			playing = false;
			hush();
			return;
		}
		wake();
		ended = false;
		playing = true;
		void read();
	}

	function previous() {
		hush();
		ended = false;
		magazine?.prev();
	}

	function next() {
		hush();
		if (magazine && !magazine.next()) {
			ended = true;
			playing = false;
		}
	}

	function again() {
		wake();
		ended = false;
		playing = true;
		if (!magazine) return;
		if (magazine.page === 0) void read();
		else magazine.goTo(0, { animate: true });
	}

	function turned(detail: PageChangeDetail) {
		shown = detail.visiblePages;
		if (!atEnd(detail.visiblePages, sheets.length)) ended = false;
		void read();
	}

	/** What a sheet of the book shows, and how a screen reader names it. */
	function source(sheet: Sheet): PageSource {
		const talks = talking.get(storyPage(sheet) ?? -1)?.texture;
		const still = sheet.kind === 'page' ? addresses[sheet.index] : drawn[sheet.kind];
		// A page whose picture is missing shows the endpaper's paper, as the back cover does until it's drawn.
		return { src: talks ?? (still || drawn.endpaper!), alt: nameOf(sheet) };
	}

	/** A sheet's name for a screen reader: the covers by name, the story's pages by number, and no other. */
	function nameOf(sheet: Sheet | undefined) {
		if (sheet?.kind === 'cover') return t.cover;
		if (sheet?.kind === 'back') return t.back;
		if (sheet?.kind === 'page') return t.pageLabel(sheet.index, inside);
		return '';
	}

	onMount(() => {
		dialog.showModal();
		wake();
		const landscape = matchMedia('(orientation: landscape)');
		layout = layoutFor(story, landscape.matches);
		// Turned the other way, the book may lie open on two pages, or one, with endpapers or without: it opens
		// again at the story's page that was in view.
		const turn = () => {
			const next = layoutFor(story, landscape.matches);
			if (next === layout) return;
			const at = first ?? 0;
			// A book closed on its back cover stays closed on it, at its end.
			const onBack = shown.some((sheet) => sheets[sheet]?.kind === 'back');
			layout = next;
			if (!magazine) return;
			hush();
			magazine.update({ pages: sheets.map(source) });
			magazine.goTo(onBack ? sheets.length - 1 : sheetOf(sheets, at));
			if (playing && !onBack) void read();
		};
		landscape.addEventListener('change', turn);
		const measure = () => {
			space = {
				x: stage.offsetLeft,
				y: stage.offsetTop,
				width: stage.offsetWidth,
				height: stage.offsetHeight
			};
		};
		const sizes = new ResizeObserver(measure);
		sizes.observe(stage);
		measure();

		void (async () => {
			// A book opened from an address, with no tap first, can't make a sound until it gets one: it waits on
			// its play button.
			const sound = soundContext();
			await Promise.race([
				sound.resume().catch(() => {}),
				new Promise((resolve) => setTimeout(resolve, 300))
			]);
			if (sound.state !== 'running') playing = false;
		})();

		void (async () => {
			try {
				const pictures = story.pages.map(({ picture }) => picture);
				const [images, { LeafThrough }] = await Promise.all([
					getImages(pictures),
					import('leafthrough')
				]);
				// LeafThrough has loaded three.js with it. Taken by name, the build leaves out what neither uses.
				const { CanvasTexture, SRGBColorSpace } = await import('three');
				if (gone) return;
				addresses = pictures.map((id) => {
					const image = images.get(id);
					return image ? URL.createObjectURL(image) : '';
				});
				const size = talkingSize(story);
				const front = frontOf(size, cover);
				await Promise.all(
					story.pages.map(async (page, index) => {
						const image = images.get(page.picture);
						const talks = toldVoices(page).some(({ mouth }) => mouth);
						if (!image || (!talks && index > 0)) return;
						const picture = await createImageBitmap(image);
						const canvas = pageCanvas(size);
						const context = canvas.getContext('2d')!;
						if (!talks) {
							// The front cover, which doesn't talk, is drawn once.
							drawPage(context, size, front, picture);
							picture.close();
							drawn.cover = canvas;
							return;
						}
						const texture = new CanvasTexture(canvas);
						texture.colorSpace = SRGBColorSpace;
						const talker = { picture, canvas, context, texture, front: index ? undefined : front };
						talking.set(index, talker);
						paint(talker);
					})
				);
				drawn.endpaper = pageCanvas(size);
				drawEndpaper(drawn.endpaper.getContext('2d')!, size, cover);
				// Transparent, which LeafThrough prints as its unprinted paper.
				drawn.blank = pageCanvas({ width: 1, height: 1 });
				if (gone) return;
				magazine = new LeafThrough(container, {
					pages: sheets.map(source),
					pageAspect: story.height / story.width,
					// Always a book open on two pages, one of them in view or both (book.ts).
					layout: 'spread',
					loop: false,
					label: t.label,
					// What a screen reader hears as the pages turn.
					formatPageLabel: ({ visiblePages }) =>
						visiblePages
							.map((at) => nameOf(sheets[at]))
							.filter(Boolean)
							.join(', '),
					interaction: { keyboard: 'global' },
					maxPixelRatio: 2,
					lighting: { shadowMapSize: 1024 },
					onReady: () => {
						if (phase === 'ready') return;
						phase = 'ready';
						void read();
					},
					onPageChange: turned
				});
				// The back cover is made from every page's picture, so it's drawn once the book is open.
				drawn.back = await renderBack(story, back, size, async (id) => images.get(id));
				if (!gone) magazine.update({ pages: sheets.map(source) });
			} catch (error) {
				console.error(error);
				if (!gone && !magazine) phase = 'failed';
			}
		})();

		return () => {
			gone = true;
			landscape.removeEventListener('change', turn);
			moving++;
			sizes.disconnect();
			hush();
			magazine?.dispose();
			magazine = undefined;
			for (const page of talking.values()) {
				page.texture.dispose();
				page.picture.close();
			}
			talking.clear();
			for (const address of addresses) if (address) URL.revokeObjectURL(address);
		};
	});
</script>

<dialog
	bind:this={dialog}
	class="book-room fixed inset-0 z-30 m-0 h-dvh max-h-none w-dvw max-w-none studio overflow-hidden text-white backdrop:bg-night"
	aria-label={t.label}
	{onclose}
>
	<!-- The space the page fills, between the bars. The book's element is placed over it, larger where it frames
	more than the page (book.ts), and a turning page may swing out past it, as off a real table. A finger on a
	page may be about to turn it, so the voice stops; let go, the reading goes on from where it is. -->
	<div
		bind:this={stage}
		class="pointer-events-none absolute inset-x-3 top-20 bottom-28 sm:inset-x-6"
	></div>
	<div
		bind:this={container}
		class="book absolute"
		style:left={place ? `${place.x + moved}px` : undefined}
		style:top={place ? `${place.y}px` : undefined}
		style:width={place ? `${place.width}px` : undefined}
		style:height={place ? `${place.height}px` : undefined}
		role="presentation"
		onpointerdowncapture={hush}
		onpointerupcapture={() => playing && void read()}
	></div>

	{#if phase !== 'ready'}
		<div class="absolute inset-0 grid place-items-center text-center">
			{#if phase === 'failed'}
				<div class="grid justify-items-center gap-3">
					<Bear class="h-24 w-auto opacity-80" />
					<button type="button" class={brightButton} onclick={() => dialog.close()}>
						{t.close}
					</button>
				</div>
			{:else}
				<Icon name="bookOpen" class="size-16 text-sun motion-safe:animate-pulse" />
			{/if}
		</div>
	{/if}

	<header class="absolute inset-x-0 top-0 z-10 flex items-center gap-3 p-3">
		<button
			type="button"
			class="{roundButton} backdrop-blur"
			aria-label={t.close}
			onclick={() => dialog.close()}
		>
			<Icon name="x" class="size-7" />
		</button>
		{#if first}
			<p
				class="ml-auto rounded-full bg-white/8 px-4 py-2 font-display text-lg font-semibold tabular-nums backdrop-blur"
				aria-hidden="true"
			>
				{first} / {inside}
			</p>
		{/if}
	</header>

	<nav
		class="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-6 p-4 sm:gap-10 {ended
			? 'invisible'
			: ''}"
		aria-label={t.label}
	>
		<button
			type="button"
			class={turnButton}
			aria-label={t.previous}
			disabled={phase !== 'ready' || shown[0] === 0}
			onclick={previous}
		>
			<Icon name="chevronLeft" class="size-9" />
		</button>
		<button
			type="button"
			class="grid size-20 shrink-0 place-items-center rounded-full shadow-lg ring-[6px] shadow-black/40 ring-white transition active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100 {playing
				? 'bg-white text-night'
				: 'bg-mint text-night'}"
			aria-label={playing ? t.pause : t.play}
			aria-pressed={playing}
			disabled={phase !== 'ready'}
			onclick={toggle}
		>
			<Icon name={playing ? 'pause' : 'play'} class="size-9" />
		</button>
		<button
			type="button"
			class={turnButton}
			aria-label={t.next}
			disabled={phase !== 'ready'}
			onclick={next}
		>
			<Icon name="chevronRight" class="size-9" />
		</button>
	</nav>

	{#if ended}
		<!-- The back cover says the end, so the book stays in view, and what comes next is under it. -->
		<div
			class="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-center gap-3 p-4"
			role="status"
		>
			<span class="sr-only">{t.end}</span>
			<button
				type="button"
				class="inline-flex min-h-16 items-center gap-2 rounded-full bg-mint px-7 font-display text-xl font-semibold text-night shadow-lg ring-[6px] shadow-black/40 ring-white transition active:scale-95 motion-reduce:active:scale-100"
				onclick={again}
			>
				<Icon name="repeat" class="size-6" />{t.again}
			</button>
			<button
				type="button"
				class="inline-flex min-h-12 items-center rounded-full bg-white/12 px-5 font-semibold text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/20"
				onclick={() => dialog.close()}
			>
				{t.close}
			</button>
		</div>
	{/if}
</dialog>

<style>
	/* Bedtime: a dark room with a warm lamp above the book. */
	.book-room {
		background:
			radial-gradient(42rem 30rem at 50% 8%, rgb(255 197 77 / 0.24), transparent 70%),
			radial-gradient(36rem 24rem at 50% 100%, rgb(255 111 177 / 0.1), transparent 70%),
			var(--color-night);
	}
</style>
