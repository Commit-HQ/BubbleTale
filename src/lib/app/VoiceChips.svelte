<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import type { Voice } from '#lib/studio/stories.ts';
	import { smallButton, voiceColours } from './ui.ts';

	// The characters that talk on the open page, one round button each in its colour, in the order they're heard:
	// a microphone once it's told, a smile while it's only a mouth. A tap chooses one and plays it, so it's heard
	// whose it is; the talk button and the mouth are then that one's. The dashed button lets someone else talk
	// too, while there's room. A chosen voice can be deleted where the page has others.
	let {
		voices,
		chosen,
		speaking,
		room,
		disabled = false,
		t,
		onchoose,
		onadd,
		onremove
	}: {
		voices: Voice[];
		/** The chosen voice, by its place; one past the last is a new one. */
		chosen: number;
		/** The voice heard now, if any. */
		speaking: number | undefined;
		/** Whether there's room for another voice. */
		room: boolean;
		disabled?: boolean;
		t: Messages['app']['studio'];
		onchoose: (at: number) => void;
		onadd: () => void;
		onremove: () => void;
	} = $props();

	const colour = (at: number) => voiceColours[at % voiceColours.length];
	const adding = $derived(chosen >= voices.length);
</script>

<div class="flex items-center gap-2" role="group" aria-label={t.voices}>
	{#each voices as voice, at (voice.id)}
		<button
			type="button"
			class="grid size-12 shrink-0 place-items-center rounded-full text-night ring-white transition active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100 {at ===
			chosen
				? 'ring-4'
				: 'ring-1 ring-white/30'} {speaking === at ? 'scale-110' : ''}"
			style:background-color={colour(at)}
			aria-label={t.voice(at + 1, Boolean(voice.sound))}
			aria-pressed={at === chosen}
			{disabled}
			onclick={() => onchoose(at)}
		>
			<Icon name={voice.sound ? 'mic' : 'smile'} class="size-6" />
		</button>
	{/each}
	{#if adding || room}
		<button
			type="button"
			class="grid size-12 shrink-0 place-items-center rounded-full border-2 border-dashed transition active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100 {adding
				? 'ring-4 ring-white'
				: ''}"
			style:border-color={colour(voices.length)}
			style:color={colour(voices.length)}
			aria-label={t.addVoice}
			aria-pressed={adding}
			{disabled}
			onclick={onadd}
		>
			<Icon name="plus" class="size-7" />
		</button>
	{/if}
	{#if voices.length > 1 && !adding}
		<button
			type="button"
			class="{smallButton} relative"
			aria-label={t.removeVoice}
			{disabled}
			onclick={onremove}
		>
			<Icon name="mic" class="size-6" />
			<Icon name="x" class="absolute -right-0.5 -bottom-0.5 size-4 rounded-full bg-night" />
		</button>
	{/if}
</div>
