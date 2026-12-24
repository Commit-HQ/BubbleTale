<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { Messages } from '#lib/i18n/index.ts';
	import { pictureOn } from '#lib/studio/cover.ts';
	import { clamp, fit, type Point, type Rect } from '#lib/studio/geometry.ts';
	import { mouthFrom, mouthOver, toScreen, toShare, type Mouth } from '#lib/studio/mouth.ts';
	import { pop, wake } from '#lib/studio/sound.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import { onMount } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { fade, scale } from 'svelte/transition';
	import DrawIcon from './DrawIcon.svelte';
	import Loupe from './Loupe.svelte';
	import MouthLines from './MouthLines.svelte';
	import PagePicture from './PagePicture.svelte';
	import Pulse from './Pulse.svelte';
	import { corner, smallButton, voiceColour } from './ui.ts';
	import { asLaidOut, between, closeTo, filling, pinch, seenAs, type View } from './view.ts';

	// The open page as large as the screen, for one thing: a finger draws across a mouth, and it's a mouth, which bites
	// twice to show it. Another line draws it again, and the tick goes back to the studio with it. A line over the mouth
	// of someone who's already there draws that one again. A tap comes close to where it was, for a mouth that's small,
	// or shows the whole page again, and two fingers do as on any photo. The page grows from its place in the studio and
	// goes back to it, and the buttons are under it or beside it, never on it.
	let {
		studio,
		t,
		from,
		voice,
		poke,
		onclose
	}: {
		studio: Studio;
		t: Messages['app']['studio'];
		/** Where the page is in the studio, in the window. */
		from: () => DOMRect | undefined;
		/** The voice whose mouth is drawn, by its ID, where that's known. */
		voice?: string;
		/** Where the picture was touched to open this, in shares of it: the page comes close to it at once. */
		poke?: Point;
		/** Called once the page is back in its place. */
		onclose: () => void;
	} = $props();

	let dialog: HTMLDialogElement;
	/** What the fingers are on, over the whole screen between its notches, and its size, once the dialog is open. */
	let layer: HTMLDivElement;
	let width = $state(0);
	let height = $state(0);
	/** How large the device's text is: 1 as it comes. */
	let text = $state(1);
	let closing = $state(false);
	/** Whether the mouth drawn is kept, as the tick does. */
	let keeping = false;

	const upright = $derived(height >= width);
	/** What the buttons take, under the page on a screen that stands, or on either side of it on one that lies, in pixels
	 * as they are, however large the device's text is. */
	const band = $derived(clamp(Math.min(width, height) * 0.16, 88, 128));
	/** The rest, which the page fills close up. Whole, it's a little away from the screen's edges. */
	const port = $derived<Rect>(
		upright
			? { x: 0, y: 0, width, height: height - band }
			: { x: band, y: 0, width: width - band * 2, height }
	);
	const edge = 8;
	const free = $derived(
		upright
			? { width: port.width - edge * 2, height: port.height - edge }
			: { width: port.width, height: port.height - edge * 2 }
	);
	const box = $derived(fit(free, studio.shape ?? free));
	/** Where the picture is on the page. */
	const area = $derived(pictureOn(box, studio.onCover));

	/** The whole page, a little above the middle where there's room under it. */
	const whole = $derived<View>({
		scale: 1,
		x: port.x + (port.width - box.width) / 2,
		y: edge + (free.height - box.height) * 0.36
	});
	/** Close up it fills the screen, whichever way the two lie, and is at least two and a half times as large. */
	const nearness = $derived(Math.max(2.5, port.width / box.width, port.height / box.height));

	/** Where on the picture the page is close, after a tap there, and the view two fingers have given it. */
	// svelte-ignore state_referenced_locally: where it was touched to open is only the start.
	let near = $state.raw(poke);
	let pinched = $state.raw<View>();
	const closeUp = $derived(Boolean(near || pinched));
	const target = $derived(
		pinched ?? (near ? closeTo(toScreen(near, area), nearness, box, port) : whole)
	);
	const view = new Tween<View>(asLaidOut, {
		duration: prefersReducedMotion.current ? 0 : 260,
		easing: cubicInOut,
		interpolate: between
	});
	/** Where the picture is on the screen now. */
	const seen = $derived(seenAs(area, view.current));

	/** The page where it is in the studio, which it grows from and goes back to. */
	function inStudio(): View {
		const place = from();
		if (!place?.width) return whole;
		const { left, top } = layer.getBoundingClientRect();
		return { scale: place.width / box.width, x: place.x - left, y: place.y - top };
	}

	onMount(() => {
		dialog.showModal();
		text = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
		const measure = () => ({ clientWidth: width, clientHeight: height } = layer);
		const sizes = new ResizeObserver(measure);
		sizes.observe(layer);
		measure();
		void view.set(inStudio(), { duration: 0 });
		return () => sizes.disconnect();
	});
	$effect(() => {
		const to = target;
		// The page stays right under two fingers, and is on its way for a moment otherwise.
		if (!closing) void view.set(to, pinched && { duration: 0 });
	});
	// Turned round, the page is laid out anew, whole or close to where it was.
	$effect(() => {
		void upright;
		pinched = undefined;
		line = [];
		fingers.clear();
	});

	/** The line under the finger, as the points of the screen it went through, and the mouth it left. */
	let line = $state<Point[]>([]);
	let drawn = $state.raw<Mouth>();
	/** The voice whose mouth it is, by its ID, unless it's someone new. */
	// svelte-ignore state_referenced_locally: it's known from the start, or from what's drawn over.
	let owner = $state(voice);
	const voices = $derived(studio.page?.voices ?? []);
	/** Its place on the page, or the next one's. */
	const at = $derived.by(() => {
		const found = voices.findIndex(({ id }) => id === owner);
		return found < 0 ? voices.length : found;
	});
	const colour = $derived(voiceColour(at));
	const mouths = $derived.by(() => {
		const all = voices.map(({ mouth }) => mouth);
		if (drawn) all[at] = drawn;
		return all;
	});

	/** How long a mouth that was just drawn bites, in milliseconds, and when it was drawn, until it has. */
	const biting = 640;
	let bitten = $state<number>();
	const chewing = $derived(
		drawn && bitten !== undefined && !line.length ? { mouth: drawn, open: bite } : undefined
	);
	function bite() {
		const share = (performance.now() - (bitten ?? 0)) / biting;
		return share < 1 ? Math.abs(Math.sin(share * Math.PI * 2)) * 0.9 : 0;
	}
	$effect(() => {
		if (bitten === undefined) return;
		const timer = setTimeout(() => (bitten = undefined), biting + 40);
		return () => clearTimeout(timer);
	});

	/** The fingers on the screen, and where each is. */
	const fingers = new Map<number, Point>();
	/** When the first of them came down, by its event's clock, and whether the page was still on its way then. */
	let since = 0;
	let early = false;

	function point(event: PointerEvent): Point {
		const { left, top } = layer.getBoundingClientRect();
		return { x: event.clientX - left, y: event.clientY - top };
	}

	function down(event: PointerEvent) {
		if (closing || event.button > 0) return;
		// Two fingers that pinch come down together. A palm that comes down while a finger draws isn't one of them, nor is a
		// thumb that has only rested there, as one that holds a phone does.
		if (line.length && event.timeStamp - since > 300) {
			if (line.length > 1) return;
			fingers.clear();
		}
		layer.setPointerCapture(event.pointerId);
		wake();
		fingers.set(event.pointerId, point(event));
		if (fingers.size === 1) {
			line = [point(event)];
			since = event.timeStamp;
			early = view.current !== view.target;
		} else line = [];
	}

	function move(event: PointerEvent) {
		const before = fingers.get(event.pointerId);
		if (!before) return;
		const now = point(event);
		fingers.set(event.pointerId, now);
		if (line.length) {
			// A finger that hasn't gone anywhere yet may be tapping.
			const [start] = line;
			if (line.length > 1 || Math.hypot(now.x - start.x, now.y - start.y) > 10) line.push(now);
		} else if (fingers.size === 2) {
			const other = [...fingers].find(([id]) => id !== event.pointerId)![1];
			const next = pinch(view.current, [before, other], [now, other], 1, 6);
			pinched = next.scale > 1.001 ? filling(next, box, port) : undefined;
			if (!pinched) near = undefined;
		}
	}

	function up(event: PointerEvent) {
		if (!fingers.delete(event.pointerId)) return;
		const done = line;
		line = [];
		if (event.type === 'pointerup' && done.length) finish(done);
	}

	/** Makes a mouth of the line a finger drew. From here, a shorter one than this isn't a mouth, or is one that's too
	 * small to draw from so far. */
	const least = $derived(closeUp ? 12 : 28);
	function finish(done: Point[]) {
		const made = mouthFrom(done, seen, least);
		if (made) {
			if (!drawn && !owner) owner = voices[mouthOver(made, mouths, seen)]?.id;
			drawn = made;
			bitten = performance.now();
			pop();
		} else if (!closeUp) {
			// The rest of a double tap finds the page on its way already.
			if (!early) near = toShare(done[0], seen);
		} else if (done.length === 1 && !early) near = pinched = undefined;
	}

	/** Goes back to the studio, with the mouth drawn or without it. */
	async function leave(keep: boolean) {
		if (closing) return;
		keeping = keep;
		closing = true;
		await view.set(inStudio());
		// It may be gone by now, with the whole studio.
		dialog?.close();
	}

	/** The page is back, or the browser has closed the dialog itself. The voice then says what it did, with its mouth. */
	function closed() {
		if (keeping && drawn) studio.placeMouth(at, drawn, t);
		onclose();
	}

	/** What the whole page leaves under it, above the buttons, or beside it: with enough of it, what to do is said there,
	 * larger. */
	const spare = $derived.by(() => {
		if (closeUp) return 0;
		return upright ? port.height - whole.y - box.height : width - whole.x - box.width;
	});
	const roomy = $derived(spare > 100 + 70 * text);
