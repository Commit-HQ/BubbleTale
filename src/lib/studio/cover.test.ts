import { expect, it } from 'vitest';
import { backLayout, backPages, coverColours, coverOf, hash, mosaic, pictureBox } from './cover.ts';

it('keeps the cover a child chose, and gives a story without one a colour of its own', () => {
	expect(coverOf({ id: 'a', cover: { colour: 'green', pattern: 'stars' } })).toEqual({
		colour: 'green',
		pattern: 'stars'
	});
	const plain = coverOf({ id: 'story-from-before-covers' });
	expect(plain.pattern).toBe('plain');
	expect(coverColours).toContain(plain.colour);
	expect(coverOf({ id: 'story-from-before-covers' })).toEqual(plain);
	// Stories on the shelf aren't all one colour.
	const colours = new Set(Array.from({ length: 30 }, (_, at) => coverOf({ id: `s${at}` }).colour));
	expect(colours.size).toBeGreaterThan(3);
});

it('takes a cover it doesn’t know for one it does', () => {
	const odd = { id: 'a', cover: { colour: 'gold', pattern: 'stripes' } } as never;
	expect(coverOf(odd)).toEqual(coverOf({ id: 'a' }));
});

it('pastes the front cover’s picture in the story’s shape, off the hinge', () => {
	const box = pictureBox({ width: 1280, height: 720 });
	expect(box.width / box.height).toBeCloseTo(1280 / 720);
	expect(box.x).toBeGreaterThan(1280 - box.x - box.width);
	expect(box.y + box.height).toBeLessThan(720);
});

it('shows every page on the back cover, the cover too, and no more than fit', () => {
	expect(backPages([0])).toEqual([0]);
	expect(backPages([0, 1, 2])).toEqual([0, 1, 2]);
	const many = backPages(Array.from({ length: 45 }, (_, at) => at));
	expect(many).toHaveLength(30);
	expect(many[0]).toBe(0);
	expect(many.at(-1)).toBe(44);
	expect(new Set(many).size).toBe(30);
});

it('fills the back cover’s mosaic with every picture, without a gap or an overlap, near their shape', () => {
	const area = { x: 100, y: 50, width: 800, height: 450 };
	const aspect = 9 / 16;
	for (let count = 1; count <= 30; count++) {
		const tiles = mosaic(count, area, aspect, hash(`story${count}`));
		expect(tiles).toHaveLength(count);
		let covered = 0;
		for (const [at, tile] of tiles.entries()) {
			expect(tile.x).toBeGreaterThanOrEqual(area.x - 0.001);
			expect(tile.y).toBeGreaterThanOrEqual(area.y - 0.001);
			expect(tile.x + tile.width).toBeLessThanOrEqual(area.x + area.width + 0.001);
			expect(tile.y + tile.height).toBeLessThanOrEqual(area.y + area.height + 0.001);
			// No tile is more than two and a half times as wide or as tall as a picture.
			const shape = tile.height / tile.width / aspect;
			expect(Math.max(shape, 1 / shape)).toBeLessThanOrEqual(2.5 + 1e-9);
			covered += tile.width * tile.height;
			for (const other of tiles.slice(at + 1)) {
				const across =
					Math.min(tile.x + tile.width, other.x + other.width) - Math.max(tile.x, other.x);
				const down =
					Math.min(tile.y + tile.height, other.y + other.height) - Math.max(tile.y, other.y);
				expect(across <= 0.001 || down <= 0.001).toBe(true);
			}
		}
		expect(covered).toBeCloseTo(area.width * area.height, 0);
	}
	expect(mosaic(0, area, aspect, 1)).toEqual([]);
	// The same story's mosaic is the same every time, and another story's is cut a little differently.
	expect(mosaic(7, area, aspect, 1)).toEqual(mosaic(7, area, aspect, 1));
	expect(mosaic(7, area, aspect, 1)).not.toEqual(mosaic(7, area, aspect, 2));
	// The first picture is at the top left.
	const [first] = mosaic(7, area, aspect, 3);
	expect([first.x, first.y]).toEqual([area.x, area.y]);
});

it('lays the back cover’s mosaic on the board by the spine’s side, under its words', () => {
	const size = { width: 1280, height: 720 };
	for (const spine of ['left', 'right'] as const) {
		const { box, tiles } = backLayout(size, 5, 1, spine);
		expect(box.y + box.height).toBeLessThan(size.height * 0.85);
		for (const tile of tiles) {
			expect(tile.x).toBeGreaterThan(box.x);
			expect(tile.x + tile.width).toBeLessThan(box.x + box.width);
		}
	}
	// Further from the spine than from the other edge.
	const right = backLayout(size, 1, 1, 'right').box;
	expect(size.width - right.x - right.width).toBeGreaterThan(right.x);
	expect(hash('a')).toBe(hash('a'));
});
