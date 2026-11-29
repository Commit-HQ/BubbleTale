<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import {
		cloths,
		coverColours,
		coverPatterns,
		drawPattern,
		type Cover,
		type CoverPattern
	} from '#lib/studio/cover.ts';
	import { pillButton } from './ui.ts';

	// Decorating the front cover: big round swatches, one for each colour of cloth and one for each pattern, the
	// pattern shown in the colour chosen. A tap changes the cover at once. Nothing is drawn on the screen: the
	// cover's picture is the child's own drawing, snapped.
	let {
		cover,
		t,
		onchange,
		ondone
	}: {
		cover: Cover;
		t: Messages['app']['studio'];
		onchange: (change: Partial<Cover>) => void;
		ondone: () => void;
	} = $props();

	const swatchClass =
		'relative size-12 shrink-0 overflow-hidden rounded-full ring-white transition active:scale-90 motion-reduce:active:scale-100';

	/** Paints a pattern's swatch, larger than on the cover so a few of its shapes fill the circle. */
	function swatch(canvas: HTMLCanvasElement, choice: Cover) {
		const paint = ({ colour, pattern }: Cover) => {
			const size = 96;
			canvas.width = size;
			canvas.height = size;
			const context = canvas.getContext('2d');
			if (!context) return;
			context.fillStyle = cloths[colour].board;
			context.fillRect(0, 0, size, size);
			drawPattern(
				context,
				{ width: size, height: size },
				pattern,
				cloths[colour].light,
				0.9,
				7,
				40
			);
		};
		paint(choice);
		return { update: paint };
	}

	const picked = (pattern: CoverPattern) => cover.pattern === pattern;
</script>

<div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
	<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverColour}>
		{#each coverColours as colour (colour)}
			<button
				type="button"
				class="{swatchClass} {cover.colour === colour ? 'ring-4' : 'ring-1 ring-white/30'}"
				style:background-color={cloths[colour].board}
				aria-label={t.colours[colour]}
				aria-pressed={cover.colour === colour}
				onclick={() => onchange({ colour })}
			></button>
		{/each}
	</div>
	<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverPattern}>
		{#each coverPatterns as pattern (pattern)}
			<button
				type="button"
				class="{swatchClass} {picked(pattern) ? 'ring-4' : 'ring-1 ring-white/30'}"
				aria-label={t.patterns[pattern]}
				aria-pressed={picked(pattern)}
				onclick={() => onchange({ pattern })}
			>
				<canvas
					use:swatch={{ colour: cover.colour, pattern }}
					class="absolute inset-0 size-full"
					aria-hidden="true"
				></canvas>
			</button>
		{/each}
	</div>
	<button type="button" class="{pillButton} bg-white! text-night!" onclick={ondone}>
		<Icon name="check" class="size-5" />{t.decorateDone}
	</button>
</div>
