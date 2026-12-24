<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Book from '#lib/app/Book.svelte';
	import ConfirmDialog from '#lib/app/ConfirmDialog.svelte';
	import Conversation from '#lib/app/Conversation.svelte';
	import CoverChoices from '#lib/app/CoverChoices.svelte';
	import DrawMouth from '#lib/app/DrawMouth.svelte';
	import GateDialog from '#lib/app/GateDialog.svelte';
	import Hint from '#lib/app/Hint.svelte';
	import OpenPage from '#lib/app/OpenPage.svelte';
	import PageMenu from '#lib/app/PageMenu.svelte';
	import PageStrip from '#lib/app/PageStrip.svelte';
	import Pulse from '#lib/app/Pulse.svelte';
	import ShutterButton from '#lib/app/ShutterButton.svelte';
	import Stage from '#lib/app/Stage.svelte';
	import VideoDialog from '#lib/app/VideoDialog.svelte';
	import { layOut, screenOf } from '#lib/app/layout.ts';
	import { corner, roundButton, smallButton, voiceColour } from '#lib/app/ui.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate, messages } from '#lib/i18n/index.ts';
	import { appPath } from '#lib/paths.ts';
	import type { Point } from '#lib/studio/geometry.ts';
	import { wake } from '#lib/studio/sound.ts';
	import { isTold, type Story } from '#lib/studio/stories.ts';
	import { Studio } from '#lib/studio/studio.svelte.ts';
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import type { PageProps } from './$types';

	// The studio, where a story is made page by page. The open page is as large as the screen lets it be, and its
	// conversation, who says what on it, is beside it or under it, whichever leaves the page larger (layout.ts): a row
	// for each character, in the order they talk, whose round button records what they say while it's held. Someone in
	// the picture starts as a mouth: a tap on the page, or on the dashed face, opens the page as large as the screen,
	// and a finger draws the mouth there (DrawMouth.svelte). A voice with no mouth is a narrator's, who only talks. The
	// story's pages are in a strip under them, or in the bar at the top on a phone that lies, and at its end is the red
	// button for a new page: the camera then has the studio to itself, and a bigger red button takes the picture. What's
	// done to a page only now and then is behind the three dots (PageMenu.svelte). Watching shows the page alone, as the
	// book will, with its characters talking. The first page is the book's front cover, told with the story's name and
	// decorated with a colour, a pattern, a shape for its picture, and stickers. The story in the address opens at its
	// last page; without one, the first picture starts a new story, which the address then names, so going back to it or
	// reloading returns to it. `read` in the address opens the book.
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
	/** The voice of the open page that's about to be deleted, by its ID. */
	let removingVoice = $state<string>();
	/** The open page as large as the screen, while a mouth is drawn on it: whose, by its ID, where that's known, and
	 * where the page was touched to open it. */
	let drawing = $state.raw<{ voice?: string; poke?: Point }>();
	/** The open page, which knows where it is on the screen. */
	let paper = $state<OpenPage>();
	/** A few words at the top for a moment, such as after a press that was too short. */
	let notice = $state('');
	let noticeTimer: ReturnType<typeof setTimeout> | undefined;
	/** Whether a picture was taken a moment ago. */
	let taken = $state(false);
	/** Whether the open page is watched alone, filling the screen. */
	let watching = $state(false);
	/** Whether the story in the address has been read, if it names one: until then, the camera may not be needed. */
	let opened = $state(false);

	const live = $derived(studio.view === 'camera');
	const decorating = $derived(studio.decorating && studio.onCover);
	/** Whether the open page has something told on it. */
	const pageTold = $derived(Boolean(studio.page && isTold(studio.page)));
	const voices = $derived(studio.page?.voices ?? []);
	const hint = $derived.by(() => {
		const hints = t.studio.hints;
		if (live) {
			if (studio.retaking) return studio.index ? hints.retake : hints.retakeCover;
			return studio.pages.length ? '' : hints.first;
		}
		if (voices.some((voice) => voice.mouth && !voice.sound)) return hints.placed;
		if (!pageTold) return studio.onCover ? hints.cover : hints.talk;
		return studio.onCover && studio.pages.length === 1 ? hints.afterCover : hints.next;
	});
	/** Whether a new page is what's next: everyone on the last one has said something, and nobody talks now. */
	const onward = $derived(
		pageTold &&
			voices.every(({ sound }) => sound) &&
			studio.index === studio.pages.length - 1 &&
			!studio.recording &&
			!studio.speaking
	);

	/** The screen between its notches, and what the open page and its conversation have of it, as measured. */
	let width = $state(0);
	let height = $state(0);
	let middleWidth = $state(0);
	let middleHeight = $state(0);
	const screen = $derived(screenOf({ width, height }));
	const layout = $derived(
		middleWidth && studio.shape
			? layOut({ width: middleWidth, height: middleHeight }, studio.shape, screen, {
					voices: voices.length,
					mouthless: voices.filter(({ mouth }) => !mouth).length
				})
			: undefined
	);
	/** The back cover's words, for the book and the video. */
	const backWords = (story: Story) => ({
		end: t.book.end,
		day: formatDate(data.locale, story.created),
		name: 'BubbleTale'
	});

	/** Shows a few words for a moment, `long` milliseconds. */
	function say(words: string, long = 2600) {
		notice = words;
		clearTimeout(noticeTimer);
		noticeTimer = setTimeout(() => (notice = ''), long);
	}
	// What's wrong with the microphone, and what to do about it, takes longer to read.
	$effect(() => {
		if (studio.voiceProblem) say(t.studio.voiceProblems[studio.voiceProblem], 7000);
	});

	/** Takes a picture. It flashes white where the page then is, and until a moment later the studio takes no touches: a
	 * second quick press on the red button is the same press, and mustn't land on what's there by then. */
	function snap() {
		const { shots } = studio;
		studio.snap(t.studio);
		if (studio.shots === shots) return;
		taken = true;
		setTimeout(() => (taken = false), 600);
	}

	/** Opens the page as large as the screen, to draw the mouth of the voice with this ID, or of someone new. */
	function draw(to: { voice?: string; poke?: Point }) {
		if (studio.recording) return;
		studio.stopHearing();
		drawing = to;
	}

	/** A character's button is let go. If they said nothing, it's said how to, or, from someone who's told, what they said
	 * before is heard, as after a tap. */
	async function stopTalking(at: number) {
		const page = studio.page?.id;
		if ((await studio.stopTalking(t.studio)) || studio.voiceProblem) return;
		if (studio.page?.id !== page) return;
		if (voices[at]?.sound) studio.hearVoice(at);
		else say(t.studio.tooShort);
	}

	/** A row's bin: the character goes, after a question if they've said anything. */
	function removeOne(at: number) {
		studio.stopHearing();
		studio.voiceAt = at;
		const { id, sound } = voices[at];
		if (sound) removingVoice = id;
		else studio.removeVoice(id);
	}

	/** The page alone, filling the screen, its characters talking; or back to making it. */
	function watch(on: boolean) {
		watching = on;
		studio.stopHearing();
		if (!on) return;
		wake();
		studio.decorating = false;
		if (pageTold) void studio.hear();
	}

	/** The page before or after, watched, and heard. */
	async function turn(by: -1 | 1) {
		const to = studio.index + by;
		if (!studio.pages[to]) return;
		await studio.select(to);
		if (pageTold) void studio.hear();
	}

	/** The book, which reads itself: the page's voices playing in the studio stop first, or they'd talk over it. */
	async function read() {
		wake();
		studio.stopHearing();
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
		studio.stopHearing();
		saving = await studio.settled();
	}

	/** Back to the stories, once the last pages are saved, so the story there has them all. */
	async function back(event: MouseEvent) {
		event.preventDefault();
		await studio.settled();
		await goto(appPath(data.locale));
	}

	/**
	 * Space or Enter takes a picture while the camera shows, unless a button has the focus and takes it. While a
	 * page is watched, Space hears it again, the arrows turn the pages, and Escape stops watching.
	 */
	function keys(event: KeyboardEvent) {
		if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey) return;
		if (reading || saving || asking || removing || removingVoice || drawing) return;
		if (watching) {
			if (event.key === 'Escape') watch(false);
			else if (event.key === ' ' && !(event.target as Element).closest?.('button'))
				studio.toggleHearing();
			else if (event.key === 'ArrowLeft') void turn(-1);
			else if (event.key === 'ArrowRight') void turn(1);
			return;
		}
		if (!live || (event.key !== ' ' && event.key !== 'Enter')) return;
		if ((event.target as Element).closest?.('button, a, input, select, textarea')) return;
		event.preventDefault();
		snap();
	}

	// The camera is on only while it takes a page, which also leaves the microphone free on phones that can't
	// keep both going.
	$effect(() => {
		const camera = live && opened;
		untrack(() => (camera ? void studio.startCamera() : studio.stopCamera()));
	});

	onMount(() => {
		studio.onStarted = (id) =>
			void goto(appPath(data.locale, { id }), { replace: true, shallow: true });
		void studio.open(page.url.searchParams.get('id')).then((story) => {
			opened = true;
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
				if (live && opened) void studio.startCamera();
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

{#if watching}
	<!-- The page alone, as the book will show it: no lines or buttons over it. A dot for each character lights up while
	it talks, smaller where there are many; a tap on the picture hears the page again. -->
	<div
		class="fixed inset-0 grid studio grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] bg-black text-white"
	>
		<div class="relative min-h-0 p-2" role="presentation" onclick={() => studio.toggleHearing()}>
			<Stage {studio} t={t.studio} />
		</div>
		<div
			class="flex min-h-16 items-center justify-center px-4 pb-2 {voices.length > 6
				? 'gap-1'
				: 'gap-3'}"
			aria-hidden="true"
		>
			{#each voices as voice, at (voice.id)}
				<span
					class="grid aspect-square w-10 min-w-0 place-items-center rounded-full text-night transition duration-200 {studio.speakingAt ===
					at
						? 'scale-125'
						: 'opacity-35'}"
					style:background-color={voiceColour(at)}
				>
					<Icon name={voice.mouth ? 'smile' : 'bookOpen'} class="w-1/2" />
				</span>
			{/each}
		</div>
		<button
			type="button"
			class="{smallButton} absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))]"
			aria-label={t.studio.watchBack}
			onclick={() => watch(false)}
		>
			<Icon name="x" class="size-6" />
		</button>
		{#if studio.index > 0}
			<button
				type="button"
				class="{roundButton} absolute top-1/2 left-[max(0.75rem,env(safe-area-inset-left))] -translate-y-1/2 bg-black/50!"
				aria-label={t.studio.earlier}
				onclick={() => turn(-1)}
			>
				<Icon name="chevronLeft" class="size-8" />
			</button>
		{/if}
		{#if studio.index < studio.pages.length - 1}
			<button
				type="button"
				class="{roundButton} absolute top-1/2 right-[max(0.75rem,env(safe-area-inset-right))] -translate-y-1/2 bg-black/50!"
				aria-label={t.studio.later}
				onclick={() => turn(1)}
			>
				<Icon name="chevronRight" class="size-8" />
			</button>
		{/if}
	</div>
{:else}
	<div class="studio-room fixed inset-0 studio text-white">
		<div
			class="relative flex size-full flex-col"
			bind:clientWidth={width}
			bind:clientHeight={height}
		>
			<header class="flex h-15 shrink-0 items-center gap-2 px-2.5">
				{#if live && studio.pages.length}
					<button
						type="button"
						class={smallButton}
						aria-label={t.studio.cancel}
						onclick={() => studio.cancelCamera()}
					>
						<Icon name="x" class="size-6" />
					</button>
				{:else}
					<a
						class={smallButton}
						href={appPath(data.locale)}
						aria-label={t.studio.back}
						onclick={back}
					>
						<Icon name="arrowLeft" class="size-6" />
					</a>
				{/if}
				{#if live}
					<!-- What to do is by the red button where the screen stands, and here where it lies. Until the camera shows, the
					bear says it, and it only has its place, so nothing moves then. -->
					<p
						class="min-w-0 flex-1 text-center font-display text-lg leading-tight font-semibold portrait:hidden {studio.stream
							? ''
							: 'invisible'}"
					>
						{hint}
					</p>
				{:else if screen.low}
					{@render strip()}
				{/if}
				<div class="ml-auto flex gap-2">
					{#if live}
						{#if studio.cameras > 1}
							<button
								type="button"
								class={smallButton}
								aria-label={t.studio.flip}
								onclick={() => studio.flip()}
							>
								<Icon name="switchCamera" class="size-6" />
							</button>
						{/if}
					{:else}
						{#if studio.onCover && !decorating}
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
						<PageMenu {studio} t={t.studio} onremove={() => (removing = true)} onsave={save} />
						<button
							type="button"
							class="{smallButton} bg-mint! text-night!"
							aria-label={t.studio.read}
							disabled={!studio.pages.length || studio.recording}
							onclick={read}
						>
							<Icon name="play" class="size-6" />
						</button>
					{/if}
				</div>
			</header>

			{#if live || decorating}
				<!-- Laid out in classes alone, since the page as it loads shows the camera's place. -->
				<div class="flex min-h-0 flex-1 gap-2.5 p-2.5 pt-0 portrait:flex-col">
					<div class="min-h-0 min-w-0 flex-1"><Stage {studio} t={t.studio} {hint} /></div>
					{#if live}
						<div
							class="grid shrink-0 place-content-center justify-items-center gap-3 portrait:py-1 landscape:w-32"
						>
							{#if hint}
								<p
									class="max-w-md text-center font-display text-lg leading-tight font-semibold landscape:hidden {studio.stream
										? ''
										: 'invisible'}"
								>
									{hint}
								</p>
							{/if}
							<ShutterButton
								label={t.studio.shutter}
								shots={studio.shots}
								disabled={!studio.stream}
								onclick={snap}
							/>
						</div>
					{:else if studio.cover}
						<div
							class="grid shrink-0 place-content-center-safe portrait:py-1 landscape:w-[min(20rem,42%)] landscape:overflow-y-auto"
						>
							<CoverChoices
								cover={studio.cover}
								t={t.studio}
								onchange={(change) => studio.setCover(change)}
								onsticker={(kind) => studio.addSticker(kind, t.studio)}
								onpeel={() =>
									studio.removeSticker((studio.cover?.stickers.length ?? 0) - 1, t.studio)}
								ondone={() => (studio.decorating = false)}
							/>
						</div>
					{/if}
				</div>
			{:else if studio.page}
				<div class="flex min-h-0 flex-1 px-2.5 {screen.low ? 'pb-2.5' : ''}">
					<div
						class="flex min-w-0 flex-1 justify-center gap-2.5 {layout?.beside
							? ''
							: 'flex-col items-center'}"
						bind:clientWidth={middleWidth}
						bind:clientHeight={middleHeight}
					>
						{#if layout}
							<div
								class="flex shrink-0 flex-col items-center {screen.low || screen.narrow
									? ''
									: 'justify-center'}"
							>
								<div class="relative">
									<OpenPage
										bind:this={paper}
										{studio}
										size={layout.page}
										ondraw={(poke) => draw({ poke })}
									/>
									{#if taken}
										<div
											class="flash pointer-events-none absolute inset-0 bg-white"
											style:border-radius="{corner}px"
											aria-hidden="true"
										></div>
									{/if}
								</div>
								{#if layout.hint === 'page'}
									<div
										class="grid min-h-0 flex-1 place-items-center px-2"
										style:width="{layout.page.width}px"
									>
										<Hint
											words={hint}
											talking={studio.recording ? t.studio.hints.talking : undefined}
											large={screen.large}
										/>
									</div>
								{/if}
							</div>
							<Conversation
								{studio}
								t={t.studio}
								{layout}
								large={screen.large}
								{hint}
								onstop={stopTalking}
								ondraw={(voice) => draw({ voice })}
								onremove={removeOne}
								onwatch={() => watch(true)}
							/>
						{/if}
					</div>
				</div>
				{#if !screen.low}
					<div
						class="flex shrink-0 items-center px-2.5"
						style:height="{screen.tile + (screen.narrow ? 20 : 24)}px"
					>
						{@render strip()}
					</div>
				{/if}
			{/if}

			{#if taken}<div class="absolute inset-0 z-20" aria-hidden="true"></div>{/if}
			<div
				class="pointer-events-none absolute inset-x-0 top-16 z-30 grid justify-items-center px-5"
				role="status"
			>
				{#if notice}
					<p
						class="max-w-md rounded-3xl bg-white px-4 py-2 text-center font-display leading-tight font-semibold text-night shadow-xl"
						transition:fade={{ duration: 150 }}
					>
						{notice}
					</p>
				{/if}
			</div>
			<p class="sr-only" aria-live="polite">{studio.announcement}</p>
		</div>
	</div>
{/if}

<!-- The story's pages, and the red button for a new one at their end. -->
{#snippet strip()}
	<div class="flex min-w-0 flex-1 items-center gap-2">
		<div class="min-w-0 flex-1">
			<PageStrip
				pages={studio.pages}
				index={studio.index}
				tile={screen.tile}
				shape={studio.shape}
				cover={studio.cover}
				t={t.studio}
				movable={!studio.recording}
				onselect={(index) => studio.select(index)}
				onmove={(from, to) => studio.move(from, to)}
				onmoved={() => studio.moved()}
			/>
		</div>
		<button
			type="button"
			class="relative grid shrink-0 place-items-center rounded-full bg-coral text-white shadow-lg transition active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100 {screen.low
				? 'size-12'
				: 'size-14'}"
			aria-label={t.studio.newPage}
			disabled={studio.recording}
			onclick={() => studio.newPage()}
		>
			{#if onward}<Pulse class="ring-coral" />{/if}
			<Icon name="camera" class="size-7" />
			<span
				class="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-white text-night"
				aria-hidden="true"
			>
				<Icon name="plus" class="size-4" />
			</span>
		</button>
	</div>
{/snippet}

{#if drawing}
	<DrawMouth
		{studio}
		t={t.studio}
		from={() => paper?.where()}
		voice={drawing.voice}
		poke={drawing.poke}
		onclose={() => (drawing = undefined)}
	/>
{/if}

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
	{@const id = removingVoice}
	<ConfirmDialog
		title={t.studio.removeVoiceTitle}
		copy={t.studio.removeVoiceCopy}
		confirm={t.studio.removeVoiceConfirm}
		cancel={t.studio.keepVoice}
		onconfirm={() => studio.removeVoice(id)}
		onclose={() => (removingVoice = undefined)}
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
	/* A dark room with a soft glow from above, so the pictures are the brightest thing on screen. */
	.studio-room {
		background:
			radial-gradient(50rem 30rem at 50% -10%, rgb(107 92 255 / 0.28), transparent 70%),
			radial-gradient(30rem 20rem at 100% 100%, rgb(255 197 77 / 0.1), transparent 70%),
			var(--color-night);
	}
	/* The flash of a picture taken: white, fading at once. */
	.flash {
		animation: flash 0.35s ease-out forwards;
	}
	@keyframes flash {
		from {
			opacity: 0.75;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flash {
			display: none;
		}
	}
</style>
