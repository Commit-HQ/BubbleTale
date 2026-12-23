// What a grown-up sets, kept on the device like the stories. The stories' page asks a sum before it shows them
// (src/lib/app/gate.ts).

import { longSide, type Shape } from './geometry.ts';

export const qualities = ['small', 'normal', 'high'] as const;
export type Quality = (typeof qualities)[number];

export type Settings = {
	/** The shape of new stories: as the device is held, or always lying or standing. */
	shape: Shape;
	/** Whether the shutter clicks and a deleted page pops. */
	sounds: boolean;
	/** Whether deleting a story or a page asks the sum first, as the settings do, and whether making a video does. */
	guard: boolean;
	guardVideo: boolean;
	/** How large and how finely new pictures are kept. */
	pictures: Quality;
	/** How sharp a video is made. */
	video: Quality;
};

export const defaults: Settings = {
	shape: 'auto',
	sounds: true,
	guard: false,
	guardVideo: false,
	pictures: 'normal',
	video: 'normal'
};

/** The long side of a new story's pictures, in pixels, which is also what the camera is asked for, and their
 * JPEG quality. */
export const pictureQuality: Record<Quality, { long: number; jpeg: number }> = {
	small: { long: 960, jpeg: 0.8 },
	normal: { long: longSide, jpeg: 0.9 },
	high: { long: 1920, jpeg: 0.92 }
};

/** Where the device keeps them. */
const key = 'bubbletale:settings';

const shapes: Shape[] = ['auto', 'landscape', 'portrait'];

/** The settings in what the device kept, with the default for anything missing or not understood. */
export function readSettings(kept: string | null): Settings {
	let found: Partial<Record<keyof Settings, unknown>> = {};
	try {
		const parsed: unknown = JSON.parse(kept ?? '{}');
		if (parsed && typeof parsed === 'object') found = parsed;
	} catch {
		// Nothing to read is nothing set.
	}
	const one = <T>(options: readonly T[], value: unknown, otherwise: T) =>
		options.includes(value as T) ? (value as T) : otherwise;
	const flag = (value: unknown, otherwise: boolean) =>
		typeof value === 'boolean' ? value : otherwise;
	return {
		shape: one(shapes, found.shape, defaults.shape),
		sounds: flag(found.sounds, defaults.sounds),
		guard: flag(found.guard, defaults.guard),
		guardVideo: flag(found.guardVideo, defaults.guardVideo),
		pictures: one(qualities, found.pictures, defaults.pictures),
		video: one(qualities, found.video, defaults.video)
	};
}

/** What the device remembers under `key`: null for nothing, or undefined where it can't say, as in a browser that
 * keeps nothing, and while pages are prerendered. */
export function recall(key: string) {
	try {
		return localStorage.getItem(key);
	} catch {
		return undefined;
	}
}

/** Has the device remember `value` under `key`. Where it keeps nothing, it's forgotten once the app is closed. */
export function remember(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// What was chosen still holds until then.
	}
}

export const loadSettings = () => readSettings(recall(key) ?? null);
export const saveSettings = (settings: Settings) => remember(key, JSON.stringify(settings));
