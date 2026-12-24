// How the studio is laid out round an open page: the page as large as it can be, and who says what on it beside it or
// under it, whichever leaves the page larger, on a phone or a tablet, lying or standing. The sizes are worked out here
// rather than in CSS since they follow the shape of the story's pages as well as the screen's, and how many characters
// there are.

import { clamp, fit, type Size } from '#lib/studio/geometry.ts';

/** What the studio needs to know about the screen, from the room it has there. */
export type Screen = {
	/** Whether it stands, as a phone held upright does. */
	upright: boolean;
	/** Whether it lies and has little height, as a phone held sideways: the pages' strip is then in the bar at the top. */
	low: boolean;
	/** Whether it's as narrow as a phone held upright. */
	narrow: boolean;
	/** Whether it's as large as a tablet's, where the buttons are larger. */
	large: boolean;
	/** How high the strip's thumbnails are, in pixels. */
	tile: number;
};

export function screenOf({ width, height }: Size): Screen {
	const upright = height >= width;
	const low = !upright && height < 500;
	const narrow = width < 560;
	const large = Math.min(width, height) >= 600;
	return { upright, low, narrow, large, tile: low ? 44 : narrow ? 56 : 76 };
}

/** Between the page and the conversation, in pixels, as `gap-2.5` is in the studio. */
export const gap = 10;

/** The characters on a page, as far as they need room: how many there are, and how many of them have no mouth, whose
 * rows have one button more. */
export type Crowd = { voices: number; mouthless: number };

export type Layout = {
	page: Size;
	/** Whether the conversation is beside the page, rather than under it, and the room it has there. */
	beside: boolean;
	panel: Size;
	/** Whether the conversation is only as wide as two round buttons, without room for how long each character talked. */
	column: boolean;
	/** Whether there are more characters than the conversation has rows for: the buttons for someone new are then in one
	 * row with those that play the page, and where it's low, everyone's are as small as a finger can hit. */
	crowded: boolean;
	/** Whether the buttons for someone new have their names under them. */
	named: boolean;
	/** How wide a character's round button is, in pixels. */
	button: number;
	/** Where it's said what to do next: under the page, in the conversation, or, without room in either, nowhere. */
	hint: 'page' | 'panel' | undefined;
};

/** Lays out a page of a story whose pages have `shape`, in `space`, the studio without its bar and its strip. */
export function layOut(space: Size, shape: Size, screen: Screen, crowd: Crowd): Layout {
	const { upright, low, narrow, large } = screen;
	// The narrowest the conversation can be beside the page: a column of buttons, or rows on a phone or a tablet.
	const least = narrow ? 118 : low ? 236 : 330;
	const besidePage = fit({ width: space.width - gap - least, height: space.height }, shape);
	// Under the page it has two fifths of the height, more or less, for a few characters without scrolling.
	const under = clamp(space.height * 0.42, 140, 280);
	const abovePanel = fit({ width: space.width, height: space.height - gap - under }, shape);
	// Under the page a phone held upright has rows, beside it only a column, so the page has to gain more by it.
	const beside = low || !upright || besidePage.width > abovePanel.width * (narrow ? 1.2 : 0.95);
	const page = beside ? besidePage : abovePanel;
	const panel = beside
		? { width: clamp(space.width - gap - page.width, least, 440), height: space.height }
		: { width: space.width, height: space.height - gap - page.height };

	const column = panel.width < 180;
	const full = large ? 72 : 56;
	const { voices, mouthless } = crowd;
	// What everything takes, in pixels. In rows: a row for each character and one for someone new, whose names on an
	// empty page take a line, and then the buttons that play the page, in the panel's padding. In a column: someone
	// new's two buttons with their names, one under the other, and a second line for a character without a mouth.
	const rows = 16 + (voices + 1) * (full + 8) + (voices ? 48 : 14);
	const stack = voices * (full + 8) + mouthless * 48 + 2 * (full + 30) + (voices ? 64 : 0);
	const crowded = !column && rows > panel.height;
	return {
		page,
		beside,
		panel,
		column,
		crowded,
		named: column ? stack <= panel.height : !voices,
		button: crowded && !large && panel.height < 340 ? 46 : full,
		hint:
			beside && space.height - page.height > 56
				? 'page'
				: !column && rows + 44 <= panel.height
					? 'panel'
					: undefined
	};
}
