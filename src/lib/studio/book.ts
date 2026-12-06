// The story read as a book: how it lies open, and how long it waits before turning a page by itself. The book
// itself is LeafThrough, a magazine whose paper bends and casts shadows, drawn with three.js, which loads only
// when a book opens (src/lib/app/Book.svelte). It always lies open as LeafThrough's spread does, its sheets
// turning over the spine, so the last page turned closes the book on its back cover; read one page at a time,
// the book is moved so the page on the right fills the space, and the one on the left, the back of the page
// before, is mostly off the screen.

import type { Size } from './geometry.ts';

export type Layout = 'spread' | 'single';

/**
 * Two pages in view only when they stand and the screen lies, like a picture book on a table. Pages that lie
 * side by side would be small on any screen, and a screen that stands has room for one page: then the page on
 * the right is in view, one at a time.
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
 * What a book's page shows: the front cover, which is the story's first page; one of the story's other pages,
 * by its place in the story; the paper inside the covers; the blank back of a page, read one at a time; or the
 * back cover, which makes itself (cover.ts).
 */
export type Sheet =
	| { kind: 'cover' }
	| { kind: 'page'; index: number }
	| { kind: 'endpaper' }
	| { kind: 'blank' }
	| { kind: 'back' };

/**
 * The book's pages in order, for a story of `count` pages. LeafThrough lays the front cover alone on the right,
 * then pairs the pages, 1 with 2, 3 with 4, and the book closes on its back cover only when that's the back of
 * the last sheet, which takes an even number of pages. Open on two pages, an endpaper goes inside the front
 * cover, the first page of the story facing it as in a picture book, and another inside the back cover when the
 * count needs one. One page at a time, every page of the story is on the right, on a sheet of its own whose back
 * is blank, and the back cover is the back of the last one: turning the last page closes the book.
 */
export function sheetsFor(count: number, layout: Layout): Sheet[] {
	if (count <= 0) return [];
	const inside: Sheet[] = Array.from({ length: count - 1 }, (_, at) => ({
		kind: 'page',
		index: at + 1
	}));
	if (layout === 'single') {
		if (count === 1) return [{ kind: 'cover' }, { kind: 'back' }];
		const sheets: Sheet[] = [{ kind: 'cover' }, { kind: 'endpaper' }];
		inside.forEach((page, at) =>
			sheets.push(page, at < inside.length - 1 ? { kind: 'blank' } : { kind: 'back' })
		);
		return sheets;
	}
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

/** How wide one page of the book is, in pixels, in `space`. */
export function pageWidth(space: Size, aspect: number, layout: Layout) {
	return Math.min(space.width / (layout === 'spread' ? 2 : 1), space.height / aspect);
}

/**
 * Where to put the book's element in `space`. LeafThrough frames a book open on two pages by the pages alone,
 * filling its element (with bleed, which spills turning pages past it), so two pages in view get the space as it
 * is. One page at a time, the element is made two pages wide at the size one page fills the space, and placed so
 * the page on the right is in its middle; the page on the left runs off the screen. The numbers are LeafThrough's
 * (framingFor), and the version is pinned (package.json).
 */
export function bookBox(space: Box, aspect: number, layout: Layout): Box {
	if (layout === 'spread') return space;
	const page = pageWidth(space, aspect, layout);
	const spine = space.x + (space.width - page) / 2;
	return {
		x: spine - page,
		y: space.y + (space.height - aspect * page) / 2,
		width: 2 * page,
		height: aspect * page
	};
}

/**
 * How far to move the book, in its pages' widths, so it's in the middle while it lies closed. On its front
 * cover it lies right of the spine, where the page in view is one at a time; on its back cover, left of it.
 */
export function closedShift(visible: number[], count: number, layout: Layout) {
	if (visible.length !== 1 || count < 2) return 0;
	const one = layout === 'single';
	if (visible[0] === 0) return one ? 0 : -0.5;
	if (visible[0] === count - 1) return one ? 1 : 0.5;
	return 0;
}
