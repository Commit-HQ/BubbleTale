# Changelog

What's new in each version of BubbleTale, newest first. The version a page was built from is in the footer of the stories' page and the privacy page.

## 0.5.0 (2026-12-24)

Mouths drawn with a finger, and a studio that fits a phone as well as a tablet ([ADR 0005](docs/adr/0005-mouths-drawn-on-a-large-page.md)).

- Tap a face, and the page fills the screen, close to where you tapped. Run a finger across the mouth, from either side or round it, and it's a mouth, which bites twice to show it. If it isn't right, draw it again. A tap or two fingers bring the page closer to a mouth that's small.
- A line over the mouth of someone who's already there draws theirs again and keeps what they said. Mouths are no longer moved or stretched by handles, and nothing is dragged onto the picture.
- The page is as large as the screen lets it be: on a phone held upright, a page that stands is more than twice as wide as it was, and so is one that lies on a phone held sideways. The conversation is beside it or under it, whichever leaves the page larger.
- A page can have any number of characters. There were four at most.
- Someone new comes by one of two buttons: a face to tap, for a character in the picture, and a book to hold, for the narrator. Before, one button did both, and resting a finger on it recorded a narrator.
- The button of a character who hasn't talked yet records as soon as it's pressed. Once they've talked, a tap plays it and holding it tells it again, as before.
- What's next has a ring that spreads from it: the button to press, or the one to hold.
- Moving a page, taking its picture again, deleting it, and making the video are behind three dots, with their names. A new page is the red button at the end of the strip.
- The red button takes a picture as soon as the camera shows. Before, a press in the first moment did nothing.

## 0.4.5 (2026-12-23)

Fixes, and a book that opens sooner.

- Opening a story shows its page at once. In 0.4.4 its place stayed empty until the camera had been opened.
- The camera stays off when a story is opened, until a new page is wanted. Before, it was switched on for a moment each time. A browser that asks for permission every time now asks for the microphone when a character is first held.
- The book stays on the screen while it slides to the middle and back. Before, it disappeared for almost half a second.
- Deleting a character always deletes the one the question is about. Before, it could delete the one just told instead, when its voice was still being made ready as the question opened.
- Where a browser can't encode the video and records it instead, the mouths move in it. Before, they stayed shut.
- The book opens sooner, a long one above all, and loads a quarter less code.
- While a mouth talks in the book, the page does about half the work it did.

## 0.4.4 (2026-12-07)

A tidy-up of the studio's code, with less work done while nothing changes.

- Dragging a sticker on the cover no longer makes a new picture of all the stickers for every move of the finger, so it follows the finger more smoothly on a tablet.
- The page in the studio is drawn again only while a mouth talks, about thirty times a second, as the book's are, rather than on every frame of the screen whenever a voice plays.
- Going back to a page just taken shows its picture at once, instead of waiting for it to be saved and read again.
- A story opens a little sooner: its last page's picture is read together with the strip's thumbnails.
- A page's voices are all made ready together when it plays, so the next character answers on time the first time the page is heard.
- The book now takes its pauses between pages from the same place as the video, so the two can't drift apart.

## 0.4.3 (2026-12-06)

Fixes found by a review of 0.4.0 to 0.4.2.

- Opening the book or making a video stops the page's voices playing in the studio. Before, they went on under the book, a voice just told could start playing once the book had opened, and that voice was missing from the book.
- "Watch" plays the page from its start even when it was already playing, instead of stopping it; so does turning the pages watched quickly.
- Pressing a character's button again before the microphone had opened no longer leaves the microphone on.
- Holding the dashed button again straight after telling records a new character, rather than telling the one just told again.
- A button carried to a mouth, or a mouth held, is let go when another page opens, or the page is watched, instead of staying stuck with its magnifier.
- A character held with Space or Enter stops talking when the focus moves away.
- Turning the tablet while the book lies closed at its end keeps it there, rather than going back to the front cover.
- A mouth moved to the picture's edge stops there, as wide as it was, rather than shrinking against the edge.

## 0.4.2 (2026-12-06)

- The video ends as the book does: the last page turns away with the back cover on its back, leaving the dark room behind it, and the closed book slides into the picture. Before, it turned onto the back cover as one more page.

## 0.4.1 (2026-12-06)

- Turning the last page of a book closes it on its back cover, which then lies in the middle of the screen, as the closed front cover does at the start. Pages that lie are still shown one at a time, now as the right-hand page of an open book. Before, read one page at a time, the back cover came as one more page with "The end" on it.

