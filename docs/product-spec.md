# BubbleTale

## Product specification

> **Current decisions.** This specification is what BubbleTale set out to be, written as it was started in November 2026. The [decisions](decisions.md) record how the app behaves and what changed since; where they differ, follow them. The [architecture notes](architecture.md) hold the conventions, and [CONTEXT.md](../CONTEXT.md) the words.

# 1. Product goal

A child who can't yet read or write makes a picture book of their own and tells it in their own voice, at kindergarten or at home, on one tablet.

> **The child is the author.** Everything in the book comes from the child: the pictures are their drawings, toys, and trips, and the words are their voice. The app adds nothing to the story and makes nothing up.

The result is something the family keeps: a book read on the tablet, and a video that a grandparent opens in the family chat.

# 2. Core principles

These are the rules every app in BubbleBoard's family follows, as they apply to BubbleTale.

1. **Hands make, the screen catches.** The child draws on paper, builds with toys, goes out on a trip; the tablet catches what was made. There is no drawing on the screen.
2. **One trick that makes a beginner succeed.** Hold the yellow button and talk, like a walkie-talkie: letting go finishes the page, and holding it again tells the page again. There is nothing to cut, trim, or delete.
3. **Explained in three words.** "Draw, snap, tell." Two big buttons, pictures instead of words, nothing to set up, and no waiting.
4. **The result is an ordinary file for the family.** A story becomes an MP4 that plays on every phone and in every messaging app, not something locked in the app.
5. **No server.** The app is static files; pictures and voices never leave the device, and it works without the internet. Hosting is free, and a teacher can tell parents that the children's pictures and voices stay on the tablet.
6. **Works in a group with one tablet, and at home with a parent.** It joins BubbleBoard's family on Commit's site only once teachers approve it.

# 3. Who uses it

- **Children from three to seven**, most of whom can't read. They take the pictures, tell the pages, draw the mouths, and read the books.
- **Teachers**, who run a story time with a group and one tablet, and decide whether BubbleTale belongs in their kindergarten.
- **Parents**, who make a bedtime story with their child at home, and save and send the videos.
- **Grandparents and family**, who receive the videos and never open the app.

# 4. Scope of the first version

## 4.1 Making a story

- A story is made page by page. The big red button takes a page's picture; the camera shows exactly the part the page keeps.
- Every page has the story's shape, set by its first picture: as the device is held, or lying or standing as a grown-up chose for new stories.
- A new page goes after the open one. Any page can be opened from the strip, have its picture taken again (keeping what was told), or be deleted, after a question.
- The yellow button, held, records the open page's voice; let go, the page is told, and the voice plays back at once. A press under 0.4 seconds is a tap and changes nothing.
- A finger dragged across a mouth makes the picture talk: the part under the line drops and rises as loud as the voice is, live while the child tells the page and whenever the voice plays.

## 4.2 Reading a story

- Play opens the story as a book whose pages turn in 3D. It reads itself: each page's voice plays once the page has turned, and the next page turns a moment after it ends; a page that wasn't told stays three seconds.
- A child can turn the pages by hand, pause, and read it again from the start.

## 4.3 Sharing a story

- A grown-up makes the story's video on the device: H.264 and AAC in an MP4, each page for as long as it was told, with its voice and its mouth, shared through the device's share sheet or saved as a file.

## 4.4 For grown-ups

- Settings behind a sum from the times table: the language, the pages' shape for new stories, the shutter's click and the bin's pop, a sum before deleting, a sum before making a video, and the quality of pictures and videos.
- The stories' page lists the device's stories, newest first, by their first page and the day they were started, and installs the app where the browser offers it.

## 4.5 Languages

- Croatian, the default, at `/`, and English at `/en`. The app speaks to children informally; the privacy page addresses parents and teachers formally.

# 5. Data

- Everything is kept in the browser's IndexedDB on the device: each story's record with its pages in order, each page's voice in the record, and each picture as two JPEG files, full size and a thumbnail.
- Nothing is sent anywhere. There are no accounts, cookies, analytics, or server code. A video leaves the device only when a grown-up shares or saves it.
- The browser is asked to keep the storage for good, and the app suggests putting it on the Home Screen on iPhone and iPad, where Safari keeps a Home Screen app's storage, and saving favourite stories as videos.

# 6. Privacy and security

- The camera is on only while a page's picture is taken, and the microphone only while the yellow button is held. Both are asked for once, together where the browser allows, so a child's idea isn't interrupted by a second question.
- A strict Content Security Policy allows the site's own files and the `blob:` addresses of its own pictures, voices, and videos, and nothing else; the camera and the microphone are allowed to this site only.
- The privacy page describes what the code does, and changes with any change that alters that.

# 7. Devices

- Tablets first, held either way; phones and computers with a camera work too.
- Current Safari on iPhone and iPad, Chrome and Samsung Internet on Android, and Chrome, Edge, Firefox, and Safari on computers.
- Where the browser can't encode video in a worker, the story is recorded as it plays; where it can't draw 3D, the book's pages turn flat.

# 8. Quality bar

- Lighthouse 100 in performance, accessibility, best practices, and SEO for the stories' page, the studio, and the privacy page, on mobile and desktop, in both languages, measured on the production build as it's served.
- Heavy code loads only when it's needed: the book's 3D with a book, and the video's writer with a video.
- Every control has a label for screen readers, focus is visible, and motion follows the device's reduced-motion setting.

# 9. Not in BubbleTale

These stay out, as they do across BubbleBoard's family.

- Drawing or colouring on the screen.
- Artificial intelligence that makes up stories, words, or pictures, or recognises faces or speech.
- Public galleries, likes, competitions, or profiles of children.
- Chat between children.
- Paid printing and paid extras.

# 10. Later, if teachers ask

- Printing a story as a little book folded from one sheet of A4, with room to write the child's words (the prototype "Moja knjižica").
- Moving a page to another place in the story.
- The advanced tools BubbleCam has, such as a shutter that presses itself.
- Taking a story home from the kindergarten's tablet, together with BubbleBoard's family of sharing ideas.
