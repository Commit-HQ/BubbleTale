<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	// The big red button. While a page is looked at, it takes the child to the camera for the next page instead,
	// and shows a camera with a plus. After each picture the red shrinks and grows back, for as long as the shutter
	// rests, so a child sees when it's ready again, and a second quick press is the same press.
	let {
		label,
		live,
		shots,
		rest,
		disabled = false,
		onclick
	}: {
		label: string;
		live: boolean;
		/** How many pictures have been taken since the studio opened. */
		shots: number;
		/** How long the shutter rests after a picture, in milliseconds. */
		rest: number;
		disabled?: boolean;
		onclick: () => void;
	} = $props();

	/** Whether the shutter is resting from a picture just taken. */
	let resting = $state(false);
	$effect(() => {
		if (!shots || !rest) return;
		resting = true;
		const timer = setTimeout(() => (resting = false), rest);
		return () => clearTimeout(timer);
	});
</script>

<button
	type="button"
	class="group relative grid size-24 shrink-0 place-items-center rounded-full transition active:scale-90 disabled:pointer-events-none disabled:opacity-40 motion-reduce:active:scale-100"
	aria-label={label}
	{disabled}
	onclick={() => !resting && onclick()}
>
	<span class="absolute inset-0 rounded-full border-[6px] border-white shadow-lg shadow-black/30"
	></span>
	{#if live}
		{#key shots}
			<span
				class="relative size-[4.6rem] rounded-full bg-coral shadow-[inset_0_-6px_10px_rgb(0_0_0/0.18)] transition group-hover:brightness-110 {resting
					? 'rest'
					: ''}"
				style:animation-duration={resting ? `${rest}ms` : undefined}
			>
				<span class="absolute top-3 left-4 size-4 rounded-full bg-white/45"></span>
			</span>
		{/key}
	{:else}
		<span class="grid size-[4.6rem] place-items-center rounded-full bg-white text-night">
			<Icon name="camera" class="size-9" />
		</span>
		<span
			class="absolute -top-1 -right-1 grid size-8 place-items-center rounded-full bg-coral text-white ring-4 ring-night"
			aria-hidden="true"
		>
			<Icon name="plus" class="size-5" />
		</span>
	{/if}
</button>

<style>
	/* The shutter resting after a picture: the red is small and pale, and grows back as it gets ready. */
	.rest {
		animation-name: rest;
		animation-timing-function: cubic-bezier(0.5, 0, 0.75, 0);
	}
	@keyframes rest {
		from {
			transform: scale(0.45);
			opacity: 0.45;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		@keyframes rest {
			from {
				opacity: 0.45;
			}
		}
	}
</style>
