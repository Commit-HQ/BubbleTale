// A story's book has hard covers. The first page is the front cover: its picture pasted on a cloth-bound board,
// cut in a shape, in a colour and a pattern the child picks, with stickers on it, like the cover of a picture book
// on a shelf. The back cover makes itself from the story: a mosaic of all its pictures, with "The end" over it,
// large. Inside the covers of a book that opens on two pages are endpapers in the cover's colours. Nothing is
// drawn by hand on the screen: the colour, the pattern, the picture's shape, and the stickers are chosen, as a
// book's cloth is.
//
// The drawing works on the page and in a worker. What needs the page's fonts, the back cover's words, is drawn
// on the page (renderBacks), and a worker gets it as a picture.

import { decode } from './decode.ts';
import { coverCrop, type Rect, type Size } from './geometry.ts';
import { drawTalking, type Mouth } from './mouth.ts';
import {
	drawStickers,
	heartPath,
	heartShape,
	starPath,
	stickersIn,
	type Sticker
} from './stickers.ts';
import { getImage, type Page, type Story } from './stories.ts';

export const coverColours = [
	'red',
	'orange',
	'yellow',
	'green',
	'teal',
	'blue',
	'purple',
	'pink',
	'gold',
	'silver'
] as const;
export type CoverColour = (typeof coverColours)[number];

/**
 * The colours a story's covers have until one is chosen: the six there were at first, in the order they were
 * in, so a story that was never decorated keeps the colour it always had.
 */
const firstColours: readonly CoverColour[] = ['red', 'blue', 'green', 'yellow', 'purple', 'pink'];

export const coverPatterns = [
	'plain',
	'dots',
	'stars',
	'hearts',
	'flowers',
	'clouds',
	'dinos',
	'stripes',
	'checks'
] as const;
export type CoverPattern = (typeof coverPatterns)[number];

/** The shapes the front cover's picture can be cut to. */
export const coverFrames = ['rect', 'oval', 'cloud', 'heart', 'star'] as const;
export type CoverFrame = (typeof coverFrames)[number];

/** How a story's covers look: the cloth, the shape of the front cover's picture, and the stickers on it. */
export type Cover = {
	colour: CoverColour;
	pattern: CoverPattern;
	frame: CoverFrame;
	stickers: Sticker[];
};

/** Each colour of cloth: the board, its shade at the edges, the pattern printed on it, the words on the back
 * cover, and the endpapers' paper. A gold or silver cloth shines like foil. */
export type Cloth = {
	board: string;
	dark: string;
	light: string;
	ink: string;
	paper: string;
	sheen?: boolean;
};

export const cloths: Record<CoverColour, Cloth> = {
	red: { board: '#df4a40', dark: '#9c2822', light: '#ffc0b6', ink: '#ffffff', paper: '#fdebe7' },
	orange: { board: '#ee7a2b', dark: '#a3460c', light: '#ffd4b3', ink: '#ffffff', paper: '#fdeee3' },
	yellow: { board: '#f3b52c', dark: '#a36d06', light: '#fff4c4', ink: '#3b2900', paper: '#fdf4da' },
	green: { board: '#2a9a64', dark: '#155c3a', light: '#b0eecd', ink: '#ffffff', paper: '#e5f5ec' },
	teal: { board: '#169e9c', dark: '#0a5d5c', light: '#b3f0ea', ink: '#ffffff', paper: '#e2f5f3' },
	blue: { board: '#2f7bd6', dark: '#173f80', light: '#b3dcff', ink: '#ffffff', paper: '#e7f1fc' },
	purple: { board: '#7657de', dark: '#3f2a94', light: '#d6cbff', ink: '#ffffff', paper: '#efebfd' },
	pink: { board: '#e9599a', dark: '#a12a62', light: '#ffcce3', ink: '#ffffff', paper: '#fce9f2' },
	gold: {
		board: '#cf9a1e',
		dark: '#7d5503',
		light: '#ffeaa3',
		ink: '#3b2900',
		paper: '#fbf2d6',
		sheen: true
	},
	silver: {
		board: '#a3adb9',
		dark: '#56616e',
		light: '#f4f7fa',
		ink: '#1f2a36',
		paper: '#eef1f4',
		sheen: true
	}
};

