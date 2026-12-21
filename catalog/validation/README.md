# Metadata verification — v0.4.0

Read summary.json for the results of the full 1,000-record source audit. Files in source-audit/ recap publication statements, precision, citations, performer IDs, linked albums, external recording IDs and flags. This is an audit of the source, not a second independent source. An album linked by Wikidata is a clue, not proof that the same recording appeared on it.

independent-review.json contains individually investigated tracks and corrected dates/credits, with evidence URLs. This file is the reviewed overlay; preserve the imported records under candidates/ as historical evidence. When a reviewed year is corroborated, preferentially use it for metadata enrichment. A record with edition/region ambiguity, rejected recording, or unresolved status must not enter the playable catalog.

Release-year rule: earliest publicly released occurrence of the selected recording (original album, single, or other authorized release), not a later single if the original album predates it. No automatic acceptance of a work-level date for a different recording. Keep year precision separate from exact dates, and compare source credits.

The MusicBrainz recording API returned HTTP 403 in the execution environment. The local resumable script allows the repository owner to perform the full independent recording search from their own machine, observing MusicBrainz's one-request-per-second limit. It only writes metadata:
    
    python catalog/acquisition/verify_musicbrainz.py --limit 10
    python catalog/acquisition/verify_musicbrainz.py

The script is resumable and stops on API errors. Review its matches before promoting them; no runtime queries are needed during play. Neither script runs in GitHub Actions. No music/audio files or preview URLs were fetched. The published PWA is unchanged, and no candidate is currently marked game-ready.
