# Decisions

Why BubbleTale behaves the way it does. Each entry is a decision the code alone doesn't explain: a trade-off that was weighed, a simpler option that won, or a rule that shouldn't be quietly undone. Everything here describes the app as it is. The [architecture](architecture.md) says how it's built, and the [ADRs](adr/) record the larger choices.

## Where it comes from

- **The best-liked of Commit's prototypes.** BubbleTale began as "Pričalica" among eighteen throwaway prototypes of ideas for sister apps, tried out in November 2026. It was the clearest choice to develop further, and it took in another idea, "Crtež progovori", the drawing that talks, which needs no app of its own.
- **Hands make, the screen catches.** Like BubbleCam, BubbleTale has no drawing on the screen: the child draws on paper, builds with toys, goes on a trip, and the tablet catches what was made. Its trick is that a child who can't read or write yet can still be the author of a book.

## For children first

- **Pictures, not words.** Most of the app's users can't read yet. Every control is a picture a child already knows: a red button takes a picture, a character's round button in its colour talks for it, a bin throws a page away, a green play reads the book. Words are there for the grown-ups (making a video, a camera problem, what to do next) and for screen readers.
- **The page beside its conversation**: down the side on a tablet held landscape, under the page on a phone held upright, where a thumb reaches, a panel shows who says what on the open page, a row for each character in the order they talk, and the row heard lights up as the page plays ([ADR 0004](adr/0004-the-conversation-beside-the-page.md)). Each row is the character's button ([ADR 0003](adr/0003-characters-you-drag-and-hold.md)), its name, a bar as long as it talked, and its voice's controls: hear it, delete it. The camera comes second, since a page's picture is taken once and its conversation made at length: a new page is the camera button at the top or the strip's last tile, and the big red button shows where the panel was only while the camera does.
- **What's done to the page itself is under the picture**: decorating the cover, taking the picture again, deleting the page. What's done to a voice is in its row, so a bin never deletes something other than what it's next to.
- **Watching a page shows it alone**, filling the screen as the book will, with nothing over it: no lines, handles, or buttons. Its characters talk at once, a dot for each lights up while it talks, a tap on the picture hears it again, and arrows turn to the page before or after, which talk in turn.
- **Hold and tell.** A character's button records while it's held still and stops when it's let go, like a walkie-talkie: the character has spoken the moment the finger leaves. Holding it again tells it again. There's no cutting, trimming, or deleting of a voice; a new take is the undo. A recording shorter than 0.4 seconds was a tap, not something told, and leaves what was told before, with a word under the picture to hold a little longer.
- **What was told plays back at once**, so a child hears it straight away; the character's button gets a tick, and the page a microphone in the strip.
- **A tap that does nothing says why**, in a few words under the picture for a moment, never over it: hold the button while you talk, drag it onto a mouth. A grown-up reads them out; a child learns from the second try.
- **The shutter rests for 0.8 seconds after a picture**, while its red grows back, as BubbleCam's does by default: small fingers often land two or three times for one press, and here the second press would go straight to the camera for another page. BubbleCam lets a grown-up set the rest; BubbleTale doesn't yet, since a page takes longer to make than a picture of a cartoon.
- **A new page goes after the open one.** Most of the time that's the end of the story; going back to a page and taking a new one puts it in the middle, where the child is.
- **Deleting a page asks first**, showing what it is, unlike BubbleCam's picture bin: a page is a picture and a voice, a minute of a child's work, not one frame of many.
- **No names to type.** A story is known by its first page and the day it was made.

## The mouth that talks

