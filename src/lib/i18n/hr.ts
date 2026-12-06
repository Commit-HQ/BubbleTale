import type { Messages } from './en.ts';

// Tekst sučelja na hrvatskom, istog oblika kao en.ts. Stranica i postavke obraćaju se roditeljima i
// odgojiteljicama s „vi”, a aplikacija djeci s „ti”.

const plural = new Intl.PluralRules('hr');

/** „1 stranica”, „3 stranice”, „24 stranice”, „25 stranica”. */
function pages(count: number) {
	return `${count} ${plural.select(count) === 'few' ? 'stranice' : 'stranica'}`;
}

/** „1 ispričana”, „3 ispričane”, „5 ispričanih”: koliko stranica ima glas. */
function told(count: number) {
	const form = plural.select(count);
	return `${count} ${form === 'one' ? 'ispričana' : form === 'few' ? 'ispričane' : 'ispričanih'}`;
}

export const hr: Messages = {
	languageName: 'Hrvatski',
	ogLocale: 'hr_HR',
	title: 'Slikovnica s tvojim glasom',
	description:
		'BubbleTale je besplatna aplikacija u kojoj djeca od svojih crteža i igračaka slažu slikovnicu i pričaju je svojim glasom. Bez prijave i oglasa, a radi i bez interneta.',
	skip: 'Preskoči na sadržaj',
	home: 'BubbleTale početna',
	language: 'Jezik',
	nav: {
		open: 'Napravi priču'
	},
	footer: {
		tagline: 'Slikovnica s tvojim glasom.',
		project: 'Projekt',
		github: 'Izvorni kod',
		license: 'Licenca',
		credits: 'Zasluge',
		privacy: 'Privatnost',
		madeBy: 'S ljubavlju napravio'
	},
	build: {
		label: 'Verzija',
		modified: 'izmijenjena'
	},
	privacyPolicy: {
		title: 'Privatnost',
		intro: 'BubbleTale o vama ne sprema ništa. Što djeca naprave, ostaje na njihovom uređaju.',
		sections: [
			{
				title: 'Slike i priče',
				copy: 'Svaka slika koju BubbleTale snimi, sve što je uz nju ispričano i svaka priča napravljena od njih čuvaju se samo na uređaju, u spremištu preglednika. Ništa od toga ne šalje se nama ni bilo kome drugome. Video ide dalje samo kad ga vi podijelite.'
			},
			{
				title: 'Kamera',
				copy: 'BubbleTale koristi kameru samo dok se snima stranica, i to nakon što preglednik zatraži vaše dopuštenje. Ono što kamera vidi nigdje se ne snima niti šalje, osim slika koje snimite, a one ostaju na uređaju.'
			},
			{
				title: 'Mikrofon',
				copy: 'BubbleTale koristi mikrofon samo dok se drži kružić nekog lika. Preglednik dopuštenje za mikrofon može tražiti zajedno s onim za kameru, da se pričanje poslije ne prekida. Što se snimi ostaje na uređaju, uz stranicu.'
			},
			{
				title: 'Bez računa, kolačića i praćenja',
				copy: 'Nema računa, kolačića, oglasa ni analitike. BubbleTale ne zna tko ga koristi.'
			},
			{
				title: 'Posluživanje',
				copy: 'Stranicu poslužuje Cloudflare. Kao i svaki poslužitelj, obrađuje tehničke podatke potrebne da stranica stigne do vašeg uređaja, poput IP adrese. BubbleTale sam ne zapisuje i ne analizira posjete.'
			},
			{
				title: 'Brisanje',
				copy: 'Stranicu ili priču obrišete u aplikaciji, a sve odjednom brisanjem podataka stranice u postavkama preglednika.'
			}
		],
		contact: 'Imate pitanje? Pišite na'
	},
	error: {
		title: 'Nešto je pošlo krivo',
		copy: 'Nešto se na ovoj stranici pokvarilo. Obično pomogne vratiti se natrag.',
		missingTitle: 'Ova je stranica pukla',
		missingCopy: 'Kao balon od sapunice. Možda je adresa pogrešna ili je stranica premještena.',
		home: 'Na početnu',
		app: 'Na moje priče'
	},
	app: {
		stories: {
			title: 'Moje priče',
			new: 'Nova priča',
			intro:
				'Nacrtaj sliku, škljocni je, pa povuci kružić na usta i drži ga dok pričaš što se događa. Stranicu po stranicu nastane knjiga. Priče ostaju na ovom uređaju, pa one najdraže spremi kao video.',
			pages,
			open: (when: string, count: number, voiced: number) =>
				`Priča od ${when}, ${pages(count)}${voiced ? `, ${told(voiced)}` : ''}`,
			read: 'Čitaj priču',
			remove: 'Obriši priču',
			removeTitle: 'Obrisati ovu priču?',
			removeCopy:
				'S njom nestaju sve njezine stranice i sve što je na njima ispričano, i to se ne može vratiti. Spremljeni videi ostaju gdje jesu.',
			removeConfirm: 'Obriši',
			keep: 'Ostavi je',
			unavailable:
				'Ovaj preglednik ne može čuvati priče, možda zato što je u privatnom načinu rada. Otvori BubbleTale u običnom prozoru.',
			settings: 'Postavke'
		},
		gate: {
			title: 'Samo za odrasle',
			question: (a: number, b: number) => `Koliko je ${a} plus ${b}?`,
			wrong: 'Nije točno. Evo novog zadatka.',
			cancel: 'Odustani',
			settings: {
				copy: 'Postavke su za roditelje i odgojitelje. Da ih otvorite, riješite zadatak.',
				open: 'Otvori postavke'
			},
			remove: {
				copy: 'Brisanje je za roditelje i odgojitelje. Da nastavite, riješite zadatak.',
				open: 'Nastavi'
			},
			video: {
				copy: 'Izrada videa je za roditelje i odgojitelje. Da nastavite, riješite zadatak.',
				open: 'Nastavi'
			}
		},
		settings: {
			title: 'Postavke',
			language: 'Jezik',
			shape: {
				title: 'Oblik stranica',
				hint: 'Vrijedi za nove priče. Započeta priča zadržava svoj oblik, jer sve stranice knjige imaju isti.',
				options: { auto: 'Kako se drži', landscape: 'Položene', portrait: 'Uspravne' }
			},
			sounds: {
				title: 'Zvukovi',
				hint: 'Škljocaj pri snimanju i pucanj balončića pri brisanju stranice. Ono što je ispričano na stranicama čuje se i kad su isključeni.'
			},
			guard: {
				title: 'Zaštita brisanja',
				hint: 'Prije brisanja priče ili stranice traži zadatak, kao i postavke.'
			},
			guardVideo: {
				title: 'Zaštita izrade videa',
				hint: 'Prije izrade videa traži zadatak, kao i postavke.'
			},
			pictures: {
				title: 'Kvaliteta slika',
				hint: 'Veće slike su oštrije i zauzimaju više mjesta na uređaju. Vrijedi za nove priče.',
				options: { small: 'Manja', normal: 'Standardna', high: 'Visoka' }
			},
			video: {
				title: 'Kvaliteta videa',
				hint: 'Viša kvaliteta daje oštriji video, ali i veću datoteku.',
				options: { small: 'Manja', normal: 'Standardna', high: 'Visoka' }
			},
			done: 'Gotovo'
		},
		install: {
			button: 'Instaliraj',
			iosTitle: 'Stavi BubbleTale na početni zaslon',
			iosCopy:
				'U Safariju dodirni Dijeli, pa Dodaj na početni zaslon. Ondje su tvoje priče najsigurnije.',
			dismiss: 'Ne sada'
		},
		studio: {
			back: 'Moje priče',
			shutter: 'Škljocni stranicu',
			newPage: 'Škljocni novu stranicu',
			newPageShort: 'Nova stranica',
			cancel: 'Natrag na stranicu',
			flip: 'Promijeni kameru',
			read: 'Čitaj knjigu',
			save: 'Napravi video',
			hints: {
				first: 'Nacrtaj naslovnicu svoje priče, pa je škljocni crvenim gumbom!',
				cover: 'Ovo je naslovnica tvoje knjige. Drži iscrtkani kružić i reci kako se priča zove!',
				afterCover: 'Sad škljocni prvu stranicu svoje priče!',
				talk: 'Povuci kružić na usta lika, pa ga drži i pričaj. Ili ga samo drži i ispričaj što se događa.',
				placed: 'Sad drži kružić tog lika i reci što on kaže.',
				dragging: 'Pusti ga na usta lika.',
				talking: 'Pričaj! Pusti kad završiš.',
				next: 'Škljocni sljedeću stranicu ili čitaj svoju knjigu!',
				retake: 'Škljocni ovu stranicu ponovno.',
				retakeCover: 'Škljocni naslovnicu ponovno.'
			},
			listening: 'Slušam…',
			hear: 'Poslušaj ovu stranicu',
			hearShort: 'Poslušaj',
			stopHearing: 'Zaustavi',
			watch: 'Gledaj',
			watchLong: 'Gledaj stranicu bez ičega preko nje',
			watchBack: 'Natrag na stranicu',
			earlier: 'Prethodna stranica',
			later: 'Sljedeća stranica',
			conversation: 'Tko što kaže',
			character: (index: number) => `Lik ${index}`,
			narrator: 'Pripovjedač',
			untold: 'Još ništa nije rekao: drži kružić i pričaj',
			someoneNew: 'Netko novi',
			someoneNewHint: 'Povuci kružić na usta, ili ga drži i pričaj',
			seconds: (seconds: number) => `${seconds} s`,
			hearVoice: (name: string) => `Poslušaj: ${name}`,
			pageTools: 'Ova stranica',
			voices: 'Tko govori',
			voice: (name: string, told: boolean) =>
				`${name}${told ? '' : ', još neispričan'}: drži i pričaj, ili povuci na usta`,
			addVoice: 'Novi lik: povuci na usta, ili drži i pričaj',
			mouthPlaced: 'Usta su na mjestu',
			notices: {
				hold: 'Drži kružić dok pričaš',
				drag: 'Povuci kružić na usta lika',
				picture: 'Povuci kružić odozdo na usta lika',
				full: 'Na stranici mogu pričati najviše četiri lika',
				short: 'Drži ga malo dulje, dok pričaš'
			},
			removeVoice: (name: string) => `Obriši: ${name}`,
			removeVoiceTitle: 'Obrisati ovog lika?',
			removeVoiceCopy:
				'S njim nestaju ono što je rekao i njegova usta. Ostali likovi na stranici ostaju.',
			removeVoiceConfirm: 'Obriši',
			keepVoice: 'Ostavi ga',
			decorate: 'Ukrasi korice',
			decorateDone: 'Gotovo',
			coverColour: 'Boja korica',
			coverPattern: 'Uzorak korica',
			coverFrame: 'Oblik slike',
			coverStickers: 'Naljepnice',
			colours: {
				red: 'Crvene',
				orange: 'Narančaste',
				yellow: 'Žute',
				green: 'Zelene',
				teal: 'Tirkizne',
				blue: 'Plave',
				purple: 'Ljubičaste',
				pink: 'Ružičaste',
				gold: 'Zlatne',
				silver: 'Srebrne'
			},
			patterns: {
				plain: 'Bez uzorka',
				dots: 'Točkice',
				stars: 'Zvjezdice',
				hearts: 'Srca',
				flowers: 'Cvjetići',
				clouds: 'Oblačići',
				dinos: 'Dinosauri',
				stripes: 'Pruge',
				checks: 'Kockice'
			},
			frames: {
				rect: 'Pravokutnik',
				oval: 'Oval',
				cloud: 'Oblak',
				heart: 'Srce',
				star: 'Zvijezda'
			},
			stickers: {
				sun: 'Sunce',
				star: 'Zvijezda',
				heart: 'Srce',
				rainbow: 'Duga',
				flower: 'Cvijet',
				moon: 'Mjesec',
				crown: 'Kruna',
				balloon: 'Balon'
			},
			stickerHint: 'Povuci naljepnicu kamo želiš. Dodirni je da je skineš.',
			stickerRemoveLast: 'Skini zadnju naljepnicu',
			stuck: 'Naljepnica je zalijepljena',
			peeled: 'Naljepnica je skinuta',
			retake: 'Škljocni ovu stranicu ponovno',
			removePage: 'Obriši ovu stranicu',
			moveEarlier: 'Pomakni ovu stranicu ranije',
			moveLater: 'Pomakni ovu stranicu kasnije',
			moved: (index: number) => `Stranica je sada ${index}. po redu`,
			movedCover: 'Ova stranica je sada naslovnica',
			removePageTitle: 'Obrisati ovu stranicu?',
			removePageCopy: 'S njom nestaju njezina slika i ono što je na njoj ispričano.',
			removePageConfirm: 'Obriši',
			keepPage: 'Ostavi je',
			strip: 'Stranice',
			page: (index: number, voiced: boolean) => `Stranica ${index}${voiced ? ', ispričana' : ''}`,
			coverPage: (voiced: boolean) => `Naslovnica${voiced ? ', ispričana' : ''}`,
			taken: (index: number) => `Snimljena je ${index}. stranica`,
			coverTaken: 'Snimljena je naslovnica',
			told: (index: number) => `Ispričana je ${index}. stranica`,
			coverTold: 'Ispričana je naslovnica',
			removed: 'Stranica je obrisana',
			voiceProblems: {
				denied:
					'Mikrofon nije dopušten. Dopusti ga za ovu stranicu u postavkama preglednika, pa pokušaj ponovno.',
				missing: 'Nema mikrofona.',
				busy: 'Neka druga aplikacija koristi mikrofon. Zatvori je, pa pokušaj ponovno.',
				unsupported: 'Ovaj preglednik ne može snimati glas.'
			},
			starting: 'Palim kameru…',
			problems: {
				denied: {
					title: 'Kamera nije dopuštena',
					copy: 'U postavkama preglednika dopusti kameru za ovu stranicu, pa pokušaj ponovno.'
				},
				missing: {
					title: 'Nema kamere',
					copy: 'BubbleTale treba kameru, kao što je ona na tabletu ili mobitelu.'
				},
				busy: {
					title: 'Kamera je zauzeta',
					copy: 'Neka druga aplikacija koristi kameru. Zatvori je, pa pokušaj ponovno.'
				},
				unsupported: {
					title: 'Ovaj preglednik ne može koristiti kameru',
					copy: 'Otvori BubbleTale u novijem Safariju, Chromeu, Edgeu ili Firefoxu.'
				}
			},
			retry: 'Pokušaj ponovno'
		},
		book: {
			label: 'Priča kao knjiga',
			close: 'Natrag na stranice',
			play: 'Čitaj mi',
			pause: 'Zaustavi čitanje',
			previous: 'Prethodna stranica',
			next: 'Sljedeća stranica',
			again: 'Čitaj ponovno',
			pageLabel: (page: number, count: number) => `Stranica ${page} od ${count}`,
			cover: 'Naslovnica',
			back: 'Zadnja korica',
			end: 'Kraj'
		},
		video: {
			making: 'Radim tvoj video…',
			progress: (done: number, total: number) => `Stranica ${done} od ${total}`,
			ready: 'Tvoja priča je gotova!',
			share: 'Podijeli',
			save: 'Spremi',
			close: 'Zatvori',
			cancel: 'Odustani',
			failed: 'Video nije uspio',
			failedCopy: 'Pokušaj ponovno. Ako opet ne uspije, ažuriraj preglednik.',
			retry: 'Pokušaj ponovno',
			shareTitle: 'Moja BubbleTale priča',
			fileName: 'bubbletale-prica'
		}
	}
};
