import { expect, it } from 'vitest';
import type { Point } from '#lib/studio/geometry.ts';
import { asLaidOut, between, closer, closeTo, filling, pinch, seenAs } from './view.ts';

const page = { width: 400, height: 200 };

it('finds a part of a page on the screen', () => {
	const part = { x: 100, y: 50, width: 40, height: 20 };
	expect(seenAs(part, asLaidOut)).toEqual(part);
	expect(seenAs(part, { x: 10, y: -20, scale: 2 })).toEqual({
		x: 210,
		y: 80,
		width: 80,
		height: 40
	});
});

it('comes closer round a point, which stays under the fingers', () => {
	const view = { x: 20, y: 30, scale: 1.5 };
	const near = closer(view, 2, { x: 120, y: 90 });
	expect(near.scale).toBe(3);
	// The same place on the page is under the point as before.
	expect((120 - near.x) / near.scale).toBeCloseTo((120 - view.x) / view.scale);
	expect((90 - near.y) / near.scale).toBeCloseTo((90 - view.y) / view.scale);
});

it('goes along with two fingers, as much closer as they go apart', () => {
	const view = { x: 20, y: 30, scale: 1.5 };
	const before: [Point, Point] = [
		{ x: 100, y: 100 },
		{ x: 200, y: 100 }
	];
	const now: [Point, Point] = [
		{ x: 60, y: 140 },
		{ x: 260, y: 140 }
	];
	const near = pinch(view, before, now, 1, 6);
	expect(near.scale).toBe(3);
	// What was between the fingers still is.
	expect((160 - near.x) / near.scale).toBeCloseTo((150 - view.x) / view.scale);
	expect((140 - near.y) / near.scale).toBeCloseTo((100 - view.y) / view.scale);
	// However far they go, or how near each other, the page is from one to six times as large.
	expect(pinch(view, now, before, 1, 6).scale).toBe(1);
	expect(pinch({ ...view, scale: 5 }, before, now, 1, 6).scale).toBe(6);
});

it('goes from one view to another round the one point that stays where it is', () => {
	const from = { x: 100, y: 100, scale: 1 };
	const to = { x: 0, y: 40, scale: 3 };
	const way = between(from, to);
	expect(way(0)).toEqual(from);
	expect(way(1).scale).toBeCloseTo(3);
	expect(way(1).x).toBeCloseTo(0);
	expect(way(1).y).toBeCloseTo(40);
	// Growing threefold, a page is as much larger in the first half of the way as in the second.
	expect(way(0.5).scale).toBeCloseTo(Math.sqrt(3));
	// x = 150 and y = 130 are the same place on the page at both ends, and all the way between them.
	for (const share of [0, 0.3, 0.5, 0.8, 1]) {
		const { x, y, scale } = way(share);
		expect((150 - x) / scale).toBeCloseTo(50);
		expect((130 - y) / scale).toBeCloseTo(30);
	}
	// Views as large as each other are gone between evenly.
	expect(between(from, { x: 0, y: 0, scale: 1 })(0.5)).toEqual({ x: 50, y: 50, scale: 1 });
});

it('fills the room with a page that’s larger, and puts a smaller one in its middle', () => {
	const room = { x: 10, y: 20, width: 600, height: 500 };
	expect(filling({ x: 90, y: -900, scale: 3 }, page, room)).toEqual({ x: 10, y: -80, scale: 3 });
	expect(filling({ x: -300, y: 0, scale: 1 }, page, room)).toEqual({ x: 110, y: 170, scale: 1 });
});

it('comes close to a place on a page, as far as the page’s edges let it', () => {
	const room = { x: 0, y: 0, width: 400, height: 300 };
	const middle = closeTo({ x: 200, y: 100 }, 3, page, room);
	expect(middle).toEqual({ x: -400, y: -150, scale: 3 });
	// A place in the page's corner is in the room's corner.
	expect(closeTo({ x: 0, y: 0 }, 3, page, room)).toEqual({ x: 0, y: 0, scale: 3 });
	expect(closeTo({ x: 400, y: 200 }, 3, page, room)).toEqual({ x: -800, y: -300, scale: 3 });
});
