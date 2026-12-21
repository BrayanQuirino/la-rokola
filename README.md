# La Rokola

Mobile-first React + JavaScript music companion. Version 0.2.0 is a frontend prototype: a player with no questions, no scoring, and no song or year displayed. The exact-year guessing happens outside the app.

## Flip mode
Tap Enable flip mode once, grant Safari motion permission if requested, then place the phone screen-down on a table. A sustained near-horizontal face-down orientation starts a 30-second original synthesized test sound. The sensor detects orientation, not table contact. Turning face-up does not interrupt playback. Reset before the next demo. Manual Play/Pause is always available. If Safari suspends the page or audio context, tap Play to resume. Keep the app open and the screen awake; wake lock is best-effort. This feature is not yet validated on a physical iPhone.

The demo uses an original sound synthesized in memory. No copyrighted songs, audio files, external music queries, catalog or real preview playback are included. Catalog and authorized preview integration are a later phase.

## Local development
Node.js 20+:
```sh
npm install
npm run dev
```
For Pages, compile locally with `npm run build`, which places the static PWA in `docs/`.

## GitHub Pages
Settings → Pages → Deploy from a branch → main → /docs → Save.
On iPhone Safari, open the HTTPS Pages URL and choose Share → Add to Home Screen.
The shell is cached for offline access; motion permissions and audio availability depend on browser behavior.

Branches: develop (implementation), test (manual validation), main (approved releases or explicitly requested preview). No automated testing workflows. Manual device validation by the owner.
