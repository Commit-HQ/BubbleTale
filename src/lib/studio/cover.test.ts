import { expect, it } from 'vitest';
import { backPages, collage, coverColours, coverOf, hash, pictureBox } from './cover.ts';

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

it('shows the story’s own pages on the back cover, no more than fit', () => {
	const pages = Array.from({ length: 20 }, (_, at) => at);
	expect(backPages([0])).toEqual([0]);
	expect(backPages([0, 1, 2])).toEqual([1, 2]);
	const many = backPages(pages);
	expect(many).toHaveLength(9);
	expect(many[0]).toBe(1);
	expect(many.at(-1)).toBe(19);
	expect(new Set(many).size).toBe(9);
});

it('lays the back cover’s pictures in rows, inside its area, as large as they fit', () => {
	const area = { x: 100, y: 50, width: 800, height: 400 };
	for (const count of [1, 2, 3, 5, 9]) {
		const tiles = collage(count, area, 9 / 16);
		expect(tiles).toHaveLength(count);
		for (const tile of tiles) {
			expect(tile.x).toBeGreaterThanOrEqual(area.x - 0.001);
			expect(tile.y).toBeGreaterThanOrEqual(area.y - 0.001);
			expect(tile.x + tile.width).toBeLessThanOrEqual(area.x + area.width + 0.001);
			expect(tile.y + tile.height).toBeLessThanOrEqual(area.y + area.height + 0.001);
			expect(tile.height / tile.width).toBeCloseTo(9 / 16);
		}
	}
	expect(collage(0, area, 1)).toEqual([]);
	expect(hash('a')).toBe(hash('a'));
});
