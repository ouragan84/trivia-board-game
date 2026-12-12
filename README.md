# Game Night

A family trivia prototype for a shared TV and player phones, built with Next.js, TypeScript, React, and Three.js.

## Run locally

```sh
npm ci
npm run dev
```

On the moderator's phone, create a room. On the computer connected to the TV, open the app, choose **TV screen**, and enter the room code. Other players can scan the QR code or enter the room code on their phones. The moderator chooses **Turn & Steal** or **Open Buzzer** and plays in the same turn order. On one device, **Open TV screen** opens the shared view in a second tab.

For a solo smoke test, open **Playtest**, then select **3 players** or **4 players**. The TV and real phone controls share a fresh room on one screen. Player 1 is the moderator and picks the round type.

Select **Media clues only** before creating a playtest room to draw from flags, maps, film stills, and music clips on every question.

The named rounds' availability, coin awards, and buzzer windows live in [round-rules.ts](lib/round-rules.ts).

For phones on the same network during development, open the app using the computer's network address on the TV browser so the QR points to an address phones can reach. Use `npm run dev -- --hostname 0.0.0.0` when you want other devices on the local network to connect.

## Self-host

```sh
npm ci
npm run build
npm start
```

Run one Node.js process behind your website's reverse proxy. Rooms live in that process and disappear when it restarts. The bundled [question bank](data/README.md) stays on disk across deployments.

The current playtest covers voiced answers, private self-checking, steals, and coin awards. The [game design](GAME_DESIGN.md) also tracks the shop, trophy finish, and board events.

## Production deployment

The production site at https://quiz.edgarbaudry.dev runs one Next.js process behind Nginx on the IONOS VPS. A push to `main` starts the **Publish quiz build** workflow. GitHub Actions packages the tested Linux build as a release for that commit. The VPS checks `main` about once a minute, verifies the archive checksum, and restarts the app with the new build. If the health check fails, the previous release is restored.

Deployments can end games in progress because rooms live in memory. On the VPS, use `systemctl status trivia-quiz.service trivia-quiz-pull.timer` and `journalctl -u trivia-quiz-pull.service -n 50` to check the running app and release pull. The installed release revision is in `/opt/trivia-quiz/current/REVISION`. The service, timer, release script, and Nginx configuration are kept in `deploy/`.
