// A mouth that talks: a line across where a mouth is, which the child draws there with a finger, and draws again to
// change it. While the page's voice plays, the part of the picture under the line, half an ellipse, drops and rises
// like a ventriloquist's puppet's jaw, with a dark throat in the gap. Nothing is recognised: the line is all there
// is, so a monster's mouth can be on its belly. How far it opens follows how loud the voice is, so it works for any
// language, a song, or a miaow. The same drawing serves the studio, the book, and the video, on the page or in a
// worker.

import { clamp01, type Context, type Point, type Rect } from './geometry.ts';

/** A point on a picture, as a share of its width and height, so it holds at any size. */
export type { Point };

/** The line across a mouth. `a` is always the left end, so the jaw drops to the line's right-hand side. */
export type Mouth = { a: Point; b: Point };

/** A line drawn from right to left, turned around, so the jaw always drops downwards. */
export function normalize(mouth: Mouth): Mouth {
	return mouth.a.x <= mouth.b.x ? mouth : { a: mouth.b, b: mouth.a };
}

/** A point on the screen, in `box`, as a share of the picture there, kept on the picture. */
export function toShare(at: Point, box: Rect): Point {
	return { x: clamp01((at.x - box.x) / box.width), y: clamp01((at.y - box.y) / box.height) };
}

/** A share of the picture in `box` as a point on the screen. */
export function toScreen(at: Point, box: Rect): Point {
	return { x: box.x + at.x * box.width, y: box.y + at.y * box.height };
}

