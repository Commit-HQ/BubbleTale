// A story's book has hard covers. The first page is the front cover: its picture pasted on a cloth-bound board,
// in a colour and a pattern the child picks, like the cover of a picture book on a shelf. The back cover makes
// itself from the story: its other pages, small, like photos laid on the board, and "The end". Inside the
// covers of a book that opens on two pages are endpapers in the cover's colours. Nothing is drawn by hand on
// the screen: the colour and the pattern are chosen, as a book's cloth is.
//
// The drawing works on the page and in a worker. What needs the page's fonts, the back cover's words, is drawn
// on the page (renderBack), and a worker gets it as a picture.

import { decode } from './decode.ts';
import type { Rect, Size } from './geometry.ts';
import { drawTalking, type Mouth } from './mouth.ts';
import { getImage, type Page, type Story } from './stories.ts';

export const coverColours = ['red', 'blue', 'green', 'yellow', 'purple', 'pink'] as const;
export type CoverColour = (typeof coverColours)[number];

export const coverPatterns = ['plain', 'dots', 'stars', 'hearts', 'flowers'] as const;
export type CoverPattern = (typeof coverPatterns)[number];

/** How a story's covers look. */
export type Cover = { colour: CoverColour; pattern: CoverPattern };

/** Each colour of cloth: the board, its shade at the edges, the pattern printed on it, the words on the back
 * cover, and the endpapers' paper. */
export type Cloth = { board: string; dark: string; light: string; ink: string; paper: string };

