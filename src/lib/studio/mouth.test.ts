import { expect, it } from 'vitest';
import type { Point } from './geometry.ts';
import {
	envelope,
	loudnessAt,
	mouthAt,
	mouthFrom,
	mouthOver,
	normalize,
	opening,
	toScreen,
	toShare,
	type Mouth
} from './mouth.ts';

it('turns a line drawn from right to left around, so the jaw drops downwards', () => {
	const line = { a: { x: 0.6, y: 0.5 }, b: { x: 0.4, y: 0.52 } };
	expect(normalize(line)).toEqual({ a: line.b, b: line.a });
	expect(normalize(normalize(line))).toEqual(normalize(line));
});

// A picture drawn 400 by 200 pixels, 100 pixels from the screen's left and 50 from its top.
const box = { x: 100, y: 50, width: 400, height: 200 };

it('turns points on the screen into shares of the picture and back, keeping them on the picture', () => {
	expect(toShare({ x: 300, y: 150 }, box)).toEqual({ x: 0.5, y: 0.5 });
	expect(toShare({ x: 0, y: 400 }, box)).toEqual({ x: 0, y: 1 });
	expect(toScreen({ x: 0.25, y: 1 }, box)).toEqual({ x: 200, y: 250 });
});

/** How far apart two mouths' ends are at most, in shares of the picture. */
const off = (one: Mouth | undefined, other: Mouth) =>
	Math.max(
		...(['a', 'b'] as const).flatMap((end) => [
			Math.abs(one![end].x - other[end].x),
			Math.abs(one![end].y - other[end].y)
		])
	);

/** A finger's points on a ring round `centre`, `wide` and `high`, from `from` turns to `to`. */
const ring = (centre: Point, wide: number, high: number, from = 0, to = 1) =>
	Array.from({ length: 41 }, (_, step) => {
		const angle = (from + ((to - from) * step) / 40) * Math.PI * 2;
		return {
			x: centre.x + (Math.cos(angle) * wide) / 2,
			y: centre.y + (Math.sin(angle) * high) / 2
		};
	});

it('makes a mouth straight from where a finger started to where it ended, however it wobbled', () => {
	const wobbly = Array.from({ length: 200 }, (_, step) => ({
		x: 200 + step,
		y: 150 + Math.sin(step / 9) * 8
	}));
	const straight = { a: { x: 0.25, y: 0.5 }, b: { x: 0.7475, y: 0.5 } };
	expect(off(mouthFrom(wobbly, box, 28), straight)).toBeLessThan(0.05);
	// Drawn from right to left, it's the same mouth.
	expect(off(mouthFrom(wobbly.toReversed(), box, 28), straight)).toBeLessThan(0.05);
	// A smile is as wide as from its one corner to the other.
	const smile = [
		{ x: 200, y: 150 },
		{ x: 250, y: 190 },
		{ x: 300, y: 150 }
	];
	expect(mouthFrom(smile, box, 28)).toEqual({ a: { x: 0.25, y: 0.5 }, b: { x: 0.5, y: 0.5 } });
});

it('makes a mouth as wide as a ring drawn round it, or as what a finger went over and back', () => {
	const across = { a: { x: 0.375, y: 0.5 }, b: { x: 0.625, y: 0.5 } };
	expect(off(mouthFrom(ring({ x: 300, y: 150 }, 100, 60), box, 28), across)).toBeLessThan(0.01);
	// One that isn't quite closed, begun at the top, is a ring too.
	const open = ring({ x: 300, y: 150 }, 100, 60, 0.75, 1.65);
	expect(off(mouthFrom(open, box, 28), across)).toBeLessThan(0.03);
	const scribble = [
		{ x: 300, y: 150 },
		{ x: 250, y: 152 },
		{ x: 350, y: 148 },
		{ x: 306, y: 150 }
	];
	expect(off(mouthFrom(scribble, box, 28), across)).toBeLessThan(0.02);
});

it('takes a line too short to be a mouth for none, and keeps one that leaves the picture on it', () => {
	const short = [
		{ x: 300, y: 150 },
		{ x: 320, y: 150 }
	];
	expect(mouthFrom(short, box, 28)).toBeUndefined();
	expect(mouthFrom(short, box, 12)).toBeDefined();
	expect(mouthFrom([{ x: 300, y: 150 }], box, 12)).toBeUndefined();
	const past = [
		{ x: 60, y: 150 },
		{ x: 200, y: 150 }
	];
	expect(mouthFrom(past, box, 28)).toEqual({ a: { x: 0, y: 0.5 }, b: { x: 0.25, y: 0.5 } });
});

it('draws a mouth again when a line goes over it, and a new one anywhere else', () => {
	const mouths = [
		undefined,
		{ a: { x: 0.2, y: 0.5 }, b: { x: 0.3, y: 0.5 } },
		{ a: { x: 0.4, y: 0.5 }, b: { x: 0.5, y: 0.5 } }
	];
	expect(mouthOver({ a: { x: 0.38, y: 0.54 }, b: { x: 0.5, y: 0.5 } }, mouths, box)).toBe(2);
	expect(mouthOver({ a: { x: 0.21, y: 0.45 }, b: { x: 0.31, y: 0.47 } }, mouths, box)).toBe(1);
	expect(mouthOver({ a: { x: 0.7, y: 0.5 }, b: { x: 0.8, y: 0.5 } }, mouths, box)).toBe(-1);
});

it('finds the mouth under a tap, the nearest of two, and none away from them', () => {
	const mouths = [
		{ a: { x: 0.25, y: 0.5 }, b: { x: 0.35, y: 0.5 } },
		undefined,
		{ a: { x: 0.36, y: 0.5 }, b: { x: 0.46, y: 0.5 } }
	];
	expect(mouthAt({ x: 222, y: 160 }, mouths, box)).toBe(0);
	expect(mouthAt({ x: 250, y: 150 }, mouths, box)).toBe(2);
	expect(mouthAt({ x: 400, y: 150 }, mouths, box)).toBe(-1);
});

it('keeps the mouth shut for a room’s hum and opens it wide for a loud voice', () => {
	expect(opening(0)).toBe(0);
	expect(opening(0.15)).toBe(0);
	expect(opening(0.5)).toBeGreaterThan(0);
	expect(opening(1)).toBe(1);
});

it('measures a recording against its own loudest moment', () => {
	const rate = 30;
	const quiet = new Float32Array(rate).fill(0.01);
	const loud = new Float32Array(rate).fill(0.1);
	const levels = envelope(Float32Array.from([...quiet, ...loud]), rate, 1);
	expect(levels).toHaveLength(2);
	expect(levels[1]).toBe(1);
	expect(levels[0]).toBeLessThan(0.2);
	expect(loudnessAt(levels, 1.5, 1)).toBe(1);
	expect(loudnessAt(levels, 5, 1)).toBe(0);
});
