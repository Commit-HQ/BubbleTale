<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Voice } from '#lib/studio/stories.ts';
	import type { ComponentProps } from 'svelte';
	import Characters from './Characters.svelte';
	import { pillButton, voiceColour, voiceName } from './ui.ts';

	// Beside the open page, who says what on it: one row for each character, in the order they talk, and one for
	// someone new while there's room. A row is the character's button, which places its mouth, talks, and plays
	// (Characters.svelte), its name, how long it talked, and what can be done with its voice: hear it, or delete
	// it. The row heard lights up while the page plays. Under them, the whole page is heard, or watched with
	// nothing over it.
	let {
		speaking,
		recording,
		t,
		playing,
		told,
		hint,
		onhear,
		onremove,
		onhearall,
		onwatch,
		...characters
	}: Omit<ComponentProps<typeof Characters>, 'row'> & {
		/** Whether the page's voices play. */
		playing: boolean;
		/** Whether anything on the page was told. */
		told: boolean;
		hint: string;
		onhear: (at: number) => void;
		onremove: (at: number) => void;
		onhearall: () => void;
		onwatch: () => void;
	} = $props();

	/** A row's buttons, to hear its voice and to delete it. */
	const rowButton =
		'grid size-11 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition hover:bg-white/20 active:scale-90 disabled:pointer-events-none disabled:opacity-30';
</script>

{#snippet line({ at, voice }: { at: number; voice: Voice | undefined })}
	{@const heard = speaking === at}
	<div
		class="grid min-h-14 min-w-0 flex-1 content-center gap-1 rounded-2xl px-3 py-2 transition {heard
			? 'bg-white/20 ring-2 ring-white'
			: 'bg-white/6'}"
	>
		{#if !voice}
			<span class="font-display font-semibold">{t.someoneNew}</span>
			<span class="text-sm leading-tight text-white/60">{t.someoneNewHint}</span>
		{:else}
			<span class="truncate font-display font-semibold">{voiceName(voice, at, t)}</span>
			{#if voice.sound && voice.seconds}
				<span class="flex items-center gap-2">
					<!-- As long as it talked, up to twenty seconds' worth. -->
					<span
						class="h-2.5 rounded-full"
						style:width="{Math.min(100, 12 + voice.seconds * 4.4)}%"
						style:background-color={voiceColour(at)}
						aria-hidden="true"
					></span>
					<span class="shrink-0 text-sm text-white/70">{t.seconds(Math.round(voice.seconds))}</span>
				</span>
			{:else}
				<span class="text-sm leading-tight text-white/60">{t.untold}</span>
			{/if}
		{/if}
	</div>
	{#if voice}
		<div class="flex shrink-0 gap-1">
			<button
				type="button"
				class={rowButton}
				aria-label={heard ? t.stopHearing : t.hearVoice(voiceName(voice, at, t))}
				disabled={!voice.sound || recording}
				onclick={() => onhear(at)}
			>
				<Icon name={heard ? 'square' : 'play'} class="size-5" />
			</button>
			<button
				type="button"
				class={rowButton}
				aria-label={t.removeVoice(voiceName(voice, at, t))}
				disabled={recording}
				onclick={() => onremove(at)}
			>
				<Icon name="trash2" class="size-5" />
			</button>
		</div>
	{/if}
{/snippet}

<section
	class="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-3xl bg-white/6 p-3 ring-1 ring-white/10"
	aria-label={t.conversation}
>
	<div class="flex items-start gap-3 px-1">
		<h2 class="text-xl whitespace-nowrap">{t.conversation}</h2>
		{#if hint}
			<p class="ml-auto text-right text-sm leading-tight text-white/65">{hint}</p>
		{/if}
	</div>
	<div class="min-h-0 overflow-y-auto overscroll-contain pr-1">
		<Characters {...characters} {speaking} {recording} {t} row={line} />
	</div>
	<div class="flex flex-wrap items-center gap-2">
		<button
			type="button"
			class="{pillButton} bg-white! text-night!"
			aria-label={playing ? t.stopHearing : t.hear}
			disabled={!told || recording}
			onclick={onhearall}
		>
			<Icon name={playing ? 'square' : 'volume2'} class="size-5" />{playing
				? t.stopHearing
				: t.hearShort}
		</button>
		<button
			type="button"
			class={pillButton}
			aria-label={t.watchLong}
			disabled={recording}
			onclick={onwatch}
		>
			<Icon name="eye" class="size-5" />{t.watch}
		</button>
	</div>
</section>
