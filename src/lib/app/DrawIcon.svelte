<script lang="ts">
	// How a mouth is drawn, without a word: a finger goes across a little face's mouth and leaves a line there. The hand
	// is Lucide's, like the icons (Icon.svelte).
	let { colour, class: className = 'size-14' }: { colour: string; class?: string } = $props();
</script>

<svg class="overflow-visible {className}" viewBox="0 0 48 48" aria-hidden="true">
	<circle cx="24" cy="24" r="22" fill="#fff" />
	<circle cx="17" cy="17.5" r="2.7" fill="#1b1938" />
	<circle cx="31" cy="17.5" r="2.7" fill="#1b1938" />
	<path
		d="M13.5 28Q24 37.5 34.5 28"
		fill="none"
		stroke="#1b1938"
		stroke-width="2.2"
		stroke-linecap="round"
	/>
	<path
		class="line"
		d="M13.5 29H34.5"
		fill="none"
		stroke={colour}
		stroke-width="6"
		stroke-linecap="round"
		pathLength="1"
	/>
	<g class="finger">
		<path
			transform="scale(1.2) translate(-8 -2)"
			d="M6 14V4a2 2 0 0 1 4 0v5.5a2 2 0 0 1 4 .5a2 2 0 0 1 4 1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82z"
			fill="#fff"
			stroke="#1b1938"
			stroke-width="1.7"
			stroke-linejoin="round"
		/>
	</g>
</svg>

<style>
	.line {
		stroke-dasharray: 1 2;
		animation: line 3s linear infinite;
	}
	.finger {
		transform: translate(34.5px, 29px);
		animation: finger 3s linear infinite;
	}
	/* The line follows the finger, rests a moment, and goes with it. */
	@keyframes line {
		0%,
		16% {
			stroke-dashoffset: 1.14;
			opacity: 1;
		}
		56%,
		88% {
			stroke-dashoffset: 0;
			opacity: 1;
		}
		95%,
		100% {
			stroke-dashoffset: 0;
			opacity: 0;
		}
	}
	@keyframes finger {
		0% {
			transform: translate(13.5px, 29px);
			opacity: 0;
		}
		7%,
		16% {
			transform: translate(13.5px, 29px);
			opacity: 1;
		}
		56%,
		88% {
			transform: translate(34.5px, 29px);
			opacity: 1;
		}
		95%,
		100% {
			transform: translate(34.5px, 29px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.line,
		.finger {
			animation: none;
		}
	}
</style>
