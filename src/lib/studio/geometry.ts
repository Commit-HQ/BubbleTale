// The shape and size of a story's pictures. Every page of a book has the same shape, so a story takes the shape
// of the camera's picture when its first page is taken, or the shape a grown-up chose for new stories; later
// pictures keep that shape whatever the camera does, such as a tablet turned on its side, by keeping the middle
// of the camera's picture. The viewfinder shows exactly the part a picture keeps.

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
/** Where something is drawn on a canvas, or on the screen. */
export type Rect = Size & Point;

/** A number kept between two others. */
export const clamp = (value: number, least: number, most: number) =>
	Math.min(most, Math.max(least, value));

/** A number kept between 0 and 1, such as a share of a picture or of a turn. */
export const clamp01 = (value: number) => clamp(value, 0, 1);

/** What the drawing modules draw with, on the page or in a worker. */
export type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Lying or standing. */
export type Orientation = 'landscape' | 'portrait';

/** The shape of a new story: the camera's, which follows how the device is held, or always lying or standing. */
export type Shape = 'auto' | Orientation;

/** The long side of a story's pictures, in pixels: 720p, sharp on a tablet or a TV, and light to keep. */
export const longSide = 1280;

/** The height of a picture's thumbnail for the strip, in pixels: about twice its height there, for sharp screens. */
export const thumbHeight = 144;

/** Whether a picture lies or stands. A square one lies. */
export function orientationOf({ width, height }: Size): Orientation {
	return width >= height ? 'landscape' : 'portrait';
}

/**
 * The size of a new story's pictures, from the camera's picture: the same shape, at most `long` pixels long,
 * with both sides a multiple of 16, which every video encoder takes. A story that lies while the camera's
 * picture stands, or the other way round, has the camera's shape turned on its side. Its pictures keep the
 * middle of the camera's picture, so they're no larger than that middle.
 */
export function storySize(camera: Size, shape: Shape = 'auto', long = longSide): Size {
	const turned = shape !== 'auto' && shape !== orientationOf(camera);
	const kept = turned ? coverCrop(camera, { width: camera.height, height: camera.width }) : camera;
	const scale = Math.min(1, long / Math.max(kept.width, kept.height));
	const side = (length: number) => Math.max(16, Math.round((length * scale) / 16) * 16);
	return { width: side(kept.width), height: side(kept.height) };
}

/** The middle of a picture of `source`'s size that has `target`'s shape: what the viewfinder shows and a picture keeps. */
export function coverCrop(source: Size, target: Size): Rect {
	const sourceShape = source.width / source.height;
	const targetShape = target.width / target.height;
	if (sourceShape > targetShape) {
		const width = source.height * targetShape;
		return { x: (source.width - width) / 2, y: 0, width, height: source.height };
	}
	const height = source.width / targetShape;
	return { x: 0, y: (source.height - height) / 2, width: source.width, height };
}

/** The largest box of `shape`'s shape that fits in `space`. */
export function fit(space: Size, shape: Size): Size {
	const scale = Math.min(space.width / shape.width, space.height / shape.height);
	return { width: shape.width * scale, height: shape.height * scale };
}

/** A thumbnail's size for pictures of `story`'s size. */
export function thumbSize(story: Size): Size {
	return { width: Math.round((story.width * thumbHeight) / story.height), height: thumbHeight };
}
