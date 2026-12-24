# BubbleTale

A free, open-source app in which a child makes a picture book of their own, page by page, and tells it in their own voice. These are the words for what a story is made of, and for what the app does with it.

## Language

### Stories and pages

**Story**:
What a child makes in BubbleTale: pages in the order they're read, kept on the device they were made on. A story has no name; it's known by its first page and the day it was started. Its pages can be put in another order.
_Avoid_: book (for what's kept), project, cartoon, film

**Page**:
One picture of a **Story**, with what its characters told on it and their **Mouths**, if any. Every page of a story has the story's **Shape**. The first page is the **Front cover**.
_Avoid_: slide, frame, picture (for the whole page)

**Front cover**:
A **Story**'s first **Page**, shown as the cover of its **Book**: its **Picture** on a board in the story's **Cover**, cut to its **Frame**, with its **Stickers** over it, told with the story's name. In Croatian, "naslovnica".
_Avoid_: title page, first page (for the cover), thumbnail

**Cover**:
What a child picks for a story's covers: the colour of cloth and its pattern, front and back, and for the **Front cover** its **Frame** and **Stickers**. Until one is picked, a plain board in a colour that comes from the story. Decorating a cover is choosing these, never drawing.
_Avoid_: theme, skin, style

**Frame**:
The shape the **Front cover**'s **Picture** is cut to: a rectangle, an oval, a cloud, a heart, or a star, on white paper a little larger. The picture keeps its place and size; the frame only hides some of it. In Croatian, "oblik slike".
_Avoid_: shape (that's the story's **Shape**), mask, border

**Sticker**:
One of eight drawings the app has, a sun, a star, a heart, a rainbow, a flower, the moon, a crown, and a balloon, that a child sticks on the **Front cover**, drags anywhere on it, and taps to peel off. A cover holds up to eight. In Croatian, "naljepnica".
_Avoid_: emoji, decoration, clip art

**Back cover**:
The last side of a **Book**, made from the **Story** itself: a mosaic of all its pages' pictures on the board, "The end" large over it, and the day it was started. Nothing on it is kept apart from the story. In Croatian, "zadnja korica".
_Avoid_: end page, credits, summary

**Endpaper**:
The paper inside the covers when a **Book** lies open on two pages, in the **Cover**'s colours, light. It's not a page of the story.
_Avoid_: blank page, padding

**Picture**:
The photo a **Page** shows: a drawing, a toy, or anything the camera was pointed at, as the **Shutter** took it. A page's picture can be taken again; the page keeps what was told on it.
_Avoid_: image, photo (in the interface), frame (that's the shape it's cut to on the cover)

**Shape**:
The size and proportions that every **Page** of a **Story** shares, set when its first picture is taken: as the device is held, or lying or standing as a grown-up chose.
_Avoid_: aspect ratio, orientation (for a story), format

**Voice**:
What one character says on a **Page**, recorded while its **Character button** was held, with the **Mouth** that says it, or none for a narrator. A page has any number of voices, heard one after another, as characters answer each other; telling a voice again replaces it. The interface calls a voice a character ("lik"). The interface says a page is "told" ("ispričana") once one of its voices is.
_Avoid_: recording, audio, narration, voice-over, sound

**Mouth**:
A line across a mouth in a **Page**'s **Picture**, for one of its **Voices**, drawn there with a finger on the **Large page**, and drawn again when it isn't right; the part of the picture under it drops and rises while that voice is heard, like a puppet's jaw. Nothing in the picture is recognised: the line is all there is.
_Avoid_: face detection, lip sync, animation

### Making and reading

**Studio**:
Where a **Story** is made: the camera taking a page's picture, or the open page, as large as the screen lets it be, with its **Conversation** beside it or under it, and the strip of the story's pages. A page can also be watched there, alone, filling the screen as it will in the **Book**.
_Avoid_: editor, recorder, creator

**Shutter**:
The big red button that takes a page's **Picture**, there while the camera is. The smaller red button at the end of the strip goes to the camera for a new page.
_Avoid_: record button, capture button

**Large page**:
The open **Page** as large as the screen, over the **Studio**, for one thing: a finger draws a **Mouth** across it. A tap on the page in the studio opens it, close to where it was tapped, and the tick goes back with the mouth.
_Avoid_: zoom, editor, drawing mode, full screen

**Conversation**:
Who says what on the open **Page**, beside it or under it in the **Studio**: a row for each **Voice**, in the order they're heard, with its **Character button**, a bar as long as it talked, which plays it, and a bin, and under the rows the two ways someone new comes: a dashed face, tapped, which opens the **Large page** for a mouth, and a dashed book, held, for a narrator.
_Avoid_: timeline, script, dialogue, cast

**Character button**:
A round button in a **Voice**'s colour, at the start of its row in the **Conversation**. Held, it records the voice, like a walkie-talkie; tapped, it plays what was told. It never places a **Mouth**.
_Avoid_: talk button, record button, avatar, chip

**Book**:
A **Story** read: its pages turning by themselves in 3D between its **Front cover** and **Back cover**, each in its **Voice**, with its **Mouth** talking.
_Avoid_: player, slideshow, preview

**Video**:
A **Story** made into an MP4 file on the device, to save or share: every page for as long as it was told, with its voice and mouth, turning over to the next as a book's page does.
_Avoid_: export, movie, film

### Around the app

**Grown-up**:
A parent or teacher. The settings, deleting where it's guarded, and making a video where it's guarded are behind a **Sum**, which keeps them for grown-ups.
_Avoid_: admin, user, owner

**Sum**:
An addition within ten, such as 3 + 4, that a grown-up answers before the settings open: answered at a glance, and typed, so a child tapping about doesn't get past it.
_Avoid_: password, PIN, lock

**Sister app**:
An app in BubbleBoard's family, made together with kindergarten teachers, as BubbleTale is; it shows up among the apps on Commit's site only once teachers approve it.
_Avoid_: plugin, module

## Relationships

- A **Story** has one or more **Pages**, all of one **Shape**, in the order they're read. A story left without pages is deleted.
- A **Story** has one **Cover**, with one **Frame** and up to eight **Stickers**, which stay on the **Front cover** whichever page that is. Its first **Page** is always its **Front cover**: deleting that page makes the next one the cover, and moving another page first makes that one the cover. Its **Back cover** follows from its pages and is never kept.
- A **Page** has exactly one **Picture**, and any number of **Voices**, each with at most one **Mouth**; only the voice heard moves its mouth. A mouth drawn before its voice is told is a voice still to be told. Taking the picture again keeps what was told and lets the mouths go, since they were drawn on the old picture.
- The **Shutter** makes pages, the **Large page** gives their characters mouths, and the **Character buttons** tell them; none of them ever changes another page than the one it's used on.
- A **Book** and a **Video** are the same **Story**, read or made into a file; neither is kept apart from it, and neither changes it.
- Everything a **Story** is stays on the device it was made on. A **Video** leaves it only when a **Grown-up** shares it.

## Example dialogue

> **Dev:** A child wants to change what the hedgehog says on page three. Do we need a way to cut the recording?
>
> **Domain expert:** No. They open page three and hold the hedgehog's button again; the new voice replaces the old one. There's no cutting a voice.
>
> **Dev:** And the fox on that page answers the hedgehog?
>
> **Domain expert:** They tap the fox's face, and the page fills the screen, close to the fox. A finger across its mouth, and it's a mouth; the tick, and the fox has a button, in the next colour: hold it and the fox talks, after the hedgehog. Only the fox's mouth moves while the fox is heard.
>
> **Dev:** And if there are seven dwarfs on it?
>
> **Domain expert:** Then seven of them talk. A page has as many characters as the child gives it.
>
> **Dev:** And if they want a different drawing on that page?
>
> **Domain expert:** They take the page's picture again. What was told stays. The mouths go, because they were on the old drawing, and each character's row has a button to draw it one on the new picture.
>
> **Dev:** Can the book have a landscape cover and portrait pages?
>
> **Domain expert:** No, a story has one shape, like a real book. The first picture sets it, unless a grown-up chose one for new stories.
>
> **Dev:** Can a child draw on the cover to decorate it?
>
> **Domain expert:** Not on the screen. The cover is the first page, so they draw it on paper and snap it, then pick the cloth's colour and a pattern, a frame for the picture, a heart, say, and stickers. The back cover makes itself from the other pages.
>
> **Dev:** They want the crown on the king's head.
>
> **Domain expert:** They stick the crown on and drag it there with a finger. A tap on it peels it off again.
>
> **Dev:** The child snapped the pages in the wrong order.
>
> **Domain expert:** They hold a page in the strip and drag it where it belongs, or move the open page from behind the three dots. Whatever they put first is the cover.
>
> **Dev:** Grandma wants the book on her phone.
>
> **Domain expert:** Then a grown-up makes its video and sends it. The book itself never leaves the tablet.

## Flagged ambiguities

- "Recording" ("snimka") meant both a **Voice** and a **Video**. A voice is what was told on a page; a video is the whole story made into a file.
- "Book" ("knjiga") meant both the **Story** as kept and the **Book** as read. A story is what's kept; the book is how it's read.
- "Talk button" ("žuti gumb") was the one yellow button held to tell a page, before each character had its own **Character button** (December 2026).
- Dragging a **Character button** onto the picture, or "someone new" ("netko novi"), was how a **Mouth** was placed until it was drawn on the **Large page** (December 2026). "Someone new" is now a name for the two dashed buttons together.
- "Pričalica" is the name the idea had among Commit's prototypes; the app is **BubbleTale**.
