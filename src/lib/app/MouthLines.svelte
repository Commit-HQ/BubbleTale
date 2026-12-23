<script lang="ts">
	import type { Rect } from '#lib/studio/geometry.ts';
	import { toScreen, type Mouth } from '#lib/studio/mouth.ts';
	import { voiceColour } from './ui.ts';

	// The open page's mouths, as lines in their characters' colours over the picture, with a round handle at each
	// end, where a finger takes hold of them: the middle moves a mouth, an end stretches or turns it. The chosen
	// character's line is the strongest. A small mouth's line is thinner, so it doesn't hide the face.
	let {
		mouths,
		area,
		chosen,
		hide,
		landing
	}: {
		/** The page's voices' mouths, in order, as a finger is changing them. */
		mouths: (Mouth | undefined)[];
		area: Rect;
		/** The chosen voice, or -1 when a new one is. */
		chosen: number;
		/** A voice whose line isn't shown, so its mouth is seen talking. */
		hide?: number;
		/** Where a character's button dragged over the picture would put its mouth. */
		landing?: { mouth: Mouth; at: number };
	} = $props();

	const lines = $derived([
		...mouths.flatMap((mouth, at) =>
			mouth && at !== hide && at !== landing?.at ? [{ mouth, at, strong: at === chosen }] : []
		),
		...(landing ? [{ mouth: landing.mouth, at: landing.at, strong: true }] : [])
	]);
</script>

<svg class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
	{#each lines as { mouth, at, strong } (at)}
		{@const a = toScreen(mouth.a, area)}
		{@const b = toScreen(mouth.b, area)}
		{@const thick = Math.min(strong ? 9 : 6, Math.max(3, Math.hypot(b.x - a.x, b.y - a.y) * 0.25))}
		{@const colour = voiceColour(at)}
		{@const d = `M${a.x} ${a.y}L${b.x} ${b.y}`}
		<g opacity={strong || chosen < 0 ? 1 : 0.7} stroke-linecap="round">
			<path {d} stroke="rgb(0 0 0 / 0.35)" stroke-width={thick + 3} />
			<path {d} stroke={colour} stroke-width={thick} />
			<path {d} stroke="#fff" stroke-width={thick * 0.35} />
			{#each [a, b] as end, index (index)}
				<circle cx={end.x} cy={end.y} r="7" fill="#fff" stroke={colour} stroke-width="4" />
			{/each}
		</g>
	{/each}
</svg>