## 0.4.0 (2026-12-06)

Characters you drag onto the picture and hold to talk ([ADR 0003](docs/adr/0003-characters-you-drag-and-hold.md)), in a studio laid out around their conversation ([ADR 0004](docs/adr/0004-the-conversation-beside-the-page.md)).

- Beside the page, "Who says what" lists its characters in the order they talk, each in a row with its button, its name, a bar as long as it talked, a button to hear it, and a bin to delete it. The row heard lights up while the page plays. On a tablet lying down it's down the side, on a phone held upright under the page.
- "Watch" shows the page alone, filling the screen as it will in the book, with its characters talking and a dot for each lighting up; a tap on the picture hears it again, and arrows turn the pages.
- The camera comes second: a new page is the camera button at the top or the last tile in the strip, and the big red button shows only while the camera does. Decorating the cover, taking the picture again, and deleting the page are under the picture.

- Each character on a page is a round button in its colour. Drag it onto the character's mouth and the mouth goes there, a little above the finger, with a magnifying glass showing exactly where; hold it still and it records what the character says until it's let go; tap it and it plays.
- The dashed button is someone new: dragged onto a mouth it becomes the next character, held where it is it records a narrator, with no mouth.
- The mouths on the picture can always be moved by their middle and stretched or turned by their ends, and a tap on one plays its character.
- The yellow talk button, the smile button, and drawing a line across a mouth are gone.
- A tap that does nothing says what to do, in a few words under the picture.
- Any character can be deleted from its row, after a question, even the page's only one.

## 0.3.0 (2026-11-29)

More ways to decorate the front cover.

- The cover's picture can be cut to a shape: an oval, a cloud, a heart, or a star on a white paper edge, as well as the rectangle it always had. Mouths drawn on the picture stay where they were.
- Stickers go on the cover: a sun, a star, a heart, a rainbow, a flower, a moon, a crown, and a balloon. A tap sticks one on beside the picture, a finger drags it anywhere while the cover is being decorated, even over the picture, and a tap peels it off. Up to eight fit on a cover, and a ninth takes the place of the first.
- Four more colours, orange, teal, and shiny gold and silver, and four more patterns: clouds, dinosaurs, stripes, and checks.
- The choices sit behind four buttons, colour, pattern, shape, and stickers, showing one kind at a time, so they fit on a phone.
- The shape and the stickers are on the story's card, in the book, and in the video. Stories made earlier keep their covers as they were.

## 0.2.0 (2026-11-29)

A book with hard covers, and pages where several characters talk.

- A story's first page is the front cover of its book: its picture on a cloth board that the child decorates by picking one of six colours and one of five patterns, never by drawing. Stories made in 0.1 open with their first page as the cover.
- The back cover makes itself from the story: a mosaic of all its pictures with "The end" large over it, and the day the story was started. A book that lies open on two pages has endpapers in the cover's colours.
- A page can have up to four characters talking, each telling its own voice with its own mouth, heard one after another.
- Pages can go in another order: hold a page in the strip and drag it, or move the open page with the arrows over it. The page that ends up first is the cover.
- A mouth can be as small as a drawn character's: any line counts once the finger has moved a little.
- The video starts on the front cover, turns each page over to the next as the book does, and ends on the back cover.
- The sum that keeps the settings for grown-ups is an addition within ten, such as 3 + 4, rather than one from the times table.

## 0.1.1 (2026-11-29)

- A page shows its picture as soon as it's taken. In 0.1.0 the white flash of the shutter stayed over it until the studio was opened again, and the hand that shows how to draw a mouth stood still.

## 0.1.0 (2026-11-29)

The first BubbleTale: a picture book that a child makes and tells.

- A story is made page by page: the big red button snaps a drawing, a toy, or anything else as a page, and the camera shows exactly what the page keeps. Every page has the shape of the first.
- Holding the yellow button tells the open page, like a walkie-talkie, and what was told plays back at once. Holding it again tells the page again.
- A line drawn across a mouth makes the picture talk with the voice, opening as wide as the voice is loud.
- A page can be snapped again, keeping what was told on it, and deleted. A new page goes after the open one.
- Play reads the story as a book: the pages turn in 3D and read themselves, each in the child's voice.
- A story becomes a video to save or share, with its voices and talking mouths.
- Stories stay on the device and work offline. Settings for grown-ups, behind a sum: the pages' shape, sounds, guarded deleting and videos, and the quality of pictures and videos. Croatian and English.
