import { expect, it } from 'vitest';
import {
	atEnd,
	bookBox,
	layoutFor,
	sheetOf,
	sheetsFor,
	closedShift,
	storyPage,
	talkingSize,
	waitAfter,
	type Sheet
} from './book.ts';
import { silentPage } from './timeline.ts';

/** A book's sheets in short: C the front cover, E an endpaper, B the back cover, and the story's pages by number. */
const short = (sheets: Sheet[]) =>
	sheets
		.map((sheet) =>
			sheet.kind === 'page'
				? String(sheet.index)
				: { cover: 'C', endpaper: 'E', blank: '_', back: 'B' }[sheet.kind]
		)
		.join(' ');

it('reads one page at a time, each on the right with a blank back, the last one closing the book', () => {
	expect(short(sheetsFor(1, 'single'))).toBe('C B');
	expect(short(sheetsFor(2, 'single'))).toBe('C E 1 B');
	expect(short(sheetsFor(4, 'single'))).toBe('C E 1 _ 2 _ 3 B');
	expect(sheetsFor(0, 'single')).toEqual([]);
	// Every story page is on the right, and the back cover is the back of the last sheet.
	for (let count = 1; count < 12; count++) {
		const sheets = sheetsFor(count, 'single');
		expect(sheets.length % 2).toBe(0);
		sheets.forEach((sheet, at) => sheet.kind === 'page' && expect(at % 2).toBe(0));
	}
});

it('lines the covers with endpapers on two pages, and closes on the back cover', () => {
	expect(short(sheetsFor(1, 'spread'))).toBe('C E E B');
	expect(short(sheetsFor(2, 'spread'))).toBe('C E 1 B');
	expect(short(sheetsFor(3, 'spread'))).toBe('C E 1 2 E B');
	expect(short(sheetsFor(4, 'spread'))).toBe('C E 1 2 3 B');
	// The back cover is the back of the last sheet, which takes an even number of pages.
	for (let count = 1; count < 12; count++) expect(sheetsFor(count, 'spread').length % 2).toBe(0);
});

it('finds the sheet a story’s page is on, however the book lies open', () => {
	const single = sheetsFor(4, 'single');
	const spread = sheetsFor(4, 'spread');
	expect(single.map(storyPage)).toEqual([0, undefined, 1, undefined, 2, undefined, 3, undefined]);
	expect(sheetOf(single, 2)).toBe(4);
	expect(sheetOf(spread, 2)).toBe(3);
	expect(sheetOf(spread, 0)).toBe(0);
	expect(sheetOf(spread, 9)).toBe(0);
});

it('lies open on two pages only when they stand and the screen lies', () => {
	const standing = { width: 720, height: 1280 };
	const lying = { width: 1280, height: 720 };
	expect(layoutFor(standing, true)).toBe('spread');
	expect(layoutFor(standing, false)).toBe('single');
	expect(layoutFor(lying, true)).toBe('single');
	expect(layoutFor(lying, false)).toBe('single');
	expect(layoutFor({ width: 960, height: 960 }, true)).toBe('single');
});

it('waits longer on a page that has nothing to hear', () => {
	expect(waitAfter(false)).toBe(silentPage * 1000);
	expect(waitAfter(true)).toBeLessThan(waitAfter(false));
});

it('knows when the last page is in view', () => {
	expect(atEnd([0], 3)).toBe(false);
	expect(atEnd([1, 2], 3)).toBe(true);
	expect(atEnd([2], 3)).toBe(true);
	expect(atEnd([], 0)).toBe(false);
});

it('draws a talking page no longer than it needs, in the story’s shape', () => {
	expect(talkingSize({ width: 1920, height: 1088 })).toEqual({ width: 1024, height: 580 });
	expect(talkingSize({ width: 720, height: 1280 })).toEqual({ width: 576, height: 1024 });
	expect(talkingSize({ width: 960, height: 720 })).toEqual({ width: 960, height: 720 });
});

it('gives two pages in view the space as it is', () => {
	const space = { x: 10, y: 20, width: 1000, height: 600 };
	expect(bookBox(space, 1.4, 'spread')).toEqual(space);
});

it('puts one page at a time in the middle of the space, as large as it fits, the page before off to the left', () => {
	const aspect = 720 / 1280;
	const space = { x: 0, y: 80, width: 390, height: 600 };
	const box = bookBox(space, aspect, 'single');
	// Two pages wide, the right one filling the space's width.
	expect(box.width).toBeCloseTo(780);
	expect(box.x + box.width / 2).toBeCloseTo(0);
	expect(box.y + box.height / 2).toBeCloseTo(80 + 300);
	// A short space holds the page by its height instead, in the middle.
	const short = bookBox({ x: 0, y: 0, width: 1000, height: 200 }, aspect, 'single');
	expect(short.height).toBeCloseTo(200);
	expect(short.x + short.width / 2 + short.width / 4).toBeCloseTo(500);
});

it('moves a closed book to the middle', () => {
	// One page at a time, the front cover is already where the page is, and the back cover lies a page left.
	expect(closedShift([0], 8, 'single')).toBe(0);
	expect(closedShift([7], 8, 'single')).toBe(1);
	expect(closedShift([3, 4], 8, 'single')).toBe(0);
	// On two pages, either cover lies half a page off the middle.
	expect(closedShift([0], 6, 'spread')).toBe(-0.5);
	expect(closedShift([5], 6, 'spread')).toBe(0.5);
});
