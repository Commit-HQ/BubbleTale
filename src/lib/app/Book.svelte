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
		type Box,
		type Layout,
		type Sheet
	} from '#lib/studio/book.ts';
	import {
		coverOf,
		drawEndpaper,
		drawFront,
		frontOf,
		renderBacks,
		type BackWords,
		type Front
	} from '#lib/studio/cover.ts';
	import { drawTalking, opening, type Mouth } from '#lib/studio/mouth.ts';
	import { decodeVoice, soundContext, speak, wake, type Speaking } from '#lib/studio/sound.ts';
	import { getImages, toldVoices, type Story, type Told } from '#lib/studio/stories.ts';
	import { betweenVoices } from '#lib/studio/timeline.ts';
	import type { LeafThrough, PageChangeDetail, PageSource } from 'leafthrough';
	import { onMount, tick, untrack } from 'svelte';
	import type { CanvasTexture } from 'three';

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
	let container = $state<HTMLDivElement>();
	/** The space between the bars, which the page fills, and where the book's element goes for that (book.ts). */
	let stage = $state<HTMLDivElement>();
	let space = $state<Box>();
	let layout = $state<Layout>('single');
	const place = $derived(space && bookBox(space, story.height / story.width, layout));
	let phase = $state<'loading' | 'ready' | 'failed'>('loading');
	/** Whether the book reads itself, turning its pages as each is told. */
	let playing = $state(true);
	/** Whether the last page has been read, which shows the end. */
	let ended = $state(false);
	/** The first sheet in view, and all of them. */
	let page = $state(0);
	let shown = $state<number[]>([0]);

	// The story stays as it was opened while the book is open.
	// svelte-ignore state_referenced_locally
	const count = story.pages.length;
	// svelte-ignore state_referenced_locally
	const cover = coverOf(story);
	/** The book's pages: the covers, the story's pages, and endpapers, which depend on how it lies open. */
	let sheets = $state.raw<Sheet[]>([]);
	/** How far the book moves, in pixels, to lie in the middle while it's closed (book.ts). */
	const shift = $derived(
		space
			? closedShift(shown, sheets.length, layout) *
					pageWidth(space, story.height / story.width, layout)
			: 0
	);
	/** Where the book is on its way to `shift`, in pixels. */
	let moved = $state(0);
	let moving = 0;
	/** Whether the book has been closed and is going, so nothing moves it any more. */
	let gone = false;

	/**
	 * Moves the book to `to`. LeafThrough fits its canvas to the part of the book that's on the screen when it lays
	 * out, which it does when it's resized, not moved; so every step of the move is a resize to it, or the closed
	 * book, which was off the screen, would come in cut off.
	 */
	function move(to: number) {
		cancelAnimationFrame(moving);
		if (gone) return;
		const from = moved;
		const start = performance.now();
		const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600;
		const step = (now: number) => {
			const t = duration ? Math.min(1, (now - start) / duration) : 1;
			moved = from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
			void tick().then(() => dispatchEvent(new Event('resize')));
			if (t < 1) moving = requestAnimationFrame(step);
		};
		moving = requestAnimationFrame(step);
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
	/** The voices decoded, by their IDs. */
	const voices = new Map<string, Promise<AudioBuffer | undefined>>();
	let addresses: string[] = [];
	/** The pages drawn for the book: the front cover where it doesn't talk, the endpaper, the blank back of a page
	 * (unprinted paper, LeafThrough's), and the back cover, which closes the book on its spine on the right. */
	let drawn: {
		front?: HTMLCanvasElement;
		endpaper?: HTMLCanvasElement;
		blank?: HTMLCanvasElement;
		back?: HTMLCanvasElement;
	} = {};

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

	function hearing(voice: Told) {
		let decoded = voices.get(voice.id);
		if (!decoded) voices.set(voice.id, (decoded = decodeVoice(voice.sound)));
		return decoded;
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

	function paint(page: Talking, mouth: Mouth | undefined, open: number) {
		const { canvas, context } = page;
		const area = { x: 0, y: 0, width: canvas.width, height: canvas.height };
		if (page.front) drawFront(context, area, page.front, page.picture, mouth, open);
		else drawTalking(context, page.picture, area, mouth, open);
		page.texture.needsUpdate = true;
		redraw();
	}

	/** Moves a mouth on a page with its voice, about thirty times a second, until the returned function shuts it. */
	function talk(index: number, mouth: Mouth | undefined, speaking: Speaking) {
		const page = talking.get(index);
		if (!page || !mouth) return () => {};
		let frame = 0;
		let last = 0;
		let open = true;
		const step = (now: number) => {
			frame = requestAnimationFrame(step);
			if (now - last < 33) return;
			last = now;
			paint(page, mouth, opening(speaking.loudness()));
		};
		frame = requestAnimationFrame(step);
		return () => {
			if (!open) return;
			open = false;
			cancelAnimationFrame(frame);
			paint(page, mouth, 0);
		};
	}

	/** Settles once no page is turning, or the reading `mine` has been stopped meanwhile. */
	function still(mine: number) {
		return new Promise<void>((resolve) => {
			const check = () => {
				if (mine !== reading || !magazine) return resolve();
				if (magazine.turning) return void requestAnimationFrame(check);
				wait = setTimeout(
					() => (magazine?.turning ? requestAnimationFrame(check) : resolve()),
					150
				);
			};
			check();
		});
	}

	/** Waits `ms` milliseconds, as the reading `mine`, which a hush cuts short. */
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
		const inView = [...magazine.visiblePages].sort((a, b) => a - b);
		let told = false;
		for (const at of inView) {
			const index = storyPage(sheets[at]);
			const page = index === undefined ? undefined : story.pages[index];
			if (index === undefined || !page) continue;
			for (const heard of toldVoices(page)) {
				const buffer = await hearing(heard);
				if (mine !== reading) return;
				if (!buffer) continue;
				// A moment between one character and the next, as they answer each other.
				if (told) await pause(betweenVoices * 1000);
				if (mine !== reading) return;
				told = true;
				const speaking = speak(buffer);
				const quiet = talk(index, heard.mouth, speaking);
				voice = { speaking, quiet };
				await speaking.ended;
				quiet();
				if (mine !== reading) return;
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
		page = detail.page;
		shown = detail.visiblePages;
		if (!atEnd(detail.visiblePages, sheets.length)) ended = false;
		void read();
	}

	/** What a sheet of the book shows, and how a screen reader names it. */
	function source(sheet: Sheet): PageSource {
		const index = storyPage(sheet);
		// The endpaper's paper, which a page whose picture is missing shows too.
		const blank = drawn.endpaper ?? document.createElement('canvas');
		if (sheet.kind === 'cover') {
			return { src: talking.get(0)?.texture ?? drawn.front ?? blank, alt: t.cover };
		}
		if (sheet.kind === 'back') return { src: drawn.back ?? blank, alt: t.back };
		if (sheet.kind === 'blank') return { src: drawn.blank ?? blank, alt: '' };
		if (sheet.kind === 'endpaper' || index === undefined) return { src: blank, alt: '' };
		return {
			src: talking.get(index)?.texture ?? (addresses[index] || blank),
			alt: t.pageLabel(index, inside)
		};
	}

	/** What a screen reader hears as the pages turn: the covers by name, the story's pages by number. */
	function describe(visible: number[]) {
		return visible
			.map((at) => {
				const sheet = sheets[at];
				if (sheet?.kind === 'cover') return t.cover;
				if (sheet?.kind === 'back') return t.back;
				if (sheet?.kind === 'page') return t.pageLabel(sheet.index, inside);
				return '';
			})
			.filter(Boolean)
			.join(', ');
	}

	onMount(() => {
		dialog.showModal();
		wake();
		let closed = false;
		const landscape = matchMedia('(orientation: landscape)');
		layout = layoutFor(story, landscape.matches);
		sheets = sheetsFor(count, layout);
		// Turned the other way, the book may lie open on two pages, or one, with endpapers or without: it opens
		// again at the story's page that was in view.
		const turn = () => {
			const next = layoutFor(story, landscape.matches);
			if (next === layout) return;
			const at = first ?? 0;
			// A book closed on its back cover stays closed on it, at its end.
			const onBack = shown.some((sheet) => sheets[sheet]?.kind === 'back');
			layout = next;
			sheets = sheetsFor(count, layout);
			if (!magazine) return;
			hush();
			magazine.update({ pages: sheets.map(source) });
			magazine.goTo(onBack ? sheets.length - 1 : sheetOf(sheets, at));
			if (playing && !onBack) void read();
		};
		landscape.addEventListener('change', turn);
		const measure = () => {
			if (!stage) return;
			space = {
				x: stage.offsetLeft,
				y: stage.offsetTop,
				width: stage.offsetWidth,
				height: stage.offsetHeight
			};
		};
		const sizes = new ResizeObserver(measure);
		if (stage) sizes.observe(stage);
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
				const [images, { LeafThrough }, THREE] = await Promise.all([
					getImages(pictures),
					import('leafthrough'),
					import('three')
				]);
				if (closed) return;
				addresses = pictures.map((id) => {
					const image = images.get(id);
					return image ? URL.createObjectURL(image) : '';
				});
				const size = talkingSize(story);
				const canvasOf = () => {
					const canvas = document.createElement('canvas');
					canvas.width = size.width;
					canvas.height = size.height;
					return canvas;
				};
				const front = frontOf(size, cover);
				const [[backCover]] = await Promise.all([
					renderBacks(story, back, size, ['right'], images),
					...story.pages.map(async ({ picture, voices: said }, index) => {
						const image = images.get(picture);
						const talks = toldVoices({ voices: said }).some(({ mouth }) => mouth);
						if (!image || (!talks && index > 0)) return;
						const bitmap = await createImageBitmap(image);
						const canvas = canvasOf();
						const context = canvas.getContext('2d')!;
						if (!talks) {
							// The front cover, which doesn't talk, is drawn once.
							drawFront(context, size, front, bitmap, undefined, 0);
							bitmap.close();
							drawn.front = canvas;
							return;
						}
						const texture = new THREE.CanvasTexture(canvas);
						texture.colorSpace = THREE.SRGBColorSpace;
						const page = {
							picture: bitmap,
							canvas,
							context,
							texture,
							front: index === 0 ? front : undefined
						};
						talking.set(index, page);
						paint(page, undefined, 0);
					})
				]);
				const endpaper = canvasOf();
				drawEndpaper(endpaper.getContext('2d')!, size, cover);
				// Transparent, which LeafThrough prints as its unprinted paper.
				const unprinted = document.createElement('canvas');
				unprinted.width = unprinted.height = 1;
				drawn = { ...drawn, endpaper, blank: unprinted, back: backCover };
				if (closed || !container) return;
				magazine = new LeafThrough(container, {
					pages: sheets.map(source),
					pageAspect: story.height / story.width,
					// Always a book open on two pages, one of them in view or both (book.ts).
					layout: 'spread',
					loop: false,
					label: t.label,
					formatPageLabel: ({ visiblePages }) => describe(visiblePages),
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
			} catch (error) {
				console.error(error);
				if (!closed) phase = 'failed';
			}
		})();

		return () => {
			closed = true;
			gone = true;
			landscape.removeEventListener('change', turn);
			cancelAnimationFrame(moving);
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
	class="book-room fixed inset-0 z-30 m-0 h-dvh max-h-none w-dvw max-w-none studio overflow-hidden p-0 text-white backdrop:bg-night"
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
					<button
						type="button"
						class="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-display text-lg font-semibold text-night"
						onclick={() => dialog.close()}
					>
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
			class="grid size-14 shrink-0 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/15 backdrop-blur transition hover:bg-white/20 active:scale-90 motion-reduce:active:scale-100"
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
			class="grid size-16 shrink-0 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20 active:scale-90 disabled:opacity-30 motion-reduce:active:scale-100"
			aria-label={t.previous}
			disabled={phase !== 'ready' || page === 0}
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
			class="grid size-16 shrink-0 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20 active:scale-90 disabled:opacity-30 motion-reduce:active:scale-100"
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
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom)
			env(safe-area-inset-left);
	}
</style>
