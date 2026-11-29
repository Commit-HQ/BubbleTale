// Making a story into a video file to save or share: every page for as long as it was told (timeline.ts), its
// voice starting with its picture, and a mouth that talks along, from the front cover to the back cover
// (cover.ts), which are drawn here, on the page, where the fonts are. A worker encodes it faster than it plays
// (video.worker.ts). A browser that can't encode video there, such as Safari before 16.4, or can't encode the
// voices, records the story as it plays on a canvas instead, with MediaRecorder, which takes as long as the
// story. Browser-only.

import { coverOf, drawFront, frontBoard, renderBacks, type BackWords } from './cover.ts';
import { decode } from './decode.ts';
import { drawTalking, envelope, loudnessAt, opening } from './mouth.ts';
import type { Quality } from './settings.ts';
import { soundContext } from './sound.ts';
import { getImage, type Story } from './stories.ts';
import { lengthOf, timeline, videoFps } from './timeline.ts';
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

/** A page of the video, with its voice decoded, for laying along the story and for its mouth. */
type Told = VideoPage & { voice?: Blob; samples?: Float32Array };

/** The covers at the video's size: the front without its picture, and the back. */
type Covers = { front: CanvasImageSource; back: HTMLCanvasElement };

export async function makeVideo(story: Story, making: Making): Promise<Video> {
	const size = { width: story.width, height: story.height };
	// The back cover as a closed book shows it, its spine on the right.
	const [pages, [back]] = await Promise.all([
		prepare(story),
		renderBacks(story, making.back, size, ['right'])
	]);
	const covers = { front: frontBoard(size, coverOf(story)), back };
	making.signal.throwIfAborted();
	const encoded = await encode(story, pages, covers, making);
	return encoded ?? record(story, pages, covers, making);
}

/** The story's pages in the video's order, each told page's voice decoded, and a talking mouth's loudness. */
async function prepare(story: Story): Promise<Told[]> {
	const turns = timeline(story.pages, videoFps);
	return Promise.all(
		turns.map(async (turn, index) => {
			const page = story.pages[index];
			if (turn.kind === 'back' || !page) return turn;
			// A voice that can't be read is left out, rather than the video not being made.
			const samples = page.voice
				? await voiceSamples(page.voice).catch(() => undefined)
				: undefined;
			const levels = page.mouth && samples ? envelope(samples, voiceRate, videoFps) : undefined;
			return { ...turn, mouth: page.mouth, levels, voice: page.voice, samples };
		})
	);
}

const videoOf = (blob: Blob): Video => ({
	blob,
	extension: blob.type.includes('mp4') ? 'mp4' : 'webm'
});

/** Encodes in a worker, or resolves undefined where the browser can't. */
async function encode(
	story: Story,
	pages: Told[],
	covers: Covers,
	{ progress, signal, quality }: Making
) {
	if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') return undefined;
	const [front, back] = await Promise.all([
		createImageBitmap(covers.front),
		createImageBitmap(covers.back)
	]);
	const samples = layVoices(
		pages.flatMap(({ samples, start }) => (samples ? [{ samples, at: start }] : [])),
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
			pages: pages.map(({ kind, id, picture, start, frames, mouth, levels }) => ({
				kind,
				id,
				picture,
				start,
				frames,
				// A copy: the story may be the studio's state, which can't be posted to a worker.
				mouth: mouth && { a: { ...mouth.a }, b: { ...mouth.b } },
				levels
			})),
			width: story.width,
			height: story.height,
			fps: videoFps,
			quality,
			voice: samples && { samples, rate: voiceRate },
			front,
			back
		};
		const levels = job.pages.flatMap(({ levels }) => (levels ? [levels.buffer] : []));
		const pictures = [front, back];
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
	pages: Told[],
	covers: Covers,
	{ progress, canvas, signal, quality }: Making
): Promise<Video> {
	const type = recordedType();
	if (!type || typeof canvas.captureStream !== 'function') throw new VideoUnsupported();
	canvas.width = story.width;
	canvas.height = story.height;
	const context = canvas.getContext('2d')!;
	const size = { width: story.width, height: story.height };
	const box = { x: 0, y: 0, ...size };
	const stream = canvas.captureStream(videoFps);
	// The pages' voices play into the recording, each from the moment its page shows.
	const told = pages.filter(({ voice }) => voice);
	const sound = told.length ? soundContext() : undefined;
	const voices = new Map<string, AudioBuffer>();
	for (const page of told) {
		const buffer = await sound
			?.decodeAudioData(await page.voice!.arrayBuffer())
			.catch(() => undefined);
		if (buffer) voices.set(page.id, buffer);
	}
	const heard = voices.size ? sound?.createMediaStreamDestination() : undefined;
	if (heard) stream.addTrack(heard.stream.getAudioTracks()[0]);
	let speaking: AudioBufferSourceNode | undefined;
	const hush = () => {
		try {
			speaking?.stop();
		} catch {
			// It had ended by itself.
		}
		speaking = undefined;
	};
	const recorder = new MediaRecorder(stream, {
		mimeType: type,
		videoBitsPerSecond: recordedBits[quality]
	});
	const chunks: Blob[] = [];
	recorder.ondataavailable = ({ data }) => data.size && chunks.push(data);
	const stopped = new Promise((resolve) => (recorder.onstop = resolve));
	const read = (page: Told | undefined) =>
		page && page.kind !== 'back' ? decode(getImage, page.picture) : Promise.resolve(null);
	let next = read(pages[0]);
	let picture = await next;
	if (picture) drawFront(context, size, covers.front, picture, undefined, 0);
	recorder.start();
	const start = performance.now();
	try {
		for (let index = 0; index < pages.length; index++) {
			const page = pages[index];
			if (index > 0) picture = await next;
			if (index + 1 < pages.length) next = read(pages[index + 1]);
			const draw = (seconds: number) => {
				if (page.kind === 'back')
					return context.drawImage(covers.back, 0, 0, size.width, size.height);
				if (!picture) return;
				const open = page.levels ? opening(loudnessAt(page.levels, seconds, videoFps)) : 0;
				if (page.kind === 'cover')
					drawFront(context, size, covers.front, picture, page.mouth, open);
				else drawTalking(context, picture, box, page.mouth, open);
			};
			draw(0);
			const voice = voices.get(page.id);
			if (sound && heard && voice) {
				hush();
				speaking = sound.createBufferSource();
				speaking.buffer = voice;
				speaking.connect(heard);
				speaking.start();
			}
			// Wait for the page's frames to end, measured from the start so delays don't add up, drawing it every
			// frame: a talking mouth moves, and the canvas's stream only takes a frame when the canvas is drawn,
			// so a still last page would otherwise end where it began.
			const shown = start + page.start * 1000;
			const until = shown + (page.frames / videoFps) * 1000;
			while (performance.now() < until) {
				signal.throwIfAborted();
				await new Promise((resolve) => requestAnimationFrame(resolve));
				draw((performance.now() - shown) / 1000);
			}
			picture?.close();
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
