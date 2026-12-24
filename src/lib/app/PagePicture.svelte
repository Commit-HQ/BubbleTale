<script lang="ts">
	import { drawPage, frontOf } from '#lib/studio/cover.ts';
	import type { Size } from '#lib/studio/geometry.ts';
	import type { Mouth } from '#lib/studio/mouth.ts';
	import { drawStickers } from '#lib/studio/stickers.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { whileTalking } from './loop.ts';
	import { asLaidOut, type View } from './view.ts';

	// The studio's open page, drawn on a canvas over the whole of the element it's in: its picture, or the front
	// cover's on its board with its stickers (cover.ts), and the mouth that moves, of the voice that plays or is told.
	// It's drawn from the picture itself in the screen's own pixels, from as near or far as `view` has it, so it's as
	// sharp close up as it can be. It's drawn again whenever what it shows changes, and while a mouth talks, whenever the
	// mouth has opened or shut since.
	let {
		studio,
		box,
		view = asLaidOut,
		round = 0,
		chewing,
		dragged = false
	}: {
		studio: Studio;
		/** The page's size as it's laid out. */
		box: Size;
		view?: View;
		/** How round the page's corners are on the screen, in pixels, from however near it's seen. */
		round?: number;
		/** A mouth that moves by itself while nobody talks, and how far it's open. */
		chewing?: { mouth: Mouth; open: () => number };
		/** Whether a finger is dragging the front cover's last sticker. */
		dragged?: boolean;
	} = $props();

	let canvas = $state<HTMLCanvasElement>();
	let width = $state(0);
	let height = $state(0);

	const mouth = $derived(studio.activeMouth ?? chewing?.mouth);
	const open = () => (studio.activeMouth ? studio.mouthOpen() : (chewing?.open() ?? 0));

	/** Draws the page, the mouth that moves open `open`. */
	function draw(open: number) {
		if (!canvas || !width || !height) return;
		const ratio = Math.min(2, devicePixelRatio || 1);
		const pixels = { width: Math.round(width * ratio), height: Math.round(height * ratio) };
		if (canvas.width !== pixels.width) canvas.width = pixels.width;
		if (canvas.height !== pixels.height) canvas.height = pixels.height;
		const context = canvas.getContext('2d')!;
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, pixels.width, pixels.height);
		if (!studio.picture) return;
		const scale = view.scale * ratio;
		context.setTransform(scale, 0, 0, scale, view.x * ratio, view.y * ratio);
		const cover = studio.onCover ? studio.cover : undefined;
		// A sticker that's dragged is the last, over the others, and is drawn straight on: kept with them on their
		// layer, it would have the layer drawn again for each move.
		const last = dragged ? cover?.stickers.slice(-1) : undefined;
		const rest = cover && last ? { ...cover, stickers: cover.stickers.slice(0, -1) } : cover;
		// The board and its stickers are kept at the size the page is laid out, and not made again as it comes closer.
		const sharp = { width: box.width * ratio, height: box.height * ratio };
		context.save();
		if (round) {
			context.beginPath();
			context.roundRect(0, 0, box.width, box.height, round / view.scale);
			context.clip();
		}
		drawPage(context, box, rest && frontOf(sharp, rest), studio.picture, mouth, open);
		if (last) drawStickers(context, box, last);
		context.restore();
	}

	// The last drawing, once the voice is over, shuts the mouth.
	$effect(() => {
		draw(open());
		if (mouth) return whileTalking(open, draw);
	});
</script>

<div
	class="pointer-events-none absolute inset-0"
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	<canvas bind:this={canvas} class="absolute inset-0 size-full" aria-hidden="true"></canvas>
</div>
