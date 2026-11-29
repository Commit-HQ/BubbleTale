// The stories a device keeps, in IndexedDB, which pages and workers share: each story's record, and each of its
// pages' pictures as two JPEG files, the picture itself and its thumbnail for the strip. Records and files are
// in separate stores, so opening a story reads its small thumbnails and never every full picture. A page's voice
// is part of the story's record: the browser keeps such a file beside the record and reads it only when it's
// played. Nothing here leaves the device.
//
// Every change is one transaction: a picture's files arrive together with its page, so a story never names a
// picture it doesn't have. Transactions that change the same stores run in the order they're made, and the
// studio makes its changes one after another (src/lib/studio/studio.svelte.ts).

import type { Cover } from './cover.ts';
import type { Mouth } from './mouth.ts';

export type Page = {
	/** The page's own ID, which stays when its picture is taken again. */
	id: string;
	/** Its picture's files, by this ID in the `images` and `thumbs` stores. A new picture gets a new ID. */
	picture: string;
	/** What the child said on this page, in whatever sound file the browser records, and how long it is. */
	voice?: Blob;
	seconds?: number;
	/** The line across a mouth that talks with the voice (mouth.ts). */
	mouth?: Mouth;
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
	/** The covers' colour and pattern, as the child chose them; until then they come from the story's ID. */
	cover?: Cover;
};

/** How many of a story's pages have a voice. */
export const voiced = (story: Pick<Story, 'pages'>) =>
	story.pages.filter((page) => page.voice).length;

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
		saved = story && change(story, transaction);
		if (saved) stories.put(saved);
	};
	await done(transaction);
	return saved;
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
	const stories = await read<Story[]>('stories', (t) => t.objectStore('stories').getAll());
	const empty = stories.filter(
		(story) => story.pages.length === 0 && story.updated < Date.now() - 60000
	);
	if (empty.length) void Promise.all(empty.map((story) => deleteStory(story.id))).catch(() => {});
	return stories.filter((story) => story.pages.length > 0).sort((a, b) => b.created - a.created);
}

export function getStory(id: string) {
	return read<Story | undefined>('stories', (t) => t.objectStore('stories').get(id));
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
	page: { id: string; picture: string },
	files: { image: Blob; thumb: Blob },
	after?: string
) {
	return changeStory(storyId, (story, transaction) => {
		transaction.objectStore('images').put(files.image, page.picture);
		transaction.objectStore('thumbs').put(files.thumb, page.picture);
		const at = after === undefined ? -1 : story.pages.findIndex(({ id }) => id === after);
		const pages =
			at < 0
				? [...story.pages, page]
				: [...story.pages.slice(0, at + 1), page, ...story.pages.slice(at + 1)];
		return { ...story, pages, updated: Date.now() };
	});
}

/** Gives a page a new picture, keeping its voice, and deletes the old picture's files. A mouth drawn on the old
 * picture goes with it. */
export function replacePicture(
	storyId: string,
	pageId: string,
	picture: string,
	files: { image: Blob; thumb: Blob }
) {
	return changePage(storyId, pageId, ({ mouth: _, ...page }, transaction) => {
		const images = transaction.objectStore('images');
		const thumbs = transaction.objectStore('thumbs');
		images.delete(page.picture);
		thumbs.delete(page.picture);
		images.put(files.image, picture);
		thumbs.put(files.thumb, picture);
		return { ...page, picture };
	});
}

/** Gives a page what was said on it, in place of what it had, or takes it away with none. */
export function setVoice(
	storyId: string,
	pageId: string,
	voice?: { sound: Blob; seconds: number }
) {
	return changePage(storyId, pageId, ({ voice: _, seconds: __, ...page }) =>
		voice ? { ...page, voice: voice.sound, seconds: voice.seconds } : page
	);
}

/** Draws a page's mouth, in place of the one it had, or takes it away with none. */
export function setMouth(storyId: string, pageId: string, mouth?: Mouth) {
	return changePage(storyId, pageId, ({ mouth: _, ...page }) =>
		mouth ? { ...page, mouth } : page
	);
}

/** Gives a story's covers the colour and pattern chosen. */
export function setCover(storyId: string, cover: Cover) {
	return changeStory(storyId, (story) => ({
		...story,
		cover: { colour: cover.colour, pattern: cover.pattern },
		updated: Date.now()
	}));
}

/** Takes a page out of a story and deletes its picture's files. */
export function deletePage(storyId: string, pageId: string) {
	return changeStory(storyId, (story, transaction) => {
		const page = story.pages.find(({ id }) => id === pageId);
		if (!page) return undefined;
		transaction.objectStore('images').delete(page.picture);
		transaction.objectStore('thumbs').delete(page.picture);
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
			transaction.objectStore('images').delete(page.picture);
			transaction.objectStore('thumbs').delete(page.picture);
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
