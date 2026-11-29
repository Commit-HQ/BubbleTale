import { expect, it } from 'vitest';
import { atEnd, bookBox, layoutFor, silentPage, talkingSize, waitAfter } from './book.ts';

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
	expect(waitAfter(false)).toBe(silentPage);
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

it('gives two pages side by side the space as it is', () => {
	const space = { x: 10, y: 20, width: 1000, height: 600 };
	expect(bookBox(space, 1.4, 'spread')).toEqual(space);
	// So do flat pages, where there's no WebGL.
	expect(bookBox(space, 0.5625, 'single', true)).toEqual(space);
});

it('makes one page as large as the space allows, in its middle', () => {
	const aspect = 720 / 1280;
	const space = { x: 0, y: 80, width: 390, height: 600 };
	const box = bookBox(space, aspect, 'single');
	// The page is 1 wide in a frame 1.56 wide that starts 0.34 to its left.
	const scale = box.width / 1.56;
	expect(scale).toBeCloseTo(390);
	const pageLeft = box.x + 0.34 * scale;
	expect(pageLeft).toBeCloseTo(0);
	// It stands in the middle of the space from top to bottom.
	const k = aspect / 1.377;
	const pageTop = box.y + (1.2 * k - aspect / 2) * scale;
	expect(pageTop + (aspect * scale) / 2).toBeCloseTo(80 + 300);
	// A short space holds the page by its height instead.
	const short = bookBox({ x: 0, y: 0, width: 1000, height: 200 }, aspect, 'single');
	expect((short.width / 1.56) * aspect).toBeCloseTo(200);
});
