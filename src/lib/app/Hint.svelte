<script lang="ts">
	// What to do next on the open page, in a few words for whoever can read them. While someone talks it says so in the
	// same room, so nothing moves under the finger that's held.
	let {
		words,
		talking,
		large
	}: {
		words: string;
		/** What it says instead while someone talks. */
		talking?: string;
		large: boolean;
	} = $props();
</script>

<p
	class="grid place-items-center text-center leading-tight text-balance text-white/70 {large
		? 'text-lg'
		: 'text-sm'}"
>
	<span class="col-start-1 row-start-1 {talking ? 'invisible' : ''}">{words}</span>
	{#if talking}<span class="col-start-1 row-start-1">{talking}</span>{/if}
</p>
