<script lang="ts">
	import { coverOf, drawFront, frontOf } from '#lib/studio/cover.ts';
	import type { Story } from '#lib/studio/stories.ts';

	// A story's front cover, as its book has it: the first page's picture on the board in its colour and
	// pattern, cut to its shape, with its stickers (cover.ts). The board shows at once, and the picture on it once
	// it has loaded.
	let {
		story,
		src,
		class: className = ''
	}: { story: Story; src: string | undefined; class?: string } = $props();

	let canvas = $state<HTMLCanvasElement>();
	/** As sharp as a card is large on a big screen, at twice its pixels. */
	const long = 720;
	const scale = $derived(long / Math.max(story.width, story.height));
	const size = $derived({
		width: Math.round(story.width * scale),
		height: Math.round(story.height * scale)
	});

	$effect(() => {
		const target = canvas;
		const { width, height } = size;
		const cover = coverOf(story);
		const context = target?.getContext('2d');
		if (!context) return;
		const area = { width, height };
		const front = frontOf(area, cover);
		context.drawImage(front.board, 0, 0);
		if (front.stickers) context.drawImage(front.stickers, 0, 0);
		if (!src) return;
		let gone = false;
		const image = new Image();
		image.src = src;
		image
			.decode()
			.then(() => !gone && drawFront(context, area, front, image, undefined, 0))
			.catch(() => {});
		return () => (gone = true);
	});
</script>

<canvas
	bind:this={canvas}
	width={size.width}
	height={size.height}
	class={className}
	aria-hidden="true"
></canvas>
