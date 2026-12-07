// The stories a device keeps, in IndexedDB, which pages and workers share: each story's record, and each of its
// pages' pictures as two JPEG files, the picture itself and its thumbnail for the strip. Records and files are
// in separate stores, so opening a story reads its small thumbnails and never every full picture. A page's voices
// are part of the story's record: the browser keeps such files beside the record and reads one only when it's
// played. Nothing here leaves the device.
//
// Every change is one transaction: a picture's files arrive together with its page, so a story never names a
// picture it doesn't have. Transactions that change the same stores run in the order they're made, and the
// studio makes its changes one after another (src/lib/studio/studio.svelte.ts).

import type { Cover } from './cover.ts';
import type { Mouth } from './mouth.ts';

/**
 * One of the characters that talk on a page: what was said, recorded while its button was held, and the line
 * across the mouth that says it (mouth.ts). A voice may have its mouth before it's told, and a narrator's none.
 */
export type Voice = {
	/** The voice's own ID, which stays when it's told again. */
	id: string;
	/** What was said, in whatever sound file the browser records, and how long it is. */
	sound?: Blob;
	seconds?: number;
	mouth?: Mouth;
};

/** A voice that has been told. */
export type Told = Voice & { sound: Blob; seconds: number };

export type Page = {
	/** The page's own ID, which stays when its picture is taken again. */
	id: string;
	/** Its picture's files, by this ID in the `images` and `thumbs` stores. A new picture gets a new ID. */
	picture: string;
	/** The characters that talk on it, in the order they're heard. */
	voices: Voice[];
};

export type Story = {
	id: string;
	/** When the story was started, and last changed, in milliseconds since 1970. */
	created: number;
	updated: number;
	/** The size of its pictures, in pixels (geometry.ts): every page of a book has the same shape. */
	width: number;
	height: number;
	/** Its pages, in the order they're read. The first is the book's front cover (cover.ts). */
	pages: Page[];
	/**
	 * The covers as the child chose them: the cloth's colour and pattern, the shape of the front cover's picture,
	 * and the stickers on it. Until then they come from the story's ID, and a story from 0.2 has no shape or
	 * stickers kept (coverOf).
	 */
	cover?: Partial<Cover>;
};

/** How many characters can talk on one page: enough for a conversation, few enough to tell apart. */
export const mostVoices = 4;

/** A page's voices that have been told, in the order they're heard. */
export const toldVoices = (page: Pick<Page, 'voices'>) =>
	page.voices.filter((voice): voice is Told => Boolean(voice.sound && voice.seconds));

/** Whether anything was told on a page. */
export const isTold = (page: Pick<Page, 'voices'>) => toldVoices(page).length > 0;

/** How many of a story's pages have something told on them. */
export const voiced = (story: Pick<Story, 'pages'>) => story.pages.filter(isTold).length;

/** A page as BubbleTale 0.1 kept it, with one voice and one mouth, or as it's kept now. */
type KeptPage = Omit<Page, 'voices'> & {
	voices?: Voice[];
	voice?: Blob;
	seconds?: number;
	mouth?: Mouth;
};

/** A page as it's kept now: one from 0.1 has its voice and mouth as its only voice. */
export function pageOf(kept: KeptPage): Page {
	const { voices, voice, seconds, mouth, ...page } = kept;
	if (voices) return { ...page, voices };
	if (!voice && !mouth) return { ...page, voices: [] };
	const only: Voice = { id: page.id };
	if (voice) Object.assign(only, { sound: voice, seconds: seconds ?? 0 });
	if (mouth) only.mouth = mouth;
	return { ...page, voices: [only] };
}

/** A story with its pages as they're kept now. */
function storyOf(story: Story): Story {
	return { ...story, pages: story.pages.map(pageOf) };
}

/**
 * Changes one voice of a page's voices, by its ID, or adds it after the others with what `change` gives it.
 * `change` gets the voice as it is, or an empty one, and returns it changed, or undefined to take it out.
 */
