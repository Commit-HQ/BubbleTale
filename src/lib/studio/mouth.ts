// A mouth that talks: a line across where a mouth is, which the child puts there by dragging a character's button
// onto it and then moves or stretches by its middle and its ends. While the page's voice plays, the part of the
// picture under the line, half an ellipse, drops and rises like a ventriloquist's puppet's jaw, with a dark throat
// in the gap. Nothing is recognised: the line is all there is, so a monster's mouth can be on its belly. How far it
// opens follows how loud the voice is, so it works for any language, a song, or a miaow. The same drawing serves
// the studio, the book, and the video, on the page or in a worker.

/** A point on a picture, as a share of its width and height, so it holds at any size. */
export type Point = { x: number; y: number };

/** The line across a mouth. `a` is always the left end, so the jaw drops to the line's right-hand side. */
export type Mouth = { a: Point; b: Point };

/** Where a picture is drawn on a canvas. */
export type Box = { x: number; y: number; width: number; height: number };

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** A line drawn from right to left, turned around, so the jaw always drops downwards. */
export function normalize(mouth: Mouth): Mouth {
	return mouth.a.x <= mouth.b.x ? mouth : { a: mouth.b, b: mouth.a };
}

const share = (value: number) => Math.min(1, Math.max(0, value));

/** A point on the screen, in `box`, as a share of the picture there, kept on the picture. */
export function toShare(at: Point, box: Box): Point {
	return { x: share((at.x - box.x) / box.width), y: share((at.y - box.y) / box.height) };
}

/** A share of the picture in `box` as a point on the screen. */
export function toScreen(at: Point, box: Box): Point {
	return { x: box.x + at.x * box.width, y: box.y + at.y * box.height };
}

/** Whether a point on the screen is on the picture in `box`. */
export function onPicture(at: Point, box: Box) {
	return at.x >= box.x && at.y >= box.y && at.x <= box.x + box.width && at.y <= box.y + box.height;
}

/** How wide a new mouth is on the screen: a drawn character's, more or less, and never too small to hold. */
export function newWidth(box: Box) {
	return Math.max(40, Math.min(box.width, box.height) * 0.14);
}

/** A level mouth `width` screen pixels wide, its middle at `centre`, on the picture in `box`. */
export function mouthAt(centre: Point, width: number, box: Box): Mouth {
	return normalize({
		a: toShare({ x: centre.x - width / 2, y: centre.y }, box),
		b: toShare({ x: centre.x + width / 2, y: centre.y }, box)
	});
}

/** The middle of a mouth on the screen. */
export function middleOf(mouth: Mouth, box: Box): Point {
	const a = toScreen(mouth.a, box);
	const b = toScreen(mouth.b, box);
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * A mouth as wide and turned as `mouth`, moved so its middle is at `centre` on the screen, as near as it can be
 * while all of it stays on the picture: it stops at the edge rather than shrinking against it.
 */
export function moveMouth(mouth: Mouth, centre: Point, box: Box): Mouth {
	const a = toScreen(mouth.a, box);
	const b = toScreen(mouth.b, box);
	const half = { x: (b.x - a.x) / 2, y: (b.y - a.y) / 2 };
	const within = (at: number, from: number, size: number, reach: number) =>
		Math.max(from + reach, Math.min(from + size - reach, at));
	const x = within(centre.x, box.x, box.width, Math.abs(half.x));
	const y = within(centre.y, box.y, box.height, Math.abs(half.y));
	return {
		a: toShare({ x: x - half.x, y: y - half.y }, box),
		b: toShare({ x: x + half.x, y: y + half.y }, box)
	};
}

/** A mouth with one of its ends moved to `at` on the screen, turned around if it's now drawn right to left. */
export function moveEnd(mouth: Mouth, end: 'a' | 'b', at: Point, box: Box): Mouth {
	return normalize({ ...mouth, [end]: toShare(at, box) });
}

/** How far `at` is from the line from `a` to `b`. */
function fromLine(at: Point, a: Point, b: Point) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const long = dx * dx + dy * dy;
	const t = long ? share(((at.x - a.x) * dx + (at.y - a.y) * dy) / long) : 0;
	return Math.hypot(at.x - (a.x + t * dx), at.y - (a.y + t * dy));
}

/**
 * What a finger at `at` on the screen takes hold of among `mouths`, within `reach` screen pixels: an end of one,
 * which stretches or turns it, or its line, which moves it; the nearest wins, and an end before a line.
 */
export function partUnder(
	mouths: (Mouth | undefined)[],
	at: Point,
	box: Box,
	reach = 22
): { at: number; part: 'a' | 'b' | 'line' } | undefined {
	let found: { at: number; part: 'a' | 'b' | 'line' } | undefined;
	let nearest = reach;
	for (const [index, mouth] of mouths.entries()) {
		if (!mouth) continue;
		for (const end of ['a', 'b'] as const) {
			const away = Math.hypot(
				at.x - toScreen(mouth[end], box).x,
				at.y - toScreen(mouth[end], box).y
			);
			if (away <= nearest) {
				nearest = away;
				found = { at: index, part: end };
			}
		}
	}
	if (found) return found;
	nearest = reach;
	for (const [index, mouth] of mouths.entries()) {
		if (!mouth) continue;
		const away = fromLine(at, toScreen(mouth.a, box), toScreen(mouth.b, box));
		if (away <= nearest) {
			nearest = away;
			found = { at: index, part: 'line' };
		}
	}
	return found;
}

/** How far the mouth opens, from 0 to 1, for a loudness from 0 to 1: a room's hum keeps it shut. */
export function opening(loudness: number) {
	return Math.max(0, Math.min(1, (loudness - 0.18) / 0.62));
}

/**
 * Draws `picture` in `box`, with its mouth open `open`, from 0, shut, to 1, as wide as it goes. Without a mouth,
 * or shut, it's the picture as it is.
 */
export function drawTalking(
	context: Context,
	picture: CanvasImageSource,
	box: Box,
	mouth: Mouth | undefined,
	open: number
) {
	context.drawImage(picture, box.x, box.y, box.width, box.height);
	if (!mouth) return;
	const a = { x: box.x + mouth.a.x * box.width, y: box.y + mouth.a.y * box.height };
	const b = { x: box.x + mouth.b.x * box.width, y: box.y + mouth.b.y * box.height };
	const length = Math.hypot(b.x - a.x, b.y - a.y);
	if (length < 2) return;
	const half = length / 2;
	const angle = Math.atan2(b.y - a.y, b.x - a.x);
	const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
	// Down, as the line sees it.
	const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
	const depth = half * 0.8;
	const drop = Math.max(0, Math.min(1, open)) * depth * 0.62;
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
	const throat = context.createRadialGradient(
		0,
		drop * 0.4,
		0,
		0,
		drop * 0.4,
		Math.max(half, depth)
	);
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
export function envelope(samples: Float32Array, rate: number, perSecond = 30): Float32Array {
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
export function loudnessAt(levels: Float32Array, seconds: number, perSecond = 30) {
	return levels[Math.floor(seconds * perSecond)] ?? 0;
}
