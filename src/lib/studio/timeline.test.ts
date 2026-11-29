import { expect, it } from 'vitest';
import { lengthOf, silentPage, timeline, toldPause, videoFps } from './timeline.ts';

const voice = new Blob(['hello'], { type: 'audio/webm' });

it('shows a told page as long as its voice and a breath after, and a silent one for a look', () => {
	const turns = timeline([
		{ id: 'a', picture: 'pa', voice, seconds: 2.2 },
		{ id: 'b', picture: 'pb' },
		{ id: 'c', picture: 'pc', voice, seconds: 1 }
	]);
	expect(turns.map(({ frames }) => frames)).toEqual([
		Math.round((2.2 + toldPause) * videoFps),
		silentPage * videoFps,
		Math.round((1 + toldPause) * videoFps)
	]);
	expect(turns.map(({ id, picture }) => [id, picture])).toEqual([
		['a', 'pa'],
		['b', 'pb'],
		['c', 'pc']
	]);
});

it('starts each page on a whole frame, right after the one before', () => {
	const turns = timeline([
		{ id: 'a', picture: 'pa', voice, seconds: 1.01 },
		{ id: 'b', picture: 'pb', voice, seconds: 0.5 }
	]);
	expect(turns[0].start).toBe(0);
	expect(turns[1].start).toBe(turns[0].frames / videoFps);
	expect(lengthOf(turns)).toBe((turns[0].frames + turns[1].frames) / videoFps);
});

it('takes a page with a voice but no length for a silent one', () => {
	expect(timeline([{ id: 'a', picture: 'pa', voice }])[0].frames).toBe(silentPage * videoFps);
	expect(timeline([])).toEqual([]);
	expect(lengthOf([])).toBe(0);
});