</script>

<!-- Clear, so the page is seen to grow out of the studio, which goes dark behind it. With `autofocus` Safari gives the
focus to the dialog itself: it would draw a ring round the first button, the way back, just when a child should look at
the page. Other browsers draw one there only for a keyboard. -->
<dialog
	bind:this={dialog}
	class="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none studio overflow-hidden bg-transparent text-white outline-none backdrop:bg-transparent"
	aria-label={t.drawMouth}
	autofocus
	oncancel={(event) => {
		event.preventDefault();
		void leave(false);
	}}
	onclose={closed}
>
	<div
		class="absolute inset-0 bg-night transition-opacity duration-200 {closing ? 'opacity-0' : ''}"
		in:fade={{ duration: 160 }}
	></div>
	<div class="relative size-full">
		<PagePicture {studio} {box} view={view.current} round={corner} {chewing} />
		<div
			bind:this={layer}
			class="absolute inset-0 cursor-crosshair touch-none"
			role="presentation"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
		>
			{#if !closing}
				<MouthLines
					{mouths}
					area={seen}
					hide={line.length > 1 || bitten !== undefined ? at : undefined}
					drawing={line.length > 1 ? { from: line[0], to: line.at(-1)!, colour } : undefined}
				/>
			{/if}
			{#if studio.picture && line.length > 1 && view.current.scale < 1.5 && Math.min(box.width, box.height) < 520}
				<Loupe picture={studio.picture} area={seen} from={line[0]} at={line.at(-1)!} {colour} />
			{/if}
		</div>

		{#if closeUp && !closing}
			<!-- Close up, the page goes under the buttons' own place, and not under the buttons. -->
			{#each upright ? ['inset-x-0 bottom-0'] : ['inset-y-0 left-0', 'inset-y-0 right-0'] as side (side)}
				<div
					class="pointer-events-none absolute bg-night {side}"
					style:width={upright ? undefined : `${band}px`}
					style:height={upright ? `${band}px` : undefined}
					in:fade|global={{ duration: 160 }}
					out:fade={{ duration: 200 }}
				></div>
			{/each}
		{/if}

		{#if !closing}
			<div
				class="absolute grid place-items-center {upright
					? 'bottom-0 left-[16px]'
					: 'top-[12px] left-0'}"
				style:width={upright ? undefined : `${band}px`}
				style:height={upright ? `${band}px` : undefined}
				in:fade|global={{ duration: 160, delay: 160 }}
			>
				<button
					type="button"
					class="{smallButton} size-[48px]!"
					aria-label={t.watchBack}
					onclick={() => leave(false)}
				>
					<Icon name="arrowLeft" class="size-6" />
				</button>
			</div>
			<div
				class="pointer-events-none absolute grid place-items-center {upright
					? 'inset-x-0'
					: 'inset-y-0 right-0'}"
				style:bottom={upright ? `${roomy ? band : 0}px` : undefined}
				style:height={upright ? `${roomy ? spare : band}px` : undefined}
				style:width={upright ? undefined : `${roomy ? spare : band}px`}
			>
				{#if drawn && !line.length}
					<button
						type="button"
						class="pointer-events-auto relative grid size-[72px] place-items-center rounded-full bg-mint text-night shadow-xl transition active:scale-90 motion-reduce:active:scale-100"
						aria-label={t.drawDone}
						onclick={() => leave(true)}
						in:scale={{ duration: prefersReducedMotion.current ? 0 : 260, start: 0.4 }}
					>
						<Pulse class="ring-mint" />
						<Icon name="check" class="size-[40px]" />
					</button>
				{:else if !drawn && !line.length}
					<div
						class="flex items-center gap-[12px] font-display leading-tight font-semibold {roomy
							? 'max-w-72 flex-col text-center text-xl text-balance'
							: upright
								? 'pr-[16px] pl-[96px] text-left text-[min(1.125rem,6vw)]'
								: 'flex-col px-1 text-center text-sm'}"
						in:fade|global={{ duration: 200, delay: 200 }}
					>
						<DrawIcon {colour} class="shrink-0 {roomy ? 'size-[96px]' : 'size-[56px]'}" />
						<p>{t.drawHint}</p>
						{#if roomy}
							<p class="font-sans text-sm font-normal text-white/70">{t.drawCloser}</p>
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</dialog>
