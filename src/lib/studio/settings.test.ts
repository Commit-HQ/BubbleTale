import { expect, it } from 'vitest';
import { defaults, readSettings, type Settings } from './settings.ts';

const chosen: Settings = {
	shape: 'portrait',
	sounds: false,
	guard: true,
	guardVideo: true,
	pictures: 'high',
	video: 'small'
};

it('starts with the defaults, on a device that has kept nothing', () => {
	expect(readSettings(null)).toEqual(defaults);
	expect(readSettings('not JSON')).toEqual(defaults);
	expect(readSettings('null')).toEqual(defaults);
});

it('reads back what was chosen', () => {
	expect(readSettings(JSON.stringify(chosen))).toEqual(chosen);
});

it('keeps the default for anything it doesn’t understand', () => {
	const kept = { shape: 'round', sounds: 'yes', pictures: 'huge', video: 'high' };
	expect(readSettings(JSON.stringify(kept))).toEqual({ ...defaults, video: 'high' });
});
