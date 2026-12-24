<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import DrawIcon from './DrawIcon.svelte';
	import HoldButton from './HoldButton.svelte';
	import Pulse from './Pulse.svelte';
	import { voiceColour } from './ui.ts';

	// The two ways someone new comes to the open page, each with a dashed button that does one thing. The face, tapped,
	// opens the page as large as the screen to draw the mouth of someone in the picture. The book, held, records the
	// narrator, who isn't in it. On a page with nobody yet, the one that's likely next has a ring that spreads from it:
	// the face, or on the cover the book, to say what the story is called.
	let {
		studio,
		t,
		size,
		named,
		stacked,
		ondraw,
		onstop
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		/** How wide the buttons are, in pixels. */
		size: number;
		/** Whether their names are under them, and whether one is under the other. */
		named: boolean;
		stacked: boolean;
		ondraw: () => void;
		onstop: () => void;
	} = $props();

	/** The new voice's place, after the others. */
	const at = $derived(studio.page?.voices.length ?? 0);
	const empty = $derived(at === 0 && !studio.recording);
</script>

<div
	class="flex shrink-0 text-center font-display text-sm leading-tight font-semibold {stacked
		? 'flex-col gap-3 pt-1'
		: named
			? 'gap-5'
			: 'gap-1.5'}"
	role="group"
	aria-label={t.someoneNew}
>
	<button
		type="button"
		class="grid justify-items-center gap-1 transition active:scale-95 disabled:opacity-40 motion-reduce:active:scale-100"
		aria-label={t.fromPictureLong}
		disabled={studio.recording}
		onclick={ondraw}
	>
		<span
			class="relative grid place-items-center rounded-full border-[3px] border-dashed border-white/70 bg-white/10 p-px"
			style:width="{size}px"
			style:height="{size}px"
		>
			{#if empty && !studio.onCover}<Pulse />{/if}
			<DrawIcon colour={voiceColour(at)} class="size-full" />
		</span>
		{#if named}{t.fromPicture}{/if}
	</button>
	<div class="grid justify-items-center gap-1">
		<HoldButton
			label={t.narratorLong}
			{size}
			recording={studio.recording}
			loudness={() => studio.loudness()}
			disabled={studio.recording && studio.voiceAt !== at}
			ontalk={() => studio.talkAs(at)}
			{onstop}
		>
			{#if empty && studio.onCover}<Pulse />{/if}
			<Icon name="bookOpen" class={size > 64 ? 'size-9' : size < 50 ? 'size-6' : 'size-7'} />
			<span
				class="absolute -right-1 -bottom-1 grid size-[24px] place-items-center rounded-full bg-white text-night"
			>
				<Icon name="mic" class="size-[16px]" />
			</span>
		</HoldButton>
		{#if named}<span aria-hidden="true">{t.narrator}</span>{/if}
	</div>
</div>
