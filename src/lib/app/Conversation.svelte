<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { isTold, type Voice } from '#lib/studio/stories.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { prefersReducedMotion } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
	import Hint from './Hint.svelte';
	import HoldButton from './HoldButton.svelte';
	import type { Layout } from './layout.ts';
	import Pulse from './Pulse.svelte';
	import SomeoneNew from './SomeoneNew.svelte';
	import { pillButton, roundButton, smallButton, voiceColour, voiceName } from './ui.ts';

	// Who says what on the open page, beside it or under it: a row for each character, in the order they talk, however
	// many there are. A character's round button records what they say while it's held, and once they've said something, a
	// tap on it plays that. The bar beside it is as long as they talked, and plays it too, and whoever is heard lights up.
	// Someone without a mouth, a narrator, or anyone after the picture was taken again, has a button to draw them one, and
	// everyone has a bin. The rows scroll where there are more than fit, and under them, always in reach, are the two
	// buttons for someone new (SomeoneNew.svelte), and those that play the page or show it alone. Where the room is only
	// a column beside a page that stands, there's no bar; where it's low, the last two rows of buttons are one (layout.ts).
	let {
		studio,
		t,
		layout,
		large,
		hint,
		onstop,
		ondraw,
		onremove,
		onwatch
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		layout: Layout;
		/** Whether the screen is a tablet's or a computer's. */
		large: boolean;
		/** What to do next, said here where there's room for it. */
		hint: string;
		/** Called once a character's button is let go, with their place on the page. */
		onstop: (at: number) => void;
		/** Called to draw a mouth, of the voice with this ID, or of someone new. */
		ondraw: (voice?: string) => void;
		onremove: (at: number) => void;
		onwatch: () => void;
	} = $props();

	const { column, crowded, named, button } = $derived(layout);
	const small = $derived(button < 50);
	const voices = $derived(studio.page?.voices ?? []);
	const told = $derived(Boolean(studio.page && isTold(studio.page)));

	// The buttons here are in pixels, as the layout counts them, so they fit however large the device's text is.
	const rowButton =
		'grid size-[44px] shrink-0 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition hover:bg-white/20 active:scale-90 disabled:pointer-events-none disabled:opacity-30 motion-reduce:active:scale-100';

	let list = $state<HTMLUListElement>();
	/** Whether there are rows to scroll to before and after those in view, which fade away there. */
	let before = $state(false);
	let after = $state(false);

	function look() {
		if (!list) return;
		before = list.scrollTop > 4;
		after = list.scrollTop + list.clientHeight < list.scrollHeight - 4;
	}
	$effect(() => {
		void [layout, voices.length];
		look();
	});

	// The row of whoever is heard, or was just added or told, comes into view.
	$effect(() => {
		void voices.length;
		list?.children[studio.speakingAt ?? studio.voiceAt]?.scrollIntoView({
			block: 'nearest',
			behavior: prefersReducedMotion.current ? 'instant' : 'smooth'
		});
	});
</script>

