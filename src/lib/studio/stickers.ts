// Stickers for a story's front cover: a sun, a star, a heart, a rainbow, a flower, the moon, a crown, and a
// balloon, each a little turned, with the white edge a sticker cut from its sheet has. A tap on one sticks it by
// the picture's edge, a finger drags it anywhere on the cover, over the picture too, and a tap on it peels it off.
// They're drawn here from shapes, not from pictures or a font's emoji, so they look the same on every device and
// in the video.

import type { Size } from './geometry.ts';

export const stickerKinds = [
	'sun',
	'star',
	'heart',
	'rainbow',
	'flower',
	'moon',
	'crown',
	'balloon'
] as const;
export type StickerKind = (typeof stickerKinds)[number];

/** A sticker on a cover: what it is, where its middle is, in shares of the cover's width and height, and how far
 * it's turned, in radians. */
export type Sticker = { kind: StickerKind; x: number; y: number; turn: number };

/** How many stickers a cover holds: enough to decorate it, few enough that the picture still shows. */
export const mostStickers = 8;

/** How large a sticker is across on a cover of `size`, whatever the cover's shape. */
export const stickerSize = ({ width, height }: Size) => Math.min(width, height) * 0.22;

/**
 * Where a sticker goes when it's stuck on, in shares of the cover: over the picture's corners first, then the
 * middles of its edges, as a child sticks them on a book (cover.ts has the picture's place).
 */
export const stickerSpots = [
	{ x: 0.87, y: 0.15 },
	{ x: 0.19, y: 0.81 },
	{ x: 0.19, y: 0.15 },
	{ x: 0.87, y: 0.81 },
	{ x: 0.53, y: 0.1 },
	{ x: 0.53, y: 0.87 },
	{ x: 0.91, y: 0.48 },
	{ x: 0.15, y: 0.48 }
];

/** The stickers in what a story kept, without any it doesn't know, each on the cover, and no more than fit. */
export function stickersIn(kept: unknown): Sticker[] {
	if (!Array.isArray(kept)) return [];
	const within = (value: unknown, min: number, max: number, otherwise: number) =>
		typeof value === 'number' && Number.isFinite(value)
			? Math.min(max, Math.max(min, value))
			: otherwise;
	return kept
		.flatMap((item: unknown) => {
			if (!item || typeof item !== 'object') return [];
			const { kind, x, y, turn } = item as Record<string, unknown>;
			if (!(stickerKinds as readonly unknown[]).includes(kind)) return [];
			return [
				{
					kind: kind as StickerKind,
					x: within(x, 0, 1, 0.5),
					y: within(y, 0, 1, 0.5),
					turn: within(turn, -Math.PI, Math.PI, 0)
				}
			];
		})
		.slice(-mostStickers);
}

/**
 * The stickers with one more, `turn` radians turned: on the first spot that no sticker is near, in the spots'
 * order, or, where every spot has one, on the spot furthest from them. On a full cover, the sticker stuck on
 * first comes off to make room.
 */
export function addSticker(stickers: readonly Sticker[], kind: StickerKind, turn: number) {
	const kept = stickers.length >= mostStickers ? stickers.slice(1) : [...stickers];
	const room = (spot: { x: number; y: number }) =>
		Math.min(Infinity, ...kept.map(({ x, y }) => Math.hypot(x - spot.x, y - spot.y)));
	const spot =
		stickerSpots.find((candidate) => room(candidate) > 0.12) ??
		stickerSpots.reduce((best, candidate) => (room(candidate) > room(best) ? candidate : best));
	return [...kept, { kind, x: spot.x, y: spot.y, turn }];
}

/** The sticker under `point`, in the pixels of a cover of `size`: the one on top where they overlap, or -1. */
export function stickerAt(
	stickers: readonly Sticker[],
	size: Size,
	point: { x: number; y: number }
) {
	const reach = stickerSize(size) / 2;
	for (let at = stickers.length - 1; at >= 0; at--) {
		const { x, y } = stickers[at];
		if (Math.hypot(point.x - x * size.width, point.y - y * size.height) <= reach) return at;
	}
	return -1;
}

