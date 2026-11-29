import { expect, it } from 'vitest';
import { messages } from './index.ts';

it('counts pages in each language’s plural', () => {
	const hr = messages.hr.app.stories.pages;
	expect([1, 2, 4, 5, 11, 21, 22, 25].map(hr)).toEqual([
		'1 stranica',
		'2 stranice',
		'4 stranice',
		'5 stranica',
		'11 stranica',
		'21 stranica',
		'22 stranice',
		'25 stranica'
	]);
	expect([1, 2].map(messages.en.app.stories.pages)).toEqual(['1 page', '2 pages']);
});

it('says how many pages are told, in each language’s plural', () => {
	const hr = messages.hr.app.stories.open;
	expect(hr('2. studenoga', 5, 1)).toBe('Priča od 2. studenoga, 5 stranica, 1 ispričana');
	expect(hr('2. studenoga', 5, 3)).toBe('Priča od 2. studenoga, 5 stranica, 3 ispričane');
	expect(hr('2. studenoga', 5, 5)).toBe('Priča od 2. studenoga, 5 stranica, 5 ispričanih');
	expect(hr('2. studenoga', 1, 0)).toBe('Priča od 2. studenoga, 1 stranica');
	expect(messages.en.app.stories.open('2 November', 3, 2)).toBe(
		'Story from 2 November, 3 pages, 2 told'
	);
});

it('has the same words to say in both languages', () => {
	// The types already match; this catches a list with an item missing in one language.
	const shape = (value: unknown): unknown =>
		Array.isArray(value)
			? value.length
			: value && typeof value === 'object'
				? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
				: typeof value;
	expect(shape(messages.hr)).toEqual(shape(messages.en));
});
