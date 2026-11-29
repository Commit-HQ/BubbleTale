// Decoding a story's pictures for drawing, on the page or in a worker.

/** A picture of a story, decoded for drawing, or null if it can't be read. */
export async function decode(
	load: (pictureId: string) => Promise<Blob | undefined>,
	pictureId: string
) {
	try {
		const blob = await load(pictureId);
		return blob ? await createImageBitmap(blob) : null;
	} catch {
		return null;
	}
}
