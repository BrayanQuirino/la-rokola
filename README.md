# La Rokola

Mobile-first React + JavaScript music companion. Version 0.7.0 is a ten-track technical preview pilot. There are no questions, scores, printed cards or separate diagnostic screen.

## Player

- Select 10, 20 or 30 seconds; the player pauses the original streamed excerpt at the selected limit, or reveals when a shorter excerpt ends naturally. No audio is edited.
- When the fragment finishes, the record changes into its album cover, with the reviewed year, title, artist and provider link in the same space. Manually pausing does not reveal the answer.
- Reset or replay returns to the record. Next advances without repeating a track in the same session. The selected duration remains in effect across tracks.
- Changing the duration during playback applies immediately; changing it after completion resets the current preview.

## Flip Mode

Tap Enable Flip Mode, grant motion permission if requested, then place the phone screen-down. A sustained near-horizontal face-down orientation requests playback. The sensor detects orientation, not physical contact. Turning face-up does not automatically pause. Safari may require a real Play tap even after permission; wake lock is best-effort. Manual device validation is pending.

## Pilot catalog and audio

The full 1,000-candidate inventory and audit remain in `catalog/`. Only the ten existing tracks in `catalog/pilot/tracks.json` are enabled for this technical preview. The Mexico iTunes catalog is queried by stored ID for live preview URLs and cover URLs, without authentication or saving audio files. Missing previews are excluded rather than replaced with a synthetic sound. The resolver batches up to 50 IDs, limits request frequency and keeps temporary metadata in memory. The reviewed original year remains independent of the provider's date.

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
