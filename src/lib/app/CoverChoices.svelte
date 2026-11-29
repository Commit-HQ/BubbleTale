<script lang="ts">
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import {
		cloths,
		coverColours,
		coverFrames,
		coverPatterns,
		drawPattern,
		framePath,
		type Cover,
		type CoverColour,
		type CoverFrame,
		type CoverPattern
	} from '#lib/studio/cover.ts';
	import { drawSticker, stickerKinds, type StickerKind } from '#lib/studio/stickers.ts';
	import { pillButton, smallButton } from './ui.ts';

	// Decorating the front cover: four kinds of choice, each behind a button with its picture, the cloth's colour,
	// its pattern, the shape the picture is cut to, and stickers, and big round swatches for the kind that's open,
	// each shown as it'll look. A tap changes the cover at once; a sticker's tap sticks one on, which a finger then
	// drags on the cover, or taps to peel off (Stage.svelte). Nothing is drawn on the screen: the cover's picture is
	// the child's own drawing, snapped.
	let {
		cover,
		t,
		onchange,
		onsticker,
		onpeel,
		ondone
	}: {
		cover: Cover;
		t: Messages['app']['studio'];
		onchange: (change: Partial<Cover>) => void;
		onsticker: (kind: StickerKind) => void;
		/** Peels the last sticker off, for a keyboard or a hand that can't drag. */
		onpeel: () => void;
		ondone: () => void;
	} = $props();

	type Kind = 'colour' | 'pattern' | 'frame' | 'stickers';
	let open = $state<Kind>('colour');
	const kinds: { kind: Kind; icon: IconName; label: () => string }[] = [
		{ kind: 'colour', icon: 'palette', label: () => t.coverColour },
		{ kind: 'pattern', icon: 'grip', label: () => t.coverPattern },
		{ kind: 'frame', icon: 'image', label: () => t.coverFrame },
		{ kind: 'stickers', icon: 'sticker', label: () => t.coverStickers }
	];

	const swatchClass =
		'relative size-12 shrink-0 overflow-hidden rounded-full ring-white transition active:scale-90 motion-reduce:active:scale-100';
	const ring = (picked: boolean) => (picked ? 'ring-4' : 'ring-1 ring-white/30');

	/** A colour's swatch: its cloth, and the foil's shine on gold and silver. */
	const colourSwatch = (colour: CoverColour) => {
		const cloth = cloths[colour];
		return cloth.sheen
			? `linear-gradient(135deg, ${cloth.dark} 0%, ${cloth.board} 30%, ${cloth.light} 50%, ${cloth.board} 70%, ${cloth.dark} 100%)`
			: cloth.board;
	};

	type Painting =
		| { kind: 'pattern'; colour: CoverColour; pattern: CoverPattern }
		| { kind: 'frame'; colour: CoverColour; frame: CoverFrame }
		| { kind: 'sticker'; sticker: StickerKind };

	/** Paints a swatch: a pattern larger than on the cover, so a few of its shapes fill the circle, a picture cut
	 * to a shape on the cover's cloth, or a sticker. */
	function swatch(canvas: HTMLCanvasElement, painting: Painting) {
		const paint = (choice: Painting) => {
			const size = 96;
			canvas.width = size;
			canvas.height = size;
			const context = canvas.getContext('2d');
			if (!context) return;
			if (choice.kind === 'sticker') return drawSticker(context, choice.sticker, 48, 50, 78, 0);
			const cloth = cloths[choice.colour];
			context.fillStyle = cloth.board;
			context.fillRect(0, 0, size, size);
			if (choice.kind === 'pattern') {
				drawPattern(
					context,
					{ width: size, height: size },
					choice.pattern,
					cloth.light,
					0.9,
					7,
					40
				);
				return;
			}
			// The picture as a little landscape, a sky, a sun, and a hill, cut to the shape on white paper.
			const box = { x: 22, y: 24, width: 52, height: 48 };
			context.beginPath();
			framePath(context, box, choice.frame);
			context.fillStyle = '#fffdf7';
			context.strokeStyle = '#fffdf7';
			context.lineWidth = 7;
			context.lineJoin = choice.frame === 'rect' ? 'miter' : 'round';
			context.fill();
			context.stroke();
			context.save();
			context.clip();
			const sky = context.createLinearGradient(0, box.y, 0, box.y + box.height);
			sky.addColorStop(0, '#8fd3ff');
			sky.addColorStop(1, '#dff3ff');
			context.fillStyle = sky;
			context.fillRect(box.x, box.y, box.width, box.height);
			context.fillStyle = '#ffd23f';
			context.beginPath();
			context.arc(box.x + box.width * 0.68, box.y + box.height * 0.32, 7, 0, Math.PI * 2);
			context.fill();
			context.fillStyle = '#4cc477';
			context.beginPath();
			context.ellipse(
				box.x + box.width * 0.35,
				box.y + box.height,
				box.width * 0.6,
				box.height * 0.42,
				0,
				0,
				Math.PI * 2
			);
			context.fill();
			context.restore();
		};
		paint(painting);
		return { update: paint };
	}
