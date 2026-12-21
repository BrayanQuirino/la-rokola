# Catalog v0.3.0 — candidate inventory

1,000 real song/single entities from Wikidata, not a playable catalog yet. Core structured data is CC0: https://www.wikidata.org/wiki/Wikidata:Licensing.

Start with `manifest.json`. Each region file contains an array of independently identifiable tracks. `track.schema.json` defines the shape of a track. One track per line keeps Git diffs readable.

Selection: song or single classifications including subclasses, a performer linked to a target country by citizenship/origin/country, a documented publication date, and a Wikimedia sitelink count. Chart membership statements were captured where present. Selection favors chart evidence and larger sitelink counts while attempting decade quotas and artist diversity. Less-covered regions have fewer historical records, so actual decade counts differ. These are proxies for recognizability, not a measured popularity ranking. Country assignments are candidates and require human review especially for multi-national artists, collaborations and regional genres. Display labels may be localized, and obvious non-Japanese artist names have been normalized from Japanese script where the dataset lacks a Latin-script label. A publication date can be for a single rather than the earliest album containing the original recording; dates with missing month/day precision may appear as January 1 in the query output. Do not treat them as verified exact dates.

All records have eligibility pending_review. The game must select only game_ready records. That requires independent verification of the exact original recording and first public release year, popularity/recognizability and region, plus an appropriate available playback source. Check MusicBrainz and original release evidence; verify actual versions/covers/remasters and featured artists, then set game_year and provenance. No external preview URLs have been acquired; no audio or songs are hosted or stored here. The running PWA is unchanged.

The query and offline selection scripts in `acquisition/` document the one-time import. Query snapshots may change; rerunning is optional and will not update the catalog automatically.