export function withVoice(
	voices: Voice[],
	id: string,
	change: (voice: Voice) => Voice | undefined
): Voice[] {
	const at = voices.findIndex((voice) => voice.id === id);
	const changed = change(at < 0 ? { id } : voices[at]);
	if (at < 0) return changed && voices.length < mostVoices ? [...voices, changed] : voices;
	if (!changed) return voices.filter((voice) => voice.id !== id);
	return voices.map((voice, index) => (index === at ? changed : voice));
}

const name = 'bubbletale';
const version = 1;

let opening: Promise<IDBDatabase> | undefined;

/** The database, opened once and kept open while the page or worker runs. */
function database() {
	opening ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(name, version);
		request.onupgradeneeded = () => {
			const db = request.result;
			db.createObjectStore('stories', { keyPath: 'id' });
			db.createObjectStore('images');
			db.createObjectStore('thumbs');
		};
		request.onsuccess = () => {
			const db = request.result;
			// A newer version of the app open in another tab asks for the database to upgrade it. This one lets go,
			// and opens it again the next time it needs it.
			db.onversionchange = () => {
				db.close();
				opening = undefined;
			};
			db.onclose = () => (opening = undefined);
			resolve(db);
		};
		request.onerror = () => {
			opening = undefined;
			reject(request.error);
		};
	});
	return opening;
}

/** Settles when a transaction has been written, or fails with why it wasn't. */
function done(transaction: IDBTransaction) {
	return new Promise<void>((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => reject(transaction.error);
		transaction.onabort = () =>
			reject(transaction.error ?? new DOMException('Aborted', 'AbortError'));
	});
}

/** The value a request read, once its transaction has finished. */
async function read<T>(
	stores: string | string[],
	query: (transaction: IDBTransaction) => IDBRequest<T>
) {
	const transaction = (await database()).transaction(stores, 'readonly');
	const request = query(transaction);
	await done(transaction);
	return request.result;
}

/**
 * Changes a story in one transaction with its pictures: `change` gets the story as stored and returns it
 * changed, or undefined to change nothing, as when the story was deleted meanwhile. Resolves with the story as
 * saved.
 */
async function changeStory(
	id: string,
	change: (story: Story, transaction: IDBTransaction) => Story | undefined
): Promise<Story | undefined> {
	const transaction = (await database()).transaction(['stories', 'images', 'thumbs'], 'readwrite');
	const stories = transaction.objectStore('stories');
	let saved: Story | undefined;
	const reading = stories.get(id) as IDBRequest<Story | undefined>;
	reading.onsuccess = () => {
		const story = reading.result;
		saved = story && change(storyOf(story), transaction);
		if (saved) stories.put(saved);
	};
	await done(transaction);
	return saved;
}

/** Keeps a picture's two files, the picture and its thumbnail, in a transaction that changes their stores. */
function putFiles(
	transaction: IDBTransaction,
	picture: string,
	files: { image: Blob; thumb: Blob }
) {
	transaction.objectStore('images').put(files.image, picture);
	transaction.objectStore('thumbs').put(files.thumb, picture);
}

/** Deletes a picture's two files. */
function deleteFiles(transaction: IDBTransaction, picture: string) {
	transaction.objectStore('images').delete(picture);
	transaction.objectStore('thumbs').delete(picture);
}

/** Changes one page of a story, if the story still has it. */
function changePage(
	storyId: string,
	pageId: string,
	change: (page: Page, transaction: IDBTransaction) => Page | undefined
) {
	return changeStory(storyId, (story, transaction) => {
		const index = story.pages.findIndex((page) => page.id === pageId);
		if (index < 0) return undefined;
		const changed = change(story.pages[index], transaction);
		if (!changed) return undefined;
		const pages = story.pages.map((page, at) => (at === index ? changed : page));
		return { ...story, pages, updated: Date.now() };
	});
}

