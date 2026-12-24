<script lang="ts">
	import type { Point, Rect } from '#lib/studio/geometry.ts';
	import { toScreen, type Mouth } from '#lib/studio/mouth.ts';
	import { fade } from 'svelte/transition';
	import { voiceColour } from './ui.ts';

	// The mouths on a page, as lines in their characters' colours over its picture, and the line a finger is drawing,
	// straight from where it started to where the finger is, as the mouth will be. A small mouth's line is thinner, so
	// it doesn't hide the face. There's nothing on a line to take hold of: a mouth that isn't right is drawn again.
	let {
		mouths,
		area,
		hide,
		drawing
	}: {
		/** The mouths of the page's voices, in order. */
		mouths: (Mouth | undefined)[];
		/** Where the picture is on the screen. */
		area: Rect;
		/** The voice whose line isn't shown, by its place, so that its mouth is seen moving. */
		hide?: number;
		drawing?: { from: Point; to: Point; colour: string };
	} = $props();

	const between = (a: Point, b: Point) => `M${a.x} ${a.y}L${b.x} ${b.y}`;
</script>

<svg
	class="pointer-events-none absolute inset-0 size-full overflow-visible"
	stroke-linecap="round"
	aria-hidden="true"
>
	{#each mouths as mouth, at (at)}
		{#if mouth && at !== hide}
			{@const a = toScreen(mouth.a, area)}
			{@const b = toScreen(mouth.b, area)}
			{@const thick = Math.min(7, Math.max(3, Math.hypot(b.x - a.x, b.y - a.y) * 0.1))}
			<g transition:fade={{ duration: 140 }}>
				<path d={between(a, b)} stroke="#fff" stroke-width={thick + 4} stroke-opacity=".9" />
				<path d={between(a, b)} stroke={voiceColour(at)} stroke-width={thick} />
			</g>
		{/if}
	{/each}
	{#if drawing}
		<path d={between(drawing.from, drawing.to)} stroke="#fff" stroke-width="17" />
		<path d={between(drawing.from, drawing.to)} stroke={drawing.colour} stroke-width="11" />
	{/if}
</svg>
