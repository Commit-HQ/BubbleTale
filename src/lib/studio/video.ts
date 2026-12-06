// Making a story into a video file to save or share: every page for as long as it was told (timeline.ts), its
// voice starting with its picture, and a mouth that talks along, each page turning over to the next (frames.ts),
// from the front cover to the back cover (cover.ts), which are drawn here, on the page, where the fonts are. A worker encodes it faster than it plays
// (video.worker.ts). A browser that can't encode video there, such as Safari before 16.4, or can't encode the
// voices, records the story as it plays on a canvas instead, with MediaRecorder, which takes as long as the
// story. Browser-only.

import { coverOf, frontOf, makeCanvas, renderBacks, type BackWords } from './cover.ts';
import { decode } from './decode.ts';
import { drawRoom, drawShown, drawTurning, turned, type Covers } from './frames.ts';
import { envelope, loudnessAt, opening } from './mouth.ts';
import type { Quality } from './settings.ts';
import { soundContext } from './sound.ts';
import { getImage, toldVoices, type Story, type Told } from './stories.ts';
import { lengthOf, timeline, videoFps, type Turn } from './timeline.ts';
import { layVoices, voiceRate, voiceSamples } from './voice.ts';
import type { VideoJob, VideoPage, VideoReply } from './video.worker.ts';

export type Video = { blob: Blob; extension: 'mp4' | 'webm' };

type Making = {
	/** Called as each page is done, with how many are. */
	progress: (done: number) => void;
	/** A canvas on the page, which the story plays on if it has to be recorded as it plays. */
	canvas: HTMLCanvasElement;
	signal: AbortSignal;
	/** How finely the video is encoded: "normal" unless a grown-up chose otherwise. */
	quality: Quality;
	/** The back cover's words. */
	back: BackWords;
};

/** What a recorded video may weigh, in bits a second, where the browser's recorder makes it. */
const recordedBits: Record<Quality, number> = {
	small: 2_500_000,
	normal: 5_000_000,
	high: 10_000_000
};

export class VideoUnsupported extends Error {}

/** A page of the video, with its told voices' files and their samples, for laying along the story. */
type Prepared = VideoPage & { sounds: Blob[]; samples: (Float32Array | undefined)[] };

export async function makeVideo(story: Story, making: Making): Promise<Video> {
	const size = { width: story.width, height: story.height };
	// The back cover as a closed book shows it, its spine on the right.
	const [pages, [back]] = await Promise.all([
		prepare(story),
		renderBacks(story, making.back, size, ['right'])
	]);
	const covers = { front: frontOf(size, coverOf(story)), back };
	making.signal.throwIfAborted();
	const encoded = await encode(story, pages, covers, making);
	return encoded ?? record(story, pages, covers, making);
}

/** The story's pages in the video's order, each told voice decoded, and its mouth's loudness frame by frame. */
async function prepare(story: Story): Promise<Prepared[]> {
	const turns = timeline(story.pages, videoFps);
	return Promise.all(
		turns.map(async (turn, index) => {
			const page = story.pages[index];
			if (turn.kind === 'back' || !page) return { ...turn, sounds: [], samples: [] };
			const told = toldVoices(page);
			const sounds = told.map(({ sound }) => sound);
			// A voice that can't be read is left out, rather than the video not being made.
			const samples = await Promise.all(
				sounds.map((sound) => voiceSamples(sound).catch(() => undefined))
			);
			// Copies: the story may be the studio's state, which can't be posted to a worker.
			const mouths = told.map(({ mouth }) => mouth && { a: { ...mouth.a }, b: { ...mouth.b } });
			if (!mouths.some(Boolean)) return { ...turn, sounds, samples };
			return { ...turn, mouths, ...talking(turn, told, samples), sounds, samples };
		})
	);
}

