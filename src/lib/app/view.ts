// A page looked at from nearer or farther: it grows from its place in the studio to the whole screen to have a mouth
// drawn on it, and comes closer still where a mouth is small (DrawMouth.svelte).

import { clamp, type Point, type Rect, type Size } from '#lib/studio/geometry.ts';

/** Where a page is on the screen: its corner at `x`, `y`, and `scale` times as large as it's laid out. */
export type View = Point & { scale: number };

/** A page as it's laid out, in its own corner. */
export const asLaidOut: View = { x: 0, y: 0, scale: 1 };

/** A part of a page, in the page's own pixels, where `view` has it on the screen. */
export const seenAs = (part: Rect, view: View): Rect => ({
	x: view.x + part.x * view.scale,
	y: view.y + part.y * view.scale,
	width: part.width * view.scale,
	height: part.height * view.scale
});

/** The way from one view to another, for a share of it from 0 to 1: the page grows evenly, round the one point that
 * stays where it is. */
export const between = (a: View, b: View) => (share: number) => {
	const scale = a.scale * (b.scale / a.scale) ** share;
	const grown = b.scale - a.scale;
	const along = Math.abs(grown) < 1e-3 ? share : (scale - a.scale) / grown;
	return { scale, x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along };
};

/** A view `by` times closer round the point `at` of the screen, which stays where it is. */
export const closer = (view: View, by: number, at: Point): View => ({
	scale: view.scale * by,
	x: at.x - (at.x - view.x) * by,
	y: at.y - (at.y - view.y) * by
});

type Two = [Point, Point];

/** A view as two fingers move it, from where both were to where they are: as much closer as they went apart, but from
 * `least` to `most` times as large as it's laid out, and along with them. */
export function pinch(view: View, before: Two, now: Two, least: number, most: number): View {
	const apart = ([a, b]: Two) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
	const middle = ([a, b]: Two) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
	const scale = clamp((view.scale * apart(now)) / apart(before), least, most);
	const [from, to] = [middle(before), middle(now)];
	const near = closer(view, scale / view.scale, from);
	return { scale, x: near.x + to.x - from.x, y: near.y + to.y - from.y };
}

/** A view that shows no more round a page in `room` than it must: a page larger than the room fills it, and a smaller
 * one is in its middle. */
export function filling(view: View, page: Size, room: Rect): View {
	const along = (at: number, long: number, from: number, space: number) =>
		from + (long <= space ? (space - long) / 2 : clamp(at - from, space - long, 0));
	return {
		scale: view.scale,
		x: along(view.x, page.width * view.scale, room.x, room.width),
		y: along(view.y, page.height * view.scale, room.y, room.height)
	};
}

/** A page in `room`, `scale` times as large, with the point `at` of it, in the page's own pixels, as near to the room's
 * middle as it can be while the page fills the room. */
export const closeTo = (at: Point, scale: number, page: Size, room: Rect): View =>
	filling(
		{
			scale,
			x: room.x + room.width / 2 - at.x * scale,
			y: room.y + room.height / 2 - at.y * scale
		},
		page,
		room
	);
