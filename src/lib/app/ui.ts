// Class names shared by the app's screens, and the colours and names of a page's voices. The studio is a dark room
// with big round buttons, sized for small fingers; the stories' page has the site's light glass.

import type { Messages } from '#lib/i18n/index.ts';
import type { Voice } from '#lib/studio/stories.ts';

const round =
	'grid shrink-0 place-items-center rounded-full bg-white/12 text-white ring-1 ring-white/15 transition hover:bg-white/20 active:scale-90 disabled:pointer-events-none disabled:opacity-30 aria-pressed:bg-sky aria-pressed:text-night aria-pressed:ring-sky motion-reduce:active:scale-100';

/** A round studio button holding one icon. Give it an `aria-label`; `aria-pressed` lights it up. */
export const roundButton = `size-14 ${round}`;

/** A smaller one, for the studio's top bar and wherever else there's less room. `aria-pressed` lights it up, too. */
export const smallButton = `size-12 ${round}`;

/** A pill with an icon and words, where there's room for both, such as for hearing the whole page. */
export const pillButton =
	'inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white/12 px-4 font-display font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/20 active:scale-95 disabled:pointer-events-none disabled:opacity-30 motion-reduce:active:scale-100';

/** The way on in the dark: a white pill, such as for trying again or reading on. */
export const brightButton =
	'inline-flex min-h-12 items-center rounded-full bg-white px-6 font-display text-lg font-semibold text-night';

/** A quieter way out beside it, in words alone. */
export const quietButton =
	'inline-flex min-h-12 items-center rounded-full px-5 font-semibold text-white/80 hover:bg-white/10';

/** The main action on a light page: an ink pill. */
export const inkButton =
	'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 font-display text-lg font-semibold text-white shadow-lg shadow-ink/20 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0';

/** An action that deletes something for good. */
export const dangerButton =
	'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-red-700 px-6 font-display text-lg font-semibold text-white shadow-lg shadow-red-900/20 transition hover:bg-red-800';

/** A quieter action beside it. */
export const softButton =
	'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/70 px-6 font-display text-lg font-semibold text-ink ring-1 ring-ink/10 transition hover:bg-white';

/** A dialog in the middle of the screen, over the dimmed page. */
export const modal =
	'm-auto w-[calc(100%-2rem)] max-w-md rounded-4xl bg-white p-7 text-ink shadow-2xl shadow-indigo-950/30 backdrop:bg-ink/40';

/**
 * The colours of a page's voices, the characters that talk on it, in order: yellow, sky, pink, and mint, from the
 * logo, then violet, orange, lime, and sand, and again from the first. A voice's button and its mouth's line have
 * its colour. None is near the red of a button that records.
 */
const voiceColours = [
	'#ffc54d',
	'#3fb8ff',
	'#ff6fb1',
	'#5fd8b0',
	'#b9a2ff',
	'#ff9d52',
	'#b8e04a',
	'#d9c2a3'
];

/** How round the open page's corners are in the studio, in pixels. */
export const corner = 18;

/** The colour of the voice at `at` of a page's voices. */
export const voiceColour = (at: number) => voiceColours[at % voiceColours.length];

/** The name of the voice at `at`: a character's by its place, or the narrator's for one with no mouth. */
export const voiceName = (voice: Voice, at: number, t: Messages['app']['studio']) =>
	voice.mouth ? t.character(at + 1) : t.narrator;
