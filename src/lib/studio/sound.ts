// The studio's sounds, through one Web Audio context made on the first tap: a camera's click for each picture
// and a soap bubble's pop when a page is deleted, made on the spot from noise and tones rather than played from
// files, and the pages' voices. A page's voice is what the story is, so on iPhone and iPad it's heard with the
// silent switch on, as a video app's sound is, and the click and the pop can be turned off by a grown-up. While
// the microphone records, Safari is told the page listens too. Sounds are a nicety: anything that goes wrong
// is ignored. Browser-only.

import { clamp01 } from './geometry.ts';

let context: AudioContext | undefined;
let noise: AudioBuffer | undefined;
let quiet = false;

/** Turns the click and the pop off or on, as a grown-up set them. Voices play either way. */
export function mute(off: boolean) {
	quiet = off;
}

/** Safari's say in how the page's sound sits beside other sound, which other browsers don't have. */
const session = () => (navigator as Navigator & { audioSession?: { type: string } }).audioSession;

/** Whether the microphone is to be heard (`listen`), which the first sound mustn't undo. */
let listening = false;

/** The audio context, made on the first tap, as browsers require. */
function audio() {
	if (!context) {
		const safari = session();
		if (safari) safari.type = listening ? 'play-and-record' : 'playback';
		context = new AudioContext();
	}
	// Safari also stops it for a phone call or when the microphone opens, which isn't "suspended" by name.
	if (context.state !== 'running') void context.resume().catch(() => {});
	return context;
}

/** The page's sound output, for a story's voices played into a video recorded as the story plays. */
export function soundContext() {
	return audio();
}

/** Gets the sound ready during a tap, so a voice can play a moment later, when it has been read. */
export function wake() {
	try {
		audio();
	} catch {
		// Silence is fine.
	}
}

/**
 * Lets the microphone be heard while a voice is recorded, and goes back to sound that plays after: Safari gives
 * the microphone nothing while the page only plays.
 */
export function listen(on: boolean) {
	listening = on;
	try {
		const safari = session();
		if (safari) safari.type = on ? 'play-and-record' : 'playback';
	} catch {
		// Other browsers listen anyway.
	}
}

/** A page's voice, decoded for playing. */
export async function decodeVoice(voice: Blob): Promise<AudioBuffer | undefined> {
	try {
		return await audio().decodeAudioData(await voice.arrayBuffer());
	} catch {
		return undefined;
	}
}

/** A voice as it plays: when it started, by the audio context's clock, and how loud it is now, from 0 to 1. */
export type Speaking = { stop: () => void; loudness: () => number; ended: Promise<void> };

/**
 * Plays a voice from its start. `loudness` follows it as it plays, for a mouth that talks with it; `ended`
 * settles when it's over or stopped. A voice that can't play is over at once.
 */
export function speak(voice: AudioBuffer): Speaking {
	try {
		const output = audio();
		const source = output.createBufferSource();
		source.buffer = voice;
		const analyser = output.createAnalyser();
		analyser.fftSize = 1024;
		source.connect(analyser);
		analyser.connect(output.destination);
		const levels = new Float32Array(analyser.fftSize);
		const ended = new Promise<void>((resolve) => (source.onended = () => resolve()));
		source.start();
		return {
			stop: () => {
				try {
					source.stop();
				} catch {
					// It had ended by itself.
				}
			},
			loudness: () => loudnessOf(analyser, levels),
			ended
		};
	} catch {
		return { stop: () => {}, loudness: () => 0, ended: Promise.resolve() };
	}
}

/**
 * How loud a microphone is, from 0 to 1, for the ring around a character's button and a mouth that talks along. The
 * microphone is only measured: nothing it hears is played.
 */
export function listenTo(stream: MediaStream) {
	try {
		const output = audio();
		const source = output.createMediaStreamSource(stream);
		const analyser = output.createAnalyser();
		analyser.fftSize = 1024;
		source.connect(analyser);
		const levels = new Float32Array(analyser.fftSize);
		return { loudness: () => loudnessOf(analyser, levels), close: () => source.disconnect() };
	} catch {
		return { loudness: () => 0, close: () => {} };
	}
}

/** Loudness from 0 to 1: a voice near the device reaches the middle, a shout the top. */
function loudnessOf(analyser: AnalyserNode, levels: Float32Array<ArrayBuffer>) {
	analyser.getFloatTimeDomainData(levels);
	let sum = 0;
	for (const level of levels) sum += level * level;
	const rms = Math.sqrt(sum / levels.length);
	return clamp01((20 * Math.log10(rms + 1e-6) + 50) / 40);
}

/** A short burst of white noise, the stuff a shutter's click is made of. */
function noiseOf(audio: AudioContext) {
	if (noise) return noise;
	noise = audio.createBuffer(1, Math.round(audio.sampleRate * 0.08), audio.sampleRate);
	const samples = noise.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	return noise;
}

/** One part of the click, `at` seconds from now: noise through a band of `pitch` hertz, gone in `length` seconds. */
function burst(audio: AudioContext, at: number, pitch: number, length: number, volume: number) {
	const source = audio.createBufferSource();
	source.buffer = noiseOf(audio);
	const band = audio.createBiquadFilter();
	band.type = 'bandpass';
	band.frequency.value = pitch;
	band.Q.value = 0.9;
	const gain = audio.createGain();
	const start = audio.currentTime + at;
	gain.gain.setValueAtTime(0.0001, start);
	gain.gain.exponentialRampToValueAtTime(volume, start + 0.003);
	gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
	source.connect(band).connect(gain).connect(audio.destination);
	source.start(start);
	source.stop(start + length + 0.02);
}

/** “Ka-chick”: the shutter opening, then closing. */
export function click() {
	if (quiet) return;
	try {
		const sound = audio();
		burst(sound, 0, 2600, 0.035, 0.55);
		burst(sound, 0.055, 4200, 0.045, 0.4);
	} catch {
		// Silence is fine.
	}
}

/** A bubble's pop: a quick fall in pitch. */
export function pop() {
	if (quiet) return;
	try {
		const sound = audio();
		const start = sound.currentTime;
		const tone = sound.createOscillator();
		tone.type = 'sine';
		tone.frequency.setValueAtTime(900, start);
		tone.frequency.exponentialRampToValueAtTime(160, start + 0.09);
		const gain = sound.createGain();
		gain.gain.setValueAtTime(0.0001, start);
		gain.gain.exponentialRampToValueAtTime(0.35, start + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
		tone.connect(gain).connect(sound.destination);
		tone.start(start);
		tone.stop(start + 0.14);
	} catch {
		// Silence is fine.
	}
}

/** A tiny buzz on phones that can, felt more than heard. */
export function tap() {
	try {
		navigator.vibrate?.(12);
	} catch {
		// Not every device buzzes.
	}
}
