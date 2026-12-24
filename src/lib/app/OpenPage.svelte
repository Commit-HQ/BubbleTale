<script lang="ts">
	import type { Point, Size } from '#lib/studio/geometry.ts';
	import { pictureOn } from '#lib/studio/cover.ts';
	import { mouthAt, toShare } from '#lib/studio/mouth.ts';
	import { wake } from '#lib/studio/sound.ts';
	import type { Studio } from '#lib/studio/studio.svelte.ts';
	import MouthLines from './MouthLines.svelte';
	import PagePicture from './PagePicture.svelte';
	import { corner } from './ui.ts';

	// The open page in the studio, as it is in the book, with a line over each mouth in its character's colour until it
	// talks. A tap on a mouth hears its character. Any other touch is what a child does first to give someone a mouth, so
	// it opens the page as large as the screen, close to where the finger was, to draw it there (DrawMouth.svelte).
	let {
		studio,
		size,
		ondraw
	}: {
		studio: Studio;
		size: Size;
		/** Called with where on the picture it was touched, in shares of it. */
		ondraw: (at: Point) => void;
	} = $props();

	const area = $derived(pictureOn(size, studio.onCover));
	const mouths = $derived((studio.page?.voices ?? []).map(({ mouth }) => mouth));

	let layer: HTMLDivElement;
	/** Where the page is on the screen, which it grows from as it opens. */
	export const where = () => layer.getBoundingClientRect();

	/** How far a finger goes before it isn't a tap, in pixels. */
	const slop = 10;
	/** The finger on the page, and where it came down. */
	let finger: { id: number; at: Point } | undefined;

	function point(event: PointerEvent): Point {
		const { left, top } = where();
		return { x: event.clientX - left, y: event.clientY - top };
	}

	function down(event: PointerEvent) {
		if (finger || studio.recording || !studio.picture || event.button > 0) return;
		layer.setPointerCapture(event.pointerId);
		wake();
		finger = { id: event.pointerId, at: point(event) };
	}

	/** A finger that goes over the page as if to draw opens it, too. */
	function move(event: PointerEvent) {
		if (finger?.id !== event.pointerId) return;
		const { at } = finger;
		const now = point(event);
		if (Math.hypot(now.x - at.x, now.y - at.y) < slop) return;
		finger = undefined;
		ondraw(toShare(at, area));
	}

	function up(event: PointerEvent) {
		if (finger?.id !== event.pointerId) return;
		const { at } = finger;
		finger = undefined;
		if (event.type === 'pointercancel') return;
		const found = mouthAt(at, mouths, area);
		if (found < 0) ondraw(toShare(at, area));
		else studio.hearVoice(found);
	}
</script>

<div
	class="relative bg-dusk shadow-2xl shadow-black/40"
	style:width="{size.width}px"
	style:height="{size.height}px"
	style:border-radius="{corner}px"
>
	<PagePicture {studio} box={size} round={corner} />
	<!-- A finger's click comes after it's lifted, and would press whatever is under it on the large page by then. -->
	<div
		bind:this={layer}
		class="absolute inset-0 cursor-pointer touch-none"
		role="presentation"
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		ontouchend={(event) => event.cancelable && event.preventDefault()}
	>
		<MouthLines {mouths} {area} hide={studio.talkingAt} />
	</div>
</div>
