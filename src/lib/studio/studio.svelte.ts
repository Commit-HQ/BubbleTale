// The studio's state: the story being made, its pages, which one is open, and whether the camera is taking a
// new page or a page is looked at, told, and given a mouth. The first page is the book's front cover, whose
// colour and pattern are chosen here too. The camera, the microphone, and the files on the
// device are each their own module; this joins them up for the page (src/routes/(app)/[[locale=locale]]/story).
// Browser-only.

import { getContext, setContext } from 'svelte';
import {
	CameraError,
	closeCamera,
	countCameras,
	facesUser,
	openCamera,
	type CameraProblem,
	type Facing
} from './camera.ts';
import { coverOf, type Cover } from './cover.ts';
import { decode } from './decode.ts';
import { coverCrop, storySize, type Size } from './geometry.ts';
import { opening, type Mouth } from './mouth.ts';
import { loadSettings, pictureQuality, type Settings } from './settings.ts';
import { Shutter } from './shutter.ts';
import {
	click,
	decodeVoice,
	listen,
	listenTo,
	mute,
	pop,
	speak,
	tap,
	wake,
	type Speaking
} from './sound.ts';
import {
	addPage,
	createStory,
	deletePage,
	getImage,
	getStory,
	getThumbs,
	keepStories,
	replacePicture,
	setCover,
	setMouth,
	setVoice,
	type Page,
	type Story
} from './stories.ts';
import { openMicrophone, VoiceRecorder } from './voice.ts';

/** What the stage shows: the camera, taking a page, or a page to look at and tell. */
export type View = 'camera' | 'page';

/** A page as the studio shows it: its record, and its thumbnail's address for the strip. */
export type PageView = { page: Page; thumb?: string };

/** A voice shorter than this was a tap, not a page told, and leaves what was told before. */
export const shortestVoice = 0.4;

/** How long the shutter rests after a picture, in milliseconds: one press is one page, however small the finger. */
export const shutterRest = 800;

/** Where the device remembers which camera was used last. */
const cameraKey = 'bubbletale:camera';

export class Studio {
	story = $state<Story>();
	pages = $state<PageView[]>([]);
	/** The page that's open, by its place in the story. */
	index = $state(0);
	view = $state<View>('camera');
	/** Whether the camera is taking the open page's picture again rather than a new page. */
	retaking = $state(false);
	/** How many pictures have been taken since the studio opened, for the shutter's rest. */
	shots = $state(0);

	/** The camera, and what went wrong with it. */
	stream = $state<MediaStream>();
	problem = $state<CameraProblem>();
	facing = $state<Facing>('environment');
	mirrored = $state(false);
	cameras = $state(1);
	/** The camera's picture size once it shows, for the viewfinder's shape before the story has one. */
	cameraSize = $state<Size>();

	/** The open page's picture, decoded, for the stage. */
	picture = $state<ImageBitmap | HTMLCanvasElement>();
	/** Whether the talk button is held and the microphone records, and what went wrong with it. */
	recording = $state(false);
	voiceProblem = $state<CameraProblem>();
	/** Whether the open page's voice is playing. */
	speaking = $state(false);
	/** Whether a finger is to draw the open page's mouth. */
	drawingMouth = $state(false);
	/** Whether the front cover's colour and pattern are being chosen. */
	decorating = $state(false);
	/** Words for a screen reader about what just happened. */
	announcement = $state('');

	settings: Settings = loadSettings();
	video: HTMLVideoElement | undefined;
	/** The canvas a picture is drawn on as it's taken, which the page shows until it's read back from the device. */
	readonly taken = typeof document === 'undefined' ? undefined : document.createElement('canvas');

	#shutter = new Shutter();
	#writes: Promise<unknown> = Promise.resolve();
	#opening = 0;
	#pictures = new Map<string, ImageBitmap>();
	#recorder: VoiceRecorder | undefined;
	#listening: { loudness: () => number; close: () => void } | undefined;
	/** Whether the talk button was let go before the microphone had opened. */
	#released = false;
	#voice: Speaking | undefined;
	#voices = new Map<string, AudioBuffer>();
	/** The covers as last chosen, which the stage shows at once, ahead of the story as it's written back. */
	#cover = $state<Cover>();

	constructor() {
		mute(!this.settings.sounds);
		try {
			const kept = localStorage.getItem(cameraKey);
			if (kept === 'user' || kept === 'environment') this.facing = kept;
		} catch {
			// The back camera, which looks at a drawing on the table.
		}
	}

