import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Stories from './stories.ts';

let stories: typeof Stories;

// Each test gets an empty database, and a fresh module, which keeps its connection.
beforeEach(async () => {
	globalThis.indexedDB = new IDBFactory();
	vi.resetModules();
	stories = await import('./stories.ts');
});

const jpeg = (text: string) => ({
	image: new Blob([text], { type: 'image/jpeg' }),
	thumb: new Blob([`t${text}`], { type: 'image/jpeg' })
});
const sound = (text: string) => new Blob([text], { type: 'audio/webm' });

function story(id: string, created = Date.now()): Stories.Story {
	return { id, created, updated: created, width: 1280, height: 720, pages: [] };
}

/** A page whose picture has the page's own name, as a fresh page's does in these tests. */
const page = (id: string) => ({ id, picture: `${id}-picture` });

const ids = (saved: Stories.Story | undefined) => saved?.pages.map(({ id }) => id);

describe('a story', () => {
	it('keeps the colour and pattern chosen for its covers', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		const saved = await stories.setCover('a', { colour: 'pink', pattern: 'hearts' });
		expect(saved?.cover).toEqual({ colour: 'pink', pattern: 'hearts' });
		expect((await stories.getStory('a'))?.cover).toEqual({ colour: 'pink', pattern: 'hearts' });
		expect(ids(saved)).toEqual(['one']);
	});

	it('keeps its pages in order, each with its picture’s files', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		const saved = await stories.addPage('a', page('two'), jpeg('2'));
		expect(ids(saved)).toEqual(['one', 'two']);
		expect(ids(await stories.getStory('a'))).toEqual(['one', 'two']);
		expect(await (await stories.getImage('two-picture'))?.text()).toBe('2');
		const thumbs = await stories.getThumbs(['one-picture', 'two-picture', 'missing']);
		expect([...thumbs.keys()]).toEqual(['one-picture', 'two-picture']);
		expect(await thumbs.get('one-picture')?.text()).toBe('t1');
	});

	it('puts a new page right after the one it follows', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.addPage('a', page('three'), jpeg('3'));
		expect(ids(await stories.addPage('a', page('two'), jpeg('2'), 'one'))).toEqual([
			'one',
			'two',
			'three'
		]);
		// After a page it no longer has, at the end.
		expect(ids(await stories.addPage('a', page('four'), jpeg('4'), 'gone'))).toEqual([
			'one',
			'two',
			'three',
			'four'
		]);
	});

	it('takes a page’s picture again, keeping what was told and letting the mouth go', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.setVoice('a', 'one', { sound: sound('hello'), seconds: 2 });
		await stories.setMouth('a', 'one', { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.5 } });
		const saved = await stories.replacePicture('a', 'one', 'newer', jpeg('again'));
		const kept = saved!.pages[0];
		expect(kept.picture).toBe('newer');
		expect(kept.seconds).toBe(2);
		expect(await kept.voice?.text()).toBe('hello');
		expect(kept).not.toHaveProperty('mouth');
		expect(await stories.getImage('one-picture')).toBeUndefined();
		expect(await (await stories.getImage('newer'))?.text()).toBe('again');
	});

	it('keeps what was told on a page, replaces it, and lets it go', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.addPage('a', page('two'), jpeg('2'));
		await stories.setVoice('a', 'one', { sound: sound('hello'), seconds: 1.5 });
		expect(stories.voiced((await stories.getStory('a'))!)).toBe(1);
		await stories.setVoice('a', 'one', { sound: sound('again'), seconds: 3 });
		const told = (await stories.getStory('a'))!.pages[0];
		expect(await told.voice?.text()).toBe('again');
		expect(told.seconds).toBe(3);
		await stories.setVoice('a', 'one');
		const silent = (await stories.getStory('a'))!.pages[0];
		expect(silent).not.toHaveProperty('voice');
		expect(silent).not.toHaveProperty('seconds');
		// A page the story doesn't have isn't told.
		expect(await stories.setVoice('a', 'gone', { sound: sound('x'), seconds: 1 })).toBeUndefined();
	});

	it('draws a mouth, draws it again, and takes it away', async () => {
		const mouth = { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.55 } };
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.setMouth('a', 'one', mouth);
		expect((await stories.getStory('a'))!.pages[0].mouth).toEqual(mouth);
		await stories.setMouth('a', 'one');
		expect((await stories.getStory('a'))!.pages[0]).not.toHaveProperty('mouth');
	});

	it('deletes a page with its picture’s files', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.addPage('a', page('two'), jpeg('2'));
		expect(ids(await stories.deletePage('a', 'one'))).toEqual(['two']);
		expect(await stories.getImage('one-picture')).toBeUndefined();
		expect((await stories.getThumbs(['one-picture'])).size).toBe(0);
	});

	it('keeps no page for a story deleted meanwhile', async () => {
		await stories.createStory(story('a'));
		await stories.deleteStory('a');
		expect(await stories.addPage('a', page('late'), jpeg('1'))).toBeUndefined();
		expect(await stories.getImage('late-picture')).toBeUndefined();
	});

	it('reads full pictures together, as for the stories’ covers', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		const images = await stories.getImages(['one-picture', 'missing']);
		expect([...images.keys()]).toEqual(['one-picture']);
		expect(await images.get('one-picture')?.text()).toBe('1');
	});

	it('goes with all its pages', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.deleteStory('a');
		expect(await stories.getStory('a')).toBeUndefined();
		expect(await stories.getImage('one-picture')).toBeUndefined();
	});
});

describe('the list of stories', () => {
	it('shows stories with pages, newest first', async () => {
		await stories.createStory(story('old', 1000));
		await stories.createStory(story('new', 2000));
		await stories.addPage('old', page('one'), jpeg('1'));
		await stories.addPage('new', page('two'), jpeg('2'));
		expect((await stories.listStories()).map((s) => s.id)).toEqual(['new', 'old']);
	});

	it('leaves out a story without pages, and deletes it once it has been left a minute', async () => {
		await stories.createStory(story('started'));
		await stories.createStory(story('emptied', Date.now() - 120000));
		expect(await stories.listStories()).toEqual([]);
		await vi.waitFor(async () => expect(await stories.getStory('emptied')).toBeUndefined());
		// One just started gets its first page in a moment, so it stays.
		expect(await stories.getStory('started')).toBeDefined();
	});
});
