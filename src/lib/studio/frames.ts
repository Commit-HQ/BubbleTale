// What a story's video shows, frame by frame, the same whether a worker encodes it or the page records it as it
// plays (video.ts): a page as it is, its mouth as open as the voice heard then is loud, and, at the end of each
// page, the page turning away from the spine on the left, as the book's pages do one at a time, over the next
// one. The last page's back is the back cover, so turning it closes the book, as in the book: nothing lies under
// it but the dark room, and the closed book, gone left of the spine, then slides into the middle and stays. A
// paper page bends as it turns, its edge first; the front cover is a hard board and doesn't. Canvas 2D can't draw
// a page in perspective, so the turning page is drawn in narrow strips from the spine, each where the bent page
// has it, larger the nearer it comes.

import { drawPage, makeCanvas, type Front } from './cover.ts';
import { decode } from './decode.ts';
import { clamp01, type Context, type Size } from './geometry.ts';
import { getImage } from './stories.ts';
import { videoFps } from './timeline.ts';
import type { VideoPage } from './video.worker.ts';

/** The covers at the video's size: the front without its picture (cover.ts), and the back. */
export type Covers = { front: Front; back: CanvasImageSource };

/**
 * Draws a video of `pages` on `context`: the function it returns draws a page's `frame`, the pages one after
 * another. A page's picture is read while the page before it shows.
 */
export function filming(context: Context, size: Size, covers: Covers, pages: VideoPage[]) {
	/** The picture of the page at `at`, or null if it can't be read, or for the back cover, which has none. */
	const read = async (at: number) => {
		const page = pages[at];
		return page && page.kind !== 'back' ? decode(getImage, page.picture) : null;
	};
	// The two pictures a page turns between, drawn once as its turn starts.
	const leaving = makeCanvas(size);
	const coming = makeCanvas(size);
	let open = 0;
	let picture = read(0);
	let following = read(1);
	let turning = false;
	return async (index: number, frame: number) => {
		if (index !== open) {
			(await picture)?.close();
			picture = following;
			following = read(index + 1);
			open = index;
			turning = false;
		}
		const page = pages[index];
		const after = pages[index + 1];
		const still = page.frames - page.turning;
		if (!after || frame < still)
			return drawShown(context, size, covers, page, await picture, frame);
		if (!turning) {
			turning = true;
			const last = page.frames - 1;
			drawShown(leaving.getContext('2d') as Context, size, covers, page, await picture, last);
			// The last page's back is the back cover: turning it closes the book, with only the dark room under it.
			const under = coming.getContext('2d') as Context;
			if (after.kind === 'back') drawRoom(under, size);
			else drawShown(under, size, covers, after, await following, 0);
		}
		const progress = turned(frame - still, page.turning);
		const back = after.kind === 'back' ? covers.back : undefined;
		drawTurning(context, size, leaving, coming, progress, page.kind === 'cover', back);
	};
}

/** Whether a page's `frame` looks different from the one before it. */
export function changes({ kind, frames, turning, talk }: VideoPage, frame: number) {
	if (frame === 0 || frame >= frames - turning) return true;
	if (kind === 'back') return closedAway(frame - 1) > 0;
	if (!talk) return false;
	const { who, open } = talk;
	return who[frame] !== who[frame - 1] || open[frame] !== open[frame - 1];
}

/** The mouth that talks on a page at `frame`, and how far it's open. */
function talkingAt({ frames, talk }: VideoPage, frame: number) {
	if (!talk) return { mouth: undefined, open: 0 };
	const at = Math.min(frames - 1, frame);
	return { mouth: talk.mouths[talk.who[at]], open: talk.open[at] };
}

/** A page as the video shows it at its `frame`, or the night's colour where its picture can't be read. */
function drawShown(
	context: Context,
	size: Size,
	covers: Covers,
	page: VideoPage,
	picture: CanvasImageSource | null,
	frame: number
) {
	if (page.kind === 'back') return drawClosed(context, size, covers.back, frame);
	if (!picture) {
		context.fillStyle = '#24224a';
		context.fillRect(0, 0, size.width, size.height);
		return;
	}
	const { mouth, open } = talkingAt(page, frame);
	drawPage(context, size, page.kind === 'cover' ? covers.front : undefined, picture, mouth, open);
}

/** A share of a movement, from 0 to 1, made slow at its start and its end. */
const eased = (share: number) => share * share * (3 - 2 * share);

/** How long the closed book takes to slide into the middle, in seconds. */
export const closedSlide = 0.6;

/**
 * How far left of the middle the closed book is at the `frame`th of the back cover's frames, in the video's
 * widths: a whole width, where the last page's turn left it, at first, and none once it has slid in.
 */
export function closedAway(frame: number) {
	return 1 - eased(clamp01((frame + 1) / Math.round(closedSlide * videoFps)));
}

/** The dark room the book is read in, with the lamp's glow from above, which shows once the book has closed. */
function drawRoom(context: Context, size: Size) {
	const { width, height } = size;
	context.fillStyle = '#14132c';
	context.fillRect(0, 0, width, height);
	const glow = context.createRadialGradient(
		width / 2,
		0,
		0,
		width / 2,
		0,
		Math.max(width, height) * 0.7
	);
	glow.addColorStop(0, 'rgb(255 197 77 / 0.22)');
	glow.addColorStop(1, 'rgb(255 197 77 / 0)');
	context.fillStyle = glow;
	context.fillRect(0, 0, width, height);
}

