import { en, type Messages } from './en.ts';
import { hr } from './hr.ts';
import type { Locale } from './locales.ts';

export { defaultLocale, isLocale, locales, type Locale } from './locales.ts';
export type { Messages };

export const messages: Record<Locale, Messages> = { hr, en };

const days: Partial<Record<Locale, Intl.DateTimeFormat>> = {};

/** The day a story was made, such as “2 November” or “2. studenoga”. */
export function formatDay(locale: Locale, time: number) {
	// A formatter is slow to make, so each language's is made once.
	days[locale] ??= new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
	return days[locale].format(time);
}

/** The day a story was made, with its year, for the back cover, such as “November 2, 2026” or “2. studenoga 2026.” */
export function formatDate(locale: Locale, time: number) {
	const day = { day: 'numeric', month: 'long', year: 'numeric' } as const;
	return new Intl.DateTimeFormat(locale, day).format(time);
}
