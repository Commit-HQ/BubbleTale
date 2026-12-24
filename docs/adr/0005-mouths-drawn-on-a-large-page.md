# Mouths drawn on a large page

A mouth is drawn: a finger goes across it, on the open page as large as the screen. A tap on a face in the studio, or on the dashed face for someone new, opens the page over everything else, close to where it was tapped. The line is a mouth as soon as the finger is lifted, and bites twice to show it; the tick goes back to the studio with it. Another line draws it again, and a line over the mouth of someone who's already there draws theirs again and keeps what they said. A tap comes closer to a mouth that's small, or shows the whole page again, and two fingers do as on any photo.

In the studio, a character's round button only talks: held, it records, and tapped, it plays what was told. Someone new comes by one of two dashed buttons that do one thing each: the face, tapped, for a character in the picture, and the book, held, for a narrator. The open page is as large as the screen lets it be, with its conversation beside it or under it, whichever leaves the page larger, and what's done to a page only now and then is behind three dots. A page has as many characters as the child gives it.

This replaced, in December 2026, the buttons dragged onto the picture, the mouths' handles, and the one dashed button ([ADR 0003](0003-characters-you-drag-and-hold.md)), and the way the studio was laid out ([ADR 0004](0004-the-conversation-beside-the-page.md)). The button that's held to talk stayed, and so did the page's conversation, a row for each character.

Tried on a phone, giving someone a mouth was the hardest thing in the app. One button meant three things, told apart by what the finger did: dragged, it put a mouth, rested on for 0.3 seconds, it recorded, and let go sooner, it was a tap. A child who pressed "someone new" and stopped to think recorded a narrator. And the page was small just where it had to be aimed at: a page that stands was 116 by 206 pixels on a phone held upright. Seven ways were prototyped in the studio itself, in two rounds, and this one was chosen after trying the second round on a phone.

## Considered options

The first round asked how the whole studio could be easier on a small screen, with three interfaces unlike the one there was. All three were confusing to use:

- **The picture from three distances**: all the pages on a table, one page, and one face, with a tap to come closer. That a tap comes closer can't be seen until it's tried.
- **A bear who asks one question at a time**, with one big button to answer it. More steps for every character, and a bear that leads and talks takes the story over.
- **A bubble for each character, and a magnifying glass** to pull over a mouth. Everything on one screen, and so the most to take in at once.

What it settled: a mouth is drawn with a finger, not picked in one of a few sizes, and the studio was easier as it was, but for the dragging. So the second round kept the studio, and changed how a mouth is made:

- **The same large page, in the studio as it was laid out.** The least that changes, but the page is still small until it's tapped, and with two characters or more on a phone held upright, the buttons for someone new were scrolled out of view.
- **Drawing on the page in the studio, at any time**, without opening it. A step fewer, but a finger that only slides over the picture draws, and a small mouth is hard to draw where the page is small.
- **Say it first, then whose it is**: "someone new" is held and talks, and then the page comes large and asks who that was, a mouth to draw or a narrator. A character is made in one go, but in two possible orders, so it was the hardest to explain.

## Consequences

- **The page is larger on every screen.** On a phone held upright, 390 by 664 pixels with the browser's bars, a page that stands went from 116 by 206 to 242 by 430, and is 320 by 568 while a mouth is drawn. On one held sideways, 750 by 342, a page that lies went from 210 by 118 to 484 by 272, and is 574 by 323. A drawn monster's mouth, 36 pixels wide to aim at before, is 99 to draw across now, and 247 after a tap. A page that lies can't be wider than a phone held upright: there, a tap comes closer, or the phone is turned.
- **The layout is worked out in code** (`src/lib/app/layout.ts`), since it follows the shape of the story's pages, the screen's, and how many characters there are, and it's tested on screens from 320 by 460 pixels to a computer's. The buttons it counts are in pixels, however large the device's text is, and none is smaller than 44.
- **There's nothing to move or stretch**, and no handles over the faces: a mouth that isn't right is drawn again. The tick is one step more than drawing straight on the page would take, and it's where a child sees the mouth bite before anyone talks.
- **Any number of characters.** Four were the most a page could have, enough for a conversation and few enough to tell apart, but nothing needed that limit, and a child who draws seven dwarfs wants seven. The rows scroll, and the colours, eight of them, come round again. Stories are kept as they were, so those made earlier open unchanged.
- **Moving a page, taking its picture again, deleting it, and making the video are a tap further away**, with their names on them, since a grown-up needs them now and then and a child hardly ever. Dragging a page in the strip is still there for the child.
- **A second quick press on the red button** would land on the new page, which is where the button was. So the studio takes no touches for a moment after a picture.
- **Drawing a mouth needs a finger or a mouse**, as dragging a button did. A keyboard opens the large page and leaves it, and holds Space or Enter on a character's button to talk.