/** The closed book on its back cover, sliding in from the left at first, with its shadow on the room. */
function drawClosed(context: Context, size: Size, back: CanvasImageSource, frame: number) {
	const away = closedAway(frame);
	if (away <= 0) return context.drawImage(back, 0, 0, size.width, size.height);
	drawRoom(context, size);
	context.save();
	context.shadowColor = 'rgb(0 0 0 / 0.45)';
	context.shadowBlur = size.width * 0.03;
	context.drawImage(back, -away * size.width, 0, size.width, size.height);
	context.restore();
}

/** How far a page has turned at the `at`th of a turn's `frames`: slowly as it's lifted, then quicker, then
 * slowly again, from just after lying to just before it's gone. */
export function turned(at: number, frames: number) {
	return eased(clamp01((at + 1) / (frames + 1)));
}

/** How many strips a turning page is drawn in. */
const strips = 96;
/** The back of a page's paper. */
const paper = '#f6f1e6';

/**
 * Where each strip of a page turning on the spine at the left lies, `progress` of the way, from 0, lying, to 1,
 * gone from view: how far along it is and how high, both in the page's widths, and how far it's turned. A paper
 * page's edge turns first, and the page bends after it, from the spine, until it's past upright; a hard cover
 * turns as one.
 */
export function bend(progress: number, hard: boolean) {
	const lag = hard ? 0 : 0.6;
	const most = hard ? Math.PI * 0.6 : Math.PI * 0.7;
	const points = [{ x: 0, z: 0, angle: 0 }];
	let x = 0;
	let z = 0;
	for (let strip = 0; strip < strips; strip++) {
		const along = (strip + 0.5) / strips;
		const share = clamp01(progress * (1 + lag) - lag * (1 - along));
		const angle = most * share;
		x += Math.cos(angle) / strips;
		z += Math.sin(angle) / strips;
		points.push({ x, z, angle });
	}
	return points;
}

/**
 * The frame of a page turning away over the next: `from`, the page as it was last shown, `progress` of the way
 * turned (turned), over `to`, the next page as it first shows, in the turning page's shadow. `hard` for the
 * front cover. `back` is what's printed on the page's back, the back cover on the last page; otherwise its back
 * is paper, the picture faintly through it.
 */
function drawTurning(
	context: Context,
	size: Size,
	from: CanvasImageSource,
	to: CanvasImageSource,
	progress: number,
	hard: boolean,
	back?: CanvasImageSource
) {
	const { width, height } = size;
	context.drawImage(to, 0, 0, width, height);
	const points = bend(progress, hard);
	// The eye is a few pages' widths away, looking at the middle.
	const eye = 3.5 * Math.max(width, height);
	const middle = { x: width / 2, y: height / 2 };
	// Each strip's sides on whole pixels, the same pixel for the strips on either side of it, so strips meet
	// without a seam: a side between pixels would be drawn half, and show the page under it, or be shaded twice.
	const placed = points.map(({ x, z, angle }) => {
		const scale = eye / (eye - z * width);
		return { left: Math.round(middle.x + (x * width - middle.x) * scale), scale, angle };
	});

	// The shadow the lifted page casts on the next, by its edge, fading as the page goes.
	const edge = Math.max(...placed.map(({ left }) => left));
	if (edge > 0) {
		const lifted = Math.sin(Math.PI * Math.min(1, progress / 0.85));
		const reach = width * 0.14;
		const shadow = context.createLinearGradient(
			Math.max(0, edge - reach * 0.4),
			0,
			edge + reach,
			0
		);
		shadow.addColorStop(0, `rgb(0 0 0 / ${0.38 * lifted})`);
		shadow.addColorStop(1, 'rgb(0 0 0 / 0)');
		context.fillStyle = shadow;
		context.fillRect(0, 0, Math.min(width, edge + reach), height);
	}

	const wide = width / strips;
	context.save();
	for (let strip = 0; strip < strips; strip++) {
		const start = placed[strip];
		const end = placed[strip + 1];
		const left = Math.min(start.left, end.left);
		const across = Math.abs(end.left - start.left);
		if (left > width || left + across < 0 || across < 1) continue;
		const scale = (start.scale + end.scale) / 2;
		const tall = height * scale;
		const top = middle.y - tall / 2;
		const facing = Math.cos(end.angle);
		/** A strip of a side of the page, `at` strips from its left. */
		const show = (side: CanvasImageSource, at: number) =>
			context.drawImage(side, at * wide, 0, wide, height, left, top, across, tall);
		if (facing >= 0) show(from, strip);
		// The back of the page, turned over: its spine is on the right, so the strip by the spine is its last.
		else if (back) show(back, strips - 1 - strip);
		else {
			// The back of the page: paper, the picture faintly through it.
			context.fillStyle = paper;
			context.fillRect(left, top, across, tall);
			context.globalAlpha = 0.1;
			show(from, strip);
			context.globalAlpha = 1;
		}
		const shade = facing >= 0 ? 0.42 * (1 - facing) : 0.3 * (1 + facing);
		context.fillStyle = `rgb(0 0 0 / ${shade})`;
		context.fillRect(left, top, across, tall);
	}
	context.restore();
}