/** The back cover's words: "The end", the day the story was started, and the app's name, as a publisher's. */
export type BackWords = { end: string; day: string; name: string };

/** The font the back cover's words are in, the app's own. */
export const coverFont = '"Baloo 2", "Baloo 2 Fallback", ui-rounded, sans-serif';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Which edge of a cover is by the spine: the front cover's left, the back cover's right as a closed book shows
 * it, or its left where a book shows one page at a time and every page hangs from the left. */
export type Spine = 'left' | 'right';

/** A number from a story's ID, so its cover's colour and its pattern's little turns are the same every time. */
export function hash(text: string) {
	let value = 2166136261;
	for (let index = 0; index < text.length; index++) {
		value ^= text.charCodeAt(index);
		value = Math.imul(value, 16777619);
	}
	return value >>> 0;
}

/** Numbers from 0 to 1 that look random and come out the same for the same seed. */
function random(seed: number) {
	let state = seed | 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * A story's covers: as the child chose, or, until then, a plain board in a colour that comes from the story
 * itself, so stories on the shelf aren't all one colour, and a story from before covers had colours gets one.
 * A cover from before pictures had shapes and stickers has its picture square-cornered and no stickers, and
 * anything not understood is left as it is until it's chosen.
 */
export function coverOf(story: Pick<Story, 'id' | 'cover'>): Cover {
	const kept: Partial<Record<keyof Cover, unknown>> = story.cover ?? {};
	const one = <T>(options: readonly T[], value: unknown) =>
		options.includes(value as T) ? (value as T) : undefined;
	return {
		colour: one(coverColours, kept.colour) ?? firstColours[hash(story.id) % firstColours.length],
		pattern: one(coverPatterns, kept.pattern) ?? 'plain',
		frame: one(coverFrames, kept.frame) ?? 'rect',
		stickers: stickersIn(kept.stickers)
	};
}

/**
 * Where the front cover's picture goes: three quarters of the board, in the story's shape, a little off the
 * hinge by the spine and above the middle, like a picture pasted on a book.
 */
export function pictureBox({ width, height }: Size): Rect {
	return { x: width * 0.15, y: height * 0.1, width: width * 0.76, height: height * 0.76 };
}

/**
 * The shape the front cover's picture is cut to, in `box`, where the picture is: the whole box, an oval in it, a
 * cloud as puffy as the box is wide and tall, or a heart or a star, which keep their own shape and stand in the
 * middle of the box. The picture keeps its place and size in every shape, so a mouth drawn on it stays where it
 * was; a shape shows less of it.
 */
export function framePath(path: CanvasPath, box: Rect, frame: CoverFrame) {
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	if (frame === 'oval') {
		path.moveTo(x + box.width / 2, y);
		path.ellipse(x, y, box.width / 2, box.height / 2, 0, 0, Math.PI * 2);
	} else if (frame === 'cloud') {
		// Puffs round an oval, each a circle, as many as go round it close together.
		const puff = Math.min(box.width, box.height) * 0.13;
		const rx = box.width / 2 - puff;
		const ry = box.height / 2 - puff;
		path.moveTo(x + rx, y);
		path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
		const around = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
		const puffs = Math.max(8, Math.round(around / (puff * 1.45)));
		for (let at = 0; at < puffs; at++) {
			const angle = (at / puffs) * Math.PI * 2;
			const px = x + Math.cos(angle) * rx;
			const py = y + Math.sin(angle) * ry;
			path.moveTo(px + puff, py);
			path.arc(px, py, puff, 0, Math.PI * 2);
		}
	} else if (frame === 'heart') {
		heartPath(path, x, y, Math.min(box.width, box.height / heartShape));
	} else if (frame === 'star') {
		// A star's points reach a circle round it, and it's 1.9 of that circle's radius wide and 1.81 tall.
		const outer = Math.min(box.width / 1.902, box.height / 1.809);
		const top = y - (outer * 1.809) / 2;
		starPath(path, x, top + outer, outer, outer * 0.5, outer * 0.12);
	} else path.rect(box.x, box.y, box.width, box.height);
}

/** One of a pattern's shapes, `size` across, at `x`, `y`, turned by `turn` radians. */
function motif(
	context: Context,
	pattern: CoverPattern,
	x: number,
	y: number,
	size: number,
	turn: number
) {
	const r = size / 2;
	context.save();
	context.translate(x, y);
	context.rotate(turn);
	context.beginPath();
	if (pattern === 'dots') {
		context.arc(0, 0, r * 0.55, 0, Math.PI * 2);
	} else if (pattern === 'stars') {
		for (let point = 0; point < 10; point++) {
			const angle = (point * Math.PI) / 5 - Math.PI / 2;
			const reach = point % 2 ? r * 0.42 : r;
			context.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
		}
		context.closePath();
	} else if (pattern === 'hearts') {
		context.moveTo(0, r * 0.85);
		context.bezierCurveTo(-r * 1.3, -r * 0.05, -r * 0.6, -r * 1.05, 0, -r * 0.4);
		context.bezierCurveTo(r * 0.6, -r * 1.05, r * 1.3, -r * 0.05, 0, r * 0.85);
	} else if (pattern === 'flowers') {
		for (let petal = 0; petal < 5; petal++) {
			const angle = (petal * Math.PI * 2) / 5;
			const px = Math.cos(angle) * r * 0.5;
			const py = Math.sin(angle) * r * 0.5;
			context.moveTo(px + r * 0.38, py);
			context.arc(px, py, r * 0.38, 0, Math.PI * 2);
		}
	} else if (pattern === 'clouds') {
		for (const [px, py, pr] of [
			[-r * 0.45, r * 0.12, r * 0.36],
			[r * 0.05, -r * 0.12, r * 0.48],
			[r * 0.5, r * 0.14, r * 0.34]
		]) {
			context.moveTo(px + pr, py);
			context.arc(px, py, pr, 0, Math.PI * 2);
		}
		context.rect(-r * 0.45, r * 0.12, r * 0.95, r * 0.36);
	} else if (pattern === 'dinos') {
		dino(context, r);
	}
	context.fill();
	if (pattern === 'flowers') {
		// The flower's middle shows the board through, so it reads as a flower at any size.
		context.globalCompositeOperation = 'destination-out';
		context.beginPath();
		context.arc(0, 0, r * 0.2, 0, Math.PI * 2);
		context.fill();
	}
	context.restore();
}

/**
 * A chubby dinosaur with a long neck, about `r` from its middle to its tail's tip, walking to the right: a round
 * body, a thick neck up to its head, two stubby legs, and the tail. Its parts all go round the same way, so they
 * fill as one shape.
 */
function dino(path: CanvasPath, r: number) {
	path.moveTo(r * 0.5, r * 0.12);
	path.ellipse(-r * 0.06, r * 0.12, r * 0.56, r * 0.4, 0, 0, Math.PI * 2);
	// The neck, and the head on it.
	path.moveTo(r * 0.1, -r * 0.1);
	path.quadraticCurveTo(r * 0.36, -r * 0.3, r * 0.38, -r * 0.66);
	path.lineTo(r * 0.72, -r * 0.6);
	path.quadraticCurveTo(r * 0.56, -r * 0.22, r * 0.48, r * 0.1);
	path.closePath();
	path.moveTo(r * 0.86, -r * 0.68);
	path.ellipse(r * 0.6, -r * 0.68, r * 0.26, r * 0.2, -0.15, 0, Math.PI * 2);
	// The tail.
	path.moveTo(-r * 0.46, -r * 0.12);
	path.lineTo(-r * 0.46, r * 0.36);
	path.quadraticCurveTo(-r * 0.8, r * 0.36, -r * 1.04, r * 0.14);
	path.quadraticCurveTo(-r * 0.74, r * 0.0, -r * 0.46, -r * 0.12);
	// The legs.
	path.rect(-r * 0.4, r * 0.3, r * 0.22, r * 0.34);
	path.rect(r * 0.14, r * 0.3, r * 0.22, r * 0.34);
}

/**
 * A pattern over the whole of `size`: its shapes in rows, every other row shifted half a step, as printed
 * cloth is, each a little turned and sized differently. `step` is how far apart they are.
 */
export function drawPattern(
	context: Context,
	{ width, height }: Size,
	pattern: CoverPattern,
	colour: string,
	alpha: number,
	seed: number,
	step = Math.min(width, height) * 0.14
) {
	if (pattern === 'plain') return;
	const next = random(seed);
	// The shapes are drawn on a layer of their own, so a flower's middle cuts only the flower.
	const layer = makeCanvas({ width: Math.ceil(width), height: Math.ceil(height) });
	const shapes = layer.getContext('2d') as Context | null;
	if (!shapes) return;
	shapes.fillStyle = colour;
	if (pattern === 'stripes') {
		// Wide stripes, slanting up to the right, as on a deckchair's cloth.
		const reach = Math.hypot(width, height) / 2 + step;
		shapes.translate(width / 2, height / 2);
		shapes.rotate(Math.PI / 4);
		for (let x = -reach; x < reach; x += step * 0.8)
			shapes.fillRect(x, -reach, step * 0.36, reach * 2);
	} else if (pattern === 'checks') {
		// Gingham: bands across and down, darker where they cross.
		shapes.globalAlpha = 0.55;
		for (let y = 0; y < height; y += step) shapes.fillRect(0, y, width, step / 2);
		for (let x = 0; x < width; x += step) shapes.fillRect(x, 0, step / 2, height);
	}
	const rowStep = step * 0.866;
	const motifs = pattern !== 'stripes' && pattern !== 'checks';
	for (let row = 0, y = -rowStep / 2; motifs && y < height + step; row++, y += rowStep) {
		const offset = row % 2 ? step / 2 : 0;
		for (let x = -step + offset; x < width + step; x += step) {
			const turn = (next() - 0.5) * 0.7;
			const size = step * (0.5 + next() * 0.14);
			motif(shapes, pattern, x, y, size, turn);
		}
	}
	context.save();
	context.globalAlpha = alpha;
	context.drawImage(layer, 0, 0);
	context.restore();
}

/**
 * A cloth-bound board: its colour and pattern, the weave of the cloth, the groove of the hinge by the spine,
 * the board's edges in shade, and the light of the room falling on it, its spine on the side given.
 */
export function drawBoard(
	context: Context,
	size: Size,
	cover: Pick<Cover, 'colour' | 'pattern'>,
	spine: Spine
) {
	const { width, height } = size;
	const cloth = cloths[cover.colour];
	const short = Math.min(width, height);
	context.save();
	context.fillStyle = cloth.board;
	context.fillRect(0, 0, width, height);
	drawPattern(context, size, cover.pattern, cloth.light, 0.55, hash(`${cover.colour}board`));

	// The weave: fine threads across and down.
	const thread = Math.max(2, Math.round(short / 260));
	context.globalAlpha = 0.06;
	context.fillStyle = '#000';
	for (let y = 0; y < height; y += thread * 2) context.fillRect(0, y, width, thread / 2);
	context.fillStyle = '#fff';
	for (let x = 0; x < width; x += thread * 2) context.fillRect(x, 0, thread / 2, height);
	context.globalAlpha = 1;

	if (cloth.sheen) {
		// Foil: bands of light across a gold or silver cloth, where it catches the lamp.
		const shine = context.createLinearGradient(0, 0, width, height);
		shine.addColorStop(0, 'rgb(255 255 255 / 0.05)');
		shine.addColorStop(0.24, 'rgb(255 255 255 / 0.42)');
		shine.addColorStop(0.34, 'rgb(255 255 255 / 0)');
		shine.addColorStop(0.58, 'rgb(0 0 0 / 0.06)');
		shine.addColorStop(0.7, 'rgb(255 255 255 / 0.3)');
		shine.addColorStop(0.8, 'rgb(255 255 255 / 0)');
		shine.addColorStop(1, 'rgb(0 0 0 / 0.08)');
		context.fillStyle = shine;
		context.fillRect(0, 0, width, height);
	}

	// The hinge: the strip by the spine in a little shade, and the groove where the board bends.
	const left = spine === 'left';
	const hinge = left ? width * 0.06 : width * 0.94;
	const groove = Math.max(2, short * 0.009);
	const strip = context.createLinearGradient(left ? 0 : width, 0, hinge, 0);
	strip.addColorStop(0, 'rgb(0 0 0 / 0.2)');
	strip.addColorStop(1, 'rgb(0 0 0 / 0.05)');
	context.fillStyle = strip;
	if (left) context.fillRect(0, 0, hinge, height);
	else context.fillRect(hinge, 0, width - hinge, height);
	context.fillStyle = 'rgb(0 0 0 / 0.24)';
	context.fillRect(hinge - groove / 2, 0, groove, height);
	context.fillStyle = 'rgb(255 255 255 / 0.16)';
	context.fillRect(left ? hinge + groove / 2 : hinge - groove * 1.5, 0, groove, height);

	// The board's edges, where the cloth folds round it.
	const edge = short * 0.024;
	const edges: [number, number, number, number, number, number, number, number][] = [
		[0, 0, width, edge, 0, 0, 0, edge],
		[0, height - edge, width, edge, 0, height, 0, height - edge],
		[0, 0, edge, height, 0, 0, edge, 0],
		[width - edge, 0, edge, height, width, 0, width - edge, 0]
	];
	for (const [x, y, w, h, x0, y0, x1, y1] of edges) {
		const shade = context.createLinearGradient(x0, y0, x1, y1);
		shade.addColorStop(0, cloth.dark);
		shade.addColorStop(1, 'rgb(0 0 0 / 0)');
		context.globalAlpha = 0.6;
		context.fillStyle = shade;
		context.fillRect(x, y, w, h);
	}
	context.globalAlpha = 1;

	// The lamp, from the top left.
	const light = context.createLinearGradient(0, 0, width, height);
	light.addColorStop(0, 'rgb(255 255 255 / 0.18)');
	light.addColorStop(0.5, 'rgb(255 255 255 / 0)');
	light.addColorStop(1, 'rgb(0 0 0 / 0.14)');
	context.fillStyle = light;
	context.fillRect(0, 0, width, height);
	context.restore();
}

/**
 * The front cover without its picture: the board, and the white edge of the paper the picture is on, cut a
 * little larger than the picture's shape.
 */
export function drawFrontBoard(
	context: Context,
	size: Size,
	cover: Pick<Cover, 'colour' | 'pattern' | 'frame'>
) {
	drawBoard(context, size, cover, 'left');
	const box = pictureBox(size);
	const margin = Math.min(size.width, size.height) * 0.02;
	context.save();
	context.shadowColor = 'rgb(0 0 0 / 0.38)';
	context.shadowBlur = margin * 2;
	context.shadowOffsetY = margin * 0.6;
	context.fillStyle = '#fffdf7';
	context.strokeStyle = '#fffdf7';
	context.lineWidth = margin * 2;
	context.lineJoin = cover.frame === 'rect' ? 'miter' : 'round';
	context.beginPath();
	framePath(context, box, cover.frame);
	context.fill();
	context.stroke();
	context.restore();
}

/**
 * A front cover drawn without its picture, at a size: the board under the picture (drawFrontBoard), the stickers
 * over it, if it has any, on a layer the picture's size, and the shape the picture is cut to.
 */
export type Front<Picture = CanvasImageSource> = {
	board: Picture;
	stickers: Picture | undefined;
	frame: CoverFrame;
};

/**
 * The front cover: `front`, a front cover without its picture (frontOf), with the picture on it, cut to its
 * shape, its mouth open `open`, and the stickers over it. The mouth's jaw stays on the picture.
 */
export function drawFront(
	context: Context,
	size: Size,
	front: Front,
	picture: CanvasImageSource,
	mouth: Mouth | undefined,
	open: number
) {
	context.drawImage(front.board, 0, 0, size.width, size.height);
	const box = pictureBox(size);
	context.save();
	context.beginPath();
	framePath(context, box, front.frame);
	context.clip();
	drawTalking(context, picture, box, mouth, open);
	context.restore();
	if (front.stickers) context.drawImage(front.stickers, 0, 0, size.width, size.height);
}

/** The paper inside the covers: the cover's colours, light, with its pattern faintly printed. */
export function drawEndpaper(context: Context, size: Size, cover: Cover) {
	const cloth = cloths[cover.colour];
	context.save();
	context.fillStyle = cloth.paper;
	context.fillRect(0, 0, size.width, size.height);
	drawPattern(context, size, cover.pattern, cloth.board, 0.16, hash(`${cover.colour}inside`));
	context.restore();
}

/** The pages the back cover's mosaic shows: every page of the story, the cover too, or, for a story longer than
 * `most`, that many spread evenly through it, from the first to the last. */
export function backPages<T>(pages: T[], most = 30): T[] {
	if (pages.length <= most) return pages;
	return Array.from(
		{ length: most },
		(_, index) => pages[Math.round((index * (pages.length - 1)) / (most - 1))]
	);
}

/**
 * Where the back cover's mosaic lies: as large as the front cover's picture, the same way off the hinge by the
 * spine, and higher, leaving room under it for the day and the app's name.
 */
export function mosaicBox({ width, height }: Size, spine: Spine): Rect {
	return {
		x: width * (spine === 'right' ? 0.09 : 0.15),
		y: height * 0.07,
		width: width * 0.76,
		height: height * 0.74
	};
}

/**
 * A mosaic of `count` pictures of a shape `aspect` tall for each one wide, filling `area` without a gap: rows
 * of the same height, as many as keep every tile nearest the pictures' shape, the pictures shared between them
 * as evenly as they go. Which rows have one more, and how wide each tile is in its row, vary a little, the same
 * way every time for the same `seed`, so the tiles aren't all one size. The tiles follow the pictures' order,
 * from the top left.
 */
export function mosaic(count: number, area: Rect, aspect: number, seed: number): Rect[] {
	if (count <= 0) return [];
	const next = random(seed);
	// The area's shape, in the pictures' shape: 1 for an area shaped like one of them.
	const shape = area.height / area.width / aspect;
	const off = (rows: number, inRow: number) => {
		const tile = (shape * inRow) / rows;
		return Math.max(tile, 1 / tile);
	};
	let rows = 1;
	let worst = Infinity;
	for (let candidate = 1; candidate <= count; candidate++) {
		const fewest = Math.floor(count / candidate);
		const most = Math.ceil(count / candidate);
		const candidateWorst = Math.max(off(candidate, fewest), off(candidate, most));
		if (candidateWorst < worst - 1e-9) {
			rows = candidate;
			worst = candidateWorst;
		}
	}
	const longer = count % rows;
	const order = Array.from({ length: rows }, (_, row) => ({ row, at: next() }))
		.sort((a, b) => a.at - b.at)
		.slice(0, longer)
		.map(({ row }) => row);
	const tall = area.height / rows;
	const tiles: Rect[] = [];
	for (let row = 0; row < rows; row++) {
		const inRow = Math.floor(count / rows) + (order.includes(row) ? 1 : 0);
		const weights = Array.from({ length: inRow }, () => 0.8 + next() * 0.4);
		const total = weights.reduce((sum, weight) => sum + weight, 0);
		let x = area.x;
		for (const weight of weights) {
			const width = (area.width * weight) / total;
			tiles.push({ x, y: area.y + row * tall, width, height: tall });
			x += width;
		}
	}
	return tiles;
}

/** The back cover's mosaic, its spine on the side given: where it lies, its tiles, and the grout between them. */
export function backLayout(size: Size, count: number, seed: number, spine: Spine) {
	const box = mosaicBox(size, spine);
	const margin = Math.min(size.width, size.height) * 0.02;
	const grout = Math.max(2, margin * 0.45);
	const tiles = mosaic(count, box, size.height / size.width, seed).map((tile) => ({
		x: tile.x + grout / 2,
		y: tile.y + grout / 2,
		width: Math.max(1, tile.width - grout),
		height: Math.max(1, tile.height - grout)
	}));
	return { box, margin, tiles };
}

/** The back cover under its pictures: the board, and the paper the mosaic is laid on, a little larger than it. */
export function drawBackBoard(context: Context, size: Size, cover: Cover, spine: Spine) {
	drawBoard(context, size, cover, spine);
	const box = mosaicBox(size, spine);
	const margin = Math.min(size.width, size.height) * 0.02;
	context.save();
	context.shadowColor = 'rgb(0 0 0 / 0.38)';
	context.shadowBlur = margin * 2;
	context.shadowOffsetY = margin * 0.6;
	context.fillStyle = '#fffdf7';
	context.fillRect(box.x - margin, box.y - margin, box.width + margin * 2, box.height + margin * 2);
	context.restore();
}

/** One of the mosaic's tiles: the middle of `picture`, `size` large, in the tile's shape. */
export function drawTile(context: Context, tile: Rect, picture: CanvasImageSource, size: Size) {
	const crop = coverCrop(size, tile);
	context.drawImage(
		picture,
		crop.x,
		crop.y,
		crop.width,
		crop.height,
		tile.x,
		tile.y,
		tile.width,
		tile.height
	);
}

/**
 * The back cover's words: "The end", large, in capitals, over the middle of the mosaic like a sticker, a little
 * turned, in the cloth's colour with a dark edge and a white one round it, so it reads over any picture; and on
 * the board under the mosaic, the day the story was started and the app's name, as a publisher's.
 */
export function drawBackWords(
	context: Context,
	size: Size,
	cover: Cover,
	words: BackWords,
	spine: Spine
) {
	const { width, height } = size;
	const cloth = cloths[cover.colour];
	const box = mosaicBox(size, spine);
	const middle = box.x + box.width / 2;
	const end = words.end.toLocaleUpperCase();

	context.save();
	context.textAlign = 'center';
	context.lineJoin = 'round';
	let big = Math.min(box.height * 0.36, box.width * 0.3);
	context.font = `800 ${Math.round(big)}px ${coverFont}`;
	const wide = context.measureText(end).width;
	const room = box.width * 0.8;
	if (wide > room) {
		big *= room / wide;
		context.font = `800 ${Math.round(big)}px ${coverFont}`;
	}
	const measured = context.measureText(end);
	const ascent = measured.actualBoundingBoxAscent || big * 0.7;
	const descent = measured.actualBoundingBoxDescent || 0;
	context.translate(middle, box.y + box.height / 2);
	context.rotate(-0.07);
	const baseline = (ascent - descent) / 2;
	context.shadowColor = 'rgb(0 0 0 / 0.4)';
	context.shadowBlur = big * 0.14;
	context.shadowOffsetY = big * 0.05;
	context.strokeStyle = '#fffdf7';
	context.lineWidth = big * 0.3;
	context.strokeText(end, 0, baseline);
	context.shadowColor = 'transparent';
	context.strokeStyle = cloth.dark;
	context.lineWidth = big * 0.14;
	context.strokeText(end, 0, baseline);
	const fill = context.createLinearGradient(0, baseline - ascent, 0, baseline);
	fill.addColorStop(0, cloth.light);
	fill.addColorStop(0.45, cloth.board);
	fill.addColorStop(1, cloth.board);
	context.fillStyle = fill;
	context.fillText(end, 0, baseline);
	context.restore();

	const small = Math.min(height * 0.12, width * 0.17);
	context.save();
	context.textAlign = 'center';
	context.fillStyle = cloth.ink;
	context.shadowColor = cloth.ink === '#ffffff' ? 'rgb(0 0 0 / 0.28)' : 'rgb(255 255 255 / 0.4)';
	context.shadowBlur = small * 0.04;
	context.shadowOffsetY = small * 0.02;
	context.font = `700 ${Math.round(small * 0.38)}px ${coverFont}`;
	context.fillText(words.day, middle, height * 0.9, box.width);
	context.globalAlpha = 0.75;
	context.font = `700 ${Math.round(small * 0.26)}px ${coverFont}`;
	context.fillText(words.name, middle, height * 0.955, box.width);
	context.restore();
}

/** A canvas off the page where the browser has one, which a worker can draw on too, or one made by the page. */
export function makeCanvas({ width, height }: Size): OffscreenCanvas | HTMLCanvasElement {
	if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	return canvas;
}

type Canvas = OffscreenCanvas | HTMLCanvasElement;
const boards = new Map<string, Canvas>();
const layers = new Map<string, Canvas>();

/** What `make` draws for `key`, kept with the last few, so drawing the same again costs nothing. */
function kept(
	cache: Map<string, Canvas>,
	key: string,
	size: Size,
	make: (context: Context) => void
) {
	let canvas = cache.get(key);
	if (!canvas) {
		canvas = makeCanvas(size);
		make(canvas.getContext('2d') as Context);
		if (cache.size >= 6) cache.delete(cache.keys().next().value!);
		cache.set(key, canvas);
	}
	return canvas;
}

/**
 * A front cover without its picture, at `size` (Front), kept for the next time it's asked for, since the studio
 * draws the cover every frame while it talks, and again for each move of a sticker that's dragged.
 */
export function frontOf(size: Size, cover: Cover): Front<Canvas> {
	const width = Math.round(size.width);
	const height = Math.round(size.height);
	const area = { width, height };
	const board = kept(
		boards,
		`${width}x${height} ${cover.colour} ${cover.pattern} ${cover.frame}`,
		area,
		(context) => drawFrontBoard(context, area, cover)
	);
	const stickers = cover.stickers.length
		? kept(layers, `${width}x${height} ${JSON.stringify(cover.stickers)}`, area, (context) =>
				drawStickers(context, area, cover.stickers)
			)
		: undefined;
	return { board, stickers, frame: cover.frame };
}

/**
 * The back cover of `story` at `size`, with its spine on each side asked for, on canvases of the page's: the
 * board, the mosaic of the story's pictures, and the words over it in the app's font, which is loaded first.
 * `images` are the story's pictures, where they've been read already. The pictures are read one at a time and
 * laid on every canvas before the next, so a long story's pictures aren't all held at once. Browser-only.
 */
export async function renderBacks(
	story: Pick<Story, 'id' | 'cover' | 'pages'>,
	words: BackWords,
	size: Size,
	spines: Spine[],
	images?: Map<string, Blob>
) {
	const cover = coverOf(story);
	const seed = hash(story.id);
	const shown: Page[] = backPages(story.pages);
	const fonts = document.fonts
		?.load(`800 100px ${coverFont}`, `${words.end.toLocaleUpperCase()}${words.day}${words.name}`)
		.catch(() => undefined);
	const backs = spines.map((spine) => {
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(size.width);
		canvas.height = Math.round(size.height);
		const context = canvas.getContext('2d')!;
		drawBackBoard(context, size, cover, spine);
		return { canvas, context, spine, ...backLayout(size, shown.length, seed, spine) };
	});
	for (const [index, { picture }] of shown.entries()) {
		const image = images?.get(picture);
		const bitmap = image
			? await createImageBitmap(image).catch(() => null)
			: await decode(getImage, picture);
		if (!bitmap) continue;
		for (const { context, tiles } of backs) drawTile(context, tiles[index], bitmap, bitmap);
		bitmap.close();
	}
	await fonts;
	for (const { context, spine } of backs) drawBackWords(context, size, cover, words, spine);
	return backs.map(({ canvas }) => canvas);
}
