# Characters you drag and hold

_Replaced in part by [ADR 0005](0005-mouths-drawn-on-a-large-page.md), later in December 2026: mouths are drawn on a large page, and a character's button only talks._

Each character on a page is a round button in its colour under the picture. Dragged onto the picture, it puts the character's mouth there; held still, it records what the character says, like a walkie-talkie; tapped, it plays it. A dashed button stands for someone new, and held without being dragged, it records a narrator, a voice with no mouth. The mouths on the picture are lines with a handle at each end, always there to move by the middle or stretch by an end. This replaced, in December 2026, the yellow talk button and the line a finger drew across a mouth after a smile button was pressed.

Tried on a tablet, the old way wasn't clear: the mouth was a mode a child had to find behind a smile, the yellow button talked for whichever character was chosen, and on a phone the picture was small, the hand that showed how to draw sat in the middle of it, and nothing could be zoomed. Four ways were prototyped in the studio itself and tried on a tablet, and this one was chosen.

## Considered options

- **Touch and talk**: the picture is the talk button. A finger held on a mouth puts the mouth there and records until it's lifted. One gesture, but a finger held still on a drawing hides what it's on, and starting a recording by resting a finger is easy to do by accident.
- **Step by step**: one character at a time in three steps, each with one big button: a tap zooms the picture in to place the mouth's ends, a tap starts and stops recording after a count of three, and the character is heard before it's kept. The clearest to follow and the most precise on a phone, but the slowest, and every character goes through every step.
- **Tap, tap**: two taps for a mouth's corners, with a magnifying glass under the finger, and a speech bubble by the mouth to tap and talk. Precise, but two taps in the right order are a lot to explain to a three-year-old, and the bubbles crowd a small picture.

## Consequences

- **Characters come first.** A character is a button before it's a mouth or a voice, so a page reads as who talks on it. The data stays as it was: a page's voices, each with its sound and its mouth, so stories made earlier open unchanged.
- **A press means three things**, told apart by what the finger does: moving more than ten pixels carries the button, resting 0.3 seconds talks, and anything shorter is a tap. A child who talks straight away loses the first 0.3 seconds less often than before, since the microphone used to open only when the button was pressed; what's lost is the moment the hold is recognised.
- **The mouth goes a little above the finger**, with a magnifying glass, so the finger never hides where it lands, on a tablet or a phone.
- **Mouths are always movable** rather than drawn in a mode, so their lines are on the picture whenever a page is open, except the one talking.
- **A keyboard holds Space or Enter** on a character's button to talk; placing a mouth needs a finger or a mouse, as drawing one did.