- **A line across a mouth, and nothing recognised.** The child drags a character's button onto where its mouth is, and the mouth is a line there; the part of the picture under the line, half an ellipse, drops and rises like a ventriloquist's puppet's jaw, with a dark throat in the gap. The app understands neither faces nor words, so it works on a teddy, a drawing, or a monster with its mouth on its belly, and for any language, a song, or a miaow.
- **How wide it opens follows how loud the voice is**, measured as it plays: a room's hum keeps it shut, a shout opens it wide. While a page is told, the mouth moves with the child's voice live, which is the moment children laugh.
- **Taking a page's picture again takes the mouths away**, since they were drawn on the old picture. The voices stay.
- **A mouth goes where the button is let go, a little above the finger**, level and about as wide as a drawn character's, with a magnifying glass over the finger showing exactly where. Dragged again, a character's button moves its mouth without changing its size. It replaced drawing a line across the mouth, which was a mode behind a smile button, hid the drawing under the hand that showed how, and was hard to aim on a phone ([ADR 0003](adr/0003-characters-you-drag-and-hold.md)).
- **Mouths are always movable.** While a page is open, its mouths show as lines in their characters' colours with a handle at each end: the middle moves a mouth, an end stretches or turns it, with the magnifying glass again, and a tap on one plays its character. A mouth can be as small as the picture needs; its line is thinner when it's small, so the face under it shows. The line of the character talking is hidden, so its mouth is seen moving.

## Several characters on a page

- **A page can have up to four voices**, characters that talk one after another, as a hedgehog and a fox answer each other, each with its own mouth. Only the voice heard moves its mouth. Four is enough for a conversation and few enough to tell apart.
- **Each character has a colour and a button**: yellow, then sky, pink, and mint. The button shows a microphone once its character has a mouth, a book for a narrator with none, and a tick once it has spoken; dragged, it places the mouth, held, it talks, tapped, it plays, so a child hears whose it is. Its mouth's line has the same colour.
- **Someone new is the dashed button**, with a smile and a hand: dragged onto a mouth, it becomes the next character; held where it is, it records a narrator, a voice with no mouth, which is how a page is told by the storyteller rather than by someone in it. It's there while the page has room for another character.
- **A character can be deleted** with the bin in its row, after a question: its voice and its mouth go, and the other characters stay.
- **The voices follow each other with a moment between them**, 0.3 seconds, in the studio, the book, and the video, so an answer sounds like an answer.
- **Stories from 0.1 keep what they had**: a page's one voice and mouth become its only voice when the story is read, and the story is written that way the next time it changes.

## The book

