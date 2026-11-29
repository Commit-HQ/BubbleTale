import { expect, it } from 'vitest';
import { fileName } from './video.ts';

it('names a video after when its story was started', () => {
	const story = { created: new Date(2026, 10, 29, 1, 5).getTime() };
	const video = { blob: new Blob(), extension: 'mp4' as const };
	expect(fileName('bubbletale-prica', story, video)).toBe('bubbletale-prica-2026-11-29-0105.mp4');
	expect(fileName('bubbletale-story', story, { ...video, extension: 'webm' })).toBe(
		'bubbletale-story-2026-11-29-0105.webm'
	);
});
