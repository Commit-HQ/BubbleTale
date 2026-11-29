// How long each page of a story shows in its video: a told page for as long as what was said on it, its voices
// one after another with a moment between them, as characters answer each other, and a breath after, so the last
// word isn't cut by the next picture; a page nobody told for long enough to look at it. Each page lasts a whole
// number of the video's frames, so its first voice starts exactly when its picture shows. Then the page turns
// over to the next, as the book's do (frames.ts). The first page is the book's front cover, and the video ends
// on its back cover (cover.ts), for as long as a silent page, which doesn't turn.

import { toldVoices, type Page } from './stories.ts';

/** How many frames a second a story's video has: enough for a mouth that talks to move smoothly. */
export const videoFps = 25;

/** The breath after a told page, in seconds. */
export const toldPause = 0.8;

/** How long a page nobody told shows, in seconds. */
export const silentPage = 3;

/** How long a page takes to turn over to the next, in seconds. */
export const pageTurn = 0.9;

/** The moment between one voice of a page and the next, in seconds, the book's as well as the video's. */
export const betweenVoices = 0.3;

/**
 * When each of a page's told voices starts, in seconds from when the page shows, and how long the page lasts:
 * its voices one after another, or `silentPage` with none.
 */
export function voicesAlong(page: Pick<Page, 'voices'>) {
	const told = toldVoices(page);
	if (!told.length) return { starts: [] as number[], seconds: silentPage };
	let at = 0;
	const starts = told.map(({ seconds }) => {
		const start = at;
		at += seconds + betweenVoices;
		return start;
	});
	return { starts, seconds: at - betweenVoices + toldPause };
}

/** A page as the video shows it: from its `start`, in seconds, for `frames` frames, the last `turning` of them
 * turning over to the next page. */
export type Turn = {
	/** The front cover, one of the story's other pages, or the back cover, which has no page of its own. */
	kind: 'cover' | 'page' | 'back';
	/** The page's ID, and its picture's; the back cover's are "back" and empty. */
	id: string;
	picture: string;
	start: number;
	frames: number;
	turning: number;
	/** When each of the page's told voices starts, in seconds from the page's start (voicesAlong). */
	voices: number[];
};

/**
 * The pages in the order the video shows them, the front cover first and the back cover last, each with when
 * it starts, how many frames it lasts, and how many of those it turns in.
 */
export function timeline(pages: Pick<Page, 'id' | 'picture' | 'voices'>[], fps = videoFps): Turn[] {
	let frame = 0;
	const turning = Math.round(pageTurn * fps);
	const turns: Turn[] = pages.map((page, index) => {
		const { starts, seconds } = voicesAlong(page);
		const frames = Math.max(1, Math.round(seconds * fps)) + turning;
		const kind = index === 0 ? 'cover' : 'page';
		const turn = {
			kind,
			id: page.id,
			picture: page.picture,
			start: frame / fps,
			frames,
			turning,
			voices: starts
		} as const;
		frame += frames;
		return turn;
	});
	if (turns.length) {
		turns.push({
			kind: 'back',
			id: 'back',
			picture: '',
			start: frame / fps,
			frames: Math.round(silentPage * fps),
			turning: 0,
			voices: []
		});
	}
	return turns;
}

/** How long a story's video lasts, in seconds. */
export function lengthOf(turns: Turn[], fps = videoFps) {
	return turns.reduce((sum, turn) => sum + turn.frames, 0) / fps;
}