export const cloths: Record<CoverColour, Cloth> = {
	red: { board: '#df4a40', dark: '#9c2822', light: '#ffc0b6', ink: '#ffffff', paper: '#fdebe7' },
	blue: { board: '#2f7bd6', dark: '#173f80', light: '#b3dcff', ink: '#ffffff', paper: '#e7f1fc' },
	green: { board: '#2a9a64', dark: '#155c3a', light: '#b0eecd', ink: '#ffffff', paper: '#e5f5ec' },
	yellow: { board: '#f3b52c', dark: '#a36d06', light: '#fff4c4', ink: '#3b2900', paper: '#fdf4da' },
	purple: { board: '#7657de', dark: '#3f2a94', light: '#d6cbff', ink: '#ffffff', paper: '#efebfd' },
	pink: { board: '#e9599a', dark: '#a12a62', light: '#ffcce3', ink: '#ffffff', paper: '#fce9f2' }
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
 */
export function coverOf(story: Pick<Story, 'id' | 'cover'>): Cover {
	const kept = story.cover;
	if (
		kept &&
		(coverColours as readonly string[]).includes(kept.colour) &&
		(coverPatterns as readonly string[]).includes(kept.pattern)
	) {
		return { colour: kept.colour, pattern: kept.pattern };
	}
	return { colour: coverColours[hash(story.id) % coverColours.length], pattern: 'plain' };
}

/**
 * Where the front cover's picture goes: three quarters of the board, in the story's shape, a little off the
 * hinge by the spine and above the middle, like a picture pasted on a book.
 */
export function pictureBox({ width, height }: Size): Rect {
	return { x: width * 0.15, y: height * 0.1, width: width * 0.76, height: height * 0.76 };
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
	const rowStep = step * 0.866;
	for (let row = 0, y = -rowStep / 2; y < height + step; row++, y += rowStep) {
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
export function drawBoard(context: Context, size: Size, cover: Cover, spine: Spine) {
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

/** The front cover without its picture: the board, and the white edge of the paper the picture is on. */
export function drawFrontBoard(context: Context, size: Size, cover: Cover) {
	drawBoard(context, size, cover, 'left');
	const box = pictureBox(size);
	const margin = Math.min(size.width, size.height) * 0.02;
	context.save();
	context.shadowColor = 'rgb(0 0 0 / 0.38)';
	context.shadowBlur = margin * 2;
	context.shadowOffsetY = margin * 0.6;
	context.fillStyle = '#fffdf7';
	context.fillRect(box.x - margin, box.y - margin, box.width + margin * 2, box.height + margin * 2);
	context.restore();
}

/**
 * The front cover: `board`, a front cover without its picture (drawFrontBoard), then the picture on it, its
 * mouth open `open`. The mouth's jaw stays on the picture.
 */
export function drawFront(
	context: Context,
	size: Size,
	board: CanvasImageSource,
	picture: CanvasImageSource,
	mouth: Mouth | undefined,
	open: number
) {
	context.drawImage(board, 0, 0, size.width, size.height);
	const box = pictureBox(size);
	context.save();
	context.beginPath();
	context.rect(box.x, box.y, box.width, box.height);
	context.clip();
	drawTalking(context, picture, box, mouth, open);
	context.restore();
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

/** The pages the back cover shows: the story's own pages after the cover, no more than `most`, spread evenly
 * through the story, or the cover's picture for a story that is only a cover. */
export function backPages<T>(pages: T[], most = 9): T[] {
	const inside = pages.slice(1);
	if (!inside.length) return pages.slice(0, 1);
	if (inside.length <= most) return inside;
	return Array.from(
		{ length: most },
		(_, index) => inside[Math.round((index * (inside.length - 1)) / (most - 1))]
	);
}

/**
 * Where `count` pictures of a shape `aspect` tall for each one wide lie in `area`: in rows, as large as they
 * can be, the last row centred.
 */
export function collage(count: number, area: Rect, aspect: number): Rect[] {
	if (count <= 0) return [];
	const gap = Math.min(area.width, area.height) * 0.07;
	let best = { columns: 1, width: 0 };
	for (let columns = 1; columns <= count; columns++) {
		const rows = Math.ceil(count / columns);
		const width = Math.min(
			(area.width - gap * (columns - 1)) / columns,
			(area.height - gap * (rows - 1)) / rows / aspect
		);
		if (width > best.width) best = { columns, width };
	}
	const { columns, width } = best;
	const height = width * aspect;
	const rows = Math.ceil(count / columns);
	const top = area.y + (area.height - (rows * height + (rows - 1) * gap)) / 2;
	return Array.from({ length: count }, (_, index) => {
		const row = Math.floor(index / columns);
		const inRow = row === rows - 1 ? count - row * columns : columns;
		const left = area.x + (area.width - (inRow * width + (inRow - 1) * gap)) / 2;
		return {
			x: left + (index % columns) * (width + gap),
			y: top + row * (height + gap),
			width,
			height
		};
	});
}

/**
 * The back cover: the board, the story's pages small on it like photos, and under them "The end", the day,
 * and the app's name, all a little away from the spine. `seed` turns each photo a little, the same way every
 * time.
 */
export function drawBack(
	context: Context,
	size: Size,
	cover: Cover,
	pictures: CanvasImageSource[],
	words: BackWords,
	seed: number,
	spine: Spine = 'right'
) {
	const { width, height } = size;
	const cloth = cloths[cover.colour];
	drawBoard(context, size, cover, spine);
	const area = {
		x: width * (spine === 'right' ? 0.09 : 0.15),
		y: height * 0.07,
		width: width * 0.76,
		height: height * 0.58
	};
	const next = random(seed);
	collage(pictures.length, area, height / width).forEach((tile, index) => {
		const border = Math.max(2, tile.width * 0.05);
		context.save();
		context.translate(tile.x + tile.width / 2, tile.y + tile.height / 2);
		context.rotate((next() - 0.5) * 0.16);
		context.shadowColor = 'rgb(0 0 0 / 0.32)';
		context.shadowBlur = border * 2;
		context.shadowOffsetY = border * 0.6;
		context.fillStyle = '#fffdf7';
		context.fillRect(
			-tile.width / 2 - border,
			-tile.height / 2 - border,
			tile.width + border * 2,
			tile.height + border * 2
		);
		context.shadowColor = 'transparent';
		context.drawImage(pictures[index], -tile.width / 2, -tile.height / 2, tile.width, tile.height);
		context.restore();
	});

	const middle = area.x + area.width / 2;
	const big = Math.min(height * 0.12, width * 0.17);
	context.save();
	context.textAlign = 'center';
	context.fillStyle = cloth.ink;
	context.shadowColor = cloth.ink === '#ffffff' ? 'rgb(0 0 0 / 0.28)' : 'rgb(255 255 255 / 0.4)';
	context.shadowBlur = big * 0.08;
	context.shadowOffsetY = big * 0.04;
	context.font = `800 ${Math.round(big)}px ${coverFont}`;
	context.fillText(words.end, middle, height * 0.79, area.width);
	context.font = `600 ${Math.round(big * 0.36)}px ${coverFont}`;
	context.fillText(words.day, middle, height * 0.865, area.width);
	context.globalAlpha = 0.75;
	context.font = `700 ${Math.round(big * 0.26)}px ${coverFont}`;
	context.fillText(words.name, middle, height * 0.94, area.width);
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

const boards = new Map<string, OffscreenCanvas | HTMLCanvasElement>();

/**
 * A front cover without its picture, at `size`, kept for the next time it's asked for, since the studio draws
 * the cover every frame while it talks.
 */
export function frontBoard(size: Size, cover: Cover) {
	const width = Math.round(size.width);
	const height = Math.round(size.height);
	const key = `${width}x${height} ${cover.colour} ${cover.pattern}`;
	let board = boards.get(key);
	if (!board) {
		board = makeCanvas({ width, height });
		drawFrontBoard(board.getContext('2d') as Context, { width, height }, cover);
		if (boards.size >= 6) boards.delete(boards.keys().next().value!);
		boards.set(key, board);
	}
	return board;
}

/**
 * The back cover of `story` at `size`, with its spine on each side asked for, on canvases of the page's: its
 * words in the app's font, which is loaded first. `images` are the story's pictures, where they've been read
 * already. Browser-only.
 */
export async function renderBacks(
	story: Pick<Story, 'id' | 'cover' | 'pages'>,
	words: BackWords,
	size: Size,
	spines: Spine[],
	images?: Map<string, Blob>
) {
	const shown: Page[] = backPages(story.pages);
	const [pictures] = await Promise.all([
		Promise.all(
			shown.map(({ picture }) => {
				const image = images?.get(picture);
				return image ? createImageBitmap(image).catch(() => null) : decode(getImage, picture);
			})
		),
		document.fonts
			?.load(`800 100px ${coverFont}`, `${words.end}${words.day}${words.name}`)
			.catch(() => undefined)
	]);
	const drawn = pictures.filter((picture): picture is ImageBitmap => Boolean(picture));
	const backs = spines.map((spine) => {
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(size.width);
		canvas.height = Math.round(size.height);
		drawBack(canvas.getContext('2d')!, size, coverOf(story), drawn, words, hash(story.id), spine);
		return canvas;
	});
	for (const picture of drawn) picture.close();
	return backs;
}
