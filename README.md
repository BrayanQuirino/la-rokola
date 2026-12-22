# La Rokola

Mobile-first React + JavaScript music companion. Version 0.8.1 is a full-catalog technical preview pilot. There are no questions, scores, printed cards or separate diagnostic screen.

## Player

- Select 10, 20 or 30 seconds; the player pauses the original streamed excerpt at the selected limit, or reveals when a shorter excerpt ends naturally. No audio is edited.
- When the fragment finishes, the record changes into its album cover, with the reviewed year, title, artist and provider link in the same space. Manually pausing does not reveal the answer.
- Reset or replay returns to the record. Next advances without repeating a track in the same session. The selected duration remains in effect across tracks.
- Changing the duration during playback applies immediately; changing it after completion resets the current preview.

## Flip Mode

Tap Enable Flip Mode, grant motion permission if requested, then place the phone screen-down. A sustained near-horizontal face-down orientation requests playback. The sensor detects orientation, not physical contact. Turning face-up does not automatically pause. Safari may require a real Play tap even after permission; wake lock is best-effort. Manual device validation is pending.

## Pilot catalog and audio

All 1,000 candidates in the four catalog categories participate in a fresh randomized session with no 100-song cap. The compact runtime index is generated from the source catalog and the ten reviewed pilot entries by `npm run catalog:index` (also run before dev/build). The full original catalog and audit remain unchanged.

The session starts from a randomized batch of known provider IDs (including locally remembered matches) to avoid long waits, then fills a five-song window (current + four ahead) with discovery from all 1,000 candidates. No song counter is displayed. Playback continues beyond 100 songs until the catalog is exhausted. A new session shuffles the entire population; candidates with no matching preview are skipped, and duplicate catalog/provider recordings are excluded. Known iTunes IDs are resolved in one lookup per window, while unmapped candidates are searched individually by title and artist, including Japanese localized fields. Searches reject mismatched title/artist; validated numeric IDs are remembered locally for 30 days. Preview URLs remain temporary in memory; no audio is stored. Requests are serialized and spaced apart, with longer backoff on HTTP 429. Temporary lookup failures are retried in the background without clearing existing playable tracks. Play and motion permission remain independent of background lookup availability.

Only ten years have been individually reviewed. Other entries retain their catalog candidate year, labeled "catalog match" when the provider year agrees, or "unverified" otherwise. Inclusion in the pool does not guarantee a preview in Mexico or a verified original release year. The app never substitutes synthetic audio.

Previews are provided courtesy of iTunes. This technical prototype does not establish authorization for entertainment use; Apple's Search API has promotional-use restrictions. A separate authorized-source adapter and configuration remain in the repository for a future appropriately licensed release. They are not activated in this technical pilot.

## Local development

Node.js 20+:
```sh
npm ci
npm run dev
npm run build
```

GitHub Pages: Settings → Pages → Deploy from a branch → main → /docs. On iPhone Safari, open the HTTPS Pages URL and use Share → Add to Home Screen. The service worker caches only the same-origin application shell; playback requires Internet access.

Branches: develop (implementation), test (manual validation), main (approved versions or explicitly requested mobile preview). No automated testing workflows; manual device validation by the owner.
