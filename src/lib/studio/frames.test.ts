import { expect, it } from 'vitest';
import { bend, changes, closedAway, closedSlide, turned } from './frames.ts';
import { videoFps } from './timeline.ts';
import type { VideoPage } from './video.worker.ts';

it('turns a page slowly at first and last, from just after lying to just before it’s gone', () => {
	const steps = Array.from({ length: 22 }, (_, at) => turned(at, 22));
	expect(steps[0]).toBeGreaterThan(0);
	expect(steps.at(-1)).toBeLessThan(1);
	for (let at = 1; at < steps.length; at++) expect(steps[at]).toBeGreaterThan(steps[at - 1]);
	// Quicker in the middle than at the ends.
	expect(steps[11] - steps[10]).toBeGreaterThan(steps[1] - steps[0]);
});

it('lifts a paper page’s edge first and bends it, and a hard cover as one', () => {
	for (const hard of [false, true]) {
		const lying = bend(0, hard);
		expect(lying.every(({ z, angle }) => z === 0 && angle === 0)).toBe(true);
		expect(lying.at(-1)!.x).toBeCloseTo(1);
		// Turned all the way, the whole page is past the spine, out of view.
		expect(bend(1, hard).every(({ x }) => x <= 1e-9)).toBe(true);
	}
	const half = bend(0.4, false);
	expect(half.at(-1)!.angle).toBeGreaterThan(half[1].angle);
	const board = bend(0.4, true).slice(1);
	expect(new Set(board.map(({ angle }) => angle)).size).toBe(1);
});

it('slides the closed book in from where the last page left it, left of the spine, and leaves it in the middle', () => {
	const slide = Math.round(closedSlide * videoFps);
	expect(closedAway(-1)).toBe(1);
	expect(closedAway(0)).toBeLessThan(1);
	expect(closedAway(slide - 1)).toBe(0);
	expect(closedAway(slide * 3)).toBe(0);
	for (let frame = 1; frame < slide; frame++) {
		expect(closedAway(frame)).toBeLessThan(closedAway(frame - 1));
	}
});

it('draws a page again only when it looks different: as its mouth moves, it turns, or the closed book slides in', () => {
	const page: VideoPage = {
		kind: 'page',
		picture: 'p',
		start: 0,
		frames: 8,
		turning: 2,
		voices: []
	};
	const drawn = (shown: VideoPage) =>
		Array.from({ length: shown.frames }, (_, frame) => frame).filter((at) => changes(shown, at));
	expect(drawn(page)).toEqual([0, 6, 7]);
	const mouth = { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } };
	const talk = {
		mouths: [mouth, mouth],
		who: Int16Array.of(0, 0, 0, 1, 1, -1, -1, -1),
		open: Float32Array.of(0, 0.5, 0.5, 0.5, 1, 0, 0, 0)
	};
	expect(drawn({ ...page, talk })).toEqual([0, 1, 3, 4, 5, 6, 7]);
	const slide = Math.round(closedSlide * videoFps);
	expect(drawn({ ...page, kind: 'back', frames: slide * 2, turning: 0 })).toEqual(
		Array.from({ length: slide }, (_, frame) => frame)
	);
});