<!-- A character's round button, with a tick once they've said something, and a hand until then. -->
{#snippet character(voice: Voice, at: number, name: string)}
	<span
		class="relative rounded-full {studio.speakingAt === at ? 'ring-4 ring-white' : ''}"
		in:scale|global={{
			duration: prefersReducedMotion.current ? 0 : 320,
			start: 0.3,
			easing: backOut
		}}
	>
		<HoldButton
			label={t.voice(name, Boolean(voice.sound))}
			size={button}
			colour={voiceColour(at)}
			recording={studio.recording}
			loudness={() => studio.loudness()}
			patience={voice.sound ? 250 : 0}
			disabled={studio.recording && studio.voiceAt !== at}
			ontalk={() => studio.talkAs(at)}
			onstop={() => onstop(at)}
			ontap={() => studio.hearVoice(at)}
		>
			{#if !voice.sound && !studio.recording}<Pulse />{/if}
			<Icon
				name={voice.mouth ? 'mic' : 'bookOpen'}
				class={button > 64 ? 'size-9' : small ? 'size-6' : 'size-7'}
			/>
			<span
				class="absolute -right-1 grid size-[24px] place-items-center rounded-full text-night {voice.sound
					? '-top-1 bg-mint ring-2 ring-night'
					: '-bottom-1 bg-white'}"
			>
				<Icon name={voice.sound ? 'check' : 'hand'} class="size-[16px]" />
			</span>
		</HoldButton>
	</span>
{/snippet}

<!-- What they said, as long as it took, up to twenty seconds' worth, or what to do for it. -->
{#snippet bar(voice: Voice, at: number, name: string)}
	{@const heard = studio.speakingAt === at}
	{#if voice.sound}
		<button
			type="button"
			class="bar flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-2.5 text-left transition active:scale-95 motion-reduce:active:scale-100 {large
				? 'min-h-[64px]'
				: small
					? 'min-h-[44px]'
					: 'min-h-[48px]'} {heard ? 'bg-white/20 ring-2 ring-white' : 'bg-white/8'}"
			aria-label={heard ? t.stopHearing : t.hearVoice(name)}
			disabled={studio.recording}
			onclick={() => studio.hearVoice(at)}
		>
			<Icon name={heard ? 'square' : 'play'} class="size-5 shrink-0" />
			<span class="length flex min-w-0 flex-1 items-center gap-2">
				<span
					class="h-2.5 rounded-full"
					style:width="{Math.min(100, 12 + (voice.seconds ?? 0) * 4.4)}%"
					style:background-color={voiceColour(at)}
					aria-hidden="true"
				></span>
				<span class="shrink-0 text-sm text-white/70">
					{t.seconds(Math.round(voice.seconds ?? 0))}
				</span>
			</span>
		</button>
	{:else}
		<span
			class="bar grid min-w-0 flex-1 px-2 font-display leading-tight font-semibold {large
				? 'text-xl'
				: ''}"
			aria-hidden="true"
		>
			<span class="length">{t.untold}</span>
		</span>
	{/if}
{/snippet}

<!-- For someone without a mouth. -->
{#snippet draw(voice: Voice, name: string)}
	<button
		type="button"
		class={rowButton}
		aria-label={t.drawMouthOf(name)}
		disabled={studio.recording}
		onclick={() => ondraw(voice.id)}
	>
		<Icon name="smile" class="size-5" />
	</button>
{/snippet}

{#snippet someoneNew()}
	<SomeoneNew
		{studio}
		{t}
		size={button}
		{named}
		stacked={column && named}
		ondraw={() => ondraw()}
		onstop={() => onstop(voices.length)}
	/>
{/snippet}

<!-- The whole page heard, or shown with nothing over it. -->
{#snippet play()}
	{@const round = column ? `${roundButton} size-[56px]!` : `${smallButton} size-[48px]!`}
	<button
		type="button"
		class="{column
			? round
			: `${pillButton} hear min-w-[48px] flex-1 justify-center`} bg-white! text-night!"
		aria-label={studio.speaking ? t.stopHearing : t.hear}
		disabled={studio.recording}
		onclick={() => studio.toggleHearing()}
	>
		<Icon name={studio.speaking ? 'square' : 'volume2'} class="size-6 shrink-0" />
		{#if !column}
			<span class="word">{studio.speaking ? t.stopHearing : t.hearShort}</span>
		{/if}
	</button>
	<button
		type="button"
		class={round}
		aria-label={t.watch}
		disabled={studio.recording}
		onclick={onwatch}
	>
		<Icon name="eye" class="size-6" />
	</button>
{/snippet}

<section
	class="flex min-h-0 flex-col gap-2 {column
		? ''
		: 'rounded-3xl bg-white/6 p-2 ring-1 ring-white/10'}"
	style:width="{layout.panel.width}px"
	style:height="{layout.panel.height}px"
	aria-label={t.conversation}
>
	{#if layout.hint === 'panel'}
		<div class="shrink-0 px-2 pt-1">
			<Hint words={hint} talking={studio.recording ? t.hints.talking : undefined} {large} />
		</div>
	{/if}

	{#if voices.length}
		<!-- A little larger than its place, so that the rings round the buttons aren't cut off. The rows don't fade while
		someone talks, since the ring round their button would fade with them. -->
		<ul
			bind:this={list}
			class="rows -m-2 flex min-h-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain p-2 {small
				? 'gap-1'
				: 'gap-2'} {column ? '' : 'px-3.5'}"
			class:before={before && !studio.recording}
			class:after={after && !studio.recording}
			aria-label={t.voices}
			onscroll={look}
		>
			{#each voices as voice, at (voice.id)}
				{@const name = voiceName(voice, at, t)}
				<li class="flex shrink-0 items-center gap-x-1.5 gap-y-1 {column ? 'flex-wrap' : ''}">
					{@render character(voice, at, name)}
					{#if !column}
						{@render bar(voice, at, name)}
						{#if !voice.mouth}{@render draw(voice, name)}{/if}
					{/if}
					<button
						type="button"
						class="{rowButton} {column ? 'ml-auto' : ''}"
						aria-label={t.removeVoice(name)}
						disabled={studio.recording}
						onclick={() => onremove(at)}
					>
						<Icon name="trash2" class="size-5" />
					</button>
					<!-- In a column it has a line of its own. -->
					{#if column && !voice.mouth}{@render draw(voice, name)}{/if}
				</li>
			{/each}
		</ul>
	{/if}

	{#if crowded}
		<div class="mt-auto flex shrink-0 items-center gap-1.5">
			{@render someoneNew()}
			{#if told}{@render play()}{/if}
		</div>
	{:else}
		{@render someoneNew()}
		{#if told}<div class="mt-auto flex shrink-0 gap-1.5">{@render play()}</div>{/if}
	{/if}
</section>

<style>
	.rows {
		--start: #000;
		--end: #000;
		--fade: min(2rem, 20%);
		/* A row that comes into view stops short of where the others fade. */
		scroll-padding-block: var(--fade);
	}
	.before {
		--start: transparent;
	}
	.after {
		--end: transparent;
	}
	.before,
	.after {
		mask-image: linear-gradient(
			var(--start),
			#000 var(--fade),
			#000 calc(100% - var(--fade)),
			var(--end)
		);
	}
	/* Where a bar has no room for how long someone talked, or a button for its word, there's only its icon. */
	.bar,
	.hear {
		container-type: inline-size;
	}
	@container (max-width: 5rem) {
		.length {
			display: none;
		}
	}
	@container (max-width: 6.5rem) {
		.word {
			display: none;
		}
	}
</style>
