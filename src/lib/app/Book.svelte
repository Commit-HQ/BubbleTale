<script lang="ts">
	import Bear from '#lib/components/Bear.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import {
		atEnd,
		bookBox,
		layoutFor,
		talkingSize,
		waitAfter,
		type Box,
		type Layout
	} from '#lib/studio/book.ts';
	import { drawTalking, opening, type Mouth } from '#lib/studio/mouth.ts';
	import { decodeVoice, soundContext, speak, wake, type Speaking } from '#lib/studio/sound.ts';
	import { getImages, type Story } from '#lib/studio/stories.ts';
	import type { LeafThrough, PageChangeDetail } from 'leafthrough';
	import { onMount } from 'svelte';
	import type { CanvasTexture } from 'three';

	// The story read as a book, in a dark room with a warm lamp. Its pages are paper that bends as it turns:
	// LeafThrough, drawn with three.js, both loaded only now, so the studio never carries them. The book reads
	// itself: once a page has stopped turning, the voices of the pages in view play in order, and a moment after
	// the last one, or a few seconds on a page with nothing to hear, the page turns. A page with a mouth talks
	// while its voice plays: its picture is a canvas of our own, drawn again as the voice gets louder and quieter.
	// Turning a page by hand, or pausing, stops the voice. Where WebGL isn't there, LeafThrough shows flat pages,
	// which still turn and are still read aloud; their mouths stay shut.
	let { story, t, onclose }: { story: Story; t: Messages['app']['book']; onclose: () => void } =
		$props();

	/** A page that talks: its picture, the canvas it's drawn on with its mouth, and that canvas as the book's texture. */
	type Talking = {
		picture: ImageBitmap;
		mouth: Mouth;
		canvas: HTMLCanvasElement;
		context: CanvasRenderingContext2D;
		texture: CanvasTexture;
	};

	let dialog: HTMLDialogElement;
	let container = $state<HTMLDivElement>();
	/** The space between the bars, which the page fills, and where the book's element goes for that (book.ts). */
	let stage = $state<HTMLDivElement>();
	let space = $state<Box>();
	let layout = $state<Layout>('single');
	/** Whether the pages are flat, where WebGL isn't there. */
	let flat = $state(false);
	const place = $derived(space && bookBox(space, story.height / story.width, layout, flat));
	let phase = $state<'loading' | 'ready' | 'failed'>('loading');
	/** Whether the book reads itself, turning its pages as each is told. */
	let playing = $state(true);
	/** Whether the last page has been read, which shows the end. */
	let ended = $state(false);
	/** The first page in view. */
	let page = $state(0);

	// The story stays as it was opened while the book is open.
	// svelte-ignore state_referenced_locally
	const count = story.pages.length;
	let magazine: LeafThrough | undefined;
	const talking = new Map<number, Talking>();
	const voices = new Map<number, Promise<AudioBuffer | undefined>>();
	let addresses: string[] = [];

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

	function voiceOf(index: number) {
		const sound = story.pages[index]?.voice;
		if (!sound) return Promise.resolve(undefined);
		let decoded = voices.get(index);
		if (!decoded) voices.set(index, (decoded = decodeVoice(sound)));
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

	function paint(page: Talking, open: number) {
		const { canvas, context } = page;
		const area = { x: 0, y: 0, width: canvas.width, height: canvas.height };
		drawTalking(context, page.picture, area, page.mouth, open);
		page.texture.needsUpdate = true;
		redraw();
	}

	/** Moves a page's mouth with a voice, about thirty times a second, until the returned function shuts it. */
	function talk(index: number, speaking: Speaking) {
		const page = talking.get(index);
		if (!page) return () => {};
		let frame = 0;
		let last = 0;
		let open = true;
		const step = (now: number) => {
			frame = requestAnimationFrame(step);
			if (now - last < 33) return;
			last = now;
			paint(page, opening(speaking.loudness()));
		};
		frame = requestAnimationFrame(step);
		return () => {
			if (!open) return;
			open = false;
			cancelAnimationFrame(frame);
			paint(page, 0);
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

	/** Reads the pages in view aloud, in order, then turns to the next ones, or ends the book. */
	async function read() {
		hush();
		const mine = reading;
		if (!playing || !magazine) return;
		await still(mine);
		if (mine !== reading || !magazine) return;
		const shown = [...magazine.visiblePages].sort((a, b) => a - b);
		let told = false;
		for (const index of shown) {
			const buffer = await voiceOf(index);
			if (mine !== reading) return;
			if (!buffer) continue;
			told = true;
			const speaking = speak(buffer);
			const quiet = talk(index, speaking);
			voice = { speaking, quiet };
			await speaking.ended;
			quiet();
			if (mine !== reading) return;
			voice = undefined;
		}
		await new Promise((resolve) => (wait = setTimeout(resolve, waitAfter(told))));
		if (mine !== reading || !magazine) return;
		if (atEnd(magazine.visiblePages, count)) {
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
		if (!atEnd(detail.visiblePages, count)) ended = false;
		void read();
	}

	onMount(() => {
		dialog.showModal();
		wake();
		let closed = false;
		const landscape = matchMedia('(orientation: landscape)');
		layout = layoutFor(story, landscape.matches);
		const turn = () => {
			layout = layoutFor(story, landscape.matches);
			magazine?.update({ layout });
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
				await Promise.all(
					story.pages.map(async ({ picture, mouth }, index) => {
						const image = images.get(picture);
						if (!mouth || !image) return;
						const bitmap = await createImageBitmap(image);
						const canvas = document.createElement('canvas');
						canvas.width = size.width;
						canvas.height = size.height;
						const texture = new THREE.CanvasTexture(canvas);
						texture.colorSpace = THREE.SRGBColorSpace;
						const context = canvas.getContext('2d')!;
						const page = { picture: bitmap, mouth, canvas, context, texture };
						talking.set(index, page);
						paint(page, 0);
					})
				);
				if (closed || !container) return;
				// A page whose picture is missing is blank paper.
				const blank = document.createElement('canvas');
				magazine = new LeafThrough(container, {
					pages: story.pages.map((_, index) => ({
						src: talking.get(index)?.texture ?? (addresses[index] || blank),
						alt: t.pageLabel(index + 1, count)
					})),
					pageAspect: story.height / story.width,
					layout,
					loop: false,
					label: t.label,
					formatPageLabel: ({ page, pageCount }) => t.pageLabel(page + 1, pageCount),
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
				flat = magazine.plain;
			} catch (error) {
				console.error(error);
				if (!closed) phase = 'failed';
			}
		})();

		return () => {
			closed = true;
			landscape.removeEventListener('change', turn);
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
		class="absolute"
		style:left={place ? `${place.x}px` : undefined}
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
		<p
			class="ml-auto rounded-full bg-white/8 px-4 py-2 font-display text-lg font-semibold tabular-nums backdrop-blur"
			aria-hidden="true"
		>
			{page + 1} / {count}
		</p>
	</header>

	<nav
		class="absolute inset-x-0 bottom-0 z-10 flex items-center justify-center gap-6 p-4 sm:gap-10"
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
		<div class="absolute inset-0 z-20 grid place-items-center bg-night/55 p-6">
			<div
				class="grid w-full max-w-sm justify-items-center gap-4 rounded-4xl bg-dusk p-8 text-center shadow-2xl ring-1 shadow-black/50 ring-white/10"
				role="status"
			>
				<Bear class="h-24 w-auto" />
				<p class="font-display text-5xl font-bold text-sun">{t.end}</p>
				<button
					type="button"
					class="inline-flex min-h-14 items-center gap-2 rounded-full bg-mint px-7 font-display text-xl font-semibold text-night shadow-lg shadow-black/30"
					onclick={again}
				>
					<Icon name="repeat" class="size-6" />{t.again}
				</button>
				<button
					type="button"
					class="inline-flex min-h-12 items-center rounded-full px-5 font-semibold text-white/80 hover:bg-white/10"
					onclick={() => dialog.close()}
				>
					{t.close}
				</button>
			</div>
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
