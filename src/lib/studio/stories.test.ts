import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cover } from './cover.ts';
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
	it('keeps what was chosen for its covers: the cloth, the picture’s shape, and the stickers', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		const cover: Cover = {
			colour: 'pink',
			pattern: 'hearts',
			frame: 'cloud',
			stickers: [{ kind: 'sun', x: 0.2, y: 0.8, turn: 0.1 }]
		};
		const saved = await stories.setCover('a', cover);
		expect(saved?.cover).toEqual(cover);
		expect((await stories.getStory('a'))?.cover).toEqual(cover);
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

	it('puts its pages in a new order, and the first of them is the cover', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.addPage('a', page('two'), jpeg('2'));
		await stories.addPage('a', page('three'), jpeg('3'));
		await stories.setVoice('a', 'two', 'v', { sound: sound('hi'), seconds: 1 });
		const saved = await stories.orderPages('a', ['three', 'one', 'two']);
		expect(ids(saved)).toEqual(['three', 'one', 'two']);
		expect(ids(await stories.getStory('a'))).toEqual(['three', 'one', 'two']);
		// A page keeps what was told on it wherever it goes.
		expect(saved?.pages[2].voices.map(({ id }) => id)).toEqual(['v']);
		// A page the order doesn't name stays, after the others; one it names that's gone is left out.
		await stories.addPage('a', page('four'), jpeg('4'));
		expect(ids(await stories.orderPages('a', ['two', 'gone', 'one', 'three']))).toEqual([
			'two',
			'one',
			'three',
			'four'
		]);
		// The same order again changes nothing.
		expect(await stories.orderPages('a', ['two', 'one', 'three', 'four'])).toBeUndefined();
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

	it('takes a page’s picture again, keeping what was told and letting the mouths go', async () => {
		const mouth = { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.5 } };
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.setVoice('a', 'one', 'hedgehog', { sound: sound('hello'), seconds: 2 });
		await stories.setMouth('a', 'one', 'hedgehog', mouth);
		await stories.setMouth('a', 'one', 'fox', mouth);
		const saved = await stories.replacePicture('a', 'one', 'newer', jpeg('again'));
		const kept = saved!.pages[0];
		expect(kept.picture).toBe('newer');
		// The fox was only a mouth, so it goes with the old picture.
		expect(kept.voices.map(({ id }) => id)).toEqual(['hedgehog']);
		expect(kept.voices[0].seconds).toBe(2);
		expect(await kept.voices[0].sound?.text()).toBe('hello');
		expect(kept.voices[0]).not.toHaveProperty('mouth');
		expect(await stories.getImage('one-picture')).toBeUndefined();
		expect(await (await stories.getImage('newer'))?.text()).toBe('again');
	});

	it('tells a page in several voices, one after another, and tells one again', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.addPage('a', page('two'), jpeg('2'));
		expect((await stories.getStory('a'))!.pages[0].voices).toEqual([]);
		await stories.setVoice('a', 'one', 'hedgehog', { sound: sound('hello'), seconds: 1.5 });
		await stories.setVoice('a', 'one', 'fox', { sound: sound('hi'), seconds: 1 });
		expect(stories.voiced((await stories.getStory('a'))!)).toBe(1);
		await stories.setVoice('a', 'one', 'hedgehog', { sound: sound('again'), seconds: 3 });
		const told = (await stories.getStory('a'))!.pages[0];
		expect(told.voices.map(({ id }) => id)).toEqual(['hedgehog', 'fox']);
		expect(await told.voices[0].sound?.text()).toBe('again');
		expect(told.voices[0].seconds).toBe(3);
		expect(stories.toldVoices(told).map(({ id }) => id)).toEqual(['hedgehog', 'fox']);
		await stories.removeVoice('a', 'one', 'hedgehog');
		expect((await stories.getStory('a'))!.pages[0].voices.map(({ id }) => id)).toEqual(['fox']);
		// A page the story doesn't have isn't told.
		expect(
			await stories.setVoice('a', 'gone', 'x', { sound: sound('x'), seconds: 1 })
		).toBeUndefined();
	});

	it('has room for a few voices on a page, no more', async () => {
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		for (let at = 0; at < stories.mostVoices + 2; at++) {
			await stories.setVoice('a', 'one', `v${at}`, { sound: sound(`${at}`), seconds: 1 });
		}
		expect((await stories.getStory('a'))!.pages[0].voices).toHaveLength(stories.mostVoices);
	});

	it('draws each voice’s mouth, draws it again, and takes it away', async () => {
		const mouth = { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.55 } };
		const other = { a: { x: 0.1, y: 0.2 }, b: { x: 0.3, y: 0.2 } };
		await stories.createStory(story('a'));
		await stories.addPage('a', page('one'), jpeg('1'));
		await stories.setVoice('a', 'one', 'hedgehog', { sound: sound('hello'), seconds: 1 });
		await stories.setMouth('a', 'one', 'hedgehog', mouth);
		// A mouth drawn before its voice is told is a voice of its own.
		await stories.setMouth('a', 'one', 'fox', other);
		let voices = (await stories.getStory('a'))!.pages[0].voices;
		expect(voices.map(({ mouth }) => mouth)).toEqual([mouth, other]);
		await stories.setMouth('a', 'one', 'hedgehog');
		await stories.setMouth('a', 'one', 'fox');
		voices = (await stories.getStory('a'))!.pages[0].voices;
		// The hedgehog keeps its voice; the fox was only a mouth.
		expect(voices.map(({ id }) => id)).toEqual(['hedgehog']);
		expect(voices[0]).not.toHaveProperty('mouth');
	});

	it('reads a page from BubbleTale 0.1, with its one voice and mouth, as its only voice', async () => {
		const mouth = { a: { x: 0.4, y: 0.5 }, b: { x: 0.6, y: 0.55 } };
		const old = {
			...story('a'),
			pages: [
				{ id: 'one', picture: 'p1', voice: sound('hello'), seconds: 2, mouth },
				{ id: 'two', picture: 'p2' },
				{ id: 'three', picture: 'p3', mouth }
			]
		};
		await stories.createStory(old as unknown as Stories.Story);
		const read = (await stories.getStory('a'))!;
		expect(read.pages[0].voices).toHaveLength(1);
		expect(read.pages[0].voices[0]).toMatchObject({ id: 'one', seconds: 2, mouth });
		expect(await read.pages[0].voices[0].sound?.text()).toBe('hello');
		expect(read.pages[0]).not.toHaveProperty('voice');
		expect(read.pages[1].voices).toEqual([]);
		expect(read.pages[2].voices).toEqual([{ id: 'three', mouth }]);
		expect(stories.voiced(read)).toBe(1);
		// Changed, it's written as it's kept now.
		await stories.setVoice('a', 'one', 'fox', { sound: sound('hi'), seconds: 1 });
		const listed = (await stories.listStories())[0];
		expect(listed.pages[0].voices.map(({ id }) => id)).toEqual(['one', 'fox']);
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
