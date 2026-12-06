// The studio's state: the story being made, its pages, which one is open, and whether the camera is taking a
// new page or a page is looked at, told, and given mouths. A page can have a few voices, characters that talk one
// after another, each with its own button and mouth: a button dragged onto the picture puts its mouth there, and
// held, records its voice. The first page is the book's front cover, whose colour, pattern, picture's shape, and
// stickers are chosen here too. The camera, the microphone, and the files on the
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
import { addSticker, moveSticker, type StickerKind } from './stickers.ts';
import {
	addPage,
	createStory,
	deletePage,
	getImage,
	getStory,
	getThumbs,
	keepStories,
	mostVoices,
	orderPages,
	removeVoice,
	replacePicture,
	setCover,
	setMouth,
	setVoice,
	toldVoices,
	withVoice,
	type Page,
	type Story,
	type Voice
} from './stories.ts';
import { betweenVoices } from './timeline.ts';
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
	/** Whether a character's button is held and the microphone records, and what went wrong with it. */
	recording = $state(false);
	voiceProblem = $state<CameraProblem>();
	/** Which of the open page's voices is chosen, by its place; one past the last is a new voice, not yet told. */
	voiceAt = $state(0);
	/** Whether the open page's voices are playing, and which one is heard now. */
	speaking = $state(false);
	speakingAt = $state<number>();
	/** Whether the front cover is being decorated. */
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
	/** Whether the button was let go before the microphone had opened. */
	#released = false;
	/** Each press that opens the microphone takes a new number, so a stream that opens too late is let go. */
	#talking = 0;
	/** The last voice being finished after its button was let go, which `settled` waits for. */
	#finishing: Promise<unknown> = Promise.resolve();
	#voice: Speaking | undefined;
	/** Each hearing of a page's voices takes a new number, and stopping it does too. */
	#hearing = 0;
	/** The voices decoded, by their IDs. */
	#heard = new Map<string, AudioBuffer>();
	/** The voice the microphone is recording for: the page's ID and the voice's. */
	#telling: { page: string; voice: string } | undefined;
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

	/** The open page's chosen voice, or nothing when a new one is chosen. */
	get voice(): Voice | undefined {
		return this.page?.voices[this.voiceAt];
	}

	/** The mouth that moves now: the chosen voice's while it's told, or the one heard as the page plays. */
	get activeMouth() {
		if (this.recording) return this.voice?.mouth;
		if (this.speakingAt !== undefined) return this.page?.voices[this.speakingAt]?.mouth;
		return undefined;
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
		this.voiceAt = 0;
		this.decorating = false;
		this.retaking = false;
		this.view = 'camera';
	}

	/** The camera, to take the open page's picture again. */
	retake() {
		this.#stopVoice();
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
		this.voiceAt = 0;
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
			// The mouths were drawn on the old picture, so they go, and a voice that was only a mouth with them.
			const voices = toldVoices(page).map(({ mouth: _, ...voice }) => voice);
			this.voiceAt = 0;
			// The old thumbnail stays in the strip until the new one is made.
			this.pages[at] = { ...this.pages[at], page: { ...page, picture, voices } };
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

		const page: Page = { id: crypto.randomUUID(), picture, voices: [] };
		const after = this.page?.id;
		const at = this.pages.length ? this.index + 1 : 0;
		this.pages.splice(at, 0, { page });
		this.index = at;
		this.voiceAt = 0;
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

	/** Chooses one of the open page's voices, and plays it, so it's heard whose it is. */
	chooseVoice(at: number) {
		const page = this.page;
		if (!page || at < 0 || at >= page.voices.length || this.recording) return;
		this.#stopVoice();
		this.voiceAt = at;
		if (page.voices[at].sound) void this.hear(at);
	}

	/**
	 * Puts the mouth of the voice at `at` where its button was dragged, or a new voice's, for `at` one past the
	 * last, while there's room for one. Says whether it could.
	 */
	placeMouth(at: number, mouth: Mouth, locale: { mouthPlaced: string }) {
		if (!this.#choose(at)) return false;
		this.setMouth(mouth);
		this.announcement = locale.mouthPlaced;
		return true;
	}

	/** Records the voice at `at` while its button is held, or a new voice's, for `at` one past the last. */
	talkAs(at: number) {
		if (!this.#choose(at)) return false;
		void this.startTalking();
		return true;
	}

	/** Chooses the voice at `at`, or a new one while there's room, without playing it. */
	#choose(at: number) {
		const page = this.page;
		if (!page || at < 0 || this.recording) return false;
		if (at >= page.voices.length && page.voices.length >= mostVoices) return false;
		this.#stopVoice();
		this.voiceAt = Math.min(at, page.voices.length);
		return true;
	}

	/** Whether the open page has room for another voice. */
	get roomForVoice() {
		return Boolean(this.page && this.page.voices.length < mostVoices);
	}

	/** Changes the open page's chosen voice, or adds it, both on the page and on the device. */
	#changeVoice(
		change: (voice: Voice) => Voice | undefined,
		write: (storyId: string, pageId: string, voiceId: string) => Promise<Story | undefined>
	) {
		const page = this.page;
		if (!page || !this.story) return;
		const id = this.voice?.id ?? crypto.randomUUID();
		const voices = withVoice(page.voices, id, change);
		this.pages[this.index] = { ...this.pages[this.index], page: { ...page, voices } };
		const story = this.story.id;
		this.#write(async () => {
			const saved = await write(story, page.id, id);
			if (saved) this.story = saved;
		});
		const at = voices.findIndex((voice) => voice.id === id);
		this.voiceAt = at < 0 ? Math.max(0, Math.min(this.voiceAt, voices.length - 1)) : at;
	}

	/** A character's button is held: the microphone opens and records until it's let go. */
	async startTalking() {
		if (!this.page || this.recording) return;
		wake();
		this.#stopVoice();
		this.#telling = { page: this.page.id, voice: this.voice?.id ?? crypto.randomUUID() };
		this.voiceProblem = undefined;
		this.#released = false;
		const attempt = ++this.#talking;
		listen(true);
		try {
			const stream = await openMicrophone();
			// Let go before it opened, or pressed again meanwhile: this stream isn't needed.
			if (this.#released || attempt !== this.#talking) {
				for (const track of stream.getTracks()) track.stop();
				if (attempt === this.#talking) listen(false);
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

	/**
	 * The button is let go: what was said becomes the chosen voice, and plays back. Says whether it was told, or
	 * too short to be, or nothing was recording.
	 */
	async stopTalking(locale: {
		told: (index: number) => string;
		coverTold: string;
	}): Promise<'told' | 'short' | undefined> {
		this.#released = true;
		if (!this.recording) return undefined;
		const finishing = this.#finish(locale);
		this.#finishing = finishing;
		return finishing;
	}

	async #finish(locale: {
		told: (index: number) => string;
		coverTold: string;
	}): Promise<'told' | 'short' | undefined> {
		const telling = this.#telling;
		const at = this.index;
		// What plays meanwhile, or a stop, such as the book opening, takes a new number: the voice then isn't heard.
		const hearing = this.#hearing;
		const sound = await this.#endRecording(true);
		if (!sound || !telling) return 'short';
		const decoded = await decodeVoice(sound);
		if (!decoded || decoded.duration < shortestVoice) return 'short';
		const seconds = decoded.duration;
		this.#heard.set(telling.voice, decoded);
		const index = this.pages.findIndex(({ page }) => page.id === telling.page);
		if (index < 0 || !this.story) return undefined;
		const page = this.pages[index].page;
		const voices = withVoice(page.voices, telling.voice, (voice) => ({ ...voice, sound, seconds }));
		this.pages[index] = { ...this.pages[index], page: { ...page, voices } };
		const story = this.story.id;
		this.#write(async () => {
			const saved = await setVoice(story, page.id, telling.voice, { sound, seconds });
			if (saved) this.story = saved;
		});
		this.announcement = at ? locale.told(at) : locale.coverTold;
		if (this.page?.id !== page.id) return 'told';
		const told = voices.findIndex((voice) => voice.id === telling.voice);
		if (told >= 0) {
			this.voiceAt = told;
			if (hearing === this.#hearing) void this.hear(told);
		}
		return 'told';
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

	/**
	 * Plays the open page's voices one after another, each moving its own mouth, or only the voice at `only`; or
	 * stops them if they play.
	 */
	async hear(only?: number) {
		if (this.speaking && only === undefined) return this.#stopVoice();
		this.#stopVoice();
		const page = this.page;
		if (!page) return;
		const run = this.#hearing;
		const heard = page.voices
			.map((voice, at) => ({ voice, at }))
			.filter(({ voice, at }) => voice.sound && (only === undefined || at === only));
		if (!heard.length) return;
		wake();
		this.speaking = true;
		for (const [step, { voice, at }] of heard.entries()) {
			const decoded = this.#heard.get(voice.id) ?? (await decodeVoice(voice.sound!));
			if (run !== this.#hearing || this.page?.id !== page.id) return;
			if (!decoded) continue;
			this.#heard.set(voice.id, decoded);
			if (step > 0) {
				await new Promise((resolve) => setTimeout(resolve, betweenVoices * 1000));
				if (run !== this.#hearing) return;
			}
			const speaking = speak(decoded);
			this.#voice = speaking;
			this.speakingAt = at;
			await speaking.ended;
			if (run !== this.#hearing) return;
		}
		this.#voice = undefined;
		this.speaking = false;
		this.speakingAt = undefined;
	}

	/** Stops the page's voices playing. */
	stopHearing() {
		this.#stopVoice();
	}

	#stopVoice() {
		this.#hearing++;
		this.#voice?.stop();
		this.#voice = undefined;
		this.speaking = false;
		this.speakingAt = undefined;
	}

	/** How far the open page's mouth is open now, from the microphone while it records, or the voice as it plays. */
	mouthOpen() {
		if (this.recording) return opening(this.#listening?.loudness() ?? 0);
		if (this.#voice) return opening(this.#voice.loudness());
		return 0;
	}

	/** How loud the microphone is now, for the ring around the button held. */
	loudness() {
		return this.#listening?.loudness() ?? 0;
	}

	/** Gives the chosen voice the mouth just drawn, or takes it away with none, and plays the voice with it. */
	setMouth(mouth: Mouth | undefined) {
		if (!this.page) return;
		// A plain copy: one made from the page's state can't be kept in the device's store as it is.
		mouth = mouth && $state.snapshot(mouth);
		this.#changeVoice(
			({ mouth: _, ...voice }) => (mouth ? { ...voice, mouth } : voice.sound ? voice : undefined),
			(story, page, voice) => setMouth(story, page, voice, mouth)
		);
		if (mouth && this.voice?.sound) void this.hear(this.voiceAt);
	}

	/** Takes the chosen voice off the open page, with its mouth. */
	removeVoice() {
		if (!this.voice) return;
		this.#stopVoice();
		this.#changeVoice(
			() => undefined,
			(story, page, voice) => removeVoice(story, page, voice)
		);
	}

	/** Gives the front cover the colour, the pattern, or the picture's shape a child picked. */
	setCover(change: Partial<Cover>) {
		if (this.#changeCover(change)) tap();
	}

	/** Sticks a sticker on the front cover, by the picture's edge, a little turned. */
	addSticker(kind: StickerKind, locale: { stuck: string }) {
		const cover = this.cover;
		if (!cover) return;
		const turn = (Math.random() - 0.5) * 0.5;
		if (!this.#changeCover({ stickers: addSticker(cover.stickers, kind, turn) })) return;
		tap();
		this.announcement = locale.stuck;
	}

	/**
	 * Moves the sticker at `at` on the front cover to `to`, in shares of the cover, on top of the others, while a
	 * finger drags it, and returns its place now. `dropSticker` keeps where it ends up.
	 */
	moveSticker(at: number, to: { x: number; y: number }) {
		const cover = this.cover;
		if (!cover?.stickers[at]) return at;
		this.#cover = { ...cover, stickers: moveSticker(cover.stickers, at, to) };
		return cover.stickers.length - 1;
	}

	/** Keeps where a dragged sticker was let go. */
	dropSticker() {
		this.#changeCover({});
	}

	/** Peels the sticker at `at` off the front cover. */
	removeSticker(at: number, locale: { peeled: string }) {
		const cover = this.cover;
		if (!cover?.stickers[at]) return;
		this.#changeCover({ stickers: cover.stickers.filter((_, index) => index !== at) });
		pop();
		this.announcement = locale.peeled;
	}

	/** Shows the covers changed at once, and keeps them on the device after what's being written. */
	#changeCover(change: Partial<Cover>) {
		const story = this.story;
		const cover = this.cover;
		if (!story || !cover) return false;
		const chosen = { ...cover, ...change };
		this.#cover = chosen;
		this.#write(async () => {
			const saved = await setCover(story.id, chosen);
			if (saved) this.story = saved;
		});
		return true;
	}

	/**
	 * Moves a page to another place in the story, on the page; `moved` then keeps the new order on the device.
	 * The open page stays the one open. Whichever page is first is the front cover.
	 */
	move(from: number, to: number) {
		if (this.recording || from === to || !this.pages[from] || !this.pages[to]) return;
		const open = this.pages[this.index]?.page.id;
		const [moving] = this.pages.splice(from, 1);
		this.pages.splice(to, 0, moving);
		if (open) this.index = this.pages.findIndex(({ page }) => page.id === open);
	}

	/** Keeps the pages' order after `move`. */
	moved() {
		const story = this.story;
		if (!story) return;
		const id = story.id;
		const order = this.pages.map(({ page }) => page.id);
		this.#write(async () => {
			const saved = await orderPages(id, order);
			if (saved) this.story = saved;
		});
	}

	/** Moves the open page one place earlier or later: what dragging it in the strip does, for one press. */
	shift(by: -1 | 1, locale: { moved: (index: number) => string; movedCover: string }) {
		const to = this.index + by;
		if (this.view !== 'page' || this.recording || !this.pages[to]) return;
		this.move(this.index, to);
		this.moved();
		this.announcement = to ? locale.moved(to) : locale.movedCover;
		tap();
	}

	/** Deletes the open page, and opens the one before it, or the camera when none is left. */
	async deletePage(locale: { removed: string }) {
		const page = this.page;
		if (!page || !this.story) return;
		this.#stopVoice();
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
		// A voice being finished is written once it's decoded, so the book and the video wait for it too.
		await this.#finishing.catch(() => undefined);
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