	get page(): Page | undefined {
		return this.pages[this.index]?.page;
	}

	/** How the story's covers look, once it has a page. */
	get cover(): Cover | undefined {
		return this.#cover ?? (this.story && coverOf(this.story));
	}

	/** Whether the open page is the front cover, the story's first. */
	get onCover() {
		return this.view === 'page' && this.index === 0 && Boolean(this.page);
	}

	/** The shape of the stage: the story's, or what a new story's will be, from the camera. */
	get shape(): Size | undefined {
		if (this.story?.width) return { width: this.story.width, height: this.story.height };
		if (!this.cameraSize) return undefined;
		return storySize(
			this.cameraSize,
			this.settings.shape,
			pictureQuality[this.settings.pictures].long
		);
	}

	/** Opens a story that's kept, at its last page, or starts a new one. */
	async open(id: string | null) {
		const story = id ? await getStory(id).catch(() => undefined) : undefined;
		this.#cover = undefined;
		if (story?.pages.length) {
			this.story = story;
			const thumbs = await getThumbs(story.pages.map(({ picture }) => picture)).catch(
				() => new Map<string, Blob>()
			);
			this.pages = story.pages.map((page) => {
				const thumb = thumbs.get(page.picture);
				return { page, thumb: thumb && URL.createObjectURL(thumb) };
			});
			this.index = story.pages.length - 1;
			this.view = 'page';
			await this.#showPicture();
		} else {
			this.story = story;
			this.view = 'camera';
		}
		return this.story;
	}

	/** Lets everything go: the camera, the microphone, the voice, and the pictures' memory. */
	close() {
		this.stopCamera();
		this.#stopVoice();
		void this.#endRecording(false);
		this.#shutter.close();
		for (const { thumb } of this.pages) if (thumb) URL.revokeObjectURL(thumb);
		for (const bitmap of this.#pictures.values()) bitmap.close();
		this.#pictures.clear();
	}

	/** Starts the camera that faces the way chosen, for the viewfinder's video. */
	async startCamera() {
		const attempt = ++this.#opening;
		closeCamera(this.stream);
		this.stream = undefined;
		this.problem = undefined;
		try {
			const stream = await openCamera(this.facing, pictureQuality[this.settings.pictures].long);
			if (attempt !== this.#opening || this.view !== 'camera') return closeCamera(stream);
			this.stream = stream;
			this.mirrored = facesUser(stream);
			this.cameras = await countCameras();
		} catch (error) {
			if (attempt === this.#opening) {
				this.problem = error instanceof CameraError ? error.problem : 'unsupported';
			}
		}
	}

	stopCamera() {
		this.#opening++;
		closeCamera(this.stream);
		this.stream = undefined;
	}

	/** The video has its picture: its size sets the viewfinder's shape before the story has one. */
	cameraReady(video: HTMLVideoElement) {
		this.video = video;
		if (video.videoWidth) this.cameraSize = { width: video.videoWidth, height: video.videoHeight };
	}

	flip() {
		this.facing = this.facing === 'user' ? 'environment' : 'user';
		try {
			localStorage.setItem(cameraKey, this.facing);
		} catch {
			// It's this camera until the studio closes.
		}
		void this.startCamera();
	}

	/** The camera, for a new page after the open one. */
	newPage() {
		this.#stopVoice();
		this.drawingMouth = false;
		this.decorating = false;
		this.retaking = false;
		this.view = 'camera';
	}

	/** The camera, to take the open page's picture again. */
	retake() {
		this.#stopVoice();
		this.drawingMouth = false;
		this.decorating = false;
		this.retaking = true;
		this.view = 'camera';
	}

	/** Back from the camera to the open page, taking nothing. */
	cancelCamera() {
		if (!this.pages.length) return;
		this.retaking = false;
		this.view = 'page';
	}

	/** Opens a page. */
	async select(index: number) {
		if (index < 0 || index >= this.pages.length) return;
		this.#stopVoice();
		this.drawingMouth = false;
		this.decorating = false;
		this.index = index;
		this.view = 'page';
		await this.#showPicture();
	}

	/**
	 * Takes the camera's picture as a new page after the open one, or as the open page's picture again. It shows
	 * at once; its files are written a moment later, in the order things were done.
	 */
	snap(locale: { taken: (index: number) => string; coverTaken: string }) {
		const video = this.video;
		const taken = this.taken;
		if (!video?.videoWidth || !taken || this.view !== 'camera') return;
		wake();
		const quality = pictureQuality[this.settings.pictures];
		const camera = { width: video.videoWidth, height: video.videoHeight };
		const size = this.story?.width
			? { width: this.story.width, height: this.story.height }
			: storySize(camera, this.settings.shape, quality.long);
		const crop = coverCrop(camera, size);
		const files = this.#shutter.take(video, crop, size, this.mirrored, taken, quality.jpeg);
		click();
		tap();
		this.shots++;
		const picture = crypto.randomUUID();
		const thumb = files.then(({ thumb }) => URL.createObjectURL(thumb));
		// The page shows the picture just drawn while its files are made and written.
		const shown = document.createElement('canvas');
		shown.width = taken.width;
		shown.height = taken.height;
		shown.getContext('2d')!.drawImage(taken, 0, 0);

		if (this.retaking && this.page) {
			const page = this.page;
			const at = this.index;
			const { mouth: _, ...rest } = page;
			// The old thumbnail stays in the strip until the new one is made.
			this.pages[at] = { ...this.pages[at], page: { ...rest, picture } };
			this.retaking = false;
			this.view = 'page';
			this.picture = shown;
			this.#write(async () => {
				const saved = await replacePicture(this.story!.id, page.id, picture, await files);
				if (saved) this.story = saved;
			});
			void thumb.then((address) => this.#setThumb(page.id, address));
			this.announcement = at ? locale.taken(at) : locale.coverTaken;
			return;
		}

		const page: Page = { id: crypto.randomUUID(), picture };
		const after = this.page?.id;
		const at = this.pages.length ? this.index + 1 : 0;
		this.pages.splice(at, 0, { page });
		this.index = at;
		this.view = 'page';
		this.picture = shown;
		const starting = !this.story;
		if (starting) {
			this.story = {
				id: crypto.randomUUID(),
				created: Date.now(),
				updated: Date.now(),
				width: size.width,
				height: size.height,
				pages: []
			};
			// The address names the new story, so going back and forward, or reloading, comes back to it.
			this.onStarted?.(this.story.id);
		}
		const story = $state.snapshot(this.story!);
		this.#write(async () => {
			if (starting) {
				await createStory(story);
				void keepStories();
			}
			const saved = await addPage(story.id, page, await files, after);
			if (saved) this.story = saved;
		});
		void thumb.then((address) => this.#setThumb(page.id, address));
		this.announcement = at ? locale.taken(at) : locale.coverTaken;
	}

