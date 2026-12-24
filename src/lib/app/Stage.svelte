<script lang="ts">
	import Bear from '#lib/components/Bear.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { fit, type Point } from '#lib/studio/geometry.ts';
	import { stickerAt } from '#lib/studio/stickers.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import PagePicture from './PagePicture.svelte';
	import { brightButton } from './ui.ts';

	// What fills the studio when there's one thing to do or to see, in the story's shape: the camera while a page is
	// taken, which shows exactly the part a picture keeps, the front cover while it's decorated, whose stickers a finger
	// drags, or taps to peel off, or a page that's watched alone while its characters talk. Before the camera shows, a
	// bear says what to do, in the largest words the studio shows, which are in the page as it loads.
	let {
		studio,
		t,
		hint = ''
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		/** What the bear says to do, if there's anything to say. */
		hint?: string;
	} = $props();

	let spaceWidth = $state(0);
	let spaceHeight = $state(0);
	let video = $state<HTMLVideoElement>();
	/** The sticker a finger holds on the front cover: its place among the stickers, where the finger first was, and
	 * how far it is from the sticker's middle, in the stage's pixels. */
	let holding: { at: number; pointer: number; from: Point; off: Point } | undefined;
	/** Whether the sticker held has moved, which one that's tapped hasn't. */
	let dragged = $state(false);

	const live = $derived(studio.view === 'camera');
	const box = $derived(
		studio.shape && spaceWidth && spaceHeight
			? fit({ width: spaceWidth, height: spaceHeight }, studio.shape)
			: undefined
	);
	const problem = $derived(studio.problem ? t.problems[studio.problem] : undefined);

	// The camera's stream plays in the video, which tells the studio its size once it shows.
	$effect(() => {
		if (!video) return;
		video.srcObject = studio.stream ?? null;
		if (studio.stream) void video.play().catch(() => {});
	});

	function point(event: PointerEvent): Point {
		const { left, top } = (event.currentTarget as Element).getBoundingClientRect();
		return { x: event.clientX - left, y: event.clientY - top };
	}

	/** Takes hold of the sticker under the finger, if there is one. */
	function hold(event: PointerEvent) {
		const stickers = studio.cover?.stickers;
		if (holding || !stickers || !box) return;
		const at = point(event);
		const found = stickerAt(stickers, box, at);
		if (found < 0) return;
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		const { x, y } = stickers[found];
		const off = { x: x * box.width - at.x, y: y * box.height - at.y };
		holding = { at: found, pointer: event.pointerId, from: at, off };
	}

	/** Moves the sticker held once the finger has moved a little, so a tap stays a tap. */
	function drag(event: PointerEvent) {
		if (holding?.pointer !== event.pointerId || !box) return;
		const at = point(event);
		if (!dragged && Math.hypot(at.x - holding.from.x, at.y - holding.from.y) < 6) return;
		dragged = true;
		holding.at = studio.moveSticker(holding.at, {
			x: (at.x + holding.off.x) / box.width,
			y: (at.y + holding.off.y) / box.height
		});
	}

	/** Lets go of the sticker held: one that was dragged stays where it is, one that was tapped comes off. */
	function release(event: PointerEvent) {
		if (holding?.pointer !== event.pointerId) return;
		const { at } = holding;
		holding = undefined;
		if (dragged) studio.dropSticker();
		else if (event.type !== 'pointercancel') studio.removeSticker(at, t);
		dragged = false;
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
		{#if live}
			<!-- Muted and inline, as phones require to play it without a tap, and hidden until it plays. -->
			<video
				bind:this={video}
				class="absolute inset-0 size-full object-cover {studio.mirrored
					? '-scale-x-100'
					: ''} {studio.stream ? '' : 'invisible'}"
				autoplay
				muted
				playsinline
				disablepictureinpicture
				onloadedmetadata={() => video && studio.cameraReady(video)}
				onresize={() => video && studio.cameraReady(video)}
			></video>
		{:else if box}
			<PagePicture {studio} {box} {dragged} />
			{#if studio.decorating}
				<div
					class="absolute inset-0 touch-none"
					role="presentation"
					onpointerdown={hold}
					onpointermove={drag}
					onpointerup={release}
					onpointercancel={release}
				></div>
			{/if}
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
				{#if hint}
					<p class="font-display text-2xl leading-tight font-semibold sm:text-3xl">{hint}</p>
				{/if}
				<p class="inline-flex items-center gap-2 text-white/70">
					<Icon name="camera" class="size-5 motion-safe:animate-pulse" />{t.starting}
				</p>
			</div>
		</div>
	{/if}
</div>
