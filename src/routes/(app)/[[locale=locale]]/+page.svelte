<script lang="ts">
	import ConfirmDialog from '#lib/app/ConfirmDialog.svelte';
	import StoryCard from '#lib/app/StoryCard.svelte';
	import SettingsDialog from '#lib/app/SettingsDialog.svelte';
	import { addsFromShareMenu, install, installApp } from '#lib/app/install.svelte.ts';
	import BuildLabel from '#lib/components/BuildLabel.svelte';
	import Bubble from '#lib/components/Bubble.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import { appPath, privacyPath } from '#lib/paths.ts';
	import { aboutUrl } from '#lib/project.ts';
	import { deleteStory, getImages, listStories, type Story } from '#lib/studio/stories.ts';
	import { loadSettings } from '#lib/studio/settings.ts';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	// The stories this device keeps, newest first, after a card that starts a new one. They're read from the
	// device in the browser, so the prerendered page has the heading, a line on what to do, and the new story's
	// card, and nothing bigger appears later than those first words, which keeps the page quick to show. A
	// story's cover is its first page's picture, full size: a card is several times larger than a thumbnail of
	// the strip, most of all for a story that stands.
	let { data }: PageProps = $props();
	const t = $derived(messages[data.locale]);

	type Card = { story: Story; cover: string | undefined };
	let cards = $state<Card[]>();
	let unavailable = $state(false);
	/** The story about to be deleted, and whether a grown-up guards deleting, so its question asks the sum. */
	let removing = $state<Card>();
	let guarded = $state(false);
	let tip = $state(false);
	let settings = $state(false);

	/** Where the device remembers that the Home Screen tip was put away. */
	const tipKey = 'bubbletale:home-screen-tip';

	onMount(() => {
		let covers: string[] = [];
		void (async () => {
			try {
				const stories = await listStories();
				const firsts = await getImages(stories.map((story) => story.pages[0].picture));
				cards = stories.map((story) => {
					const first = firsts.get(story.pages[0].picture);
					return { story, cover: first && URL.createObjectURL(first) };
				});
				covers = cards.flatMap((card) => (card.cover ? [card.cover] : []));
			} catch (error) {
				console.error(error);
				unavailable = true;
				cards = [];
			}
		})();
		try {
			tip = addsFromShareMenu() && localStorage.getItem(tipKey) === null;
		} catch {
			tip = false;
		}
		return () => covers.forEach((cover) => URL.revokeObjectURL(cover));
	});

	function hideTip() {
		tip = false;
		try {
			localStorage.setItem(tipKey, 'hidden');
		} catch {
			// It shows again next time.
		}
	}

	async function remove(card: Card) {
		cards = cards?.filter((other) => other !== card);
		await deleteStory(card.story.id);
		if (card.cover) URL.revokeObjectURL(card.cover);
	}
</script>

<svelte:head>
	<title>BubbleTale</title>
	<meta name="description" content={t.description} />
	<meta name="theme-color" content="#fffaf3" />
</svelte:head>

