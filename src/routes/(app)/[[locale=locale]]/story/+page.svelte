<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Book from '#lib/app/Book.svelte';
	import ConfirmDialog from '#lib/app/ConfirmDialog.svelte';
	import CoverChoices from '#lib/app/CoverChoices.svelte';
	import GateDialog from '#lib/app/GateDialog.svelte';
	import PageStrip from '#lib/app/PageStrip.svelte';
	import ShutterButton from '#lib/app/ShutterButton.svelte';
	import Stage from '#lib/app/Stage.svelte';
	import TalkButton from '#lib/app/TalkButton.svelte';
	import VideoDialog from '#lib/app/VideoDialog.svelte';
	import VoiceChips from '#lib/app/VoiceChips.svelte';
	import { pillButton, roundButton, smallButton, voiceColours } from '#lib/app/ui.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate, messages } from '#lib/i18n/index.ts';
	import { appPath } from '#lib/paths.ts';
	import { wake } from '#lib/studio/sound.ts';
	import { isTold, type Story } from '#lib/studio/stories.ts';
	import { Studio, shutterRest } from '#lib/studio/studio.svelte.ts';
	import { onMount, untrack } from 'svelte';
	import type { PageProps } from './$types';

	// The studio, where a story is made page by page: the camera takes a page's picture, the yellow button held
	// down tells it, and a line across a mouth makes the picture talk. The first page is the book's front cover,
	// told with the story's name and decorated with a colour, a pattern, a shape for its picture, and stickers.
	// Several characters can talk on a page,
	// one after another, each with its own voice and mouth. A tablet held landscape has the big
	// buttons down the side, a phone held upright under the page, where thumbs reach. The story in the address
	// opens at its last page; without one, the first picture starts a new story, which the address then names,
	// so going back to it or reloading returns to it. `read` in the address opens the story as a book.
	let { data }: PageProps = $props();
	const t = $derived(messages[data.locale].app);

	const studio = new Studio();
	/** The story read as a book, or made into a video, while that's open. */
	let reading = $state.raw<Story>();
	let saving = $state.raw<Story>();
	/** Whether the sum is asked before a video, where a grown-up guards making one. */
	let asking = $state(false);
	/** Whether the open page is about to be deleted, and whether that asks the sum first. */
	let removing = $state(false);
	/** Whether the open page's chosen voice is about to be deleted. */
	let removingVoice = $state(false);

	const live = $derived(studio.view === 'camera');
	const told = $derived(studio.pages.filter(({ page }) => isTold(page)).length);
	/** Whether the open page has something told on it. */
	const pageTold = $derived(Boolean(studio.page && isTold(studio.page)));
	/** Whether someone else is about to talk on a page that has a voice already. */
	const another = $derived(
		Boolean(studio.page?.voices.length && studio.voiceAt >= studio.page.voices.length)
	);
	/** The talk button's colour where a page has more than one voice, or is about to. */
	const talkColour = $derived(
		studio.page && (studio.page.voices.length > 1 || another)
			? voiceColours[studio.voiceAt % voiceColours.length]
			: undefined
	);
	const hint = $derived(
		live
			? studio.retaking
				? studio.index
					? t.studio.hints.retake
					: t.studio.hints.retakeCover
				: studio.pages.length
					? ''
					: t.studio.hints.first
			: another
				? t.studio.hints.newVoice
				: studio.onCover
					? pageTold
						? studio.pages.length > 1
							? t.studio.hints.next
							: t.studio.hints.afterCover
						: t.studio.hints.cover
					: pageTold
						? t.studio.hints.next
						: t.studio.hints.talk
	);
	/** The back cover's words, for the book and the video. */
	const backWords = (story: Story) => ({
		end: t.book.end,
		day: formatDate(data.locale, story.created),
		name: 'BubbleTale'
	});

	/** The big red button: a picture, or the camera for a new page from a page being looked at. */
	function shutter() {
		if (live) studio.snap(t.studio);
		else studio.newPage();
	}

	async function read() {
		wake();
		reading = await studio.settled();
	}

	function save() {
		// The tap is what lets a video that's recorded as the story plays hear its voices.
		wake();
		if (studio.settings.guardVideo) asking = true;
		else void make();
	}

	async function make() {
		asking = false;
		saving = await studio.settled();
	}

	/** Back to the stories, once the last pages are saved, so the story there has them all. */
	async function back(event: MouseEvent) {
		event.preventDefault();
		await studio.settled();
		await goto(appPath(data.locale));
	}

	/** Space or Enter takes a picture while the camera shows, unless a button has the focus and takes it. */
	function keys(event: KeyboardEvent) {
		if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey) return;
		if (reading || saving || asking || removing || removingVoice || !live) return;
		if (event.key !== ' ' && event.key !== 'Enter') return;
		if ((event.target as Element).closest?.('button, a, input, select, textarea')) return;
		event.preventDefault();
		shutter();
	}

	// The camera is on only while it takes a page, which also leaves the microphone free on phones that can't
	// keep both going.
	$effect(() => {
		const camera = live;
		untrack(() => (camera ? void studio.startCamera() : studio.stopCamera()));
	});

	onMount(() => {
		studio.onStarted = (id) =>
			void goto(appPath(data.locale, { id }), { replace: true, shallow: true });
		void studio.open(page.url.searchParams.get('id')).then((story) => {
			if (story?.pages.length && page.url.searchParams.has('read')) reading = story;
		});

		// The screen stays on while a story is made, which can take a while between pages. The camera stops when
		// the app goes into the background, as phones do anyway, and starts again when it's back.
		let lock: WakeLockSentinel | undefined;
		const awake = async () => {
			try {
				lock = await navigator.wakeLock?.request('screen');
			} catch {
				// A screen that dims is only a nuisance.
			}
		};
		const visibility = () => {
			if (document.visibilityState === 'visible') {
				void awake();
				if (studio.view === 'camera') void studio.startCamera();
			} else studio.stopCamera();
		};
		void awake();
		document.addEventListener('visibilitychange', visibility);
		addEventListener('keydown', keys);
		return () => {
			document.removeEventListener('visibilitychange', visibility);
			removeEventListener('keydown', keys);
			void lock?.release().catch(() => {});
			studio.close();
		};
	});
