// How long each page of a story shows in its video: a told page for as long as what was said on it, and a breath
// after, so the last word isn't cut by the next picture; a page nobody told for long enough to look at it. Each
// page lasts a whole number of the video's frames, so its voice starts exactly when its picture shows. The first
// page is the book's front cover, and the video ends on its back cover (cover.ts), for as long as a silent page.

import type { Page } from './stories.ts';

/** How many frames a second a story's video has: enough for a mouth that talks to move smoothly. */
export const videoFps = 25;

/** The breath after a told page, in seconds. */
export const toldPause = 0.8;

/** How long a page nobody told shows, in seconds. */
export const silentPage = 3;

/** A page as the video shows it: from its `start`, in seconds, for `frames` frames. */
export type Turn = {
	/** The front cover, one of the story's other pages, or the back cover, which has no page of its own. */
	kind: 'cover' | 'page' | 'back';
	/** The page's ID, and its picture's; the back cover's are "back" and empty. */
	id: string;
	picture: string;
	start: number;
	frames: number;
};

/**
 * The pages in the order the video shows them, the front cover first and the back cover last, each with when
 * it starts and how many frames it lasts.
 */
export function timeline(
	pages: Pick<Page, 'id' | 'picture' | 'voice' | 'seconds'>[],
	fps = videoFps
): Turn[] {
	let frame = 0;
	const turns: Turn[] = pages.map((page, index) => {
		const seconds = page.voice && page.seconds ? page.seconds + toldPause : silentPage;
		const frames = Math.max(1, Math.round(seconds * fps));
		const kind = index === 0 ? 'cover' : 'page';
		const turn = { kind, id: page.id, picture: page.picture, start: frame / fps, frames } as const;
		frame += frames;
		return turn;
	});
	if (turns.length) {
		turns.push({
			kind: 'back',
			id: 'back',
			picture: '',
			start: frame / fps,
			frames: Math.round(silentPage * fps)
		});
	}
	return turns;
}

/** How long a story's video lasts, in seconds. */
export function lengthOf(turns: Turn[], fps = videoFps) {
	return turns.reduce((sum, turn) => sum + turn.frames, 0) / fps;
}