/**
 * Every story with a page, newest first. A story left without one, by deleting every page, is deleted here,
 * once it hasn't changed for a minute: a story just started gets its first page a moment after its record.
 */
export async function listStories(): Promise<Story[]> {
	const stories = (await read<Story[]>('stories', (t) => t.objectStore('stories').getAll())).map(
		storyOf
	);
	const empty = stories.filter(
		(story) => story.pages.length === 0 && story.updated < Date.now() - 60000
	);
	if (empty.length) void Promise.all(empty.map((story) => deleteStory(story.id))).catch(() => {});
	return stories.filter((story) => story.pages.length > 0).sort((a, b) => b.created - a.created);
}

export async function getStory(id: string) {
	const story = await read<Story | undefined>('stories', (t) => t.objectStore('stories').get(id));
	return story && storyOf(story);
}

/** Saves a new story, which gets its pages with `addPage`. */
export async function createStory(story: Story) {
	const transaction = (await database()).transaction('stories', 'readwrite');
	transaction.objectStore('stories').add(story);
	await done(transaction);
}

/** Adds a page with its picture after the page `after`, or at the end. Resolves with the story, or undefined if
 * it has been deleted. */
export function addPage(
	storyId: string,
	added: { id: string; picture: string },
	files: { image: Blob; thumb: Blob },
	after?: string
) {
	return changeStory(storyId, (story, transaction) => {
		const page: Page = { id: added.id, picture: added.picture, voices: [] };
		putFiles(transaction, page.picture, files);
		const at = after === undefined ? -1 : story.pages.findIndex(({ id }) => id === after);
		const pages =
			at < 0
				? [...story.pages, page]
				: [...story.pages.slice(0, at + 1), page, ...story.pages.slice(at + 1)];
		return { ...story, pages, updated: Date.now() };
	});
}

/** Gives a page a new picture, keeping its voices, and deletes the old picture's files. The mouths drawn on the
 * old picture go with it, and so does a voice that was only a mouth. */
export function replacePicture(
	storyId: string,
	pageId: string,
	picture: string,
	files: { image: Blob; thumb: Blob }
) {
	return changePage(storyId, pageId, (page, transaction) => {
		deleteFiles(transaction, page.picture);
		putFiles(transaction, picture, files);
		return { ...page, picture, voices: retakenVoices(page) };
	});
}

/** A voice given what was said, in place of what it had. */
export const toldAs =
	(told: { sound: Blob; seconds: number }) =>
	(voice: Voice): Voice => ({ ...voice, sound: told.sound, seconds: told.seconds });

/** A voice given a mouth, in place of the one it had, or none; a voice that was only a mouth goes with it. */
export const mouthedAs =
	(mouth?: Mouth) =>
	({ mouth: _, ...voice }: Voice): Voice | undefined =>
		mouth ? { ...voice, mouth } : voice.sound ? voice : undefined;

/** A page's voices for a new picture: those told, without the mouths drawn on the old one. */
export const retakenVoices = (page: Pick<Page, 'voices'>): Voice[] =>
	toldVoices(page).map(({ mouth: _, ...voice }) => voice);

/** Changes one voice of a page as `withVoice` does, if the story still has the page. */
export function changeVoice(
	storyId: string,
	pageId: string,
	voiceId: string,
	change: (voice: Voice) => Voice | undefined
) {
	return changePage(storyId, pageId, (page) => ({
		...page,
		voices: withVoice(page.voices, voiceId, change)
	}));
}

/** Gives a voice of a page what was said, in place of what it had, or tells a new voice after the others. */
export function setVoice(
	storyId: string,
	pageId: string,
	voiceId: string,
	told: { sound: Blob; seconds: number }
) {
	return changeVoice(storyId, pageId, voiceId, toldAs(told));
}

/** Draws the mouth of a page's voice, in place of the one it had, or takes it away with none. A voice that was
 * only a mouth goes with it. */