/** The middle of a mouth on the screen. */
function middleOf(mouth: Mouth, box: Rect): Point {
	const a = toScreen(mouth.a, box);
	const b = toScreen(mouth.b, box);
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

const apart = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** How long a mouth's line is on the screen. */
const longOf = (mouth: Mouth, box: Rect) => apart(toScreen(mouth.a, box), toScreen(mouth.b, box));

/** The two points of a line that are farthest from each other. */
function corners(line: Point[]) {
	let found = { a: line[0], b: line[0], long: 0 };
	// A long line is thinned first: every point against every other is too much for a few hundred of them.
	const step = Math.max(1, Math.floor(line.length / 60));
	const some = line.filter((_, index) => index % step === 0 || index === line.length - 1);
	for (const [index, a] of some.entries()) {
		for (const b of some.slice(index + 1)) {
			const long = apart(a, b);
			if (long > found.long) found = { a, b, long };
		}
	}
	return found;
}

/**
 * The mouth a finger drew over the picture in `box`, from the points it went through on the screen: straight from
 * the first to the last, as it was seen under the finger, however it wobbled between them. A finger that came back
 * to where it began went round a mouth, whose width is the ring's, or back and forth over it, from its one corner to
 * the other. A line shorter than `least` on the screen isn't a mouth.
 */
export function mouthFrom(line: Point[], box: Rect, least: number): Mouth | undefined {
	const { a, b, long } = corners(line);
	if (long < least) return undefined;
	const between = (from: Point, to: Point) =>
		normalize({ a: toShare(from, box), b: toShare(to, box) });
	const [first, last] = [line[0], line.at(-1)!];
	if (apart(first, last) >= Math.max(least, long / 2)) return between(first, last);
	const xs = line.map(({ x }) => x);
	const ys = line.map(({ y }) => y);
	const [left, right] = [Math.min(...xs), Math.max(...xs)];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	if (Math.min(right - left, bottom - top) < long * 0.35) return between(a, b);
	const y = (top + bottom) / 2;
	return between({ x: left, y }, { x: right, y });
}

/** Which of `mouths` one drawn on the picture in `box` goes over, by its place among them, or -1: it's drawn again. */
export function mouthOver(drawn: Mouth, mouths: (Mouth | undefined)[], box: Rect) {
	return nearest(middleOf(drawn, box), mouths, box, (mouth) =>
		Math.max(16, Math.max(longOf(mouth, box), longOf(drawn, box)) * 0.6)
	);
}

/** Which of `mouths` a tap at `at` on the screen is on, by its place among them, or -1. */
export function mouthAt(at: Point, mouths: (Mouth | undefined)[], box: Rect) {
	return nearest(at, mouths, box, (mouth) => Math.max(28, longOf(mouth, box) * 0.75));
}

/** The mouth whose middle is nearest to `at` among those no farther from it than `reach` says, or -1. */
function nearest(
	at: Point,
	mouths: (Mouth | undefined)[],
	box: Rect,
	reach: (mouth: Mouth) => number
) {
	let found = -1;
	let least = Infinity;
	for (const [index, mouth] of mouths.entries()) {
		if (!mouth) continue;
		const away = apart(at, middleOf(mouth, box));
		if (away >= least || away >= reach(mouth)) continue;
		least = away;
		found = index;
	}
	return found;
}

/** How far the mouth opens, from 0 to 1, for a loudness from 0 to 1: a room's hum keeps it shut. */
export function opening(loudness: number) {
	return clamp01((loudness - 0.18) / 0.62);
}

/**
 * Draws `picture` in `box`, with its mouth open `open`, from 0, shut, to 1, as wide as it goes. Without a mouth,
 * or shut, it's the picture as it is.
 */
export function drawTalking(
	context: Context,
	picture: CanvasImageSource,
	box: Rect,
	mouth: Mouth | undefined,
	open: number
) {
	context.drawImage(picture, box.x, box.y, box.width, box.height);
	if (!mouth) return;
	const a = toScreen(mouth.a, box);
	const b = toScreen(mouth.b, box);
	const length = Math.hypot(b.x - a.x, b.y - a.y);
	if (length < 2) return;
	const half = length / 2;
	const angle = Math.atan2(b.y - a.y, b.x - a.x);
	const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
	// Down, as the line sees it.
	const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
	const depth = half * 0.8;
	const drop = clamp01(open) * depth * 0.62;
	if (drop < 0.5) return;

	const jaw = () => {
		context.beginPath();
		context.ellipse(0, 0, half, depth, 0, 0, Math.PI);
		context.closePath();
	};

	// The throat: dark, with a tongue above the jaw.
	context.save();
	context.translate(centre.x, centre.y);
	context.rotate(angle);
	jaw();
	context.clip();
	const throat = context.createRadialGradient(0, drop * 0.4, 0, 0, drop * 0.4, half);
	throat.addColorStop(0, '#4a0f1c');
	throat.addColorStop(1, '#0d0307');
	context.fillStyle = throat;
	context.fillRect(-half, 0, half * 2, depth);
	context.fillStyle = '#d65a72';
	context.beginPath();
	context.ellipse(
		0,
		drop,
		half * 0.5,
		Math.min(depth * 0.4, drop * 0.55 + 1),
		0,
		Math.PI,
		Math.PI * 2
	);
	context.fill();
	context.restore();

	// The jaw: the same piece of the picture, dropped.
	context.save();
	context.translate(normal.x * drop, normal.y * drop);
	context.translate(centre.x, centre.y);
	context.rotate(angle);
	jaw();
	context.rotate(-angle);
	context.translate(-centre.x, -centre.y);
	context.clip();
	context.drawImage(picture, box.x, box.y, box.width, box.height);
	context.restore();

	// A thin shadow along the jaw's lower edge, so it reads as a piece that moves over the chin.
	context.save();
	context.translate(centre.x + normal.x * drop, centre.y + normal.y * drop);
	context.rotate(angle);
	context.strokeStyle = `rgb(0 0 0 / ${0.25 * Math.min(1, open * 3)})`;
	context.lineWidth = Math.max(1, box.width / 640);
	context.beginPath();
	context.ellipse(0, 0, half, depth, 0, Math.PI * 0.04, Math.PI * 0.96);
	context.stroke();
	context.restore();
}

/**
 * How loud a recording is through time: one value from 0 to 1 for each `1 / perSecond` of a second, measured
 * against its own loudest moment, so a quiet child and a loud one both open the mouth wide.
 */
export function envelope(samples: Float32Array, rate: number, perSecond: number): Float32Array {
	const step = Math.max(1, Math.floor(rate / perSecond));
	const out = new Float32Array(Math.ceil(samples.length / step));
	let peak = 1e-6;
	for (let i = 0; i < out.length; i++) {
		const end = Math.min(samples.length, (i + 1) * step);
		let sum = 0;
		for (let j = i * step; j < end; j++) sum += samples[j] * samples[j];
		out[i] = Math.sqrt(sum / Math.max(1, end - i * step));
		peak = Math.max(peak, out[i]);
	}
	for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i] / (peak * 0.8));
	return out;
}

/** The loudness `seconds` into a recording, from its envelope. */
export function loudnessAt(levels: Float32Array, seconds: number, perSecond: number) {
	return levels[Math.floor(seconds * perSecond)] ?? 0;
}