/** For each of a page's frames, which of its told voices is heard, or -1, and how far that one's mouth is open. */
function talking(turn: Turn, told: Told[], samples: (Float32Array | undefined)[]) {
	const who = new Int8Array(turn.frames).fill(-1);
	const open = new Float32Array(turn.frames);
	told.forEach((voice, index) => {
		const heard = samples[index];
		if (!voice.mouth || !heard) return;
		const levels = envelope(heard, voiceRate, videoFps);
		const first = Math.round(turn.voices[index] * videoFps);
		const last = Math.min(turn.frames, first + Math.ceil(voice.seconds * videoFps));
		for (let frame = first; frame < last; frame++) {
			who[frame] = index;
			open[frame] = opening(loudnessAt(levels, (frame - first) / videoFps, videoFps));
		}
	});
	return { who, open };
}

const videoOf = (blob: Blob): Video => ({
	blob,
	extension: blob.type.includes('mp4') ? 'mp4' : 'webm'
});

/** Encodes in a worker, or resolves undefined where the browser can't. */
async function encode(
	story: Story,
	pages: Prepared[],
	covers: Covers,
	{ progress, signal, quality }: Making
) {
	if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') return undefined;
	const [board, stickers, back] = await Promise.all([
		createImageBitmap(covers.front.board),
		covers.front.stickers && createImageBitmap(covers.front.stickers),
		createImageBitmap(covers.back)
	]);
	const front = { board, stickers, frame: covers.front.frame };
	const samples = layVoices(
		pages.flatMap(({ samples, start, voices }) =>
			samples.flatMap((heard, index) =>
				heard ? [{ samples: heard, at: start + voices[index] }] : []
			)
		),
		lengthOf(pages, videoFps)
	);
	return new Promise<Video | undefined>((resolve, reject) => {
		const worker = new Worker(new URL('./video.worker.ts', import.meta.url), { type: 'module' });
		const end = () => {
			worker.terminate();
			signal.removeEventListener('abort', abort);
		};
		const abort = () => {
			end();
			reject(signal.reason);
		};
		signal.addEventListener('abort', abort);
		// A worker that can't start, such as a module worker in an older browser, leaves recording.
		worker.onerror = () => {
			end();
			resolve(undefined);
		};
		worker.onmessage = ({ data }: MessageEvent<VideoReply>) => {
			if (data.type === 'progress') return progress(data.done);
			end();
			if (data.type === 'done') resolve(videoOf(new Blob([data.buffer], { type: data.mime })));
			else if (data.type === 'unsupported') resolve(undefined);
			else reject(new Error(data.error));
		};
		const job: VideoJob = {
			pages: pages.map(
				({ kind, id, picture, start, frames, turning, voices, mouths, who, open }) => ({
					kind,
					id,
					picture,
					start,
					frames,
					turning,
					voices,
					mouths,
					who,
					open
				})
			),
			width: story.width,
			height: story.height,
			fps: videoFps,
			quality,
			voice: samples && { samples, rate: voiceRate },
			front,
			back
		};
		const levels = job.pages.flatMap(({ who, open }) =>
			who && open ? [who.buffer, open.buffer] : []
		);
		const pictures = stickers ? [board, stickers, back] : [board, back];
		worker.postMessage(
			job,
			samples ? [samples.buffer, ...levels, ...pictures] : [...levels, ...pictures]
		);
	});
}

/** The first kind of video this browser's MediaRecorder writes, MP4 if it can. */
function recordedType() {
	if (typeof MediaRecorder !== 'function') return undefined;
	return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(
		(type) => MediaRecorder.isTypeSupported(type)
	);
}

