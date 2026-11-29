import { expect, it } from 'vitest';
import {
	betweenVoices,
	lengthOf,
	pageTurn,
	silentPage,
	timeline,
	toldPause,
	videoFps,
	voicesAlong
} from './timeline.ts';

const sound = new Blob(['hello'], { type: 'audio/webm' });
/** A page told in voices of these lengths, in seconds. */
const told = (id: string, ...lengths: number[]) => ({
	id,
	picture: `p${id}`,
	voices: lengths.map((seconds, at) => ({ id: `${id}${at}`, sound, seconds }))
});

const turning = Math.round(pageTurn * videoFps);

it('shows a told page as long as its voice and a breath after, and a silent one for a look, then turns it', () => {
	const turns = timeline([told('a', 2.2), told('b'), told('c', 1)]);
	expect(turns.map(({ frames }) => frames)).toEqual([
		Math.round((2.2 + toldPause) * videoFps) + turning,
		silentPage * videoFps + turning,
		Math.round((1 + toldPause) * videoFps) + turning,
		silentPage * videoFps
	]);
	// Every page turns over to the next; the back cover, the last, doesn't.
	expect(turns.map(({ turning }) => turning)).toEqual([turning, turning, turning, 0]);
	expect(turns.map(({ kind, id, picture }) => [kind, id, picture])).toEqual([
		['cover', 'a', 'pa'],
		['page', 'b', 'pb'],
		['page', 'c', 'pc'],
		['back', 'back', '']
	]);
});

it('starts each page on a whole frame, right after the one before', () => {
	const turns = timeline([told('a', 1.01), told('b', 0.5)]);
	expect(turns[0].start).toBe(0);
	expect(turns[1].start).toBe(turns[0].frames / videoFps);
	expect(turns[2].start).toBe((turns[0].frames + turns[1].frames) / videoFps);
	expect(lengthOf(turns)).toBe(
		(turns[0].frames + turns[1].frames + silentPage * videoFps) / videoFps
	);
});

it('ends on the back cover, even for a story that is only a cover', () => {
	const turns = timeline([told('a')]);
	expect(turns.map(({ kind }) => kind)).toEqual(['cover', 'back']);
	expect(turns[1].start).toBe(silentPage + turning / videoFps);
});

it('lays a page’s voices one after another, with a moment between them', () => {
	const { starts, seconds } = voicesAlong(told('a', 2, 1.5, 1));
	expect(starts).toEqual([0, 2 + betweenVoices, 3.5 + 2 * betweenVoices]);
	expect(seconds).toBeCloseTo(4.5 + 2 * betweenVoices + toldPause);
	const [turn] = timeline([told('a', 2, 1.5, 1)]);
	expect(turn.voices).toEqual(starts);
	expect(turn.frames).toBe(Math.round(seconds * videoFps) + turning);
	// A voice that's only a mouth isn't heard, and takes no time.
	const mouthOnly = {
		id: 'b',
		picture: 'pb',
		voices: [{ id: 'm', mouth: { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } } }]
	};
	expect(voicesAlong(mouthOnly)).toEqual({ starts: [], seconds: silentPage });
});

it('takes a page with a voice but no length for a silent one', () => {
	expect(timeline([{ id: 'a', picture: 'pa', voices: [{ id: 'v', sound }] }])[0].frames).toBe(
		silentPage * videoFps + turning
	);
	expect(timeline([])).toEqual([]);
	expect(lengthOf([])).toBe(0);
});