	/** Called with a new story's ID as its first page is taken. */
	onStarted: ((id: string) => void) | undefined;

	/** The talk button is pressed: the microphone opens and records until it's let go. */
	async startTalking() {
		if (!this.page || this.recording) return;
		wake();
		this.#stopVoice();
		this.voiceProblem = undefined;
		this.#released = false;
		listen(true);
		try {
			const stream = await openMicrophone();
			if (this.#released) {
				for (const track of stream.getTracks()) track.stop();
				listen(false);
				return;
			}
			this.#recorder = new VoiceRecorder(stream);
			this.#listening = listenTo(stream);
			this.#recorder.start();
			this.recording = true;
		} catch (error) {
			listen(false);
			this.voiceProblem = error instanceof CameraError ? error.problem : 'unsupported';
		}
	}

	/** The talk button is let go: what was said becomes the page's voice, and plays back. */
	async stopTalking(locale: { told: (index: number) => string; coverTold: string }) {
		this.#released = true;
		if (!this.recording) return;
		const page = this.page!;
		const at = this.index;
		const sound = await this.#endRecording(true);
		if (!sound) return;
		const voice = await decodeVoice(sound);
		if (!voice || voice.duration < shortestVoice) return;
		const seconds = voice.duration;
		this.#voices.set(page.id, voice);
		const told = { ...page, voice: sound, seconds };
		if (this.pages[at]?.page.id === page.id) this.pages[at] = { ...this.pages[at], page: told };
		this.#write(async () => {
			const saved = await setVoice(this.story!.id, page.id, { sound, seconds });
			if (saved) this.story = saved;
		});
		this.announcement = at ? locale.told(at) : locale.coverTold;
		if (this.page?.id === page.id) this.hear();
	}

	async #endRecording(keep: boolean) {
		const recorder = this.#recorder;
		this.#recorder = undefined;
		this.#listening?.close();
		this.#listening = undefined;
		this.recording = false;
		const sound = await recorder?.stop();
		listen(false);
		return keep ? sound : undefined;
	}

	/** Plays the open page's voice, or stops it if it plays. */
	async hear() {
		if (this.speaking) return this.#stopVoice();
		const page = this.page;
		if (!page?.voice) return;
		wake();
		const voice = this.#voices.get(page.id) ?? (await decodeVoice(page.voice));
		if (!voice || this.page?.id !== page.id) return;
		this.#voices.set(page.id, voice);
		const speaking = speak(voice);
		this.#voice = speaking;
		this.speaking = true;
		await speaking.ended;
		if (this.#voice === speaking) {
			this.#voice = undefined;
			this.speaking = false;
		}
	}

	#stopVoice() {
		this.#voice?.stop();
		this.#voice = undefined;
		this.speaking = false;
	}

	/** How far the open page's mouth is open now, from the microphone while it records, or the voice as it plays. */
	mouthOpen() {
		if (this.recording) return opening(this.#listening?.loudness() ?? 0);
		if (this.#voice) return opening(this.#voice.loudness());
		return 0;
	}

	/** How loud the microphone is now, for the ring around the talk button. */
	loudness() {
		return this.#listening?.loudness() ?? 0;
	}

	/** Gives the open page the mouth just drawn, or takes it away with none. */
	setMouth(mouth: Mouth | undefined) {
		const page = this.page;
		if (!page) return;
		this.drawingMouth = false;
		this.pages[this.index] = { ...this.pages[this.index], page: { ...page, mouth } };
		this.#write(async () => {
			const saved = await setMouth(this.story!.id, page.id, mouth);
			if (saved) this.story = saved;
		});
		if (mouth && page.voice) void this.hear();
	}

	/** Gives the front cover the colour or the pattern a child picked. */
	setCover(change: Partial<Cover>) {
		const story = this.story;
		const cover = this.cover;
		if (!story || !cover) return;
		const chosen = { ...cover, ...change };
		this.#cover = chosen;
		tap();
		this.#write(async () => {
			const saved = await setCover(story.id, chosen);
			if (saved) this.story = saved;
		});
	}

	/** Deletes the open page, and opens the one before it, or the camera when none is left. */
	async deletePage(locale: { removed: string }) {
		const page = this.page;
		if (!page || !this.story) return;
		this.#stopVoice();
		this.drawingMouth = false;
		this.decorating = false;
		pop();
		const at = this.index;
		const [gone] = this.pages.splice(at, 1);
		if (gone?.thumb) URL.revokeObjectURL(gone.thumb);
		this.#pictures.get(page.picture)?.close();
		this.#pictures.delete(page.picture);
		const id = this.story.id;
		this.#write(async () => {
			const saved = await deletePage(id, page.id);
			if (saved) this.story = saved;
		});
		this.announcement = locale.removed;
		if (!this.pages.length) {
			this.index = 0;
			this.picture = undefined;
			this.view = 'camera';
			return;
		}
		this.index = Math.max(0, at - 1);
		await this.#showPicture();
	}

	/** Settles once every change made so far has been written, for reading the story back whole. */
	async settled() {
		await this.#writes;
		return this.story;
	}

	#write(change: () => Promise<void>) {
		this.#writes = this.#writes.then(change).catch((error) => console.error(error));
	}

	#setThumb(pageId: string, address: string) {
		const at = this.pages.findIndex(({ page }) => page.id === pageId);
		if (at < 0) return URL.revokeObjectURL(address);
		const old = this.pages[at].thumb;
		this.pages[at] = { ...this.pages[at], thumb: address };
		if (old) URL.revokeObjectURL(old);
	}

	/** Reads the open page's picture for the stage, keeping the last few decoded for going back and forth. */
	async #showPicture() {
		const page = this.page;
		if (!page) return;
		const kept = this.#pictures.get(page.picture);
		if (kept) {
			this.picture = kept;
			return;
		}
		this.picture = undefined;
		await this.#writes;
		const bitmap = await decode(getImage, page.picture);
		if (!bitmap) return;
		if (this.page?.picture !== page.picture) return bitmap.close();
		this.#pictures.set(page.picture, bitmap);
		// A few pictures stay decoded; a tablet's memory is better spent elsewhere.
		for (const [id, old] of this.#pictures) {
			if (this.#pictures.size <= 6) break;
			if (id === page.picture) continue;
			old.close();
			this.#pictures.delete(id);
		}
		this.picture = bitmap;
	}
}

const key = Symbol('studio');

export function provideStudio(studio: Studio) {
	setContext(key, studio);
}

export function useStudio(): Studio {
	return getContext(key);
}