</script>

<div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
	<div
		class="flex shrink-0 gap-1 rounded-full bg-white/8 p-1 ring-1 ring-white/10"
		role="group"
		aria-label={t.decorate}
	>
		{#each kinds as { kind, icon, label } (kind)}
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full transition active:scale-90 motion-reduce:active:scale-100 {open ===
				kind
					? 'bg-white text-night'
					: 'text-white hover:bg-white/15'}"
				aria-label={label()}
				aria-pressed={open === kind}
				onclick={() => (open = kind)}
			>
				<Icon name={icon} class="size-6" />
			</button>
		{/each}
	</div>

	{#if open === 'colour'}
		<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverColour}>
			{#each coverColours as colour (colour)}
				<button
					type="button"
					class="{swatchClass} {ring(cover.colour === colour)}"
					style:background={colourSwatch(colour)}
					aria-label={t.colours[colour]}
					aria-pressed={cover.colour === colour}
					onclick={() => onchange({ colour })}
				></button>
			{/each}
		</div>
	{:else if open === 'pattern'}
		<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverPattern}>
			{#each coverPatterns as pattern (pattern)}
				<button
					type="button"
					class="{swatchClass} {ring(cover.pattern === pattern)}"
					aria-label={t.patterns[pattern]}
					aria-pressed={cover.pattern === pattern}
					onclick={() => onchange({ pattern })}
				>
					<canvas
						use:swatch={{ kind: 'pattern', colour: cover.colour, pattern }}
						class="absolute inset-0 size-full"
						aria-hidden="true"
					></canvas>
				</button>
			{/each}
		</div>
	{:else if open === 'frame'}
		<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverFrame}>
			{#each coverFrames as frame (frame)}
				<button
					type="button"
					class="{swatchClass} {ring(cover.frame === frame)}"
					aria-label={t.frames[frame]}
					aria-pressed={cover.frame === frame}
					onclick={() => onchange({ frame })}
				>
					<canvas
						use:swatch={{ kind: 'frame', colour: cover.colour, frame }}
						class="absolute inset-0 size-full"
						aria-hidden="true"
					></canvas>
				</button>
			{/each}
		</div>
	{:else}
		<div class="flex flex-wrap justify-center gap-2" role="group" aria-label={t.coverStickers}>
			{#each stickerKinds as sticker (sticker)}
				<button
					type="button"
					class="{swatchClass} bg-white/12 ring-1 ring-white/15 hover:bg-white/20"
					aria-label={t.stickers[sticker]}
					onclick={() => onsticker(sticker)}
				>
					<canvas
						use:swatch={{ kind: 'sticker', sticker }}
						class="absolute inset-0 size-full"
						aria-hidden="true"
					></canvas>
				</button>
			{/each}
		</div>
		{#if cover.stickers.length}
			<p class="max-w-56 text-center text-sm text-white/75 max-sm:hidden">{t.stickerHint}</p>
			<button type="button" class={smallButton} aria-label={t.stickerRemoveLast} onclick={onpeel}>
				<Icon name="trash2" class="size-6" />
			</button>
		{/if}
	{/if}

	<button type="button" class="{pillButton} bg-white! text-night!" onclick={ondone}>
		<Icon name="check" class="size-5" />{t.decorateDone}
	</button>
</div>
