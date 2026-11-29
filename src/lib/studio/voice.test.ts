import { expect, it } from 'vitest';
import { layVoices } from './voice.ts';

const samples = (...values: number[]) => Float32Array.from(values);

it('has nothing to lay without a voice to hear', () => {
	expect(layVoices([], 2, 4)).toBeUndefined();
	expect(layVoices([{ samples: samples(), at: 0 }], 2, 4)).toBeUndefined();
});

it('starts each page’s voice where its page starts, with silence between', () => {
	const row = layVoices(
		[
			{ samples: samples(0.5, 0.5), at: 0 },
			{ samples: samples(-0.25), at: 1 }
		],
		2,
		4
	);
	expect(row).toEqual(samples(0.5, 0.5, 0, 0, -0.25, 0, 0, 0));
});

it('cuts a voice where the story ends, and keeps the sum within what a sound file holds', () => {
	expect(layVoices([{ samples: samples(1, 1, 1), at: 0.5 }], 1, 2)).toEqual(samples(0, 1));
	expect(
		layVoices(
			[
				{ samples: samples(0.75), at: 0 },
				{ samples: samples(0.75), at: 0 }
			],
			0.5,
			2
		)
	).toEqual(samples(1));
});