/** Plays the story on the page's canvas once, recording it, in real time. */
async function record(
	story: Story,
	pages: Prepared[],
	covers: Covers,
	{ progress, canvas, signal, quality }: Making
): Promise<Video> {
	const type = recordedType();
	if (!type || typeof canvas.captureStream !== 'function') throw new VideoUnsupported();
	canvas.width = story.width;
	canvas.height = story.height;
	const context = canvas.getContext('2d')!;
	const size = { width: story.width, height: story.height };
	const stream = canvas.captureStream(videoFps);
	// The pages' voices play into the recording, each from its moment on its page.
	const sound = pages.some(({ sounds }) => sounds.length) ? soundContext() : undefined;
	const voices = await Promise.all(
		pages.map(({ sounds }) =>
			Promise.all(
				sounds.map(async (file) =>
					sound?.decodeAudioData(await file.arrayBuffer()).catch(() => undefined)
				)
			)
		)
	);
	const heard = voices.some((page) => page.some(Boolean))
		? sound?.createMediaStreamDestination()
		: undefined;
	if (heard) stream.addTrack(heard.stream.getAudioTracks()[0]);
	let speaking: AudioBufferSourceNode[] = [];
	const hush = () => {
		for (const node of speaking) {
			try {
				node.stop();
			} catch {
				// It had ended by itself.
			}
		}
		speaking = [];
	};
	const recorder = new MediaRecorder(stream, {
		mimeType: type,
		videoBitsPerSecond: recordedBits[quality]
	});
	const chunks: Blob[] = [];
	recorder.ondataavailable = ({ data }) => data.size && chunks.push(data);
	const stopped = new Promise((resolve) => (recorder.onstop = resolve));
	const read = (page: Prepared | undefined) =>
		page && page.kind !== 'back' ? decode(getImage, page.picture) : Promise.resolve(null);
	// The page that turns away, as it was last shown, and the next page, as it first shows.
	const leaving = makeCanvas(size);
	const coming = makeCanvas(size);
	let picture = await read(pages[0]);
	let upcoming = read(pages[1]);
	drawShown(context, size, covers, pages[0], picture, 0);
	recorder.start();
	const start = performance.now();
	try {
		for (let index = 0; index < pages.length; index++) {
			const page = pages[index];
			const after = pages[index + 1];
			const still = page.frames - (after ? page.turning : 0);
			let following: ImageBitmap | null | undefined;
			const draw = async (frame: number) => {
				if (frame < still || !after) return drawShown(context, size, covers, page, picture, frame);
				// The last page's back is the back cover: turning it closes the book, with nothing under it.
				const closing = after.kind === 'back';
				if (following === undefined) {
					following = await upcoming;
					drawShown(leaving.getContext('2d')!, size, covers, page, picture, page.frames - 1);
					if (closing) drawRoom(coming.getContext('2d')!, size);
					else drawShown(coming.getContext('2d')!, size, covers, after, following, 0);
				}
				const progress = turned(frame - still, page.turning);
				const hard = page.kind === 'cover';
				drawTurning(
					context,
					size,
					leaving,
					coming,
					progress,
					hard,
					closing ? covers.back : undefined
				);
			};
			await draw(0);
			hush();
			if (sound && heard) {
				voices[index].forEach((voice, at) => {
					if (!voice) return;
					const node = sound.createBufferSource();
					node.buffer = voice;
					node.connect(heard);
					node.start(sound.currentTime + page.voices[at]);
					speaking.push(node);
				});
			}
			// Wait for the page's frames to end, measured from the start so delays don't add up, drawing it every
			// frame: a talking mouth moves, a page turns, and the canvas's stream only takes a frame when the canvas
			// is drawn, so a still last page would otherwise end where it began.
			const shown = start + page.start * 1000;
			const until = shown + (page.frames / videoFps) * 1000;
			while (performance.now() < until) {
				signal.throwIfAborted();
				await new Promise((resolve) => requestAnimationFrame(resolve));
				await draw(Math.floor(((performance.now() - shown) / 1000) * videoFps));
			}
			if (following === undefined) following = await upcoming;
			picture?.close();
			picture = following;
			upcoming = read(pages[index + 2]);
			if (page.kind !== 'back') progress(index + 1);
		}
	} finally {
		hush();
		recorder.stop();
		await stopped;
		for (const track of stream.getTracks()) track.stop();
	}
	return videoOf(new Blob(chunks, { type: type.split(';')[0] }));
}

/** The name a story's video is saved under, such as “bubbletale-prica-2026-11-29-0105.mp4”. */
export function fileName(base: string, story: Pick<Story, 'created'>, video: Video) {
	const date = new Date(story.created);
	const pad = (part: number) => String(part).padStart(2, '0');
	const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	return `${base}-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.${video.extension}`;
}

/** Whether this device can hand a video to another app, such as the photo library or a messaging app. */
export function canShare(file: File) {
	try {
		return (
			typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true
		);
	} catch {
		return false;
	}
}
