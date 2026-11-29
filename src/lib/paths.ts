import { defaultLocale, isLocale, type Locale } from '#lib/i18n/locales.ts';

// Every path the site links to. The site is the app: its home is the stories' page, in Croatian, the default
// language, without a prefix (`/`, `/story`), and in English under `/en`. BubbleTale's landing page is to be on
// Commit's site, at aboutUrl in project.ts.

const prefix = (locale: Locale) => (locale === defaultLocale ? '' : `/${locale}`);

export function privacyPath(locale: Locale) {
	return `${prefix(locale)}/privacy`;
}

/**
 * The app's stories, and the studio where one is made. Pages are prerendered once, so the story's ID travels
 * in the query; a studio without one starts a new story. `read` opens the story as a book to read.
 */
export function appPath(locale: Locale, story?: { id?: string; read?: boolean }) {
	if (!story) return prefix(locale) || '/';
	const studio = `${prefix(locale)}/story`;
	if (!story.id) return studio;
	const query = new URLSearchParams({ id: story.id });
	if (story.read) query.set('read', '');
	return `${studio}?${query}`.replace(/=$/, '');
}

/** Each language's web app manifest, beside its stories' page. */
export function manifestPath(locale: Locale) {
	return `${prefix(locale)}/manifest.webmanifest`;
}

/** The language of a path, from its prefix. Any other path, even one no page has, is in the default language. */
export function pathLocale(pathname: string): Locale {
	const [, first] = pathname.split('/');
	return first !== defaultLocale && isLocale(first) ? first : defaultLocale;
}

/** Whether a path is one of the app's pages, the stories' page and the studio, rather than the privacy page or
 * a page no one has. */
export function isAppPath(pathname: string) {
	const page = pathname.slice(prefix(pathLocale(pathname)).length) || '/';
	return page === '/' || page === '/story';
}

/** The current page in another language, without the query or fragment. */
export function localizedPath(pathname: string, locale: Locale) {
	const [, first = '', rest = ''] = /^\/([^/]*)(.*)$/.exec(pathname) ?? [];
	const path = first !== defaultLocale && isLocale(first) ? rest : pathname;
	return `${prefix(locale)}${path === '/' ? '' : path}` || '/';
}
