import { expect, it } from 'vitest';
import { envelope, isMouth, loudnessAt, normalize, opening } from './mouth.ts';

it('turns a line drawn from right to left around, so the jaw drops downwards', () => {
	const line = { a: { x: 0.6, y: 0.5 }, b: { x: 0.4, y: 0.52 } };
	expect(normalize(line)).toEqual({ a: line.b, b: line.a });
	expect(normalize(normalize(line))).toEqual(normalize(line));
});

it('takes a line the finger hardly moved for for a tap, and any longer one for a mouth, however small', () => {
	expect(isMouth({ x: 100, y: 100 }, { x: 103, y: 102 })).toBe(false);
	expect(isMouth({ x: 100, y: 100 }, { x: 108, y: 101 })).toBe(true);
	expect(isMouth({ x: 100, y: 100 }, { x: 300, y: 120 })).toBe(true);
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
