# La Rokola

A mobile-first music discovery game. Phase 1 is an interactive frontend-only prototype with fictional demo rounds. No music is streamed, no API is called and no catalog/database is included.

## Run locally

Install Node.js 20+ and Git, then:

```bash
git clone --branch develop https://github.com/BrayanQuirino/la-rokola.git
cd la-rokola
npm install
npm run dev
```

Open the local URL printed by Vite. To access the demo from a phone on your trusted local Wi-Fi network, run `npm run dev -- --host 0.0.0.0` and open the Network URL shown by Vite on the phone. Allow the connection through your firewall only on the trusted network if necessary.

## Development

- React + JavaScript (JSX), Vite, CSS, Lucide icons. No TypeScript, analytics or backend.
- `develop`: implementation. `test`: manual validation. `main`: approved stable releases.
- No CI or GitHub Actions. All functional testing is performed by the owner.
- The prototype uses fictional rounds and a silent simulated playback timer; it will not access any music services until a subsequent phase.
- Planned metadata catalog: 30% Mexican, 20% Latin American/Spanish, 30% international, 20% Japanese, spanning decades and genres.
- Never store audio files in this repository.