</script>

<svelte:head>
	<title>BubbleTale</title>
	<meta name="description" content={messages[data.locale].description} />
	<meta name="theme-color" content="#14132c" />
</svelte:head>

<div class="studio-room fixed inset-0 grid studio text-white">
	<header class="top flex items-center gap-2 p-3 pb-1">
		<a class={smallButton} href={appPath(data.locale)} aria-label={t.studio.back} onclick={back}>
			<Icon name="arrowLeft" class="size-6" />
		</a>
		<p
			class="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/8 px-4 font-display text-xl font-semibold"
			aria-hidden="true"
		>
			<Icon name="bookOpen" class="size-5 text-sun" />{studio.pages.length}
			{#if told}
				<span class="ml-1 inline-flex items-center gap-2">
					<Icon name="mic" class="size-5 text-sun" />{told}
				</span>
			{/if}
		</p>
		<div class="ml-auto flex items-center gap-2">
			{#if live && studio.cameras > 1}
				<button
					type="button"
					class={smallButton}
					aria-label={t.studio.flip}
					onclick={() => studio.flip()}
				>
					<Icon name="switchCamera" class="size-6" />
				</button>
			{/if}
			<button
				type="button"
				class={pillButton}
				aria-label={t.studio.save}
				disabled={!studio.pages.length || studio.recording}
				onclick={save}
			>
				<Icon name="clapperboard" class="size-5" />
				<span class="max-sm:hidden">{t.studio.save}</span>
			</button>
			<button
				type="button"
				class="{smallButton} bg-mint! text-night!"
				aria-label={t.studio.read}
				disabled={!studio.pages.length || studio.recording}
				onclick={read}
			>
				<Icon name="play" class="size-6" />
			</button>
		</div>
	</header>

	<div class="view grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-2 p-3 pb-1">
		<Stage {studio} t={t.studio} />
		<div class="flex min-h-12 flex-wrap items-center justify-center gap-2">
			{#if !live && studio.decorating && studio.cover}
				<CoverChoices
					cover={studio.cover}
					t={t.studio}
					onchange={(change) => studio.setCover(change)}
					onsticker={(kind) => studio.addSticker(kind, t.studio)}
					onpeel={() => studio.removeSticker((studio.cover?.stickers.length ?? 0) - 1, t.studio)}
					ondone={() => (studio.decorating = false)}
				/>
			{:else if !live && studio.drawingMouth}
				<p class="mr-2 font-display text-lg font-semibold">{t.studio.mouthHint}</p>
				{#if studio.voice?.mouth}
					<button
						type="button"
						class={smallButton}
						aria-label={t.studio.mouthRemove}
						onclick={() => studio.setMouth(undefined)}
					>
						<Icon name="trash2" class="size-6" />
					</button>
				{/if}
				<button
					type="button"
					class="{pillButton} bg-white! text-night!"
					onclick={() => (studio.drawingMouth = false)}
				>
					<Icon name="check" class="size-5" />{t.studio.mouthDone}
				</button>
			{:else if !live && studio.page}
				{#if studio.page.voices.length}
					<VoiceChips
						voices={studio.page.voices}
						chosen={studio.voiceAt}
						speaking={studio.speakingAt}
						room={studio.roomForVoice}
						disabled={studio.recording}
						t={t.studio}
						onchoose={(at) => studio.chooseVoice(at)}
						onadd={() => studio.addVoice()}
						onremove={() => (removingVoice = true)}
					/>
				{/if}
				{#if hint}<p class="mx-2 max-w-sm text-center text-white/75 max-sm:hidden">{hint}</p>{/if}
				<button
					type="button"
					class={smallButton}
					aria-label={studio.speaking ? t.studio.stopHearing : t.studio.hear}
					aria-pressed={studio.speaking}
					disabled={!pageTold || studio.recording}
					onclick={() => studio.hear()}
				>
					<Icon name={studio.speaking ? 'square' : 'volume2'} class="size-6" />
				</button>
				{#if studio.onCover}
					<button
						type="button"
						class="{smallButton} bg-pink! text-night!"
						aria-label={t.studio.decorate}
						disabled={studio.recording}
						onclick={() => (studio.decorating = true)}
					>
						<Icon name="sparkles" class="size-6" />
					</button>
				{/if}
				<button
					type="button"
					class={smallButton}
					aria-label={t.studio.mouth}
					aria-pressed={Boolean(studio.voice?.mouth)}
					disabled={studio.recording}
					onclick={() => (studio.drawingMouth = true)}
				>
					<Icon name="smile" class="size-6" />
				</button>
				<button
					type="button"
					class="{smallButton} relative"
					aria-label={t.studio.retake}
					disabled={studio.recording}
					onclick={() => studio.retake()}
				>
					<Icon name="camera" class="size-6" />
					<Icon
						name="repeat"
						class="absolute -right-0.5 -bottom-0.5 size-4 rounded-full bg-night"
					/>
				</button>
				<button
					type="button"
					class={smallButton}
					aria-label={t.studio.removePage}
					disabled={studio.recording}
					onclick={() => (removing = true)}
				>
					<Icon name="trash2" class="size-6" />
				</button>
			{:else if live && hint && studio.stream}
				<p class="max-w-md text-center font-display text-lg font-semibold">{hint}</p>
			{/if}
		</div>
	</div>

	<div class="strip min-w-0 px-3">
		<PageStrip
			pages={studio.pages}
			index={studio.index}
			{live}
			shape={studio.shape}
			cover={studio.cover}
			t={t.studio}
			movable={!studio.recording}
			onselect={(index) => studio.select(index)}
			onnew={() => studio.newPage()}
			onmove={(from, to) => studio.move(from, to)}
			onmoved={() => studio.moved()}
		/>
	</div>

	<div
		class="controls flex items-center justify-center gap-6 p-3 landscape:flex-col landscape:gap-6"
	>
		{#if live}
			{#if studio.pages.length}
				<button
					type="button"
					class={roundButton}
					aria-label={t.studio.cancel}
					onclick={() => studio.cancelCamera()}
				>
					<Icon name="x" class="size-7" />
				</button>
			{/if}
			<ShutterButton
				label={t.studio.shutter}
				live
				shots={studio.shots}
				rest={shutterRest}
				disabled={!studio.stream}
				onclick={shutter}
			/>
		{:else}
			<ShutterButton
				label={t.studio.newPage}
				live={false}
				shots={studio.shots}
				rest={shutterRest}
				disabled={studio.recording}
				onclick={shutter}
			/>
			<TalkButton
				label={studio.voice?.sound ? t.studio.talkAgain : t.studio.talk}
				recording={studio.recording}
				loudness={() => studio.loudness()}
				told={Boolean(studio.voice?.sound)}
				colour={talkColour}
				disabled={!studio.page || studio.drawingMouth}
				onstart={() => studio.startTalking()}
				onend={() => studio.stopTalking(t.studio)}
			/>
		{/if}
		{#if studio.voiceProblem}
			<p class="max-w-48 text-center text-sm text-white/80" role="alert">
				{t.studio.voiceProblems[studio.voiceProblem]}
			</p>
		{/if}
	</div>

	<p class="sr-only" aria-live="polite">{studio.announcement}</p>
</div>

{#if reading}
	<Book
		story={reading}
		t={t.book}
		back={backWords(reading)}
		onclose={() => (reading = undefined)}
	/>
{/if}

{#if removing}
	<ConfirmDialog
		title={t.studio.removePageTitle}
		copy={t.studio.removePageCopy}
		confirm={t.studio.removePageConfirm}
		cancel={t.studio.keepPage}
		gate={studio.settings.guard ? t.gate : undefined}
		onconfirm={() => studio.deletePage(t.studio)}
		onclose={() => (removing = false)}
	/>
{/if}

{#if removingVoice}
	<ConfirmDialog
		title={t.studio.removeVoiceTitle}
		copy={t.studio.removeVoiceCopy}
		confirm={t.studio.removeVoiceConfirm}
		cancel={t.studio.keepVoice}
		onconfirm={() => studio.removeVoice()}
		onclose={() => (removingVoice = false)}
	/>
{/if}

{#if asking}
	<GateDialog
		t={t.gate}
		copy={t.gate.video.copy}
		open={t.gate.video.open}
		onpass={make}
		onclose={() => (asking = false)}
	/>
{/if}

{#if saving}
	<VideoDialog
		story={saving}
		quality={studio.settings.video}
		back={backWords(saving)}
		t={t.video}
		onclose={() => (saving = undefined)}
	/>
{/if}

<style>
	/* A dark room with a soft glow from above, so the pictures are the brightest thing on screen. The screen's
	   rounded corners and notches stay clear (viewport-fit=cover in app.html). */
	.studio-room {
		background:
			radial-gradient(50rem 30rem at 50% -10%, rgb(107 92 255 / 0.28), transparent 70%),
			radial-gradient(30rem 20rem at 100% 100%, rgb(255 197 77 / 0.1), transparent 70%),
			var(--color-night);
		grid-template-areas: 'top' 'view' 'strip' 'controls';
		grid-template-rows: auto minmax(0, 1fr) auto auto;
		grid-template-columns: minmax(0, 1fr);
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom)
			env(safe-area-inset-left);
	}
	@media (orientation: landscape) {
		.studio-room {
			grid-template-areas: 'top controls' 'view controls' 'strip controls';
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-rows: auto minmax(0, 1fr) auto;
		}
	}
	.top {
		grid-area: top;
	}
	.view {
		grid-area: view;
	}
	.strip {
		grid-area: strip;
	}
	.controls {
		grid-area: controls;
	}
</style>
