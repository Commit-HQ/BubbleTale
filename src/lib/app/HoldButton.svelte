<script lang="ts">
	import { wake } from '#lib/studio/sound.ts';
	import type { Snippet } from 'svelte';
	import { everyFrame } from './loop.ts';

	// The studio's round button that talks while it's held, as a walkie-talkie does: it turns red once the microphone
	// listens, with a ring round it that grows with the voice, until it's let go. Where a tap means something else, such as
	// hearing what was told, a finger rests on it a moment first, and one that moves meanwhile scrolls the list the button
	// is in. Space and Enter hold it, too.
	let {
		label,
		size,
		colour,
		recording,
		loudness,
		patience = 0,
		disabled = false,
		ontalk,
		onstop,
		ontap,
		children
	}: {
		label: string;
		/** How wide it is, in pixels. */
		size: number;
		/** Its character's colour, or none for the dashed button of someone who isn't there yet. */
		colour?: string;
		/** Whether the microphone listens, and how loud it is now. */
		recording: boolean;
		loudness: () => number;
		/** How long a finger rests on it before it talks, in milliseconds, where a tap means something else. */
		patience?: number;
		disabled?: boolean;
		/** Called as it's held, and once it's let go. */
		ontalk: () => void;
		onstop: () => void;
		/** Called for a press shorter than `patience`. */
		ontap?: () => void;
		children: Snippet;
	} = $props();

	let button: HTMLButtonElement;
	/** Whether it's pressed, by which finger, unless by a key, and the moment before it talks. */
	let held = $state(false);
	let finger: number | undefined;
	let resting: ReturnType<typeof setTimeout> | undefined;
	const talking = $derived(held && recording);
	/** The ring while it talks: where the button is in the window, so that what the button scrolls in doesn't cut the
	 * ring off, and how loud the voice is. */
	let ring = $state.raw<{ place: DOMRect; loud: number }>();

	$effect(() => {
		if (!talking) return;
		const stop = everyFrame(
			() => (ring = { place: button.getBoundingClientRect(), loud: loudness() })
		);
		return () => {
			stop();
			ring = undefined;
		};
	});

	function press() {
		if (held || disabled || recording) return;
		held = true;
		wake();
		if (patience) resting = setTimeout(talk, patience);
		else talk();
	}

	function talk() {
		resting = undefined;
		ontalk();
	}

	/** Lets go. A press that didn't last is a tap, unless something else ended it, such as the list being scrolled. */
	function letGo(tapped: boolean) {
		if (!held) return;
		held = false;
		finger = undefined;
		if (resting === undefined) return onstop();
		clearTimeout(resting);
		resting = undefined;
		if (tapped) ontap?.();
	}

	function down(event: PointerEvent) {
		if (held || event.button > 0) return;
		button.setPointerCapture(event.pointerId);
		finger = event.pointerId;
		press();
	}

	function up(event: PointerEvent) {
		if (event.pointerId === finger) letGo(event.type === 'pointerup');
	}

	function key(event: KeyboardEvent) {
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (event.repeat) return;
		if (event.type === 'keydown') press();
		else letGo(true);
	}

	// A finger that talks mustn't scroll the list, too. Only a listener that isn't passive can say so.
	$effect(() => {
		if (!patience) return;
		const hold = (event: TouchEvent) => {
			if (held && resting === undefined && event.cancelable) event.preventDefault();
		};
		button.addEventListener('touchmove', hold, { passive: false });
		return () => button.removeEventListener('touchmove', hold);
	});

	// A button that goes while it's held, as another page opens, lets go.
	$effect(() => () => letGo(false));
</script>

{#if ring}
	<span
		class="pointer-events-none fixed rounded-full bg-coral/40"
		style:left="{ring.place.x}px"
		style:top="{ring.place.y}px"
		style:width="{ring.place.width}px"
		style:height="{ring.place.height}px"
		style:transform="scale({1.1 + ring.loud * 0.55})"
		aria-hidden="true"
	></span>
{/if}
<button
	bind:this={button}
	type="button"
	class="relative grid shrink-0 place-items-center rounded-full shadow-lg transition duration-200 select-none disabled:opacity-40 motion-reduce:transition-none {patience
		? 'touch-pan-y'
		: 'touch-none'} {held ? 'scale-110' : ''} {talking
		? 'bg-coral! text-white'
		: colour
			? 'text-night'
			: 'border-[3px] border-dashed border-white/70 bg-white/10 text-white'}"
	style:width="{size}px"
	style:height="{size}px"
	style:background-color={colour}
	aria-label={label}
	aria-pressed={talking}
	{disabled}
	onpointerdown={down}
	onpointerup={up}
	onpointercancel={up}
	onlostpointercapture={up}
	onkeydown={key}
	onkeyup={key}
	onblur={() => letGo(false)}
	oncontextmenu={(event) => event.preventDefault()}
>
	{@render children()}
</button>
