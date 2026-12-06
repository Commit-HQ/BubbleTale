// Makes a story's video in a worker, faster than it plays: each page's picture is read from IndexedDB, drawn, and
// encoded with the browser's own video encoder (WebCodecs), and Mediabunny writes the encoded frames into an MP4
// file, or a WebM file where the browser can't encode H.264. A page with mouths is drawn again for every frame,
// the mouth of the voice heard then as open as it's loud; any other page is the same frame for as long as it
// shows, until it turns over to the next (frames.ts). The pages' voices arrive laid along the story as one row
// of samples the page decoded, and are encoded beside the pictures, as AAC, or Opus where the browser can't
// encode that. The covers come drawn by the page (cover.ts): the front without its picture, which goes on it
// here, and the back. A browser without WebCodecs here, or one that can encode neither, says so, and the page
// records the story as it plays instead (video.ts).

import {
	AudioSample,
	AudioSampleSource,
	BufferTarget,
	CanvasSource,
	getFirstEncodableAudioCodec,
	getFirstEncodableVideoCodec,
	Mp4OutputFormat,
	Output,
	QUALITY_HIGH,
	QUALITY_MEDIUM,
	QUALITY_VERY_HIGH,
	WebMOutputFormat
} from 'mediabunny';
import type { Front } from './cover.ts';
import { decode } from './decode.ts';
import { closedAway, drawRoom, drawShown, drawTurning, turned } from './frames.ts';
import type { Mouth } from './mouth.ts';
import type { Quality } from './settings.ts';
import { getImage } from './stories.ts';
import type { Turn } from './timeline.ts';

/** A page as the worker draws it: its place in the video, and, for mouths that talk, the mouth of each told voice
 * and, for each of the page's frames, which voice is heard, -1 for none, and how far its mouth is open. */
export type VideoPage = Turn & {
	mouths?: (Mouth | undefined)[];
	who?: Int8Array;
	open?: Float32Array;
};

export type VideoJob = {
	pages: VideoPage[];
	width: number;
	height: number;
	fps: number;
	quality: Quality;
	/** The pages' voices laid along the story (voice.ts), and how many samples make a second. */
	voice?: { samples: Float32Array; rate: number };
	/** The front cover without its picture, and the back cover, at the video's size. */
	front: Front<ImageBitmap>;
	back: ImageBitmap;
};
export type VideoReply =
	| { type: 'progress'; done: number }
	| { type: 'done'; buffer: ArrayBuffer; mime: string }
	| { type: 'unsupported' }
	| { type: 'failed'; error: string };

/** Mediabunny's quality for each choice: it sets the bitrate from the pictures' size and the codec. */
const qualities = { small: QUALITY_MEDIUM, normal: QUALITY_HIGH, high: QUALITY_VERY_HIGH };

const reply = (message: VideoReply, transfer: Transferable[] = []) =>
	self.postMessage(message, { transfer });

self.onmessage = async ({ data }: MessageEvent<VideoJob>) => {
	const { pages, width, height, fps, quality, voice, front, back } = data;
	if (typeof VideoEncoder !== 'function' || typeof OffscreenCanvas !== 'function') {
		return reply({ type: 'unsupported' });
	}
	try {
		// H.264 in MP4 plays everywhere a family might send it; VP9 or VP8 in WebM is the way out.
		const codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8'], {
			width,
			height,
			frameRate: fps
		});
		if (!codec) return reply({ type: 'unsupported' });
		const mp4 = codec === 'avc';
		const canvas = new OffscreenCanvas(width, height);
		const context = canvas.getContext('2d', { alpha: false })!;
		const output = new Output({
			format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
			target: new BufferTarget()
		});
		// A key frame every two seconds, so a player can start anywhere without the file growing much.
		const source = new CanvasSource(canvas, {
			codec,
			quality: qualities[quality],
			keyFrameInterval: 2
		});
		output.addVideoTrack(source, { frameRate: fps });
		// AAC is what every phone plays in an MP4.
		let sound: AudioSampleSource | undefined;
		if (voice) {
			const supported = output.format.getSupportedAudioCodecs();
			const audioCodec = await getFirstEncodableAudioCodec(
				(['aac', 'opus'] as const).filter((candidate) => supported.includes(candidate)),
				{ numberOfChannels: 1, sampleRate: voice.rate }
			);
			if (!audioCodec) return reply({ type: 'unsupported' });
			sound = new AudioSampleSource({ codec: audioCodec, quality: qualities[quality] });
			output.addAudioTrack(sound);
		}
		await output.start();
		// The voices go in as the pictures do, up to the frame just added, so neither waits long for the other.
		let heard = 0;
		const speakUntil = async (seconds: number) => {
			if (!voice || !sound) return;
			const until = Math.min(voice.samples.length, Math.round(seconds * voice.rate));
			if (until <= heard) return;
			const sample = new AudioSample({
				data: voice.samples.slice(heard, until),
				format: 'f32',
				numberOfChannels: 1,
				sampleRate: voice.rate,
				timestamp: heard / voice.rate
			});
			heard = until;
			await sound.add(sample);
			sample.close();
		};
		const size = { width, height };
		const covers = { front, back };
		// The page that turns away, as it was last shown, and the next page, as it first shows.
		const leaving = new OffscreenCanvas(width, height);
		const coming = new OffscreenCanvas(width, height);
		const read = (page: VideoPage | undefined) =>
			page && page.kind !== 'back' ? decode(getImage, page.picture) : Promise.resolve(null);
		// The next picture decodes while this page encodes.
		let picture = await read(pages[0]);
		let upcoming = read(pages[1]);
		let frame = 0;
		for (let index = 0; index < pages.length; index++) {
			const page = pages[index];
			const after = pages[index + 1];
			const still = page.frames - (after ? page.turning : 0);
			for (let shown = 0; shown < still; shown++) {
				// A page without a mouth is drawn once and encoded again for each frame, which costs next to nothing;
				// the closed book is drawn again while it slides in.
				const moving = page.kind === 'back' && closedAway(shown - 1, fps) > 0;
				if (shown === 0 || page.open || moving)
					drawShown(context, size, covers, page, picture, shown);
				await source.add(frame++ / fps, 1 / fps);
				await speakUntil(frame / fps);
			}
			const following = await upcoming;
			if (after && still < page.frames) {
				drawShown(leaving.getContext('2d')!, size, covers, page, picture, page.frames - 1);
				// The last page's back is the back cover: turning it closes the book, with nothing under it.
				const closing = after.kind === 'back';
				if (closing) drawRoom(coming.getContext('2d')!, size);
				else drawShown(coming.getContext('2d')!, size, covers, after, following, 0);
				for (let at = 0; at < page.turning; at++) {
					const progress = turned(at, page.turning);
					const hard = page.kind === 'cover';
					drawTurning(context, size, leaving, coming, progress, hard, closing ? back : undefined);
					await source.add(frame++ / fps, 1 / fps);
					await speakUntil(frame / fps);
				}
			}
			picture?.close();
			picture = following;
			upcoming = read(pages[index + 2]);
			if (page.kind !== 'back') reply({ type: 'progress', done: index + 1 });
		}
		front.board.close();
		front.stickers?.close();
		back.close();
		await output.finalize();
		const buffer = output.target.buffer!;
		reply({ type: 'done', buffer, mime: mp4 ? 'video/mp4' : 'video/webm' }, [buffer]);
	} catch (error) {
		reply({ type: 'failed', error: String(error) });
	}
};
