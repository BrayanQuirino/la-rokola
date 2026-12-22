# iTunes Mexico catalog mapping

This one-time/resumable audit maps the 1,000 candidate records to iTunes track IDs without downloading audio or saving preview URLs. The source of truth for the input is `catalog/session-index.json`. The current app and its deployment are untouched.

Run from the repository root using Python 3 (standard library only):

```sh
python scripts/map-itunes.py
```

For bounded iterations:

```sh
python scripts/map-itunes.py --seconds 240
# or
python scripts/map-itunes.py --max-requests 60
```

The script writes `catalog/itunes-mx-mapping.json` atomically after every successful call. It first rechecks the manually reviewed pilot, then queries artists with multiple candidates, then resolves remaining tracks individually. Calls are serialized with at least 3.25 seconds between request starts. On a network or HTTP error, it checkpoints and exits, so no automatic retry storm occurs. If HTTP 429 occurs, wait at least a minute before restarting. Run a single instance at a time.

Status:
- `matched`: matched title and artist, valid numeric ID, and preview URL present in the Mexico API response.
- `no_preview`: matched metadata and numeric ID, but no valid preview URL.
- `no_match`: no sufficiently exact candidate found in the search responses. This is not a proof that the song is absent; it needs review or alternate queries.
- Missing record: pending lookup.

Provider release dates are recorded but do not overwrite the candidate's original year. A matching ID is not proof of the original year or authorization to use licensed previews for entertainment. Apple may change catalog availability. No audio file or preview URL is written to disk.
