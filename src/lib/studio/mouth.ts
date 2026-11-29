// A mouth that talks: the child draws a line across where a mouth is, and while the page's voice plays, the part
// of the picture under the line, half an ellipse, drops and rises like a ventriloquist's puppet's jaw, with a dark
// throat in the gap. Nothing is recognised: the line is all there is, so a monster's mouth can be on its belly.
// How far it opens follows how loud the voice is, so it works for any language, a song, or a miaow. The same
// drawing serves the studio, the book, and the video, on the page or in a worker.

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

/** How far a finger may move on the screen, in CSS pixels, and still be a tap rather than a line. */
export const tapMove = 6;

/**
 * Whether a line drawn on the screen from `from` to `to`, in CSS pixels, is a mouth: one the finger hardly
 * moved for was a tap. Measured on the screen, not the picture, so a mouth can be as small as a character's
 * on a page drawn small.
 */
export function isMouth(from: Point, to: Point) {
	return Math.hypot(to.x - from.x, to.y - from.y) >= tapMove;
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
