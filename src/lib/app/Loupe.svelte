<script lang="ts">
	import type { Rect } from '#lib/studio/geometry.ts';
	import { drawTalking, toScreen, type Mouth, type Point } from '#lib/studio/mouth.ts';

	// A magnifying glass over a finger on the stage, so what's under the finger shows: the picture close up, drawn
	// from the picture itself so it's sharp, with the mouth being placed or moved. Above the finger, or beside it
	// near the top of the window; it floats over everything, so a picture drawn small still has room for it.
	let {
		picture,
		area,
		at,
		lines = [],
		size = 116,
		power = 2.6
	}: {
		picture: CanvasImageSource;
		/** Where the picture is on the stage. */
		area: Rect;
		/** The point the glass looks at, on the stage. */
		at: Point;
		lines?: { mouth: Mouth; colour: string }[];
		size?: number;
		power?: number;
	} = $props();

	let canvas = $state<HTMLCanvasElement>();
	let anchor = $state<HTMLSpanElement>();
	/** Where the stage's corner is in the window. */
	let origin = $state<Point>();

	const place = $derived.by(() => {
		if (!origin) return undefined;
		const gap = 36;
		const finger = { x: origin.x + at.x, y: origin.y + at.y };
		let x = finger.x - size / 2;
		let y = finger.y - size - gap;
		if (y < 4) {
			y = Math.min(Math.max(4, finger.y - size / 2), innerHeight - size - 4);
			x = finger.x + gap + size <= innerWidth - 4 ? finger.x + gap : finger.x - gap - size;
		}
		return { x: Math.min(Math.max(4, x), innerWidth - size - 4), y };
	});

	function draw() {
		if (anchor) {
			const { left, top } = anchor.getBoundingClientRect();
			if (left !== origin?.x || top !== origin?.y) origin = { x: left, y: top };
		}
		if (!canvas) return;
		const ratio = Math.min(2, devicePixelRatio || 1);
		const pixels = Math.round(size * ratio);
		if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
		const context = canvas.getContext('2d')!;
		context.fillStyle = '#23224a';
		context.fillRect(0, 0, pixels, pixels);
		const scale = power * ratio;
		const box = {
			x: pixels / 2 + (area.x - at.x) * scale,
			y: pixels / 2 + (area.y - at.y) * scale,
			width: area.width * scale,
			height: area.height * scale
		};
		drawTalking(context, picture, box, undefined, 0);
		context.lineCap = 'round';
		for (const { mouth, colour } of lines) {
			context.strokeStyle = colour;
			context.lineWidth = 5 * ratio;
			const a = toScreen(mouth.a, box);
			const b = toScreen(mouth.b, box);
			context.beginPath();
			context.moveTo(a.x, a.y);
			context.lineTo(b.x, b.y);
			context.stroke();
		}
		// Where the finger points, in black and white so it shows on any drawing.
		context.beginPath();
		context.arc(pixels / 2, pixels / 2, 7 * ratio, 0, Math.PI * 2);
		context.strokeStyle = '#000';
		context.lineWidth = 4 * ratio;
		context.stroke();
		context.strokeStyle = '#fff';
		context.lineWidth = 2 * ratio;
		context.stroke();
	}

	// Drawn every frame while it shows, since the finger, and the page under it, move.
	$effect(() => {
		let frame = requestAnimationFrame(function loop() {
			draw();
			frame = requestAnimationFrame(loop);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

<span bind:this={anchor} class="pointer-events-none absolute top-0 left-0 size-0" aria-hidden="true"
></span>
<div
	class="pointer-events-none fixed z-50 overflow-hidden rounded-full shadow-2xl ring-4 shadow-black/50 ring-white {place
		? ''
		: 'invisible'}"
	style:left="{place?.x ?? 0}px"
	style:top="{place?.y ?? 0}px"
	style:width="{size}px"
	style:height="{size}px"
	aria-hidden="true"
>
	<canvas bind:this={canvas} class="size-full"></canvas>
</div>