<div class="mx-auto flex min-h-dvh max-w-6xl flex-col overflow-x-clip px-4 sm:px-8">
	<SiteHeader href={appPath(data.locale)}>
		<div class="flex items-center gap-2">
			{#if install.prompt}
				<button
					type="button"
					class="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-ink font-display font-semibold whitespace-nowrap text-white sm:py-1.5 sm:pr-4 sm:pl-3"
					aria-label={t.app.install.button}
					onclick={installApp}
				>
					<Icon name="download" /><span class="max-sm:hidden">{t.app.install.button}</span>
				</button>
			{/if}
			<!-- For grown-ups: the settings, the language among them, ask a sum before they open. -->
			<button
				type="button"
				class="grid size-11 place-items-center rounded-full bg-ink/5 text-ink transition-colors hover:bg-ink/10"
				aria-label={t.app.stories.settings}
				onclick={() => (settings = true)}
			>
				<Icon name="settings" class="size-6" />
			</button>
		</div>
	</SiteHeader>

	<main id="main" class="relative isolate flex-1 pt-6 pb-16">
		<Bubble class="-top-2 right-0 -z-10 size-32 sm:size-48" />
		<h1 class="mb-3 text-5xl sm:text-6xl">{t.app.stories.title}</h1>
		<p class="mb-8 max-w-xl text-lg text-muted">{t.app.stories.intro}</p>

		{#if tip}
			<aside class="mb-8 flex items-start gap-4 rounded-3xl glass p-5">
				<span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
					<Icon name="share" class="size-6" />
				</span>
				<div class="grow">
					<h2 class="text-xl">{t.app.install.iosTitle}</h2>
					<p class="mt-1 text-muted">{t.app.install.iosCopy}</p>
				</div>
				<button
					type="button"
					class="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
					aria-label={t.app.install.dismiss}
					onclick={hideTip}
				>
					<Icon name="x" />
				</button>
			</aside>
		{/if}

		{#if unavailable}
			<p class="mb-8 rounded-3xl bg-pink/15 p-5 font-semibold text-red-800">
				{t.app.stories.unavailable}
			</p>
		{/if}

		<ul class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
			<li>
				<a
					class="group grid h-full min-h-44 place-items-center content-center gap-3 rounded-4xl border-[3px] border-dashed border-coral/50 bg-white/50 p-4 text-center transition hover:border-coral hover:bg-white/80 sm:min-h-56 sm:gap-4 sm:p-6"
					href={appPath(data.locale, {})}
				>
					<!-- With no story yet, the button wiggles now and then, to be pressed. -->
					<span
						class="grid size-16 place-items-center rounded-full bg-coral text-white shadow-lg shadow-coral/40 transition group-hover:scale-105 motion-reduce:group-hover:scale-100 sm:size-20 {cards?.length ===
						0
							? 'wiggle'
							: ''}"
					>
						<Icon name="plus" class="size-8 sm:size-10" />
					</span>
					<span class="font-display text-xl font-semibold sm:text-2xl">{t.app.stories.new}</span>
				</a>
			</li>
			{#each cards ?? [] as card (card.story.id)}
				<StoryCard
					story={card.story}
					cover={card.cover}
					locale={data.locale}
					onremove={() => {
						guarded = loadSettings().guard;
						removing = card;
					}}
				/>
			{/each}
		</ul>
	</main>

	<footer
		class="mb-4 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-ink/10 pt-6 text-sm text-muted"
	>
		<!-- Pages outside the app open in a window of their own, so the installed app keeps its place. -->
		<a class="hover:text-ink" href={aboutUrl(data.locale)} target="_blank" rel="noopener">
			{t.footer.tagline}
		</a>
		<div class="flex flex-wrap gap-x-6 gap-y-2">
			<a class="hover:text-ink" href={privacyPath(data.locale)} target="_blank" rel="noopener">
				{t.footer.privacy}
			</a>
			<BuildLabel locale={data.locale} />
		</div>
	</footer>
</div>

{#if removing}
	{@const card = removing}
	<ConfirmDialog
		title={t.app.stories.removeTitle}
		copy={t.app.stories.removeCopy}
		confirm={t.app.stories.removeConfirm}
		cancel={t.app.stories.keep}
		gate={guarded ? t.app.gate : undefined}
		onconfirm={() => remove(card)}
		onclose={() => (removing = undefined)}
	>
		{#if card.cover}
			<img src={card.cover} alt="" class="mb-5 aspect-4/3 w-full rounded-3xl object-cover" />
		{/if}
	</ConfirmDialog>
{/if}

{#if settings}
	<SettingsDialog locale={data.locale} onclose={() => (settings = false)} />
{/if}

<style>
	.wiggle {
		animation: wiggle 2.8s ease-in-out 1s infinite;
	}
	@keyframes wiggle {
		0%,
		70%,
		100% {
			transform: rotate(0) scale(1);
		}
		76% {
			transform: rotate(-10deg) scale(1.08);
		}
		82% {
			transform: rotate(9deg) scale(1.08);
		}
		88% {
			transform: rotate(-5deg) scale(1.04);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wiggle {
			animation: none;
		}
	}
</style>
