// Drawing again and again while something moves: a mouth that talks, a ring that follows a voice, or what's under
// a finger.

/** Calls `draw` before each of the screen's frames, with the time, until the function it returns is called. */
export function everyFrame(draw: (now: number) => void) {
	let frame = requestAnimationFrame(function loop(now) {
		frame = requestAnimationFrame(loop);
		draw(now);
	});
	return () => cancelAnimationFrame(frame);
}

/**
 * Draws a mouth that talks, as open as `open` says, until the function it returns is called: about thirty times a
 * second, which is enough for a mouth and less than a fast screen asks, and only when it has opened or shut since.
 */
export function whileTalking(open: () => number, draw: (open: number) => void) {
	let last = 0;
	let drawn: number | undefined;
	return everyFrame((now) => {
		if (now - last < 33) return;
		last = now;
		const wide = open();
		if (wide === drawn) return;
		drawn = wide;
		draw(wide);
	});
}
