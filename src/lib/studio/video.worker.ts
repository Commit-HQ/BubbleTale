// Makes a story's video in a worker, faster than it plays: each page's picture is read from IndexedDB, drawn, and
// encoded with the browser's own video encoder (WebCodecs), and Mediabunny writes the encoded frames into an MP4
// file, or a WebM file where the browser can't encode H.264. A page is drawn again whenever its mouth has moved,
// the mouth of the voice heard then as open as it's loud, and for each frame of its turn over to the next
// (frames.ts); otherwise it's the same frame for as long as it shows. The pages' voices arrive laid along the
// story as one row of samples the page decoded, and are encoded beside the pictures, as AAC, or Opus where the
// browser can't encode that. The covers come drawn by the page (cover.ts): the front without its picture, which
// goes on it here, and the back. A browser without WebCodecs here, or one that can encode neither, says so, and
// the page records the story as it plays instead (video.ts).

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
import { changes, filming } from './frames.ts';
import type { Mouth } from './mouth.ts';
import type { Quality } from './settings.ts';
import { videoFps as fps, type Turn } from './timeline.ts';

/** A page as the worker draws it: its place in the video, and, where a mouth talks, the mouth of each told voice
 * and, for each of the page's frames, which voice is heard, -1 for none, and how far its mouth is open. */
export type VideoPage = Turn & {
	talk?: { mouths: (Mouth | undefined)[]; who: Int16Array; open: Float32Array };
};

export type VideoJob = {
	pages: VideoPage[];
	width: number;
	height: number;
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
	const { pages, width, height, quality, voice, front, back } = data;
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
		const draw = filming(context, { width, height }, { front, back }, pages);
		let frame = 0;
		for (const [index, page] of pages.entries()) {
			for (let at = 0; at < page.frames; at++) {
				// A frame that looks like the one before it is only encoded again, which costs next to nothing.
				if (changes(page, at)) await draw(index, at);
				await source.add(frame++ / fps, 1 / fps);
				await speakUntil(frame / fps);
			}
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
