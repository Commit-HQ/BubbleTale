import { describe, expect, it } from 'vitest';
import type { Size } from '#lib/studio/geometry.ts';
import { gap, layOut, screenOf, type Crowd } from './layout.ts';

const lying = { width: 1280, height: 720 };
const standing = { width: 720, height: 1280 };

/** A page laid out on a screen of this size, less the bar at the top, and the strip where it isn't in the bar. */
function on(room: Size, shape: Size, crowd: Crowd = { voices: 0, mouthless: 0 }) {
	const screen = screenOf(room);
	const strip = screen.low ? 0 : screen.tile + (screen.narrow ? 20 : 24);
	const space = { width: room.width - 20, height: room.height - 60 - strip - 10 };
	return { space, ...layOut(space, shape, screen, crowd) };
}
const people = (voices: number, mouthless = 0) => ({ voices, mouthless });

/** Screens from a small phone's, in a browser with its bars, to a computer's, each both ways round. */
const screens = [
	{ width: 320, height: 460 },
	{ width: 390, height: 664 },
	{ width: 430, height: 839 },
	{ width: 744, height: 1040 },
	{ width: 820, height: 1106 },
	{ width: 1080, height: 1700 }
].flatMap((room) => [room, { width: room.height, height: room.width }]);

describe('the page', () => {
	it('is as large on a phone held upright as the buttons beside it let it be', () => {
		const { page, beside, column } = on({ width: 390, height: 664 }, standing);
		expect(Math.round(page.width)).toBe(242);
		expect(Math.round(page.height)).toBe(430);
		expect(beside).toBe(true);
		expect(column).toBe(true);
	});

	it('is as wide as a phone held upright, where it lies, with the conversation under it', () => {
		const { page, beside, panel } = on({ width: 390, height: 664 }, lying);
		expect(page.width).toBe(370);
		expect(beside).toBe(false);
		expect(panel.width).toBe(370);
	});

	it('is as high as a phone held sideways, whichever way it lies itself', () => {
		for (const shape of [lying, standing]) {
			const { page, space, beside } = on({ width: 750, height: 342 }, shape);
			expect(page.height).toBeCloseTo(space.height);
			expect(beside).toBe(true);
		}
	});

	it('keeps the story’s shape, and fits beside or above the conversation, on every screen', () => {
		for (const room of screens) {
			for (const shape of [lying, standing, { width: 960, height: 720 }]) {
				const { page, panel, beside, space } = on(room, shape, people(3));
				expect(page.width / page.height).toBeCloseTo(shape.width / shape.height);
				// One way or the other it takes more than half of the room.
				const taken = Math.max(page.width / space.width, page.height / space.height);
				expect(taken).toBeGreaterThan(0.5);
				if (beside) {
					expect(page.width + gap + panel.width).toBeLessThanOrEqual(space.width + 0.01);
					expect(page.height).toBeLessThanOrEqual(space.height + 0.01);
				} else {
					expect(page.width).toBeLessThanOrEqual(space.width + 0.01);
					expect(page.height + gap + panel.height).toBeLessThanOrEqual(space.height + 0.01);
				}
			}
		}
	});

	it('stays as it is, however many characters there are', () => {
		for (const room of screens) {
			for (const shape of [lying, standing]) {
				const { page, panel } = on(room, shape);
				for (const voices of [1, 4, 5, 40]) {
					expect(on(room, shape, people(voices))).toMatchObject({ page, panel });
				}
			}
		}
	});
});

describe('the conversation', () => {
	it('has room for two round buttons beside each other, a finger wide, on every screen', () => {
		for (const room of screens) {
			for (const shape of [lying, standing]) {
				for (const voices of [0, 2, 9]) {
					const { panel, button, column } = on(room, shape, people(voices));
					expect(button).toBeGreaterThanOrEqual(44);
					expect(panel.width).toBeGreaterThanOrEqual(button + 6 + 44);
					expect(panel.height).toBeGreaterThanOrEqual(140);
					// Rows have a padding round them, and a bar beside the buttons.
					if (!column) expect(panel.width).toBeGreaterThanOrEqual(236);
				}
			}
		}
	});

	it('shows four characters at once on a phone, with smaller buttons, and has large ones on a tablet', () => {
		const phone = on({ width: 750, height: 342 }, lying, people(4));
		expect(phone.crowded).toBe(true);
		// Four rows with their gaps, a row of buttons under them, and the padding.
		expect(4 * (phone.button + 4) + 48 + 8 + 16).toBeLessThanOrEqual(phone.panel.height);
		expect(on({ width: 750, height: 342 }, lying, people(2)).crowded).toBe(false);
		const tablet = on({ width: 1106, height: 820 }, lying, people(4));
		expect(tablet).toMatchObject({ crowded: false, button: 72 });
	});

	it('keeps its buttons as large where a crowd can be scrolled in a high panel', () => {
		const tablet = on({ width: 1106, height: 820 }, lying, people(12));
		expect(tablet).toMatchObject({ crowded: true, button: 72 });
		const phone = on({ width: 430, height: 839 }, lying, people(12));
		expect(phone.panel.height).toBeGreaterThan(340);
		expect(phone).toMatchObject({ crowded: true, button: 56 });
	});

	it('names someone new’s buttons on an empty page, and in a column for as long as they fit', () => {
		for (const room of screens) expect(on(room, lying).named).toBe(true);
		const phone = { width: 390, height: 664 };
		expect(on(phone, lying, people(1)).named).toBe(false);
		expect(on(phone, standing, people(3)).named).toBe(true);
		expect(on(phone, standing, people(3, 3)).named).toBe(false);
		expect(on(phone, standing, people(9)).named).toBe(false);
	});

	it('says what to do under the page, or by the characters, for as long as there’s room', () => {
		expect(on({ width: 390, height: 664 }, standing).hint).toBe('page');
		expect(on({ width: 390, height: 664 }, lying).hint).toBe('panel');
		expect(on({ width: 750, height: 342 }, lying).hint).toBe('panel');
		// On a phone held sideways two characters leave no room for it.
		expect(on({ width: 750, height: 342 }, lying, people(2)).hint).toBeUndefined();
		for (const room of screens) {
			// On an empty page it's said on every screen, except a small phone's beside a page that stands.
			const small = Math.min(room.width, room.height) < 360;
			for (const shape of small ? [lying] : [lying, standing]) {
				expect(on(room, shape).hint).toBeDefined();
			}
		}
	});

	it('always has room for a row and a half of characters above its last row of buttons', () => {
		for (const room of screens) {
			for (const shape of [lying, standing]) {
				for (const voices of [1, 2, 3, 12]) {
					const { panel, button, column, crowded, named } = on(room, shape, people(voices));
					const someone = column
						? named
							? 2 * (button + 30)
							: button + 8
						: crowded
							? 0
							: button + 8;
					const left = panel.height - (column ? 64 : 16 + Math.max(48, crowded ? button : 0) + 8);
					expect(left - someone).toBeGreaterThanOrEqual((voices > 1 ? 1.3 : 1) * button);
				}
			}
		}
	});
});
