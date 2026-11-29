// The story read as a book: how it lies open, and how long it waits before turning a page by itself. The book
// itself is LeafThrough, a magazine whose paper bends and casts shadows, drawn with three.js, which loads only
// when a book opens (src/lib/app/Book.svelte).

import type { Size } from './geometry.ts';

export type Layout = 'spread' | 'single';

/**
 * Two pages side by side only when they stand and the screen lies, like a picture book on a table. Pages that
 * lie side by side would be small on any screen, and a screen that stands has room for one page.
 */
export function layoutFor(page: Size, landscape: boolean): Layout {
	return page.height > page.width && landscape ? 'spread' : 'single';
}

/** How long a page stays after its voice ends, so the last word settles before the page turns, in milliseconds. */
export const afterVoice = 800;

/** How long a page without a voice stays, long enough to look at its picture, in milliseconds. */
export const silentPage = 3000;

/** How long the book waits before turning on from the pages in view: after their voices, or for a picture alone. */
export function waitAfter(voiced: boolean) {
	return voiced ? afterVoice : silentPage;
}

/**
 * What a book's sheet shows: the front cover, which is the story's first page; one of the story's other pages,
 * by its place in the story; the paper inside the covers; or the back cover, which makes itself (cover.ts).
 */
export type Sheet =
	{ kind: 'cover' } | { kind: 'page'; index: number } | { kind: 'endpaper' } | { kind: 'back' };

/**
 * The book's pages in order, for a story of `count` pages. One page at a time, it's the front cover, the
 * story's other pages, and the back cover. Open on two pages, LeafThrough lays the front cover alone on the
 * right, then pairs the pages, 1 with 2, 3 with 4, and the book closes on its back cover only when that's the
 * back of the last sheet, which takes an even number of pages. So an endpaper goes inside the front cover, the
 * first page of the story facing it as in a picture book, and another inside the back cover when the count
 * needs one.
 */
export function sheetsFor(count: number, layout: Layout): Sheet[] {
	if (count <= 0) return [];
	const inside: Sheet[] = Array.from({ length: count - 1 }, (_, at) => ({
		kind: 'page',
		index: at + 1
	}));
	if (layout === 'single') return [{ kind: 'cover' }, ...inside, { kind: 'back' }];
	const sheets: Sheet[] = [{ kind: 'cover' }, { kind: 'endpaper' }, ...inside];
	if (sheets.length % 2 === 0) sheets.push({ kind: 'endpaper' });
	sheets.push({ kind: 'back' });
	return sheets;
}

/** The story's page a sheet shows, by its place in the story, the front cover being the first. */
export function storyPage(sheet: Sheet | undefined) {
	if (sheet?.kind === 'cover') return 0;
	if (sheet?.kind === 'page') return sheet.index;
	return undefined;
}

/** The sheet that shows the story's page `index`, or the front cover's for a page the sheets don't have. */
export function sheetOf(sheets: Sheet[], index: number) {
	return Math.max(
		0,
		sheets.findIndex((sheet) => storyPage(sheet) === index)
	);
}

/** Whether the pages in view are the book's last ones, so there's nothing left to turn to. */
export function atEnd(visible: number[], count: number) {
	return count > 0 && visible.includes(count - 1);
}

/** The longest side a talking page is drawn at for the book: sharp on a tablet, light to draw every frame. */
export const talkingLong = 1024;

/** The size a talking page is drawn at, in the story's shape, no longer than `talkingLong`. */
export function talkingSize(story: Size): Size {
	const scale = Math.min(1, talkingLong / Math.max(story.width, story.height));
	return { width: Math.round(story.width * scale), height: Math.round(story.height * scale) };
}

export type Box = Size & { x: number; y: number };

/**
 * Where to put the book so its page fills `space`, as large as it fits. One page at a time, LeafThrough 0.1.8
 * frames more than the page: room on the left for the pages that have been read to roll up into, and above and
 * below, sized for a magazine's tall pages. A story's pages often lie, and on a phone the page came out a third
 * of the screen wide. So the book's element is made larger than the space by that much, and placed so the page
 * itself lands in the middle of the space; what's around it may run off the screen. Two pages side by side, and
 * the flat pages shown without WebGL (`flat`), are framed by the pages alone, so they get the space as it is. The
 * numbers are LeafThrough's (framingFor), and the version is pinned (package.json).
 */
export function bookBox(space: Box, aspect: number, layout: Layout, flat = false): Box {
	if (layout === 'spread' || flat) return space;
	const k = aspect / 1.377;
	// The page is 1 wide and `aspect` tall, at x 0 to 1 in a frame from x -0.34, 1.56 wide and 2.4k tall.
	const scale = Math.min(space.width, space.height / aspect);
	const width = 1.56 * scale;
	const height = 2.4 * k * scale;
	const left = space.x + (space.width - scale) / 2 - 0.34 * scale;
	const top = space.y + (space.height - aspect * scale) / 2 - (1.2 * k - aspect / 2) * scale;
	return { x: left, y: top, width, height };
}
