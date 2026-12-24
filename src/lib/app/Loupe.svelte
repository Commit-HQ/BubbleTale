<script lang="ts">
	import type { Point, Rect } from '#lib/studio/geometry.ts';
	import { everyFrame } from './loop.ts';

	// A magnifying glass over a finger that draws a mouth, so what's under the finger shows: the picture close up, drawn
	// from the picture itself so it's sharp, with the mouth as it is so far. Above the finger, or beside it near the top
	// of the window; it floats over everything, so a picture drawn small still has room for it.
	let {
		picture,
		area,
		from,
		at,
		colour
	}: {
		picture: CanvasImageSource;
		/** Where the picture is on what the finger is on. */
		area: Rect;
		/** Where the mouth's line started there, and where the finger is, which the glass looks at. */
		from: Point;
		at: Point;
		/** The line's colour. */
		colour: string;
	} = $props();

	/** How wide the glass is, in pixels, and how much larger it shows the picture. */
	const size = 116;
	const power = 2.6;

	let canvas = $state<HTMLCanvasElement>();
	let anchor = $state<HTMLSpanElement>();
	/** Where the corner of what the finger is on is in the window. */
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
		context.fillStyle = '#24224a';
		context.fillRect(0, 0, pixels, pixels);
		const scale = power * ratio;
		const middle = pixels / 2;
		/** Where a point is in the glass, the finger in its middle. */
		const inGlass = ({ x, y }: Point) =>
			[middle + (x - at.x) * scale, middle + (y - at.y) * scale] as const;
		context.drawImage(picture, ...inGlass(area), area.width * scale, area.height * scale);
		context.lineCap = 'round';
		context.strokeStyle = colour;
		context.lineWidth = 5 * ratio;
		context.beginPath();
		context.moveTo(...inGlass(from));
		context.lineTo(middle, middle);
		context.stroke();
		// Where the finger points, in black and white so it shows on any drawing.
		context.beginPath();
		context.arc(middle, middle, 7 * ratio, 0, Math.PI * 2);
		context.strokeStyle = '#000';
		context.lineWidth = 4 * ratio;
		context.stroke();
		context.strokeStyle = '#fff';
		context.lineWidth = 2 * ratio;
		context.stroke();
	}

	// Drawn every frame while it shows, since the finger, and the page under it, move.
	$effect(() => everyFrame(draw));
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
