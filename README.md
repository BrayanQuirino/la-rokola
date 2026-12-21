# La Rokola

Mobile-first React + JavaScript music companion. Version 0.5.0 is a ten-track metadata pilot: a player with no questions or scoring. The exact-year guessing happens outside the app; the song title, artist and year appear only on Reveal.

## Flip mode
Tap Enable flip mode once, grant Safari motion permission if requested, then place the phone screen-down on a table. A sustained near-horizontal face-down orientation starts an authorized 30-second excerpt, or the clearly labeled original test sound when no source is configured. The sensor detects orientation, not table contact. Turning face-up does not interrupt playback. Use Reset to replay or Next to advance. Manual Play/Pause is always available. If Safari suspends the page or audio context, tap Play to resume. Keep the app open and the screen awake; wake lock is best-effort. The revised pilot still requires manual device validation.

The demo uses an original sound synthesized in memory. No copyrighted audio files are stored or hosted. The reviewed pilot is connected to the metadata catalog; real song playback requires an authorized source.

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


## Pilot catalog (v0.5.0)
The complete 1,000-candidate inventory and audit remain under `catalog/`. The player imports ten individually reviewed tracks from `catalog/pilot/tracks.json`. It shuffles without repetition, reveals exact-year metadata on request, supports manual controls/Flip Mode, and ends after the queue is exhausted. The pilot includes 3 Mexican, 2 Latin American/Spanish, 3 international and 2 Japanese tracks. The Mexico iTunes storefront was queried for metadata and store references, not for consuming previews. A provider's release year never overrides the reviewed original year.

### Audio sources
The pilot defaults to a clearly labeled original synthesized test sound, not the selected recording. Apple's Search API limits preview use to promotion; the app does not automatically stream its previews for the game. The store link is revealed only after the answer. To connect a legitimate source, add a mapping to `public/pilot-sources.json`:

```json
{"schema_version":"1.0.0","sources":[{"track_id":"wd-Q6463172","url":"https://your-authorized-provider.example/preview.m4a","authorized":true,"authorization_note":"Document your permission for playback in the app."}]}
```

Use only a source you have permission to stream in this context. It must be HTTPS, allow CORS from the app, and serve a short audio excerpt (up to 35 seconds/5 MB). No audio is persisted or cached; the browser decodes the excerpt into temporary memory. Preview playback is limited to 30 seconds. In source mode, only mapped tracks are queued, and failed sources are skipped; a new gesture starts the next track. A tap is required to unlock browser audio and sensor access. Full catalog activation is pending verified metadata and appropriate playback sources.

## v0.6.1 — mobile catalog-preview diagnostic
Run `npm run dev` and open the printed local URL with `?preview-check=1`. The separate catalog-preview diagnostic requests current preview metadata from the original iTunes catalog by stored track IDs, displays the complete song metadata alongside its store link, and streams the preview directly with one HTML audio element (30-second limit). It is separate from the guessing game. On GitHub Pages, open the app URL with `?preview-check=1` to check it on a phone. No preview URLs or audio are stored in repository files, local storage or service worker caches.

The resolver groups up to 50 IDs per request, spaces requests at least 3.1 seconds apart, and keeps a ten-minute in-memory metadata cache. It accepts a generic list of catalog tracks, so expanding the reviewed pilot to 100 does not require changing playback or the resolver. Missing or failed matches are reported; no synthetic preview is substituted in the diagnostic. Safari may require a real tap for playback, and actual device playback remains a manual test.

For game mode, `public/pilot-sources.json` supports explicit direct authorized URLs and an optional provider-wide permission rule. The iTunes permission rule defaults to false; it MUST remain false unless you have permission to use those previews in the game. Even after permission, the catalog resolver excludes known provider date/edition conflicts. The catalog's verified game year stays independent of provider metadata.
