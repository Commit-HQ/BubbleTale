<script lang="ts">
	import Bear from '#lib/components/Bear.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { drawFront, frontOf, pictureBox } from '#lib/studio/cover.ts';
	import { fit } from '#lib/studio/geometry.ts';
	import { drawTalking, isMouth, normalize, type Point } from '#lib/studio/mouth.ts';
	import { stickerAt } from '#lib/studio/stickers.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { voiceColours } from './ui.ts';

	// The middle of the studio, in the story's shape: the camera while a page is taken, which shows exactly the part
	// a picture keeps, or the open page, whose mouth talks while its voice plays or the child tells it. The first
	// page is the front cover: its picture on a board in the colour and pattern chosen, cut to its shape, with the
	// stickers on it (cover.ts), which a finger drags while the cover is decorated, or taps to peel off. A page with
	// several voices moves the mouth of the one heard. While a mouth is drawn, a finger drags a line across it, a
	// hand shows how, and the mouths the page has show as lines in their voices' colours; a mouth can be as small as
	// the finger draws it. Arrows at the top move the open page earlier or later in the story. Before the camera
	// shows, a bear says what to do, in the largest words the studio shows, which are in the page as it loads.
	let { studio, t }: { studio: Studio; t: Messages['app']['studio'] } = $props();

	let spaceWidth = $state(0);
	let spaceHeight = $state(0);
	let video = $state<HTMLVideoElement>();
	let canvas = $state<HTMLCanvasElement>();
	/** The line being drawn across a mouth, in the stage's pixels, and the finger drawing it. */
	let draft = $state<{ a: Point; b: Point; pointer: number }>();
	/** The sticker a finger holds on the front cover: its place among the stickers, where the finger first was and
	 * how far it is from the sticker's middle, in the stage's pixels, and whether it has moved, which a tap hasn't. */
	let holding: { at: number; pointer: number; from: Point; off: Point; moved: boolean } | undefined;
	const decorating = $derived(studio.decorating && studio.onCover && !studio.drawingMouth);

	const box = $derived(
		studio.shape && spaceWidth && spaceHeight
			? fit({ width: spaceWidth, height: spaceHeight }, studio.shape)
			: undefined
	);
	const problem = $derived(studio.problem ? t.problems[studio.problem] : undefined);
	const live = $derived(studio.view === 'camera');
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

	/** Draws the open page, its mouth as open as the voice is loud, and the line being drawn. */
	function draw() {
		const picture = studio.picture;
		if (!canvas || !box || !picture) return;
		const ratio = Math.min(2, devicePixelRatio || 1);
		const width = Math.round(box.width * ratio);
		const height = Math.round(box.height * ratio);
		if (canvas.width !== width) canvas.width = width;
		if (canvas.height !== height) canvas.height = height;
		const context = canvas.getContext('2d')!;
		const area = { x: 0, y: 0, width, height };
		const mouth = studio.drawingMouth ? undefined : studio.activeMouth;
		const cover = studio.onCover ? studio.cover : undefined;
		if (cover) drawFront(context, area, frontOf(area, cover), picture, mouth, studio.mouthOpen());
		else drawTalking(context, picture, area, mouth, studio.mouthOpen());
		if (studio.drawingMouth) {
			const on = cover ? pictureBox(area) : area;
			studio.page?.voices.forEach((voice, at) => {
				if (!voice.mouth) return;
				const chosen = at === studio.voiceAt;
				context.save();
				context.lineCap = 'round';
				context.strokeStyle = voiceColours[at % voiceColours.length];
				context.globalAlpha = chosen && draft ? 0.35 : chosen ? 1 : 0.7;
				const from = {
					x: on.x + voice.mouth.a.x * on.width,
					y: on.y + voice.mouth.a.y * on.height
				};
				const to = { x: on.x + voice.mouth.b.x * on.width, y: on.y + voice.mouth.b.y * on.height };
				// A small mouth's line is thinner, so it doesn't hide the face.
				const long = Math.hypot(to.x - from.x, to.y - from.y) / ratio;
				context.lineWidth = Math.min(chosen ? 9 : 6, Math.max(2.5, long * 0.3)) * ratio;
				context.beginPath();
				context.moveTo(from.x, from.y);
				context.lineTo(to.x, to.y);
				context.stroke();
				context.restore();
			});
		}
		if (draft) {
			context.save();
			context.lineCap = 'round';
			// In the colour of the voice whose mouth it is.
			context.strokeStyle = voiceColours[studio.voiceAt % voiceColours.length];
			// Thinner for a small mouth, so the face under it shows while it's drawn.
			const long = Math.hypot(draft.b.x - draft.a.x, draft.b.y - draft.a.y);
			const thick = Math.min(18, Math.max(5, long * 0.4));
			context.lineWidth = thick * ratio;
			context.beginPath();
			context.moveTo(draft.a.x * ratio, draft.a.y * ratio);
			context.lineTo(draft.b.x * ratio, draft.b.y * ratio);
			context.stroke();
			context.strokeStyle = '#fff';
			context.lineWidth = thick * 0.4 * ratio;
			context.stroke();
			context.restore();
		}
	}

	// Drawn again whenever what's on it changes, and every frame while a voice is heard, for the mouth.
	$effect(() => {
		void [
			studio.picture,
			studio.page?.voices,
			studio.voiceAt,
			studio.speakingAt,
			studio.drawingMouth,
			draft,
			box,
			studio.view,
			studio.onCover,
			studio.cover
		];
		draw();
		if (!studio.recording && !studio.speaking) return;
		let frame = requestAnimationFrame(function loop() {
			draw();
			frame = requestAnimationFrame(loop);
		});
		return () => {
			cancelAnimationFrame(frame);
			// The mouth closes once the voice is over.
			requestAnimationFrame(draw);
		};
	});

	function point(event: PointerEvent): Point {
		const rect = canvas!.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	function down(event: PointerEvent) {
		if (decorating) return hold(event);
		if (!studio.drawingMouth || draft) return;
		canvas!.setPointerCapture(event.pointerId);
		const at = point(event);
		draft = { a: at, b: at, pointer: event.pointerId };
	}

	function move(event: PointerEvent) {
		if (holding?.pointer === event.pointerId) return drag(event);
		if (draft?.pointer === event.pointerId) draft = { ...draft, b: point(event) };
	}

	/** Takes hold of the sticker under the finger, if there is one. */
	function hold(event: PointerEvent) {
		const stickers = studio.cover?.stickers;
		if (holding || !stickers || !box) return;
		const at = point(event);
		const size = { width: box.width, height: box.height };
		const found = stickerAt(stickers, size, at);
		if (found < 0) return;
		canvas!.setPointerCapture(event.pointerId);
		const { x, y } = stickers[found];
		const off = { x: x * box.width - at.x, y: y * box.height - at.y };
		holding = { at: found, pointer: event.pointerId, from: at, off, moved: false };
	}

	/** Moves the sticker held once the finger has moved a little, so a tap stays a tap. */
	function drag(event: PointerEvent) {
		if (!holding || !box) return;
		const at = point(event);
		if (!holding.moved && Math.hypot(at.x - holding.from.x, at.y - holding.from.y) < 6) return;
		holding.moved = true;
		holding.at = studio.moveSticker(holding.at, {
			x: (at.x + holding.off.x) / box.width,
			y: (at.y + holding.off.y) / box.height
		});
	}

	/** Lets go of the sticker held: one that was dragged stays where it is, one that was tapped comes off. */
	function release(event: PointerEvent, cancelled = false) {
		if (holding?.pointer !== event.pointerId) return;
		const { at, moved } = holding;
		holding = undefined;
		if (moved) studio.dropSticker();
		else if (!cancelled) studio.removeSticker(at, t);
	}

	function up(event: PointerEvent) {
		if (holding) return release(event);
		if (draft?.pointer !== event.pointerId || !box) return;
		const { a, b } = draft;
		draft = undefined;
		// On the front cover, the mouth is on the picture, which is smaller than the board.
		const whole = { x: 0, y: 0, width: box.width, height: box.height };
		const area = studio.onCover ? pictureBox(whole) : whole;
		const share = (at: Point) => ({
			x: Math.min(1, Math.max(0, (at.x - area.x) / area.width)),
			y: Math.min(1, Math.max(0, (at.y - area.y) / area.height))
		});
		// A line the finger hardly moved for was a tap: the hand goes on showing what to do.
		if (isMouth(a, b)) studio.setMouth(normalize({ a: share(a), b: share(b) }));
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
			class="absolute inset-0 size-full {live ? 'invisible' : ''} {studio.drawingMouth
				? 'cursor-crosshair touch-none'
				: decorating
					? 'touch-none'
					: ''}"
			aria-hidden="true"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={(event) => {
				draft = undefined;
				release(event, true);
			}}
		></canvas>

		{#if studio.shots}
			{#key studio.shots}
				<div class="flash pointer-events-none absolute inset-0 bg-white" aria-hidden="true"></div>
			{/key}
		{/if}

		{#if !live && !studio.drawingMouth && !studio.decorating && studio.pages.length > 1}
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

		{#if !live && studio.drawingMouth && !draft}
			<!-- Without words: a finger that shows how to draw a line across a mouth. -->
			<div class="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
				<div class="relative h-24 w-[min(60%,20rem)]">
					<span class="trail absolute top-1/2 left-0 h-2 -translate-y-1/2 rounded-full bg-white/85"
					></span>
					<span
						class="finger absolute top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-sun text-ink shadow-xl"
					>
						<Icon name="hand" class="size-9" />
					</span>
				</div>
			</div>
		{/if}
	</div>

	{#if live && problem}
		<div class="absolute inset-0 grid place-items-center p-5 text-center">
			<div class="grid max-w-sm justify-items-center gap-2">
				<Bear class="mb-1 h-16 w-auto opacity-80" />
				<h2 class="text-xl">{problem.title}</h2>
				<p class="text-sm text-white/75">{problem.copy}</p>
				<button
					type="button"
					class="mt-2 inline-flex min-h-12 items-center rounded-full bg-white px-6 font-display text-lg font-semibold text-night"
					onclick={() => studio.startCamera()}
				>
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
	.finger {
		animation: swipe 2.2s ease-in-out infinite;
	}
	.trail {
		animation: trail 2.2s ease-in-out infinite;
	}
	@keyframes swipe {
		0%,
		15% {
			left: 0;
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		70% {
			left: 100%;
			opacity: 1;
		}
		90%,
		100% {
			left: 100%;
			opacity: 0;
		}
	}
	@keyframes trail {
		0%,
		20% {
			width: 0;
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		70% {
			width: 100%;
			opacity: 1;
		}
		90%,
		100% {
			width: 100%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flash {
			animation: none;
			opacity: 0;
		}
		.finger {
			animation: none;
			left: 50%;
		}
		.trail {
			animation: none;
			width: 100%;
			opacity: 0.6;
		}
	}
</style>