/** The stickers with the one at `at` moved to `to`, in shares of the cover, kept on it, and on top of the rest. */
export function moveSticker(
	stickers: readonly Sticker[],
	at: number,
	to: { x: number; y: number }
) {
	const moving = stickers[at];
	if (!moving) return [...stickers];
	const on = (share: number) => Math.min(1, Math.max(0, share));
	return [...stickers.filter((_, index) => index !== at), { ...moving, x: on(to.x), y: on(to.y) }];
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Point = { x: number; y: number };
const tau = Math.PI * 2;

/** A five-pointed star, its points rounded, `outer` to its points and `inner` to the corners between them. */
export function starPath(
	path: CanvasPath,
	x: number,
	y: number,
	outer: number,
	inner: number,
	round: number
) {
	const corners = Array.from({ length: 10 }, (_, at) => {
		const angle = -Math.PI / 2 + (at * Math.PI) / 5;
		const reach = at % 2 ? inner : outer;
		return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach };
	});
	const half = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
	const start = half(corners[9], corners[0]);
	path.moveTo(start.x, start.y);
	corners.forEach((corner, at) => {
		const next = half(corner, corners[(at + 1) % corners.length]);
		path.arcTo(corner.x, corner.y, next.x, next.y, at % 2 ? round * 0.4 : round);
	});
	path.closePath();
}

/** How tall a heart drawn by heartPath is for each of its width. */
export const heartShape = 0.905;

/** A heart `width` wide, its middle at `x`, `y`: the classic curve, round at the top and pointed below. */
export function heartPath(path: CanvasPath, x: number, y: number, width: number) {
	const scale = width / 32;
	for (let at = 0; at <= 96; at++) {
		const t = (at / 96) * tau;
		const across = 16 * Math.sin(t) ** 3;
		const up = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
		const px = x + across * scale;
		const py = y - (up + 2.5) * scale;
		if (at) path.lineTo(px, py);
		else path.moveTo(px, py);
	}
	path.closePath();
}

/** A circle as a path of its own, so circles added one after another fill as one shape. */
function circle(path: CanvasPath, x: number, y: number, radius: number) {
	path.moveTo(x + radius, y);
	path.arc(x, y, radius, 0, tau);
}

/** A crescent: a circle with another, up and to the right of its middle, taken out of it. */
function crescent(path: CanvasPath, a: Point, ra: number, b: Point, rb: number) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const d = Math.hypot(dx, dy);
	const along = (ra * ra - rb * rb + d * d) / (2 * d);
	const off = Math.sqrt(ra * ra - along * along);
	const mx = a.x + (along * dx) / d;
	const my = a.y + (along * dy) / d;
	const first = { x: mx - (off * dy) / d, y: my + (off * dx) / d };
	const second = { x: mx + (off * dy) / d, y: my - (off * dx) / d };
	const angle = (centre: Point, point: Point) => Math.atan2(point.y - centre.y, point.x - centre.x);
	path.moveTo(first.x, first.y);
	path.arc(a.x, a.y, ra, angle(a, first), angle(a, second), false);
	path.arc(b.x, b.y, rb, angle(b, second), angle(b, first), true);
	path.closePath();
}

function fill(context: Context, path: Path2D, style: string | CanvasGradient) {
	context.fillStyle = style;
	context.fill(path);
}

function vertical(context: Context, top: number, bottom: number, from: string, to: string) {
	const gradient = context.createLinearGradient(0, top, 0, bottom);
	gradient.addColorStop(0, from);
	gradient.addColorStop(1, to);
	return gradient;
}

