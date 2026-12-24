<script lang="ts">
	// The big red button, which takes a page's picture. It's dimmed until the camera shows.
	let {
		label,
		disabled = false,
		onclick
	}: {
		label: string;
		disabled?: boolean;
		onclick: () => void;
	} = $props();
</script>

<button
	type="button"
	class="group relative grid size-24 shrink-0 place-items-center rounded-full transition active:scale-90 disabled:pointer-events-none disabled:opacity-40 motion-reduce:active:scale-100"
	aria-label={label}
	{disabled}
	{onclick}
>
	<span class="absolute inset-0 rounded-full border-[6px] border-white shadow-lg shadow-black/30"
	></span>
	<span
		class="relative size-[4.6rem] rounded-full bg-coral shadow-[inset_0_-6px_10px_rgb(0_0_0/0.18)] transition group-hover:brightness-110"
	>
		<span class="absolute top-3 left-4 size-4 rounded-full bg-white/45"></span>
	</span>
</button>
