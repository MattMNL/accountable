# Intent: mobile friendly responsive design

## Problem

Accountable has so far been designed and built for desktop only, disregarding mobile screens and devices. This makes the experience unfriendly and the app hard to use for users on mobile devices and smaller screens.

## Proposed outcome

The app is completely mobile friendly with responsive design breakpoints. It should work from small mobile screen sizes like smartphones and tablets to larger desktop screens, the interface adapts to the device's layout to facilitate usability, navigation and information seeking.

On a phone:

- **Navigation:** a tab bar at the bottom shows all five pages, Dashboard, Pipeline, Deals, Contacts and Organizations, and which one is open.
- **Pipeline:** the board shows one stage at a time. A row of stage buttons with counts picks the stage. Cards change stage through their "Move to" menu, not by dragging.
- **Tables:** Deals, Contacts and Organizations show each record as a compact card with all its fields and actions. A "Sort by" control replaces the column headings.

The plan settles the breakpoints and the tablet layout.

## Constraints

- Adapts for phones, tablets and desktops.
- Gestures and swipes only acceptable if they follow accessibility standards: whatever a swipe or a drag does can also be done with a tap.
- No new dependencies unless the plan makes the case for one.

## Success criteria

1. The app works on mobile, tablet and desktop screens flawlessly without sacrificing usability. Before the merge, this is shown by:
   - end-to-end tests in Chrome at phone, tablet and desktop widths, with no page scrolling sideways at phone width
   - a short checklist done by hand on a real phone, and on a tablet if there's one to hand
2. The app meets WCAG 2.2 at level AA at every width, in light and dark mode. The axe checks enforce what can be tested automatically, and the rest is checked by hand.
3. All content and functionality is accessible, readable and usable on any device and screen width, from 320 px up, in portrait and landscape. Nothing depends on hovering or dragging, including changing a card's place within its stage.
4. Screenshots of the dashboard and the pipeline in both light and dark mode for mobile and tablet are saved in docs/changes/responsive-design/.
