<script lang="ts">
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { smallButton } from './ui.ts';

	// What's done to a page, or the story, only now and then, behind one button with three dots, so that the studio shows
	// what a child needs and no more: the open page moved earlier or later, which dragging it in the strip does too, its
	// picture taken again, the page deleted, and the story made into a video. Each has its name on it, for a grown-up.
	let {
		studio,
		t,
		onremove,
		onsave
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		onremove: () => void;
		onsave: () => void;
	} = $props();

	let sheet: HTMLDialogElement;
	/** Whether the finger came down outside the sheet, over the dimmed studio. A tap there closes the sheet, which Safari
	 * doesn't do by itself yet, as `closedby` asks. */
	let outside = false;

	function open() {
		studio.stopHearing();
		sheet.showModal();
	}

	/** Whether a finger is outside the sheet. The sheet itself is what's touched there, as it is in its own padding, so
	 * where the finger is tells the two apart. */
	function isOutside({ target, clientX: x, clientY: y }: MouseEvent) {
		if (target !== sheet) return false;
		const { left, top, right, bottom } = sheet.getBoundingClientRect();
		return x < left || x > right || y < top || y > bottom;
	}

	const last = $derived(studio.pages.length - 1);
	const choice =
		'flex min-h-14 items-center gap-4 rounded-2xl bg-white/10 px-4 text-left font-display text-lg leading-tight font-semibold transition hover:bg-white/15 active:scale-95 aria-disabled:opacity-35 motion-reduce:active:scale-100';
</script>

<button
	type="button"
	class={smallButton}
	aria-label={t.more}
	aria-haspopup="dialog"
	disabled={!studio.pages.length || studio.recording}
	onclick={open}
>
	<Icon name="ellipsis" class="size-7" />
</button>

{#snippet close(icon: IconName, words: string, act: () => void)}
	<button
		type="button"
		class={choice}
		onclick={() => {
			sheet.close();
			act();
		}}
	>
		<Icon name={icon} class="size-7 shrink-0" />{words}
	</button>
{/snippet}

<!-- The sheet stays open while the page moves, so it can move by more than one place. At either end of the story a
button stays in reach, dimmed, so the focus isn't lost with it. -->
{#snippet move(icon: IconName, words: string, by: -1 | 1)}
	<button
		type="button"
		class={choice}
		aria-disabled={by < 0 ? studio.index <= 0 : studio.index >= last}
		onclick={() => studio.shift(by, t)}
	>
		<Icon name={icon} class="size-7 shrink-0" />{words}
	</button>
{/snippet}

<dialog
	bind:this={sheet}
	class="m-auto max-h-[calc(100dvh-1rem)] w-[min(24rem,calc(100%-1.5rem))] overflow-y-auto overscroll-contain rounded-4xl bg-dusk p-3 text-white shadow-2xl ring-1 ring-white/15 backdrop:bg-black/60"
	aria-labelledby="page-menu-title"
	closedby="any"
	onpointerdown={(event) => (outside = isOutside(event))}
	onclick={(event) => outside && isOutside(event) && sheet.close()}
>
	<div class="mb-2 flex items-center gap-2 pl-3">
		<h2 id="page-menu-title" class="flex-1 text-2xl" aria-live="polite">
			{studio.index ? t.page(studio.index, false) : t.coverPage(false)}
		</h2>
		<button
			type="button"
			class={smallButton}
			aria-label={t.closeMore}
			onclick={() => sheet.close()}
		>
			<Icon name="x" class="size-6" />
		</button>
	</div>
	<div class="grid gap-2">
		{#if last > 0}
			<div class="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">
				{@render move('arrowLeft', t.moveEarlier, -1)}
				{@render move('arrowRight', t.moveLater, 1)}
			</div>
		{/if}
		{@render close('camera', t.retake, () => studio.retake())}
		{@render close('trash2', t.removePage, onremove)}
		{@render close('clapperboard', t.save, onsave)}
	</div>
</dialog>
