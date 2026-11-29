# BubbleTale

A free, open-source app in which a child makes a picture book of their own, page by page, and tells it in their own voice. These are the words for what a story is made of, and for what the app does with it.

## Language

### Stories and pages

**Story**:
What a child makes in BubbleTale: pages in the order they're read, kept on the device they were made on. A story has no name; it's known by its first page and the day it was started.
_Avoid_: book (for what's kept), project, cartoon, film

**Page**:
One picture of a **Story**, with what was told on it and the **Mouth** drawn on it, if any. Every page of a story has the story's **Shape**.
_Avoid_: slide, frame, picture (for the whole page)

**Picture**:
The photo a **Page** shows: a drawing, a toy, or anything the camera was pointed at, as the **Shutter** took it. A page's picture can be taken again; the page keeps what was told on it.
_Avoid_: image, photo (in the interface), frame

**Shape**:
The size and proportions that every **Page** of a **Story** shares, set when its first picture is taken: as the device is held, or lying or standing as a grown-up chose.
_Avoid_: aspect ratio, orientation (for a story), format

**Voice**:
What a child said on a **Page**, recorded while the **Talk button** was held. A page has one voice or none, and telling it again replaces it. The interface says a page is "told" ("ispričana").
_Avoid_: recording, audio, narration, voice-over, sound

**Mouth**:
A line a child draws across a mouth in a **Page**'s **Picture**; the part of the picture under it drops and rises with the **Voice**, like a puppet's jaw. Nothing in the picture is recognised: the line is all there is.
_Avoid_: face detection, lip sync, animation

### Making and reading

**Studio**:
Where a **Story** is made: the camera taking a page's picture, or a page being told and given a mouth, with the strip of the story's pages below.
_Avoid_: editor, recorder, creator

**Shutter**:
The big red button that takes a page's **Picture**. While a page is looked at, it goes to the camera for the next page instead.
_Avoid_: record button, capture button

**Talk button**:
The big yellow button held down to tell the open **Page**, like a walkie-talkie: the microphone records while it's held, and the page is told when it's let go.
_Avoid_: record button, microphone button

**Book**:
A **Story** read: its pages turning by themselves in 3D, each in its **Voice**, with its **Mouth** talking.
_Avoid_: player, slideshow, preview

**Video**:
A **Story** made into an MP4 file on the device, to save or share: every page for as long as it was told, with its voice and mouth.
_Avoid_: export, movie, film

### Around the app

**Grown-up**:
A parent or teacher. The settings, deleting where it's guarded, and making a video where it's guarded are behind a **Sum**, which keeps them for grown-ups.
_Avoid_: admin, user, owner

**Sum**:
A product from the times table that a grown-up answers before the settings open, which a child of kindergarten age can't work out.
_Avoid_: password, PIN, lock

**Sister app**:
An app in BubbleBoard's family, made together with kindergarten teachers, as BubbleTale is; it shows up among the apps on Commit's site only once teachers approve it.
_Avoid_: plugin, module

## Relationships

- A **Story** has one or more **Pages**, all of one **Shape**, in the order they're read. A story left without pages is deleted.
- A **Page** has exactly one **Picture**, and at most one **Voice** and one **Mouth**. Taking the picture again keeps the voice and lets the mouth go, since it was drawn on the old picture.
- The **Shutter** makes pages; the **Talk button** tells them; neither ever changes another page than the one it's used on.
- A **Book** and a **Video** are the same **Story**, read or made into a file; neither is kept apart from it, and neither changes it.
- Everything a **Story** is stays on the device it was made on. A **Video** leaves it only when a **Grown-up** shares it.

## Example dialogue

> **Dev:** A child wants to change what the hedgehog says on page three. Do we need a way to cut the recording?
>
> **Domain expert:** No. They open page three and hold the yellow button again; the new voice replaces the old one. There's no cutting a voice.
>
> **Dev:** And if they want a different drawing on that page?
>
> **Domain expert:** They take the page's picture again. What was told stays. The mouth goes, because it was drawn on the old drawing, and they draw it again in a second.
>
> **Dev:** Can the book have a landscape cover and portrait pages?
>
> **Domain expert:** No, a story has one shape, like a real book. The first picture sets it, unless a grown-up chose one for new stories.
>
> **Dev:** Grandma wants the book on her phone.
>
> **Domain expert:** Then a grown-up makes its video and sends it. The book itself never leaves the tablet.

## Flagged ambiguities

- "Recording" ("snimka") meant both a **Voice** and a **Video**. A voice is what was told on a page; a video is the whole story made into a file.
- "Book" ("knjiga") meant both the **Story** as kept and the **Book** as read. A story is what's kept; the book is how it's read.
- "Pričalica" is the name the idea had among Commit's prototypes; the app is **BubbleTale**.
