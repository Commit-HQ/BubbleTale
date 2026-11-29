<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { formatDay, messages, type Locale } from '#lib/i18n/index.ts';
	import { appPath } from '#lib/paths.ts';
	import { voiced, type Story } from '#lib/studio/stories.ts';
	import CoverPicture from './CoverPicture.svelte';

	// A story on the stories' page: its book's front cover, the first page's picture on the board in its colour
	// and pattern, standing on the card like a book on a shelf; how many pages it has and how many are told, and
	// when it was made. The card opens the story to go on with it; the green
	// button reads it as a book.
	let {
		story,
		cover,
		locale,
		onremove
	}: { story: Story; cover: string | undefined; locale: Locale; onremove: () => void } = $props();
	const t = $derived(messages[locale].app.stories);
	const day = $derived(formatDay(locale, story.created));
	const told = $derived(voiced(story));
</script>

<li class="relative">
	<a
		class="group block rounded-4xl glass p-2 transition hover:-translate-y-1 hover:bg-white/80 motion-reduce:hover:translate-y-0"
		href={appPath(locale, { id: story.id })}
		aria-label={t.open(day, story.pages.length, told)}
	>
		<div class="relative aspect-4/3 overflow-hidden rounded-3xl bg-ink/8">
			<!-- As large as it fits, in its own shape: a book standing or lying. -->
			<CoverPicture
				{story}
				src={cover}
				class="absolute inset-0 m-auto max-h-[calc(100%-2rem)] max-w-[calc(100%-2rem)] rounded-l-sm rounded-r-md shadow-xl shadow-ink/30"
			/>
			<span
				class="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1 font-display font-semibold text-white"
			>
				<Icon name="bookOpen" class="size-4" />{story.pages.length}
				{#if told}
					<span class="ml-1 inline-flex items-center gap-1.5">
						<Icon name="mic" class="size-4" />{told}
					</span>
				{/if}
			</span>
		</div>
		<p class="px-2 pt-2 pb-1 font-display font-semibold sm:px-3 sm:pt-2.5 sm:pb-1.5 sm:text-lg">
			{day}
		</p>
	</a>
	<a
		class="absolute right-4 bottom-14 grid size-14 place-items-center rounded-full bg-mint text-ink shadow-lg shadow-ink/20 transition hover:scale-105 motion-reduce:hover:scale-100 sm:bottom-16"
		href={appPath(locale, { id: story.id, read: true })}
		aria-label={t.read}
	>
		<Icon name="play" class="size-7" />
	</a>
	<button
		type="button"
		class="absolute top-3.5 right-3.5 grid size-11 place-items-center rounded-full frosted text-ink transition hover:text-red-700"
		aria-label={t.remove}
		onclick={onremove}
	>
		<Icon name="trash2" />
	</button>
</li>
