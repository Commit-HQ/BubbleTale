import { expect, it } from 'vitest';
import { aboutUrl } from './project.ts';
import { appPath, isAppPath, localizedPath, pathLocale, privacyPath } from './paths.ts';

it('leaves the default language unprefixed', () => {
	expect([appPath('hr'), appPath('en')]).toEqual(['/', '/en']);
	expect([aboutUrl('hr'), aboutUrl('en')]).toEqual([
		'https://bubbleboard.fyi/apps/bubbletale',
		'https://bubbleboard.fyi/en/apps/bubbletale'
	]);
	expect([privacyPath('hr'), privacyPath('en')]).toEqual(['/privacy', '/en/privacy']);
});

it('puts a story in the query of the studio, and starts a new one without it', () => {
	expect(appPath('en', { id: 'a1b2' })).toBe('/en/story?id=a1b2');
	expect(appPath('hr', {})).toBe('/story');
});

it('opens a story as a book to read', () => {
	expect(appPath('hr', { id: 'a1b2', read: true })).toBe('/story?id=a1b2&read');
	expect(appPath('en', { id: 'a1b2', read: false })).toBe('/en/story?id=a1b2');
});

it('tells the app’s pages from the others', () => {
	expect(['/', '/story', '/en', '/en/story'].every(isAppPath)).toBe(true);
	expect(
		['/privacy', '/en/privacy', '/404', '/stories', '/english', '/en/nothing'].some(isAppPath)
	).toBe(false);
});

it('reads the language of a path, including one no page has', () => {
	expect(['/', '/story', '/english', '/nothing-here'].map(pathLocale)).toEqual([
		'hr',
		'hr',
		'hr',
		'hr'
	]);
	expect(['/en', '/en/story', '/en/nothing-here'].map(pathLocale)).toEqual(['en', 'en', 'en']);
});

it('switches the language of the current page', () => {
	expect(localizedPath('/', 'en')).toBe('/en');
	expect(localizedPath('/en', 'hr')).toBe('/');
	expect(localizedPath('/story', 'en')).toBe('/en/story');
	expect(localizedPath('/en/privacy', 'hr')).toBe('/privacy');
	expect(localizedPath('/english', 'en')).toBe('/en/english');
});
