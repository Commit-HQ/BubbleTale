<script lang="ts">
	import Bear from '#lib/components/Bear.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { drawPage, frontOf, pictureBox } from '#lib/studio/cover.ts';
	import { fit } from '#lib/studio/geometry.ts';
	import {
		middleOf,
		mouthAt,
		moveEnd,
		moveMouth,
		newWidth,
		onPicture,
		partUnder,
		type Mouth,
		type Point
	} from '#lib/studio/mouth.ts';
	import { drawStickers, stickerAt } from '#lib/studio/stickers.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { whileTalking } from './loop.ts';
	import Loupe from './Loupe.svelte';
	import MouthLines from './MouthLines.svelte';
	import { brightButton, voiceColour } from './ui.ts';

	// The middle of the studio, in the story's shape: the camera while a page is taken, which shows exactly the part
	// a picture keeps, or the open page, whose mouth talks while its voice plays or the child tells it. The first
	// page is the front cover: its picture on a board in the colour and pattern chosen, cut to its shape, with the
	// stickers on it (cover.ts), which a finger drags while the cover is decorated, or taps to peel off. A page with
	// several voices moves the mouth of the one heard. The page's mouths show as lines in their characters' colours:
	// a finger moves one by its middle, or stretches and turns it by an end, and a tap on one plays its character.
	// A character's button carried here from below shows where its mouth would go, a little above the finger, and a
	// magnifying glass shows what's under the finger, however small the picture is. Arrows at the top move the open
	// page earlier or later in the story. Before the camera shows, a bear says what to do, in the largest words the
	// studio shows, which are in the page as it loads.
	let {
		studio,
		t,
		carrying,
		onnotice,
		clean = false
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		/** A character's button being carried from below: whose, and where it is in the window. */
		carrying?: { at: number; where: Point };
		/** A tap on the picture away from every mouth, which a few words under it can explain. */
		onnotice?: () => void;
		/** The page alone, as it will look in the book: no lines, handles, or arrows over it. */
		clean?: boolean;
	} = $props();

	/** How far above the finger a carried button puts its mouth, so the finger doesn't hide where it goes. */
	const lift = 56;

	let spaceWidth = $state(0);
	let spaceHeight = $state(0);
	let video = $state<HTMLVideoElement>();
	let canvas = $state<HTMLCanvasElement>();
	let layer = $state<HTMLDivElement>();
	/** A finger on one of the page's mouths: whose, which part, where it started and is, and whether it moved. */
	let grip = $state<{
		pointer: number;
		at: number;
		/** The voice's ID, so a mouth let go after another page opened isn't put on that page. */
		id: string;
		part: 'a' | 'b' | 'line';
		from: Point;
		now: Point;
		start: Mouth;
		moved: boolean;
	}>();
	/** The sticker a finger holds on the front cover: its place among the stickers, where the finger first was and
	 * how far it is from the sticker's middle, in the stage's pixels, and whether it has moved, which a tap hasn't. */
	let holding: { at: number; pointer: number; from: Point; off: Point; moved: boolean } | undefined;
	const decorating = $derived(studio.decorating && studio.onCover);

	const box = $derived(
		studio.shape && spaceWidth && spaceHeight
			? fit({ width: spaceWidth, height: spaceHeight }, studio.shape)
			: undefined
	);
	const problem = $derived(studio.problem ? t.problems[studio.problem] : undefined);
	const live = $derived(studio.view === 'camera');
	/** Where the picture is on the stage: all of it, or the front cover's picture on its board. */
	const area = $derived(box && (studio.onCover ? pictureBox(box) : { x: 0, y: 0, ...box }));
	const voices = $derived(studio.page?.voices ?? []);
	/** Whether the page's mouths can be moved, which they can whenever a page shows and isn't being decorated. */
	const editing = $derived(!live && !decorating && !clean && Boolean(studio.page));
	// A mouth held as the layer goes, for the camera or the cover's decorating, is let go where it was.
	$effect(() => {
		if (!editing) grip = undefined;
	});
	/** A mouth as the finger holding it has moved it. */
	const changed = $derived.by(() => {
		if (!grip?.moved || !area) return undefined;
		const { start, part, from, now } = grip;
		const middle = middleOf(start, area);
		const mouth =
			part === 'line'
				? moveMouth(start, { x: middle.x + now.x - from.x, y: middle.y + now.y - from.y }, area)
				: moveEnd(start, part, now, area);
		return { at: grip.at, mouth };
	});
	const mouths = $derived(
		voices.map((voice, at) => (changed?.at === at ? changed.mouth : voice.mouth))
	);
	/** Where a carried button is over the stage, lifted above the finger. */
	const drop = $derived.by(() => {
		if (!carrying || !layer) return undefined;
		const { left, top } = layer.getBoundingClientRect();
		return { x: carrying.where.x - left, y: carrying.where.y - top - lift };
	});

	/** The mouth a carried button would leave if it were let go now: where it is, over the picture, as wide and turned
	 * as the character's was. */
	const landing = $derived.by(() => {
		if (!carrying || !drop || !area || !onPicture(drop, area)) return undefined;
		const old = voices[carrying.at]?.mouth;
		return old ? moveMouth(old, drop, area) : mouthAt(drop, newWidth(area), area);
	});
	/** That mouth, for the page to keep once the button is let go. */
	export const landingMouth = () => landing;

	/** A stage as small as a phone lying down gives it, where the arrows are smaller, to leave the page in view. */
	const small = $derived(box ? Math.min(box.width, box.height) < 300 : false);
	const moveButton = $derived(
		`grid ${small ? 'size-10' : 'size-12'} place-items-center rounded-full text-white transition hover:bg-white/15 active:scale-90 aria-disabled:opacity-30 motion-reduce:active:scale-100`
	);

	// The camera's stream plays in the video, which tells the studio its size once it shows.
	$effect(() => {
		if (!video) return;
		video.srcObject = studio.stream ?? null;
		if (studio.stream) void video.play().catch(() => {});
	});

	/** Draws the open page, the mouth that talks open `open`. */
	function draw(open: number) {
		const picture = studio.picture;
		if (!canvas || !box || !picture) return;
		const ratio = Math.min(2, devicePixelRatio || 1);
		const width = Math.round(box.width * ratio);
		const height = Math.round(box.height * ratio);
		if (canvas.width !== width) canvas.width = width;
		if (canvas.height !== height) canvas.height = height;
		const context = canvas.getContext('2d')!;
		const area = { width, height };
		const cover = studio.onCover ? studio.cover : undefined;
		// A sticker that's dragged is the last, over the others, and is drawn straight on: kept with them on their
		// layer, it would have the layer drawn again for each move.
		const dragged = holding?.moved ? cover?.stickers.slice(-1) : undefined;
		const rest = cover && dragged ? { ...cover, stickers: cover.stickers.slice(0, -1) } : cover;
		drawPage(context, area, rest && frontOf(area, rest), picture, studio.activeMouth, open);
		if (dragged) drawStickers(context, area, dragged);
	}

	// Drawn again whenever what `draw` reads changes, and again and again while a mouth talks, which closes with the
	// last drawing, once the voice is over.
	$effect(() => {
		draw(studio.mouthOpen());
		if (studio.activeMouth) return whileTalking(() => studio.mouthOpen(), draw);
	});

	function point(event: PointerEvent, on: Element = canvas!): Point {
		const rect = on.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	/** Takes hold of the sticker under the finger, if there is one, while the cover is decorated. */
	function hold(event: PointerEvent) {
		const stickers = studio.cover?.stickers;
		if (!decorating || holding || !stickers || !box) return;
		const at = point(event);
		const found = stickerAt(stickers, box, at);
		if (found < 0) return;
		canvas!.setPointerCapture(event.pointerId);
		const { x, y } = stickers[found];
		const off = { x: x * box.width - at.x, y: y * box.height - at.y };
		holding = { at: found, pointer: event.pointerId, from: at, off, moved: false };
	}

	/** Moves the sticker held once the finger has moved a little, so a tap stays a tap. */
	function drag(event: PointerEvent) {
		if (holding?.pointer !== event.pointerId || !box) return;
		const at = point(event);
		if (!holding.moved && Math.hypot(at.x - holding.from.x, at.y - holding.from.y) < 6) return;
		holding.moved = true;
		holding.at = studio.moveSticker(holding.at, {
			x: (at.x + holding.off.x) / box.width,
			y: (at.y + holding.off.y) / box.height
		});
	}

	/** Lets go of the sticker held: one that was dragged stays where it is, one that was tapped comes off. */
	function release(event: PointerEvent) {
		if (holding?.pointer !== event.pointerId) return;
		const { at, moved } = holding;
		holding = undefined;
		if (moved) studio.dropSticker();
		else if (event.type !== 'pointercancel') studio.removeSticker(at, t);
	}

	/** Takes hold of the end or the middle of the mouth under the finger, or says what to do away from them. */
	function grab(event: PointerEvent) {
		if (grip || studio.recording || !area || !layer || event.button > 0) return;
		const at = point(event, layer);
		const found = partUnder(
			voices.map(({ mouth }) => mouth),
			at,
			area
		);
		const start = found && voices[found.at].mouth;
		if (!found || !start) return onnotice?.();
		layer.setPointerCapture(event.pointerId);
		studio.stopHearing();
		const id = voices[found.at].id;
		grip = { pointer: event.pointerId, ...found, id, from: at, now: at, start, moved: false };
	}

	function slide(event: PointerEvent) {
		if (grip?.pointer !== event.pointerId || !layer) return;
		grip.now = point(event, layer);
		if (Math.hypot(grip.now.x - grip.from.x, grip.now.y - grip.from.y) > 6) grip.moved = true;
	}

	/** Keeps a mouth where it was moved to; a tap on one plays its character instead. */
	function letGo(event: PointerEvent) {
		if (grip?.pointer !== event.pointerId) return;
		const { at, moved, id } = grip;
		const mouth = changed?.mouth;
		grip = undefined;
		if (event.type === 'pointercancel' || voices[at]?.id !== id) return;
		if (moved && mouth) studio.placeMouth(at, mouth, t);
		else studio.chooseVoice(at);
	}
</script>

<div
	class="relative grid size-full place-items-center"
	bind:clientWidth={spaceWidth}
	bind:clientHeight={spaceHeight}
>
	<!-- The box takes the story's shape once it's known, from the story or the camera's first picture. Until
	then it's hidden rather than drawn full size and shrunk, so nothing on the page jumps when the camera
	starts. -->
	<div
		class="relative isolate overflow-hidden rounded-3xl bg-dusk shadow-2xl ring-1 shadow-black/40 ring-white/10 {box
			? ''
			: 'invisible absolute inset-0'}"
		style:width={box ? `${box.width}px` : undefined}
		style:height={box ? `${box.height}px` : undefined}
	>
		<!-- The camera. Muted and inline, as phones require to play it without a tap, and hidden until it plays. -->
		<video
			bind:this={video}
			class="absolute inset-0 size-full object-cover {studio.mirrored
				? '-scale-x-100'
				: ''} {live && studio.stream ? '' : 'invisible'}"
			autoplay
			muted
			playsinline
			disablepictureinpicture
			onloadedmetadata={() => video && studio.cameraReady(video)}
			onresize={() => video && studio.cameraReady(video)}
		></video>

		<canvas
			bind:this={canvas}
			class="absolute inset-0 size-full {live ? 'invisible' : ''} {decorating ? 'touch-none' : ''}"
			aria-hidden="true"
			onpointerdown={hold}
			onpointermove={drag}
			onpointerup={release}
			onpointercancel={release}
		></canvas>

		{#if editing && area}
			<div
				bind:this={layer}
				class="absolute inset-0 touch-none select-none"
				role="presentation"
				onpointerdown={grab}
				onpointermove={slide}
				onpointerup={letGo}
				onpointercancel={letGo}
			>
				<MouthLines
					{mouths}
					{area}
					chosen={changed?.at ?? (studio.voice ? studio.voiceAt : -1)}
					hide={studio.talkingAt}
					landing={landing && carrying ? { mouth: landing, at: carrying.at } : undefined}
				/>
				{#if studio.picture && grip && changed}
					<Loupe
						picture={studio.picture}
						{area}
						at={grip.now}
						lines={[{ mouth: changed.mouth, colour: voiceColour(changed.at) }]}
					/>
				{:else if studio.picture && carrying && drop}
					<Loupe
						picture={studio.picture}
						{area}
						at={drop}
						lines={landing ? [{ mouth: landing, colour: voiceColour(carrying.at) }] : []}
					/>
				{/if}
			</div>
		{/if}

		{#if studio.shots}
			{#key studio.shots}
				<div class="flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true"></div>
			{/key}
		{/if}

		{#if !live && !studio.decorating && !clean && studio.pages.length > 1}
			<!-- Dragging in the strip, for one press or a keyboard, as in BubbleCam. At either end of the story an
			arrow stays in reach, dimmed, so the focus isn't lost with it. Moved first, a page is the cover. -->
			<div
				class="absolute flex items-center rounded-full bg-night/70 ring-1 ring-white/15 backdrop-blur-md {small
					? 'top-1.5 left-1.5 text-sm'
					: 'top-3 left-3'}"
			>
				<button
					type="button"
					class={moveButton}
					aria-label={t.moveEarlier}
					aria-disabled={studio.index <= 0 || studio.recording}
					onclick={() => studio.shift(-1, t)}
				>
					<Icon name="arrowLeft" class={small ? 'size-5' : 'size-6'} />
				</button>
				<span class="grid min-w-5 place-items-center font-display font-semibold" aria-hidden="true">
					{#if studio.index}{studio.index}{:else}<Icon
							name="bookOpen"
							class="{small ? 'size-4' : 'size-5'} text-sun"
						/>{/if}
				</span>
				<button
					type="button"
					class={moveButton}
					aria-label={t.moveLater}
					aria-disabled={studio.index >= studio.pages.length - 1 || studio.recording}
					onclick={() => studio.shift(1, t)}
				>
					<Icon name="arrowRight" class={small ? 'size-5' : 'size-6'} />
				</button>
			</div>
		{/if}
	</div>

	{#if live && problem}
		<div class="absolute inset-0 grid place-items-center p-5 text-center">
			<div class="grid max-w-sm justify-items-center gap-2">
				<Bear class="mb-1 h-16 w-auto opacity-80" />
				<h2 class="text-xl">{problem.title}</h2>
				<p class="text-sm text-white/75">{problem.copy}</p>
				<button type="button" class="mt-2 {brightButton}" onclick={() => studio.startCamera()}>
					{t.retry}
				</button>
			</div>
		</div>
	{:else if live && !studio.stream}
		<!-- While the camera starts, a bear says what to do. It's in the page as it loads, so the studio shows
		something friendly at once, and these are the largest words the studio shows. -->
		<div class="absolute inset-0 grid place-items-center p-6 text-center">
			<div class="grid max-w-md justify-items-center gap-4">
				<Bear class="h-24 w-auto sm:h-32" />
				<p class="font-display text-2xl leading-tight font-semibold sm:text-3xl">
					{studio.retaking ? t.hints.retake : t.hints.first}
				</p>
				<p class="inline-flex items-center gap-2 text-white/70">
					<Icon name="camera" class="size-5 motion-safe:animate-pulse" />{t.starting}
				</p>
			</div>
		</div>
	{/if}
</div>

<style>
	/* The flash of a picture taken: white, fading at once. */
	.flash {
		animation: flash 0.35s ease-out forwards;
	}
	@keyframes flash {
		from {
			opacity: 0.75;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flash {
			animation: none;
			opacity: 0;
		}
	}
</style>
