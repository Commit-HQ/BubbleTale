<p align="center">
  <img src="src/lib/assets/favicon.svg" width="96" alt="">
</p>

<h1 align="center">BubbleTale 📖</h1>

<p align="center">
  <strong>Draw it, snap it, tell it. And it’s a book!</strong><br>
  A free, open-source picture-book studio for kindergartens and homes.
</p>

<p align="center">
  <a href="docs/hosting.md">Host it</a> ·
  <a href="docs/decisions.md">Why it works this way</a> ·
  <a href="#contributing">Contribute</a>
</p>

---

Kids make a picture book of their own and tell it in their own voice: a drawing, a toy, a trip, snapped page by page with the big red button. On each page they tap a face, run a finger across its mouth, then hold the character's round button and talk, like on a walkie-talkie: let go, and the character has spoken, its mouth moving with the voice. Press play, and the book turns its pages by itself, each in the child's voice.

BubbleTale is a sister of [BubbleBoard](https://github.com/Commit-HQ/BubbleBoard), [BubbleCam](https://github.com/Commit-HQ/BubbleCam), and [BubbleZoo](https://github.com/Commit-HQ/BubbleZoo), made for kindergartens, the parents of their children, and anyone with a crayon and a tablet. No sign-ups, no ads, no tracking, and nothing ever leaves the device.

## What it does

- 🔴 **One big red button** takes a page's picture; the camera shows exactly what the page keeps.
- 🎤 **Hold and tell.** Each character's button records while it's held, like a walkie-talkie. Held again, it tells it again: nothing to cut or delete.
- 😮 **A mouth that talks.** Tap a face, and the page fills the screen; run a finger across the mouth, and the picture talks there with the voice, opening as wide as the voice is loud. Nothing is recognised, so a monster's mouth on its belly works too.
- 💬 **Who says what, beside the page.** Each character has a row, in the order they talk, with its button, a bar as long as it talked, which plays it, and its own bin; the row talking lights up. The eye shows the page alone, as the book will.
- 🦔🦊 **As many characters on a page as you draw**, talking one after another, each with its own button, colour, and mouth, so a hedgehog and a fox can answer each other, and a narrator with no mouth at all.
- 📱 **Phones and tablets, upright or on their side.** The page is as large as the screen lets it be, and everything else fits around it.
- 📖 **A real book, with hard covers.** The first page is the cover, which the child decorates: the cloth's colour and pattern, the shape its picture is cut to, and stickers to drag anywhere on it. The back cover is a mosaic of the whole story with "The end" over it. Play turns the pages in 3D, by themselves, as each is told.
- ↔️ **Pages in any order.** Hold a page in the strip and drag it, or move it from behind the three dots; whatever is first is the cover.
- 🎬 **A video for the family:** one tap makes an MP4 of the story, voices and mouths and all, its pages turning, to save or share.
- 📴 **Works without the internet**, once it has been opened, and installs on phones, tablets, and computers.
- 🔒 **Everything stays on the device**, in the browser's storage. There's no server that could see it.
- ⚙️ **Settings for grown-ups**, behind an easy sum: the pages' shape, sounds, picture and video quality, and the same sum before deleting or making a video.
- 🌍 **Croatian and English.**

## Run it locally

You need **Node.js 24** and npm. No Cloudflare account required.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open the address Vite prints. The camera and the microphone need a secure context: `localhost` works, a plain `http://` network address doesn't. The walkthrough is in [docs/development.md](docs/development.md).

## Built small on purpose

Svelte 5 and SvelteKit in strict TypeScript, Tailwind CSS v4, and the browser's own camera, microphone, canvas, IndexedDB, and video encoder. Every page is prerendered to a static file, so the site is hosted as plain files on Cloudflare, with no server code at all. The app ships three libraries, each loaded only when it's needed: [LeafThrough](https://github.com/dmtrbrl/leafthrough) and [three.js](https://threejs.org) turn the book's pages when a story is read, and [Mediabunny](https://mediabunny.dev) writes the video file when one is made.

The app opens from the device's own copy once it has been visited, and the privacy and app pages are built to score 100 in all four Lighthouse categories, on mobile and desktop. How that's kept up is in the [architecture notes](docs/architecture.md#speed).

## Host it

The whole site is static files, which Cloudflare serves for free without limits on requests. [docs/hosting.md](docs/hosting.md) walks through deploying your own copy in a few minutes.

## Privacy, honestly

BubbleTale has no accounts, cookies, analytics, or server-side code. Pictures, voices, and stories are kept in the browser's storage on the device they were made on, and a video goes elsewhere only when someone shares it. The microphone is on only while a character's or the narrator's button is held. The site's privacy page says the same, and describes the code as it is. The flip side: clearing the browser's data, or removing the installed app, removes the stories too, so the app suggests saving the favourites as videos.

## Contributing

Pull requests, ideas, and bug reports are all welcome. 💛

- Run `npm run validate` before opening a pull request. CI runs the same checks and never deploys.
- Add interface copy to both `src/lib/i18n/en.ts` and `hr.ts`.
- Bundling a new asset or library? Add its license to `static/third-party-notices.txt`.

Conventions live in the [architecture notes](docs/architecture.md), the words for what a story is made of in [CONTEXT.md](CONTEXT.md), what BubbleTale set out to be in the [product specification](docs/product-spec.md), and the reasons behind the app's behaviour in the [decisions](docs/decisions.md) and the [ADRs](docs/adr).

## Made by Commit

[Commit](https://github.com/Commit-HQ) is a small team building free, open-source apps for the everyday problems regular people face. BubbleTale started as one of the ideas for what comes after BubbleCam: an app where the screen only catches what children make with their hands, and the result is something the family can keep. Write to us at [commit-devs@proton.me](mailto:commit-devs@proton.me).

## License

[GNU AGPL v3.0](LICENSE). Bundled fonts, icons, and libraries keep their own licenses, listed in [`static/third-party-notices.txt`](static/third-party-notices.txt).