- **Pages turn in 3D**, as a real book's do, with [LeafThrough](https://github.com/dmtrbrl/leafthrough) on three.js ([ADR 0002](adr/0002-pages-that-turn.md)). The story's pages are the book's pages, between two covers.
- **A book has hard covers.** The first page is the front cover: its picture is pasted on a cloth-bound board, so it looks different from every page after it, and the child tells it with the story's name. The hints say so: draw the cover first, then say what the story is called. Telling it and giving it a mouth work as on any page.
- **Decorating is choosing, not drawing.** A child picks the cover's cloth from ten colours, gold and silver among them, which shine like foil, and its pattern from nine (none, dots, stars, hearts, flowers, clouds, dinosaurs, stripes, checks), with big round swatches and no words. The screen stays a place that catches what hands make: the cover's picture is the child's own drawing. Until something is chosen, the cover is a plain board in a colour that comes from the story, one of the first six, so the stories' page isn't all one colour and a story keeps the colour it had before there were more. The covers are only in how a story is shown: the pages stay the child's pictures, and a story's first page is its cover wherever it's moved or deleted.
- **Four kinds of choice, one at a time.** Colours, patterns, the picture's shapes, and stickers each have a button with a picture, and only the open kind's swatches show, so the row under the page stays one or two rows of big swatches on a phone, as the six colours and five patterns were.
- **The picture can be cut to a shape**: a rectangle, as before, an oval, a cloud, a heart, or a star, on white paper a little larger, as a picture cut out and pasted on. A heart or a star keeps its own shape in the middle of the picture, rather than being stretched to a picture that lies or stands. The picture stays where and as large as it was, and the shape only hides some of it, so a mouth drawn on the cover stays on the mouth whatever shape is chosen.
- **Stickers, up to eight, go anywhere on the cover**, over the picture too, as a crown on a character's head: a tap on a sticker's swatch sticks it on the first free spot over the picture's corners and edges, a little turned, a finger drags it anywhere on the cover, and a tap on it peels it off with the pop of a deleted page. They aren't drawn: there are eight, a sun, a star, a heart, a rainbow, a flower, the moon, a crown, and a balloon, each drawn by the app with a sticker's white edge and shade, the same on every device and in the video. A ninth takes the place of the first one stuck on. A bin beside them peels off the last one, for a keyboard or a hand that can't drag; a grown-up reads under the stickers how they move and come off.
- **The back cover makes itself** from the story: a mosaic of all its pictures, the cover's too (up to thirty, spread through a longer story), in rows that keep each tile near the pictures' shape, with "The end" large over the middle, in capitals, like a sticker in the cover's colour with a dark and a white edge, so it reads over any picture. Under the mosaic are the day it was started and BubbleTale's name, where a book has its publisher. Nothing on it is made up; it's the whole story looked at once more.
- **Endpapers line the covers** when the book lies open on two pages, in the cover's colours, light, so the first page of the story faces the inside of the cover, as in a picture book, and the book closes on its back cover. One page at a time, there are none.
- **Turning the last page closes the book.** The book always lies open as LeafThrough's spread does, so its last page is the back cover: the story's last page is the front of the last sheet and the back cover its back, and turning it closes the book on the back cover, spine on the right, which then moves to the middle of the screen, as the closed front cover lies there at the start; "Read again" comes under it. One page at a time used to be LeafThrough's single layout, which rolls each page read up beside the next like a pad's and can't close on a back cover; the back cover came as one more page with "The end" on it. Three tries drew a closing by hand or put the back cover on the closed book while the last page was in view, and looked wrong next to how the pages turn; LeafThrough's demo, which closes the book this way, set it right.
- **LeafThrough bends every sheet like paper**, the covers too: they look hard, with board, cloth, a hinge, and edges, but turn as a page does. A stiff cover would need LeafThrough to know about one.
- **The book reads itself.** Each page's voice plays once the page has turned, and the next page turns a moment after it ends; a page that wasn't told stays three seconds, and then the book closes on its back cover and offers to read it again under it. A child can still turn the pages by hand, which stops the voice that was playing. A book opened straight from its address starts paused, since browsers play sound only after a tap; from the studio or a story's card, it reads at once.
- **One page or two.** Pages that lie are shown one at a time, as large as the screen allows: the book lies open, but moved so the page on the right fills the screen, and the back of the page before, left blank, is mostly off it. Pages that stand are shown as an open book, two side by side, when the screen lies. Showing two pages that lie side by side, as LeafThrough's demo does on any screen that lies, made them a third smaller, and the page in view is what a child looks at.

## The pages

- **Pages can be put in another order**, as BubbleCam's pictures can: a page in the strip is held a moment and dragged, at once with a mouse, and the arrows at the top of the open page move it one place for a press or a keyboard. Whichever page is first is the cover. BubbleCam keeps this among its advanced tools; here a child snaps pages out of order often enough that it's always there, and a finger that moves at once still only scrolls the strip.
- **Every page has the shape of the first.** A book's pages are all the same size, so a story takes the shape of the camera's picture when its first page is taken, or the shape a grown-up chose for new stories, and later pictures keep the middle of the camera's picture in that shape. The camera shows exactly the part that will be kept.
- **720p**, at most 1280 pixels on the long side, unless a grown-up chooses otherwise, as in BubbleCam: sharp on a tablet or a TV, light to keep, quick to make into a video.
- **The back camera first**, since a page is usually a drawing on the table, and the camera used last after that. A camera facing the child is mirrored as seen, as every camera app does, and pictures are kept that way, as in BubbleCam.

## The video

