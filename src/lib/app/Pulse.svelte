<script lang="ts">
	// A ring that spreads from a round button again and again: this is what's next. It goes inside the button, which has
	// to be `relative`, and stands still where motion isn't wanted.
	let { class: className = 'ring-white' }: { class?: string } = $props();
</script>

<span
	class="pulse pointer-events-none absolute inset-0 rounded-full ring-4 {className}"
	aria-hidden="true"
></span>

<style>
	.pulse {
		animation: pulse 1.6s ease-out infinite;
	}
	@keyframes pulse {
		from {
			transform: scale(0.95);
			opacity: 0.9;
		}
		to {
			transform: scale(1.35);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pulse {
			animation: none;
			transform: scale(1.1);
		}
	}
</style>