export function setMouth(storyId: string, pageId: string, voiceId: string, mouth?: Mouth) {
	return changeVoice(storyId, pageId, voiceId, mouthedAs(mouth));
}

/** Takes a voice out of a page, with its mouth. */
export function removeVoice(storyId: string, pageId: string, voiceId: string) {
	return changeVoice(storyId, pageId, voiceId, () => undefined);
}

/** Gives a story's covers what was chosen: the cloth's colour and pattern, the picture's shape, and the stickers. */
export function setCover(storyId: string, cover: Cover) {
	const { colour, pattern, frame, stickers } = cover;
	return changeStory(storyId, (story) => ({
		...story,
		// Copies, since what the studio passes may be its state, which IndexedDB can't keep.
		cover: { colour, pattern, frame, stickers: stickers.map((sticker) => ({ ...sticker })) },
		updated: Date.now()
	}));
}

/**
 * Puts a story's pages in the order of their IDs in `order`. A page it doesn't name, such as one taken while
 * the order was being written, stays after them. Whichever page is first is the front cover.
 */
export function orderPages(storyId: string, order: string[]) {
	return changeStory(storyId, (story) => {
		const named = new Set(order);
		const byId = new Map(story.pages.map((page) => [page.id, page]));
		const pages = [
			...order.flatMap((id) => byId.get(id) ?? []),
			...story.pages.filter(({ id }) => !named.has(id))
		];
		if (pages.every((page, index) => page === story.pages[index])) return undefined;
		return { ...story, pages, updated: Date.now() };
	});
}

/** Takes a page out of a story and deletes its picture's files. */
export function deletePage(storyId: string, pageId: string) {
	return changeStory(storyId, (story, transaction) => {
		const page = story.pages.find(({ id }) => id === pageId);
		if (!page) return undefined;
		deleteFiles(transaction, page.picture);
		return { ...story, pages: story.pages.filter(({ id }) => id !== pageId), updated: Date.now() };
	});
}

/** Deletes a story with all its pages. */
export async function deleteStory(id: string) {
	const transaction = (await database()).transaction(['stories', 'images', 'thumbs'], 'readwrite');
	const stories = transaction.objectStore('stories');
	const reading = stories.get(id) as IDBRequest<Story | undefined>;
	reading.onsuccess = () => {
		for (const page of reading.result?.pages ?? []) {
			deleteFiles(transaction, page.picture);
		}
		stories.delete(id);
	};
	await done(transaction);
}

/** A picture, full size, as JPEG. */
export function getImage(pictureId: string) {
	return read<Blob | undefined>('images', (t) => t.objectStore('images').get(pictureId));
}

/** The given pictures' files from one store, read in one transaction. Pictures without one are left out. */
async function getFiles(store: 'images' | 'thumbs', pictureIds: string[]) {
	const transaction = (await database()).transaction(store, 'readonly');
	const files = transaction.objectStore(store);
	const requests = pictureIds.map(
		(id) => [id, files.get(id) as IDBRequest<Blob | undefined>] as const
	);
	await done(transaction);
	const found = new Map<string, Blob>();
	for (const [id, request] of requests) if (request.result) found.set(id, request.result);
	return found;
}

/** The thumbnails of the given pictures, for the strip. */
export function getThumbs(pictureIds: string[]) {
	return getFiles('thumbs', pictureIds);
}

/** The given pictures, full size, such as each story's cover for the stories' page, or a book's pages. */
export function getImages(pictureIds: string[]) {
	return getFiles('images', pictureIds);
}

/**
 * Asks the browser to keep the stories even when the device runs low on space. Browsers decide by themselves,
 * often by whether the site is installed, and some never ask the person; a refusal changes nothing.
 */
export async function keepStories() {
	try {
		if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.();
	} catch {
		// Storage that may be cleared is still storage.
	}
}
