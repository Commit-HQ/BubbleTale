<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	// The yellow button a child holds to tell a page, like a walkie-talkie: pressed, the microphone records; let
	// go, the page is told. While it records it turns red, as a recording does, and a ring around it grows with
	// the voice, so a child sees that they're heard. On a page where several characters talk, it takes the colour
	// of the one chosen, whose voice it records. Space or Enter, held, does the same from a keyboard.
	let {
		label,
		recording,
		loudness,
		told,
		colour,
		disabled = false,
		onstart,
		onend
	}: {
		label: string;
		recording: boolean;
		/** How loud the microphone is now, from 0 to 1. */
		loudness: () => number;
		/** Whether the page has been told already, which a tick on the button shows. */
		told: boolean;
		/** The chosen voice's colour, in place of the yellow. */
		colour?: string;
		disabled?: boolean;
		onstart: () => void;
		onend: () => void;
	} = $props();

	let held = false;
	let ring = $state(0);

	// The ring follows the voice every frame while it records.
	$effect(() => {
		if (!recording) {
			ring = 0;
			return;
		}
		let frame = requestAnimationFrame(function follow() {
			ring = loudness();
			frame = requestAnimationFrame(follow);
		});
		return () => cancelAnimationFrame(frame);
	});

	function press(event: PointerEvent) {
		if (disabled || held || event.button > 0) return;
		held = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		onstart();
	}

	function release() {
		if (!held) return;
		held = false;
		onend();
	}

	function key(event: KeyboardEvent, down: boolean) {
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (down && !event.repeat && !held && !disabled) {
			held = true;
			onstart();
		} else if (!down) release();
	}
</script>

<button
	type="button"
	class="group relative grid size-24 shrink-0 touch-none place-items-center rounded-full transition select-none disabled:pointer-events-none disabled:opacity-40 {recording
		? 'scale-110'
		: 'active:scale-95'} motion-reduce:scale-100"
	aria-label={label}
	aria-pressed={recording}
	{disabled}
	onpointerdown={press}
	onpointerup={release}
	onpointercancel={release}
	onlostpointercapture={release}
	onkeydown={(event) => key(event, true)}
	onkeyup={(event) => key(event, false)}
	oncontextmenu={(event) => event.preventDefault()}
>
	{#if recording}
		<span
			class="pointer-events-none absolute inset-0 rounded-full bg-coral/35 transition-transform duration-75"
			style:transform="scale({1.08 + ring * 0.45})"
			aria-hidden="true"
		></span>
	{/if}
	<span class="absolute inset-0 rounded-full border-[6px] border-white shadow-lg shadow-black/30"
	></span>
	<span
		class="relative grid size-[4.6rem] place-items-center rounded-full text-night shadow-[inset_0_-6px_10px_rgb(0_0_0/0.15)] transition-colors {recording
			? 'bg-coral text-white'
			: 'bg-sun group-hover:brightness-105'}"
		style:background-color={recording ? undefined : colour}
	>
		<Icon name="mic" class="size-9" />
	</span>
	{#if told && !recording}
		<span
			class="absolute -top-1 -right-1 grid size-8 place-items-center rounded-full bg-mint text-night ring-4 ring-night"
			aria-hidden="true"
		>
			<Icon name="check" class="size-5" />
		</span>
	{/if}
</button>
