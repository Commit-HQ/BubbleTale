# An origin of its own

BubbleTale's app is served from an origin of its own, such as bubbletale.bubbleboard.fyi, and its landing page is to live on Commit's site, at bubbleboard.fyi/apps/bubbletale, so a copy of this repository carries the app alone. This follows BubbleCam's [ADR 0001](https://github.com/Commit-HQ/BubbleCam/blob/main/docs/adr/0001-an-origin-of-its-own.md), for the same reasons: a browser gives each origin one quota and, when it needs room, clears an origin's storage whole. Stories, with their pictures and voices, fill it, so on a shared origin they could leave a BubbleBoard device no room to save, or take BubbleCam's cartoons with them; an installed app whose scope covers another's would open its links; and a flaw in one would reach the others' data.

## Considered options

- **A path on another app's origin**, such as bubblecam.bubbleboard.fyi/tale, which brings back every reason above.

## Consequences

- The address is for good. Stories live in their origin's storage, so an app that moved would leave every device's stories behind.
- Commit's site needs a page for BubbleTale before the app is announced; until then, the footer's tagline links to an address that doesn't exist yet.
