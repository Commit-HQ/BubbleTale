# Pages that turn

A story is read as a book whose pages turn in 3D, drawn with [LeafThrough](https://github.com/dmtrbrl/leafthrough) (MIT) on [three.js](https://threejs.org) (MIT), which load only when a story is read. Children know books before screens, and a page that bends and turns as paper does makes their pictures a book rather than a slideshow. LeafThrough was named for this when BubbleTale was chosen from the prototypes.

## Considered options

- **Pages that slide or fade**, in CSS, with no library. Light and simple, and what the book falls back to without WebGL, but it reads as a slideshow, not a book.
- **A page-flip library drawn in 2D**, which bends a page with CSS transforms. Lighter than three.js, but the page stays flat and the effect is a common one; LeafThrough's paper bends, catches the light, and casts shadows.

## Consequences

- **three.js is large**, a few hundred kilobytes compressed, so it's loaded with a dynamic `import()` when a story is read, and never with the stories' page or the studio, whose first load stays as light as BubbleCam's. The service worker keeps it with every other file of a version, so reading works offline.
- **LeafThrough is young** (0.1.8 when it was adopted, in November 2026). Its version is pinned exactly, and updates are taken by hand, after reading the book on a tablet.
- **A page whose mouth talks** is a texture that BubbleTale draws again many times a second while its voice plays. LeafThrough draws only when something moves, and has no public way to ask for a frame, so BubbleTale sets its internal `needsRender` flag while a mouth talks (`src/lib/app/Book.svelte`). If an update removes the flag, the mouth stops moving in the book and nothing else breaks; the studio and the video still show it.
- **One page at a time is an open book moved aside.** LeafThrough's spread layout is the one that closes on its back cover, so BubbleTale always uses it, and shows one page at a time by giving each story page a sheet of its own with a blank back and making LeafThrough's element two pages wide, with the right page in the middle of the space (`bookBox` in `src/lib/studio/book.ts`, from LeafThrough's spread framing). LeafThrough fits its canvas to the part of its element that's on the screen when it lays out, on a resize; so moving a closed book to the middle resizes it at every step (`move` in `src/lib/app/Book.svelte`). An update that changes the framing, or lays out on moves too, shows at once on a tablet.
- **Without WebGL**, LeafThrough shows its plain view of flat pages, which still turn and still read themselves.
- **Older tablets** may turn pages less smoothly than a new one. LeafThrough draws only while pages move, so a book left open costs little.
