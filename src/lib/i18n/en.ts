// Interface copy in English. Croatian (hr.ts) has the same shape. Copy that names or counts something is a
// function, so each language builds its own sentence and plural.

const plural = new Intl.PluralRules('en');

/** "1 page", "8 pages". */
function pages(count: number) {
	return `${count} ${plural.select(count) === 'one' ? 'page' : 'pages'}`;
}

/** "1 told", "3 told": how many pages have a voice. */
function told(count: number) {
	return `${count} told`;
}

export const en = {
	languageName: 'English',
	ogLocale: 'en_US',
	title: 'A picture book in your own voice',
	description:
		'BubbleTale is a free app where kids turn their drawings and toys into a picture book and tell it in their own voice. No sign-ups, no ads, and it works offline.',
	skip: 'Skip to content',
	home: 'BubbleTale home',
	language: 'Language',
	nav: {
		open: 'Make a story'
	},
	footer: {
		tagline: 'A picture book in your own voice.',
		project: 'Project',
		github: 'Source code',
		license: 'License',
		credits: 'Credits',
		privacy: 'Privacy',
		madeBy: 'Made with care by'
	},
	build: {
		label: 'Version',
		modified: 'modified'
	},
	// The privacy policy (/privacy). It describes what the code does, so change it with anything that alters that.
	privacyPolicy: {
		title: 'Privacy',
		intro: 'BubbleTale keeps nothing about you. What kids make stays on their device.',
		sections: [
			{
				title: 'Pictures and stories',
				copy: 'Every picture BubbleTale takes, everything told over it, and every story made of them is kept only on the device, in the browser’s storage. None of it is sent to us or to anyone else. A video goes anywhere else only when you share it yourself.'
			},
			{
				title: 'The camera',
				copy: 'BubbleTale uses the camera only while a page is being snapped, once the browser has asked your permission. What the camera sees is never recorded or sent anywhere, apart from the pictures you take, which stay on the device.'
			},
			{
				title: 'The microphone',
				copy: 'BubbleTale uses the microphone only while a character’s round button is held down. The browser may ask to allow it together with the camera, so telling isn’t interrupted later. What is recorded stays on the device, with the page.'
			},
			{
				title: 'No accounts, cookies, or tracking',
				copy: 'There are no accounts, cookies, ads, or analytics. BubbleTale doesn’t know who uses it.'
			},
			{
				title: 'Hosting',
				copy: 'The site is served by Cloudflare. Like any server, it handles the technical details needed to deliver a page to your device, such as its IP address. BubbleTale itself doesn’t log or analyse visits.'
			},
			{
				title: 'Deleting',
				copy: 'Delete a page or a story in the app, or clear the site’s data in your browser’s settings to remove everything at once.'
			}
		],
		contact: 'Questions? Write to'
	},
	error: {
		title: 'Something went wrong',
		copy: 'Something on this page broke. Going back usually helps.',
		missingTitle: 'This page has popped',
		missingCopy: 'Like a soap bubble. Maybe the address is wrong, or the page has moved.',
		home: 'Back to the start',
		app: 'Back to my stories'
	},
	app: {
		stories: {
			title: 'My stories',
			new: 'New story',
			intro:
				'Draw a picture, snap it, then drag a round button onto a mouth and hold it to tell what happens. Page by page, it becomes a book. Stories stay on this device, so save the ones you love as videos.',
			pages,
			/** A story's card, for screen readers: when it was made and how long it is. */
			open: (when: string, count: number, voiced: number) =>
				`Story from ${when}, ${pages(count)}${voiced ? `, ${told(voiced)}` : ''}`,
			read: 'Read the story',
			remove: 'Delete story',
			removeTitle: 'Delete this story?',
			removeCopy:
				'All its pages, and everything told on them, go with it, and that can’t be undone. Videos you saved stay where they are.',
			removeConfirm: 'Delete',
			keep: 'Keep it',
			unavailable:
				'This browser can’t keep stories, perhaps because it’s in private mode. Open BubbleTale in a regular window.',
			settings: 'Settings'
		},
		/** The sum that keeps the settings, and deleting where that's guarded, for grown-ups. */
		gate: {
			title: 'Grown-ups only',
			question: (a: number, b: number) => `What is ${a} plus ${b}?`,
			wrong: 'Not quite. Here’s another sum.',
			cancel: 'Cancel',
			settings: {
				copy: 'The settings are for parents and teachers. To open them, answer the sum.',
				open: 'Open settings'
			},
			remove: {
				copy: 'Deleting is for parents and teachers. To go on, answer the sum.',
				open: 'Go on'
			},
			video: {
				copy: 'Making a video is for parents and teachers. To go on, answer the sum.',
				open: 'Go on'
			}
		},
		settings: {
			title: 'Settings',
			language: 'Language',
			shape: {
				title: 'Page shape',
				hint: 'For new stories. A story already started keeps its shape, since every page of a book has the same one.',
				options: { auto: 'As held', landscape: 'Wide', portrait: 'Tall' }
			},
			sounds: {
				title: 'Sounds',
				hint: 'The shutter’s click, and the pop of a page being deleted. What was told on the pages plays either way.'
			},
			guard: {
				title: 'Guard deleting',
				hint: 'Deleting a story or a page asks a sum first, as the settings do.'
			},
			guardVideo: {
				title: 'Guard making videos',
				hint: 'Making a video asks a sum first, as the settings do.'
			},
			pictures: {
				title: 'Picture quality',
				hint: 'Larger pictures are sharper and take more room on the device. For new stories.',
				options: { small: 'Smaller', normal: 'Standard', high: 'High' }
			},
			video: {
				title: 'Video quality',
				hint: 'Higher quality makes a sharper video, and a bigger file.',
				options: { small: 'Smaller', normal: 'Standard', high: 'High' }
			},
			done: 'Done'
		},
		install: {
			button: 'Install',
			iosTitle: 'Put BubbleTale on the Home Screen',
			iosCopy: 'In Safari, tap Share, then Add to Home Screen. Your stories are safest there.',
			dismiss: 'Not now'
		},
		studio: {
			back: 'My stories',
			shutter: 'Snap the page',
			newPage: 'Snap a new page',
			newPageShort: 'New page',
			cancel: 'Back to the page',
			flip: 'Switch camera',
			read: 'Read the book',
			save: 'Make a video',
			/** What to do next, in a few words a grown-up can read out. */
			hints: {
				first: 'Draw the cover of your story, then snap it with the red button!',
				cover:
					'This is your book’s cover. Hold the dashed circle and say what your story is called!',
				afterCover: 'Now snap the first page of your story!',
				talk: 'Drag a circle onto a character’s mouth, then hold it and talk. Or just hold it and tell what happens.',
				placed: 'Now hold that character’s circle and say what they say.',
				dragging: 'Let go of it on a character’s mouth.',
				talking: 'Talk! Let go when you’re done.',
				next: 'Snap the next page, or read your book!',
				retake: 'Snap this page again.',
				retakeCover: 'Snap the cover again.'
			},
			listening: 'Listening…',
			hear: 'Listen to this page',
			hearShort: 'Listen',
			stopHearing: 'Stop',
			/** The page alone, filling the screen as it will in the book, its characters talking. */
			watch: 'Watch',
			watchLong: 'Watch the page with nothing over it',
			watchBack: 'Back to the page',
			earlier: 'Previous page',
			later: 'Next page',
			/** The open page's characters, one row each, in the order they talk, beside the page. */
			conversation: 'Who says what',
			character: (index: number) => `Character ${index}`,
			narrator: 'Narrator',
			untold: 'Hasn’t said anything yet: hold the circle and talk',
			someoneNew: 'Someone new',
			someoneNewHint: 'Drag the circle onto a mouth, or hold it and talk',
			seconds: (seconds: number) => `${seconds} s`,
			hearVoice: (name: string) => `Listen: ${name}`,
			pageTools: 'This page',
			/**
			 * A page's voices: the characters that talk on it, one after another, each with its own circle, which is
			 * dragged onto the character's mouth and held to talk.
			 */
			voices: 'Who talks',
			voice: (name: string, told: boolean) =>
				`${name}${told ? '' : ', not told yet'}: hold and talk, or drag onto a mouth`,
			addVoice: 'Someone new: drag onto a mouth, or hold and talk',
			mouthPlaced: 'The mouth is in place',
			/** Shown for a moment under the picture, after a tap that does nothing. */
			notices: {
				hold: 'Hold the circle while you talk',
				drag: 'Drag the circle onto a character’s mouth',
				picture: 'Drag a circle from below onto a character’s mouth',
				full: 'Four characters at most can talk on a page',
				short: 'Hold it a little longer, while you talk'
			},
			removeVoice: (name: string) => `Delete: ${name}`,
			removeVoiceTitle: 'Delete this character?',
			removeVoiceCopy:
				'What they said, and their mouth, go with them. The page’s other characters stay.',
			removeVoiceConfirm: 'Delete',
			keepVoice: 'Keep it',
			/**
			 * The front cover's colour, pattern, picture's shape, and stickers, which the child picks: nothing is
			 * drawn on the screen.
			 */
			decorate: 'Decorate the cover',
			decorateDone: 'Done',
			coverColour: 'Cover colour',
			coverPattern: 'Cover pattern',
			coverFrame: 'Picture shape',
			coverStickers: 'Stickers',
			colours: {
				red: 'Red',
				orange: 'Orange',
				yellow: 'Yellow',
				green: 'Green',
				teal: 'Teal',
				blue: 'Blue',
				purple: 'Purple',
				pink: 'Pink',
				gold: 'Gold',
				silver: 'Silver'
			},
			patterns: {
				plain: 'Plain',
				dots: 'Dots',
				stars: 'Stars',
				hearts: 'Hearts',
				flowers: 'Flowers',
				clouds: 'Clouds',
				dinos: 'Dinosaurs',
				stripes: 'Stripes',
				checks: 'Checks'
			},
			frames: {
				rect: 'Rectangle',
				oval: 'Oval',
				cloud: 'Cloud',
				heart: 'Heart',
				star: 'Star'
			},
			stickers: {
				sun: 'Sun',
				star: 'Star',
				heart: 'Heart',
				rainbow: 'Rainbow',
				flower: 'Flower',
				moon: 'Moon',
				crown: 'Crown',
				balloon: 'Balloon'
			},
			stickerHint: 'Drag a sticker where you like. Tap it to peel it off.',
			stickerRemoveLast: 'Peel off the last sticker',
			stuck: 'The sticker is on the cover',
			peeled: 'The sticker is off',
			retake: 'Snap this page again',
			removePage: 'Delete this page',
			moveEarlier: 'Move this page earlier',
			moveLater: 'Move this page later',
			moved: (index: number) => `This is now page ${index}`,
			movedCover: 'This page is now the cover',
			removePageTitle: 'Delete this page?',
			removePageCopy: 'Its picture, and what was told on it, go with it.',
			removePageConfirm: 'Delete',
			keepPage: 'Keep it',
			strip: 'Pages',
			/** The story's pages after the cover, counted from 1. */
			page: (index: number, voiced: boolean) => `Page ${index}${voiced ? ', told' : ''}`,
			coverPage: (voiced: boolean) => `Cover${voiced ? ', told' : ''}`,
			taken: (index: number) => `Page ${index} snapped`,
			coverTaken: 'Cover snapped',
			told: (index: number) => `Page ${index} told`,
			coverTold: 'Cover told',
			removed: 'Page deleted',
			voiceProblems: {
				denied:
					'The microphone isn’t allowed. Allow it for this site in the browser’s settings, then try again.',
				missing: 'No microphone found.',
				busy: 'Another app is using the microphone. Close it, then try again.',
				unsupported: 'This browser can’t record a voice.'
			},
			starting: 'Starting the camera…',
			problems: {
				denied: {
					title: 'The camera isn’t allowed',
					copy: 'Allow the camera for this site in the browser’s settings, then try again.'
				},
				missing: {
					title: 'No camera found',
					copy: 'BubbleTale needs a camera, like the one on a tablet or phone.'
				},
				busy: {
					title: 'The camera is busy',
					copy: 'Another app is using the camera. Close it, then try again.'
				},
				unsupported: {
					title: 'This browser can’t use the camera',
					copy: 'Open BubbleTale in an up-to-date Safari, Chrome, Edge, or Firefox.'
				}
			},
			retry: 'Try again'
		},
		/** The story read as a book, its pages turning by themselves as each is told. */
		book: {
			label: 'The story as a book',
			close: 'Back to the pages',
			play: 'Read to me',
			pause: 'Stop reading',
			previous: 'Previous page',
			next: 'Next page',
			again: 'Read it again',
			pageLabel: (page: number, count: number) => `Page ${page} of ${count}`,
			cover: 'Cover',
			back: 'Back cover',
			end: 'The end'
		},
		video: {
			making: 'Making your video…',
			progress: (done: number, total: number) => `Page ${done} of ${total}`,
			ready: 'Your story is ready!',
			share: 'Share',
			save: 'Save',
			close: 'Close',
			cancel: 'Cancel',
			failed: 'The video didn’t work out',
			failedCopy: 'Try again. If it still doesn’t work, update the browser.',
			retry: 'Try again',
			shareTitle: 'My BubbleTale story',
			fileName: 'bubbletale-story'
		}
	}
};

export type Messages = typeof en;