/** A shine on a sticker's top left, as on glossy paper. */
function gloss(context: Context, x: number, y: number, rx: number, ry: number, turn: number) {
	context.save();
	context.globalAlpha = 0.55;
	context.fillStyle = '#ffffff';
	context.beginPath();
	context.ellipse(x, y, rx, ry, turn, 0, tau);
	context.fill();
	context.restore();
}

/** Two eyes, each with a glint, and a smile, as the sun, the star, and the flower have. */
function face(context: Context, x: number, y: number, size: number, ink: string) {
	context.save();
	context.fillStyle = ink;
	for (const side of [-1, 1]) {
		context.beginPath();
		context.ellipse(x + side * size * 0.36, y - size * 0.12, size * 0.11, size * 0.15, 0, 0, tau);
		context.fill();
	}
	context.fillStyle = '#ffffff';
	for (const side of [-1, 1]) {
		context.beginPath();
		context.arc(x + side * size * 0.36 + size * 0.04, y - size * 0.18, size * 0.04, 0, tau);
		context.fill();
	}
	context.strokeStyle = ink;
	context.lineWidth = size * 0.11;
	context.lineCap = 'round';
	context.beginPath();
	context.arc(x, y + size * 0.06, size * 0.3, Math.PI * 0.2, Math.PI * 0.8);
	context.stroke();
	context.globalAlpha = 0.45;
	context.fillStyle = '#ff6b6b';
	for (const side of [-1, 1]) {
		context.beginPath();
		context.arc(x + side * size * 0.6, y + size * 0.14, size * 0.13, 0, tau);
		context.fill();
	}
	context.restore();
}

/** A sticker's outline, its white edge follows, and the drawing on it, in a square 100 across round 0, 0. */
type Design = {
	outline: (path: Path2D) => void;
	draw: (context: Context, outline: Path2D) => void;
};

