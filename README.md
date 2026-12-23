# La Rokola

Mobile-first React + JavaScript music companion. Version 0.9.2 is a full-catalog technical preview pilot. There are no questions, scores, printed cards or separate diagnostic screen.

## Player

- Select 10, 20 or 30 seconds; the player pauses the original streamed excerpt at the selected limit, or reveals when a shorter excerpt ends naturally. No audio is edited.
- When the fragment finishes, the record changes into its album cover, with the reviewed year, title, artist and provider link in the same space. Manually pausing does not reveal the answer.
- Reset or replay returns to the record. Next advances without repeating a track in the same session. The selected duration remains in effect across tracks.
- Changing the duration during playback applies immediately; changing it after completion resets the current preview.

## Flip Mode

Tap Enable Flip Mode, grant motion permission if requested, then place the phone screen-down. A sustained near-horizontal face-down orientation requests playback. The sensor detects orientation, not physical contact. Turning face-up does not automatically pause. Safari may require a real Play tap even after permission; wake lock is best-effort. Manual device validation is pending.

## Pilot catalog and audio

The final 1,000-track catalog is in `catalog/playable-tracks.json`, with 300 Mexico, 200 Japan, 200 Latin America/Spain and 300 international tracks. Each entry has a unique iTunes ID and a preview listed during the Mexico storefront audit. The original candidate inventory, mapping audit and replacement audit are preserved. `npm run catalog:playable` generates a compact runtime index before development and build.

Each session creates a fresh weighted random order without replacement from the enabled categories. The default mix is 30% Mexico, 20% Japan, 20% Latin America/Spain, and 30% international. The Music Mix menu uses four linked sliders totaling 100%; zero excludes a category. Applying the mix starts a new game and saves the preference on the device. The New Game button reshuffles using the current mix. When a selected category has no remaining tracks, its weight is redistributed among the other enabled categories. It resolves the first 20 identifiers with a single lookup, retaining the shuffled order regardless of API response order. On reaching the 15th available song (six including the current one remain), it starts the next 20-ID lookup in the background. This repeats until the catalog is exhausted; no 100-song cap, fixed starting subset or individual title searches. If previews disappear, only those songs are skipped; network errors retry the same batch without discarding existing playable songs. No previews are persisted or audio edited; only the current audio element streams the selected preview. Album covers request 600×600 CDN variants with a fallback to the API-supplied image. Flip Mode retains its motion-permission behavior and has an animated sliding switch. The main screen fits the dynamic viewport, adds spacing beyond safe-area insets, and allows the record stage to shrink on short screens. On short viewports, revealed artwork and metadata share a horizontal card in the same stage. The music mix dialog remains independently scrollable.

Only the individually reviewed pilot years are independently verified. Other original entries retain their candidate year; replacements use a provisional provider edition year, labeled accordingly. An ID match does not verify the original release date or guarantee future preview availability.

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
