# Trivia Time

A family trivia prototype for a shared TV and player phones, built with Next.js, TypeScript, React, and Three.js.

## Run locally

```sh
npm ci
npm run dev
```

Open the app on the screen everyone will watch and choose **Host game**, then **Create room**. The host tab becomes the TV view. Players scan the QR code or choose **Join game** and enter the room code on their phones. The first player to join starts as moderator and plays in the same turn order. The TV’s **Options** panel contains **Full screen**, **Music**, language, and casting controls. The host can also hand moderator duties to any connected player during play. Game sound effects are always enabled after the browser allows audio.

For a solo smoke test, open **Playtest**, then select **3 players** or **4 players**. The TV and real phone controls share a fresh room on one screen. Player 1 is the moderator and picks the round type.

Select **Media clues only** before creating a playtest room to draw from flags, maps, film stills, and music clips on every question.

The named rounds' availability, coin awards, and buzzer windows live in [round-rules.ts](lib/round-rules.ts).

Each phone and the TV can switch between English and French for the current browser session. On the casting screen, enable **Translate questions and answers** before starting for bilingual question cards. Use Google Chrome on an HTTPS address or on localhost. Chrome may download the French language pack the first time. The game preserves recognized game, movie, and song titles in their original wording.

For phones on the same network during development, open the app using the computer's network address on the TV browser so the QR points to an address phones can reach. Use `npm run dev -- --hostname 0.0.0.0` when you want other devices on the local network to connect.

## Self-host

```sh
npm ci
npm run build
npm start
```

Run one Node.js process behind your website's reverse proxy. Rooms live in that process and disappear when it restarts. The bundled [question bank](data/README.md) stays on disk across deployments.

The playtest covers spoken moderator scoring, phone questions, and board events. The [game design](GAME_DESIGN.md) also tracks the shop, trophy finish, and board events.

## Production deployment

The production site at https://quiz.edgarbaudry.dev runs one Next.js process behind Nginx on the IONOS VPS. A push to `main` starts the **Publish quiz build** workflow. GitHub Actions packages the tested Linux build as a release for that commit. The VPS checks `main` about once a minute, verifies the archive checksum, and restarts the app with the new build. If the health check fails, the previous release is restored.

Deployments can end games in progress because rooms live in memory. On the VPS, use `systemctl status trivia-quiz.service trivia-quiz-pull.timer` and `journalctl -u trivia-quiz-pull.service -n 50` to check the running app and release pull. The installed release revision is in `/opt/trivia-quiz/current/REVISION`. The service, timer, release script, and Nginx configuration are kept in `deploy/`.

## Casting the TV view

Use **Options → Cast → Smoother tab casting** on the TV host, then choose the TV from Chrome’s Cast menu. This limits the 3D board to 1600×900 and 30 FPS and holds ambient scenery still. The overlays and text stay at the display's native resolution.

For a direct Cast button, register a Custom Web Receiver in the Google Cast SDK Developer Console with your site's public HTTPS `/cast` URL. Set its application ID as `NEXT_PUBLIC_CAST_APP_ID` when building the site. For the existing production workflow, set the GitHub Actions repository variable of the same name. The receiver loads the TV view from your website and receives the room code from the host. It never receives moderator controls or a player token.