const designs: Record<StickerKind, Design> = {
	sun: {
		outline(path) {
			circle(path, 0, 0, 29);
			for (let ray = 0; ray < 8; ray++) {
				const angle = (ray * tau) / 8 - Math.PI / 2;
				path.moveTo(Math.cos(angle - 0.24) * 24, Math.sin(angle - 0.24) * 24);
				path.lineTo(Math.cos(angle) * 46, Math.sin(angle) * 46);
				path.lineTo(Math.cos(angle + 0.24) * 24, Math.sin(angle + 0.24) * 24);
				path.closePath();
			}
		},
		draw(context, outline) {
			fill(context, outline, '#ff9f1c');
			const disc = context.createRadialGradient(-8, -10, 4, 0, 0, 30);
			disc.addColorStop(0, '#fff3a6');
			disc.addColorStop(0.55, '#ffd43b');
			disc.addColorStop(1, '#ffb703');
			context.fillStyle = disc;
			context.beginPath();
			context.arc(0, 0, 28, 0, tau);
			context.fill();
			face(context, 0, 2, 26, '#6b3d00');
		}
	},
	star: {
		outline(path) {
			starPath(path, 0, 5, 53, 25, 9);
		},
		draw(context, outline) {
			fill(context, outline, vertical(context, -45, 40, '#ffe45c', '#ffa40a'));
			face(context, 0, 6, 22, '#6b3d00');
			gloss(context, -13, -12, 7, 4, -0.7);
		}
	},
	heart: {
		outline(path) {
			heartPath(path, 0, 0, 94);
		},
		draw(context, outline) {
			fill(context, outline, vertical(context, -42, 42, '#ff7a98', '#e3245b'));
			gloss(context, -20, -18, 11, 6.5, -0.6);
		}
	},
	rainbow: {
		outline(path) {
			path.moveTo(-47, 16);
			path.arc(0, 16, 47, Math.PI, tau);
			path.closePath();
			for (const side of [-1, 1]) {
				circle(path, side * 30, 20, 13);
				circle(path, side * 41, 24, 10);
				circle(path, side * 20, 25, 9);
			}
		},
		draw(context) {
			const bands = ['#ff4d4d', '#ff9f1c', '#ffd23f', '#3ccf6e', '#3fa7ff', '#9b6bff'];
			context.save();
			context.lineWidth = 6;
			bands.forEach((band, at) => {
				context.strokeStyle = band;
				context.beginPath();
				context.arc(0, 16, 42 - at * 5.6, Math.PI, tau);
				context.stroke();
			});
			context.restore();
			// A cloud at each end, where the rainbow stands.
			const cloud = new Path2D();
			for (const side of [-1, 1]) {
				circle(cloud, side * 30, 20, 11);
				circle(cloud, side * 40, 24, 8);
				circle(cloud, side * 20, 25, 7.5);
				cloud.rect(side > 0 ? 18 : -48, 24, 30, 8);
			}
			context.save();
			context.shadowColor = 'rgb(60 110 160 / 0.35)';
			context.shadowBlur = 0;
			context.shadowOffsetY = 1.5;
			fill(context, cloud, vertical(context, 8, 33, '#ffffff', '#e2efff'));
			context.restore();
		}
	},
	flower: {
		outline(path) {
			for (let petal = 0; petal < 6; petal++) {
				const angle = (petal * tau) / 6 - Math.PI / 2;
				circle(path, Math.cos(angle) * 26, Math.sin(angle) * 26, 19);
			}
		},
		draw(context, outline) {
			fill(context, outline, '#ff7eb6');
			context.save();
			context.fillStyle = '#ffb3d4';
			for (let petal = 0; petal < 6; petal++) {
				const angle = (petal * tau) / 6 - Math.PI / 2;
				context.beginPath();
				context.ellipse(
					Math.cos(angle) * 30,
					Math.sin(angle) * 30,
					7,
					10,
					angle + Math.PI / 2,
					0,
					tau
				);
				context.fill();
			}
			context.restore();
			const middle = context.createRadialGradient(-5, -6, 2, 0, 0, 19);
			middle.addColorStop(0, '#fff3a6');
			middle.addColorStop(1, '#ffb703');
			context.fillStyle = middle;
			context.beginPath();
			context.arc(0, 0, 18, 0, tau);
			context.fill();
			face(context, 0, 1, 16, '#6b3d00');
		}
	},
	moon: {
		outline(path) {
			crescent(path, { x: -4, y: 2 }, 42, { x: 15, y: -12 }, 34);
		},
		draw(context, outline) {
			fill(context, outline, vertical(context, -40, 44, '#fff2b3', '#ffc94d'));
			context.save();
			context.clip(outline);
			// A sleeping eye and a cheek, on the moon's wide side.
			context.strokeStyle = '#7a5200';
			context.lineWidth = 3.4;
			context.lineCap = 'round';
			context.beginPath();
			context.arc(-25, 4, 6, Math.PI * 0.1, Math.PI * 0.9);
			context.stroke();
			context.globalAlpha = 0.45;
			context.fillStyle = '#ff8a5c';
			context.beginPath();
			context.arc(-15, 17, 5, 0, tau);
			context.fill();
			// Its craters, faint.
			context.globalAlpha = 0.35;
			context.fillStyle = '#e0a020';
			for (const [x, y, r] of [
				[-30, -16, 4],
				[-12, 32, 3.5],
				[-34, 22, 2.5]
			]) {
				context.beginPath();
				context.arc(x, y, r, 0, tau);
				context.fill();
			}
			context.restore();
		}
	},
	crown: {
		outline(path) {
			path.moveTo(-40, 30);
			path.lineTo(-40, -22);
			path.lineTo(-20, -2);
			path.lineTo(0, -30);
			path.lineTo(20, -2);
			path.lineTo(40, -22);
			path.lineTo(40, 30);
			path.closePath();
			for (const [x, y] of [
				[-40, -24],
				[0, -32],
				[40, -24]
			])
				circle(path, x, y, 7);
		},
		draw(context, outline) {
			fill(context, outline, vertical(context, -34, 30, '#ffe680', '#f2a900'));
			context.save();
			context.fillStyle = '#e08e00';
			context.fillRect(-40, 12, 80, 18);
			context.fillStyle = '#ffffff';
			context.globalAlpha = 0.35;
			context.fillRect(-40, 12, 80, 3);
			context.globalAlpha = 1;
			for (const [x, colour] of [
				[-22, '#ff4d6d'],
				[0, '#3fa7ff'],
				[22, '#3ccf6e']
			] as const) {
				context.fillStyle = colour;
				context.beginPath();
				context.arc(x, 21, 5.5, 0, tau);
				context.fill();
				context.fillStyle = '#ffffff';
				context.beginPath();
				context.arc(x - 1.8, 19.2, 1.6, 0, tau);
				context.fill();
			}
			context.fillStyle = '#ff4d6d';
			for (const [x, y] of [
				[-40, -24],
				[0, -32],
				[40, -24]
			]) {
				context.beginPath();
				context.arc(x, y, 5.5, 0, tau);
				context.fill();
			}
			context.restore();
			gloss(context, -24, -2, 5, 9, 0.6);
		}
	},
	balloon: {
		outline(path) {
			path.moveTo(31, -14);
			path.ellipse(0, -14, 31, 35, 0, 0, tau);
			// The knot, drawn the same way round as the balloon, so the two fill as one.
			path.moveTo(-6, 26);
			path.lineTo(0, 18);
			path.lineTo(6, 26);
			path.closePath();
		},
		draw(context, outline) {
			fill(context, outline, vertical(context, -48, 26, '#ff7a7a', '#e02a3c'));
			gloss(context, -12, -28, 7, 12, 0.45);
		}
	}
};

