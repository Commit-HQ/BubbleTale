import { expect, it } from 'vitest';
import {
	backLayout,
	backPages,
	coverColours,
	coverOf,
	hash,
	mosaic,
	mosaicBox,
	pictureBox,
	pictureOn
} from './cover.ts';
import {
	addSticker,
	mostStickers,
	moveSticker,
	stickerAt,
	stickerSize,
	stickerSpots,
	type Sticker
} from './stickers.ts';

it('keeps the cover a child chose, and gives a story without one a colour of its own', () => {
	expect(coverOf({ id: 'a', cover: { colour: 'green', pattern: 'stars' } })).toEqual({
		colour: 'green',
		pattern: 'stars',
		frame: 'rect',
		stickers: []
	});
	const chosen = {
		colour: 'gold',
		pattern: 'dinos',
		frame: 'heart',
		stickers: [{ kind: 'crown', x: 0.5, y: 0.2, turn: -0.2 }]
	} as const;
	expect(coverOf({ id: 'a', cover: { ...chosen, stickers: [...chosen.stickers] } })).toEqual(
		chosen
	);
	const plain = coverOf({ id: 'story-from-before-covers' });
	expect(plain.pattern).toBe('plain');
	expect(plain.frame).toBe('rect');
	expect(coverColours).toContain(plain.colour);
	expect(coverOf({ id: 'story-from-before-covers' })).toEqual(plain);
	// Stories on the shelf aren't all one colour.
	const colours = new Set(Array.from({ length: 30 }, (_, at) => coverOf({ id: `s${at}` }).colour));
	expect(colours.size).toBeGreaterThan(3);
});

it('keeps the colour an undecorated story always had, now that there are more to choose', () => {
	const first = ['red', 'blue', 'green', 'yellow', 'purple', 'pink'];
	for (let at = 0; at < 40; at++) {
		const id = `story${at}`;
		expect(coverOf({ id }).colour).toBe(first[hash(id) % first.length]);
	}
});

it('takes a cover it doesn’t know for one it does', () => {
	const odd = {
		id: 'a',
		cover: { colour: 'plaid', pattern: 'zigzags', frame: 'hexagon', stickers: 'many' }
	} as never;
	expect(coverOf(odd)).toEqual(coverOf({ id: 'a' }));
	// A sticker it doesn't know is left out, and one off the cover is put back on it.
	const stickers = [
		{ kind: 'sun', x: 1.4, y: -1, turn: 9 },
		{ kind: 'unicorn', x: 0.5, y: 0.5, turn: 0 },
		{ kind: 'moon', x: 'left' }
	];
	expect(coverOf({ id: 'a', cover: { stickers } } as never).stickers).toEqual([
		{ kind: 'sun', x: 1, y: 0, turn: Math.PI },
		{ kind: 'moon', x: 0.5, y: 0.5, turn: 0 }
	]);
	const many = Array.from({ length: 12 }, (_, at) => ({
		kind: 'star',
		x: at / 12,
		y: 0.5,
		turn: 0
	}));
	const kept = coverOf({ id: 'a', cover: { stickers: many } } as never).stickers;
	expect(kept).toHaveLength(mostStickers);
	expect(kept.at(-1)?.x).toBe(11 / 12);
});

it('sticks a sticker by the picture’s edge, where there isn’t one yet', () => {
	let stickers: Sticker[] = [];
	for (let at = 0; at < stickerSpots.length; at++) {
		stickers = addSticker(stickers, 'heart', 0.1);
		const { x, y } = stickers[at];
		expect({ x, y }).toEqual(stickerSpots[at]);
	}
	expect(new Set(stickers.map(({ x, y }) => `${x} ${y}`)).size).toBe(stickerSpots.length);
	// Moved away, a sticker leaves its spot for the next one.
	stickers = moveSticker(addSticker([], 'sun', 0), 0, { x: 0.5, y: 0.5 });
	expect(addSticker(stickers, 'moon', 0)[1]).toMatchObject(stickerSpots[0]);
	// A full cover lets the first sticker go for the new one.
	const full = Array.from({ length: mostStickers }, (_, at) =>
		addSticker([], 'star', at / 10)
	).flat();
	const more = addSticker(full, 'balloon', 0);
	expect(more).toHaveLength(mostStickers);
	expect(more[0]).toBe(full[1]);
	expect(more.at(-1)?.kind).toBe('balloon');
});

it('finds the sticker under a finger, the top one first, and moves it on top, staying on the cover', () => {
	const size = { width: 1000, height: 500 };
	const stickers: Sticker[] = [
		{ kind: 'sun', x: 0.5, y: 0.5, turn: 0 },
		{ kind: 'star', x: 0.52, y: 0.5, turn: 0 },
		{ kind: 'heart', x: 0.1, y: 0.1, turn: 0 }
	];
	expect(stickerSize(size)).toBe(110);
	expect(stickerAt(stickers, size, { x: 505, y: 250 })).toBe(1);
	expect(stickerAt(stickers, size, { x: 460, y: 250 })).toBe(0);
	expect(stickerAt(stickers, size, { x: 100, y: 100 })).toBe(2);
	expect(stickerAt(stickers, size, { x: 900, y: 450 })).toBe(-1);
	const moved = moveSticker(stickers, 0, { x: 1.3, y: 0.2 });
	expect(moved.map(({ kind }) => kind)).toEqual(['star', 'heart', 'sun']);
	expect(moved[2]).toMatchObject({ x: 1, y: 0.2 });
});

it('pastes the front cover’s picture in the story’s shape, off the hinge', () => {
	const size = { width: 1280, height: 720 };
	const box = pictureBox(size);
	expect(box.width / box.height).toBeCloseTo(1280 / 720);
	expect(box.x).toBeGreaterThan(1280 - box.x - box.width);
	expect(box.y + box.height).toBeLessThan(720);
	// Any other page is its picture.
	expect(pictureOn(size, true)).toEqual(box);
	expect(pictureOn(size, false)).toEqual({ x: 0, y: 0, ...size });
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
	const box = mosaicBox(size);
	expect(box.y + box.height).toBeLessThan(size.height * 0.85);
	for (const tile of backLayout(size, 5, 1)) {
		expect(tile.x).toBeGreaterThan(box.x);
		expect(tile.x + tile.width).toBeLessThan(box.x + box.width);
	}
	// Further from the spine, on the right, than from the other edge.
	expect(size.width - box.x - box.width).toBeGreaterThan(box.x);
});
