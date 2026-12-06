<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Book from '#lib/app/Book.svelte';
	import ConfirmDialog from '#lib/app/ConfirmDialog.svelte';
	import Conversation from '#lib/app/Conversation.svelte';
	import CoverChoices from '#lib/app/CoverChoices.svelte';
	import GateDialog from '#lib/app/GateDialog.svelte';
	import PageStrip from '#lib/app/PageStrip.svelte';
	import ShutterButton from '#lib/app/ShutterButton.svelte';
	import Stage from '#lib/app/Stage.svelte';
	import VideoDialog from '#lib/app/VideoDialog.svelte';
	import { pillButton, roundButton, smallButton, voiceColours } from '#lib/app/ui.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate, messages } from '#lib/i18n/index.ts';
	import { appPath } from '#lib/paths.ts';
	import type { Mouth, Point } from '#lib/studio/mouth.ts';
	import { wake } from '#lib/studio/sound.ts';
	import { isTold, type Story } from '#lib/studio/stories.ts';
	import { Studio, shutterRest } from '#lib/studio/studio.svelte.ts';
	import { onMount, untrack } from 'svelte';
	import type { PageProps } from './$types';

	// The studio, where a story is made page by page. The open page is beside its conversation, who says what on
	// it: a row for each character, in the order they talk, whose round button, dragged onto the character's mouth,
	// makes the picture talk there, and held, records what it says; the row also hears or deletes the voice. Up to
	// four characters talk on a page, and a voice with no mouth is a narrator's. A tablet held landscape has the
	// conversation down the side, a phone held upright under the page. The camera comes second: a new page is the
	// button at the top or the strip's last tile, and while the camera shows, the big red button takes the picture
	// where the conversation was. Watching shows the page alone, as the book will, with its characters talking. The
	// first page is the book's front cover, told with the story's name and decorated with a colour, a pattern, a
	// shape for its picture, and stickers. A tap that does nothing says, under the picture, what to do instead. The
	// story in the address opens at its last page; without one, the first picture starts a new story, which the
	// address then names, so going back to it or reloading returns to it. `read` in the address opens the book.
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
	/** A character's button being carried to a mouth, and where its mouth would go if it were let go now. */
	let carrying = $state<{ at: number; where: Point }>();
	let landing = $state<Mouth>();
	/** A few words under the picture for a moment, after a tap that does nothing. */
	let notice = $state('');
	let noticeTimer: ReturnType<typeof setTimeout> | undefined;
	/** Whether the open page is watched alone, filling the screen. */
	let watching = $state(false);

	const live = $derived(studio.view === 'camera');
	const told = $derived(studio.pages.filter(({ page }) => isTold(page)).length);
	/** Whether the open page has something told on it. */
	const pageTold = $derived(Boolean(studio.page && isTold(studio.page)));
	const voices = $derived(studio.page?.voices ?? []);
	/** The chosen character, unless a new one is. */
	const chosen = $derived(studio.voiceAt < voices.length ? studio.voiceAt : -1);
	const hint = $derived(
		live
			? studio.retaking
				? studio.index
					? t.studio.hints.retake
					: t.studio.hints.retakeCover
				: studio.pages.length
					? ''
					: t.studio.hints.first
			: carrying
				? t.studio.hints.dragging
				: studio.recording
					? t.studio.hints.talking
					: voices.some((voice) => voice.mouth && !voice.sound)
						? t.studio.hints.placed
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

	function say(words: string) {
		notice = words;
		clearTimeout(noticeTimer);
		noticeTimer = setTimeout(() => (notice = ''), 2600);
	}

	/** A character's button let go over the picture: its mouth goes where the stage showed. */
	function place(at: number) {
		if (landing && !studio.placeMouth(at, landing, t.studio)) say(t.studio.notices.full);
	}

	function talk(at: number) {
		if (!studio.talkAs(at)) say(t.studio.notices.full);
	}

	async function stopTalking() {
		if ((await studio.stopTalking(t.studio)) === 'short') say(t.studio.notices.short);
	}

	/** A tap on a character's button plays what they said, or says how to make them talk. */
	function tap(at: number) {
		const voice = voices[at];
		if (!voice) return say(t.studio.notices.drag);
		studio.chooseVoice(at);
		if (!voice.sound) say(t.studio.notices.hold);
	}

	/** A row's play button: that character alone, or silence if it's the one heard. */
	function hearOne(at: number) {
		if (studio.speakingAt === at) studio.stopHearing();
		else studio.chooseVoice(at);
	}

	/** A row's bin: the character goes, after a question. */
	function removeOne(at: number) {
		studio.stopHearing();
		studio.voiceAt = at;
		removingVoice = true;
	}

	/** The page alone, filling the screen, its characters talking; or back to making it. */
	function watch(on: boolean) {
		watching = on;
		// A button carried to a mouth is let go: the page it was carried over is gone.
		carrying = undefined;
		studio.stopHearing();
		if (!on) return;
		wake();
		studio.decorating = false;
		if (pageTold) void studio.hear();
	}

	/** A tap on the page watched hears it again, or stops it. */
	function replay() {
		if (studio.speaking) studio.stopHearing();
		else if (pageTold) void studio.hear();
	}

	/** The page before or after, watched, and heard. */
	async function turn(by: -1 | 1) {
		const to = studio.index + by;
		if (!studio.pages[to]) return;
		await studio.select(to);
		// From its start: a quicker turn may have started the page already, and `hear` alone would stop it.
		studio.stopHearing();
		if (pageTold) void studio.hear();
	}

	/** The camera, for a new page after the open one. */
	function newPage() {
		watching = false;
		studio.newPage();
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
		if (reading || saving || asking || removing || removingVoice) return;
		if (watching) {
			if (event.key === 'Escape') watch(false);
			else if (event.key === ' ' && !(event.target as Element).closest?.('button')) replay();
			else if (event.key === 'ArrowLeft') void turn(-1);
			else if (event.key === 'ArrowRight') void turn(1);
			return;
		}
		if (!live || (event.key !== ' ' && event.key !== 'Enter')) return;
		if ((event.target as Element).closest?.('button, a, input, select, textarea')) return;
		event.preventDefault();
		studio.snap(t.studio);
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

{#if watching && studio.page && !live}
	<!-- The page alone, as the book will show it: no lines, handles, or buttons over it. A dot for each character
	lights up while it talks; a tap on the picture hears the page again. -->
	<div class="watch fixed inset-0 grid studio grid-rows-[minmax(0,1fr)_auto] bg-black text-white">
		<div class="relative min-h-0 p-2" role="presentation" onclick={replay}>
			<Stage {studio} t={t.studio} clean />
		</div>
		<div class="flex min-h-16 items-center justify-center gap-3 pb-2" aria-hidden="true">
			{#each voices as voice, at (voice.id)}
				<span
					class="grid size-10 place-items-center rounded-full text-night transition duration-200 {studio.speakingAt ===
					at
						? 'scale-125'
						: 'opacity-35'}"
					style:background-color={voiceColours[at % voiceColours.length]}
				>
					<Icon name={voice.mouth ? 'smile' : 'bookOpen'} class="size-5" />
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
	<div class="studio-room fixed inset-0 grid studio text-white" class:live>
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
				{:else if !live}
					<button
						type="button"
						class={pillButton}
						aria-label={t.studio.newPage}
						disabled={studio.recording}
						onclick={newPage}
					>
						<span class="relative">
							<Icon name="camera" class="size-5" />
							<Icon
								name="plus"
								class="absolute -right-1.5 -bottom-1.5 size-3.5 rounded-full bg-coral text-white"
							/>
						</span>
						<span class="max-sm:hidden">{t.studio.newPageShort}</span>
					</button>
				{/if}
				<button
					type="button"
					class="{pillButton} max-sm:px-3"
					aria-label={t.studio.save}
					disabled={!studio.pages.length || studio.recording}
					onclick={save}
				>
					<Icon name="clapperboard" class="size-5" />
					<span class="max-lg:hidden">{t.studio.save}</span>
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

		<div
			class="view relative grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-2 p-3 pb-1"
		>
			<Stage
				{studio}
				t={t.studio}
				{carrying}
				bind:landing
				onnotice={() => say(t.studio.notices.picture)}
			/>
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
				{:else if !live && studio.page}
					<!-- What's done to the page itself, by the page; what's done to its voices is in the conversation. -->
					<div class="flex items-center gap-2" role="group" aria-label={t.studio.pageTools}>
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
					</div>
				{:else if live && hint && studio.stream}
					<p class="max-w-md text-center font-display text-lg font-semibold">{hint}</p>
				{/if}
			</div>
			{#if notice}
				<p
					class="pointer-events-none absolute bottom-16 left-1/2 z-40 max-w-[90%] -translate-x-1/2 rounded-full bg-white px-4 py-2 text-center font-display font-semibold text-night shadow-xl"
					role="status"
				>
					{notice}
				</p>
			{/if}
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
				onnew={newPage}
				onmove={(from, to) => studio.move(from, to)}
				onmoved={() => studio.moved()}
			/>
		</div>

		<div class="talk grid min-h-0 gap-2 p-3">
			{#if live}
				<div class="flex items-center justify-center gap-6 landscape:flex-col">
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
						onclick={() => studio.snap(t.studio)}
					/>
				</div>
			{:else if studio.page}
				<Conversation
					{voices}
					{chosen}
					speaking={studio.speakingAt}
					playing={studio.speaking}
					recording={studio.recording}
					room={studio.roomForVoice}
					told={pageTold}
					{hint}
					loudness={() => studio.loudness()}
					t={t.studio}
					oncarry={(at, where) => (carrying = where && { at, where })}
					ondrop={place}
					ontalk={talk}
					onstop={stopTalking}
					ontap={tap}
					onhear={hearOne}
					onremove={removeOne}
					onhearall={() => studio.hear()}
					onwatch={() => watch(true)}
				/>
			{/if}
			{#if studio.voiceProblem}
				<p class="text-center text-sm text-white/80" role="alert">
					{t.studio.voiceProblems[studio.voiceProblem]}
				</p>
			{/if}
		</div>

		<p class="sr-only" aria-live="polite">{studio.announcement}</p>
	</div>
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
	   rounded corners and notches stay clear (viewport-fit=cover in app.html). Held upright, the conversation is
	   under the page, scrolling if a page has more characters than fit; lying down, it's down the side. While the
	   camera shows, the big red button takes its place, in a narrower column. */
	.studio-room {
		background:
			radial-gradient(50rem 30rem at 50% -10%, rgb(107 92 255 / 0.28), transparent 70%),
			radial-gradient(30rem 20rem at 100% 100%, rgb(255 197 77 / 0.1), transparent 70%),
			var(--color-night);
		grid-template-areas: 'top' 'view' 'talk' 'strip';
		grid-template-rows: auto minmax(0, 1fr) auto auto;
		grid-template-columns: minmax(0, 1fr);
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom)
			env(safe-area-inset-left);
	}
	@media (orientation: portrait) {
		.talk {
			max-height: 42dvh;
		}
	}
	@media (orientation: landscape) {
		.studio-room {
			grid-template-areas: 'top top' 'view talk' 'strip talk';
			grid-template-columns: minmax(0, 1fr) minmax(18rem, 36%);
			grid-template-rows: auto minmax(0, 1fr) auto;
		}
		.studio-room.live {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.talk {
			padding-left: 0;
		}
	}
	.watch {
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom)
			env(safe-area-inset-left);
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
	.talk {
		grid-area: talk;
	}
</style>