/** The balloon's string, which the sticker's edge follows too, a little wider. */
function balloonString(path: CanvasPath) {
	path.moveTo(0, 26);
	path.bezierCurveTo(9, 33, -8, 40, 2, 48);
}

/**
 * A sticker, `size` across, its middle at `x`, `y`, turned `turn` radians: its white edge, with the shade it
 * casts on the cover, then its drawing.
 */
export function drawSticker(
	context: Context,
	kind: StickerKind,
	x: number,
	y: number,
	size: number,
	turn: number
) {
	const design = designs[kind];
	const scale = size / 100;
	const outline = new Path2D();
	design.outline(outline);
	context.save();
	context.translate(x, y);
	context.rotate(turn);
	context.scale(scale, scale);
	context.lineJoin = 'round';
	context.lineCap = 'round';
	// The white edge, cut round the sticker, and its shade, which isn't scaled with the drawing.
	context.shadowColor = 'rgb(0 0 0 / 0.3)';
	context.shadowBlur = 6 * scale;
	context.shadowOffsetY = 3 * scale;
	context.strokeStyle = '#ffffff';
	context.fillStyle = '#ffffff';
	context.lineWidth = 12;
	context.stroke(outline);
	context.fill(outline);
	if (kind === 'balloon') {
		const string = new Path2D();
		balloonString(string);
		context.lineWidth = 11;
		context.stroke(string);
	}
	context.shadowColor = 'transparent';
	design.draw(context, outline);
	if (kind === 'balloon') {
		const string = new Path2D();
		balloonString(string);
		context.strokeStyle = '#7d8594';
		context.lineWidth = 2.2;
		context.stroke(string);
	}
	context.restore();
}

/** Every sticker of a cover of `size`, in the order they were stuck on, the last on top. */
export function drawStickers(context: Context, size: Size, stickers: readonly Sticker[]) {
	const across = stickerSize(size);
	for (const { kind, x, y, turn } of stickers) {
		drawSticker(context, kind, x * size.width, y * size.height, across, turn);
	}
}
