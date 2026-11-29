<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { cloths, type Cover } from '#lib/studio/cover.ts';
	import { isTold, toldVoices } from '#lib/studio/stories.ts';
	import type { Size } from '#lib/studio/geometry.ts';
	import type { PageView } from '#lib/studio/studio.svelte.ts';

	// The story's pages in a row, in the order they're read: each its thumbnail and number, with a yellow
	// microphone once it's told, with how many characters talk where it's more than one, and a smile once it has a
	// mouth. The first is the front cover, on its board's
	// colour, with a book instead of a number. A tap opens a page; the last tile takes a new one.
	let {
		pages,
		index,
		live,
		shape,
		cover,
		t,
		onselect,
		onnew
	}: {
		pages: PageView[];
		/** The open page, and whether the camera is taking a new one instead. */
		index: number;
		live: boolean;
		shape: Size | undefined;
		cover: Cover | undefined;
		t: Messages['app']['studio'];
		onselect: (index: number) => void;
		onnew: () => void;
	} = $props();

	let list = $state<HTMLOListElement>();
	const ratio = $derived(shape ? `${shape.width} / ${shape.height}` : '4 / 3');

	// The open page stays in view, as does the new page's tile while the camera takes one.
	$effect(() => {
		void [index, pages.length, live];
		const item = list?.querySelector('[aria-current="true"]');
		item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});
</script>

<ol
	bind:this={list}
	class="flex [scrollbar-width:none] gap-2 overflow-x-auto overscroll-x-contain py-2"
	aria-label={t.strip}
>
	{#each pages as { page, thumb }, at (page.id)}
		{@const open = !live && at === index}
		{@const board = at === 0 && cover ? cloths[cover.colour].board : undefined}
		{@const told = toldVoices(page).length}
		<li class="shrink-0">
			<button
				type="button"
				class="relative block h-18 overflow-hidden rounded-2xl bg-dusk ring-white transition {open
					? 'ring-4'
					: 'opacity-80 ring-1 ring-white/15 hover:opacity-100'} {board ? 'p-1 pl-2' : ''}"
				style:aspect-ratio={ratio}
				style:background-color={board}
				aria-label={at ? t.page(at, isTold(page)) : t.coverPage(isTold(page))}
				aria-current={open}
				onclick={() => onselect(at)}
			>
				{#if thumb}
					<img
						src={thumb}
						alt=""
						class="size-full object-cover {board ? 'rounded-sm shadow-md ring-2 ring-white' : ''}"
						draggable="false"
					/>
				{/if}
				<span
					class="absolute bottom-1 left-1 grid min-w-6 place-items-center rounded-full bg-night/75 px-1.5 font-display text-sm font-semibold"
					aria-hidden="true"
				>
					{#if at}{at}{:else}<Icon name="bookOpen" class="my-1 size-4" />{/if}
				</span>
				<span class="absolute top-1 right-1 flex gap-1" aria-hidden="true">
					{#if page.voices.some(({ mouth }) => mouth)}
						<span class="grid size-6 place-items-center rounded-full bg-pink text-night">
							<Icon name="smile" class="size-4" />
						</span>
					{/if}
					{#if told}
						<span
							class="grid h-6 min-w-6 place-items-center gap-0.5 rounded-full bg-sun px-1 font-display text-sm font-bold text-night {told >
							1
								? 'grid-flow-col'
								: ''}"
						>
							<Icon name="mic" class="size-4" />{#if told > 1}{told}{/if}
						</span>
					{/if}
				</span>
			</button>
		</li>
	{/each}
	{#if pages.length}
		<li class="shrink-0">
			<button
				type="button"
				class="grid h-18 place-items-center rounded-2xl border-2 border-dashed transition {live
					? 'border-coral bg-coral/15 text-coral'
					: 'border-white/30 text-white/80 hover:border-white/60'}"
				style:aspect-ratio={ratio}
				aria-label={t.newPage}
				aria-current={live}
				onclick={onnew}
			>
				<Icon name="plus" class="size-7" />
			</button>
		</li>
	{/if}
</ol>