- **MP4 with H.264 and AAC, made on the device**, as BubbleCam's: the file every phone, messaging app, and computer plays, made with the browser's own encoder in a worker and written by Mediabunny, with WebM and Opus where the browser can't, and the story played and recorded in real time where it can't encode at all.
- **Each page lasts as long as it was told**, its voices one after another, and a moment more, or three seconds if it wasn't, with its first voice starting as the page appears and each voice's mouth talking while it's heard. It starts on the front cover and ends on three seconds of the back cover, as the book does. No titles or tunes are added: the video is the story.
- **The pages turn in the video too**, as they do in the book one at a time: each page lifts from the spine on the left, its edge first, bends, and turns away over the next, in a little under a second after the page's moment, and the front cover turns as one board. It's drawn by BubbleTale itself, in narrow strips in perspective, since the book's 3D can't be drawn in a worker; a cut from page to page made the video a slideshow rather than a book.
- **The video ends as the book does: the last page closes it.** The last page's back is the back cover, so it turns away showing the back cover past the spine, with nothing under it but the dark room the book is read in, and the closed book then slides in from the left, where the turn left it, to fill the picture for three seconds. It used to turn away like any page, its back blank, onto the back cover lying under it as one more page.
- **Sharing waits for a tap**, since browsers allow the share sheet only right after one.

## The sound

- **Voices are heard with the silent switch on.** On iPhone and iPad the page's sound plays as a video app's does, because a page's voice is what the story is: a child who taps play and hears nothing thinks it's broken. BubbleCam instead follows the switch for its sounds. The click and the pop can be turned off by a grown-up.
- **The microphone is on only while a character's button is held.** Opening it takes a moment after the hold is recognised, so the very start of a word can be lost if a child talks as they press; the ring around the button shows when it listens. Keeping the microphone open the whole time a page is shown would catch that word, at the cost of a microphone that's on while nothing is being recorded, which isn't worth it.
- **The camera and the microphone are asked for together**, the first time the browser asks about the camera, where it says it's about to ask, so the first page told doesn't stop for a second question in the middle of a child's idea. The camera is off while a page is looked at and told.

## For grown-ups, behind a sum

- **Settings are for grown-ups, and a sum keeps them so**, as in BubbleCam and BubbleZoo: an addition within ten, such as 3 + 4, with a new sum after each wrong answer. A grown-up answers it at a glance, with no password to remember, and a child tapping about doesn't get past it, since the answer is typed. It began as a product from the times table, such as 6 × 7, which keeps out even a child who can add, but made every grown-up stop and work it out; keeping out a child who opens the settings by chance is enough. The studio has no cog.
- **What can be set**: the language, the pages' shape for new stories, the click and the pop, a sum before deleting a story or a page, a sum before making a video, and the quality of pictures and of videos. That's all; BubbleTale starts simpler than BubbleCam is now.

## On the device, and only there

- **No accounts and no server.** The site is static files; there's nothing to sign in to and nowhere for a picture or a voice to go. A teacher can tell parents that children's pictures and voices stay on the tablet, because there's no code that could send them.
- **Kept in IndexedDB, persistently where the browser agrees**, as BubbleCam's cartoons are, with the same advice to put the app on the Home Screen on iPhone and iPad and to save the favourites as videos.

## An origin of its own

- **BubbleTale is served from its own origin**, as BubbleCam is, for the same reasons ([ADR 0001](adr/0001-an-origin-of-its-own.md)): stories fill the origin's storage, which a browser clears whole, and an app must never share that with another. Its page on Commit's site tells what it is.

## Built on

- **BubbleCam's foundations**: SvelteKit 3, prerendered static files on Cloudflare, the service worker that keeps the whole site offline, the settings behind a sum, the camera, the shutter's worker, and the video's pipeline came from BubbleCam and were changed only where a story differs from a cartoon.
- **Baloo 2** for the display and the app's words, and Hanken Grotesk for text, as in BubbleCam.

## Deferred

- Moving a story to another device.
- Advanced tools, but only those that make sense for a story told aloud, each talked through first. BubbleCam's are made for cartoons: a shutter that presses itself, for instance, isn't needed here, where a page is one picture taken once.

## Not planned

- **Printing a story as a little book of paper** (the idea "Moja knjižica"). BubbleTale is an audio book: a story is the child's voice as much as the pictures, and paper would keep only half of it.
- **Words written under the pictures**, for the same reason: the words are what the child says, heard, not read.
