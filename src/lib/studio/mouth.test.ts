import { expect, it } from 'vitest';
import {
	envelope,
	loudnessAt,
	middleOf,
	mouthAt,
	moveEnd,
	moveMouth,
	normalize,
	opening,
	partUnder,
	toScreen,
	toShare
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

it('puts a new mouth level, its middle where the button was let go', () => {
	const mouth = mouthAt({ x: 300, y: 150 }, 40, box);
	expect(mouth).toEqual({ a: { x: 0.45, y: 0.5 }, b: { x: 0.55, y: 0.5 } });
	expect(middleOf(mouth, box)).toEqual({ x: 300, y: 150 });
});

it('moves a mouth whole, and stretches it by an end, turning it around past the other', () => {
	const mouth = { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.6 } };
	const moved = moveMouth(mouth, { x: 200, y: 100 }, box);
	expect(middleOf(moved, box).x).toBeCloseTo(200);
	expect(middleOf(moved, box).y).toBeCloseTo(100);
	expect(moved.b.x - moved.a.x).toBeCloseTo(0.2);
	// Moved past the picture's edge, it stops there, as wide as it was.
	const edge = moveMouth(mouth, { x: 90, y: 260 }, box);
	expect(edge.a.x).toBeCloseTo(0);
	expect(edge.b.x - edge.a.x).toBeCloseTo(0.2);
	expect(edge.b.y).toBeCloseTo(1);
	expect(edge.b.y - edge.a.y).toBeCloseTo(0.1);
	expect(moveEnd(mouth, 'b', { x: 140, y: 150 }, box)).toEqual({
		a: { x: 0.1, y: 0.5 },
		b: { x: 0.4, y: 0.5 }
	});
});

it('finds the end of a mouth under a finger before its line, and nothing out of reach', () => {
	const mouths = [undefined, { a: { x: 0.25, y: 0.5 }, b: { x: 0.75, y: 0.5 } }];
	expect(partUnder(mouths, { x: 205, y: 152 }, box)).toEqual({ at: 1, part: 'a' });
	expect(partUnder(mouths, { x: 300, y: 160 }, box)).toEqual({ at: 1, part: 'line' });
	expect(partUnder(mouths, { x: 300, y: 200 }, box)).toBeUndefined();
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
