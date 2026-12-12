# Game Night

A family trivia prototype for a shared TV and player phones, built with Next.js, TypeScript, React, and Three.js.

## Run locally

```sh
npm ci
npm run dev
```

On the moderator's phone, create a room. On the computer connected to the TV, open the app, choose **TV screen**, and enter the room code. Other players can scan the QR code or enter the room code on their phones. The moderator chooses **Start trivia** and plays in the same turn order. On one device, **Open TV screen** opens the shared view in a second tab.

For a solo smoke test, open **Playtest**, then select **3 players** or **4 players**. The TV and real phone controls share a fresh room on one screen. Player 1 is the moderator and starts the game.

For phones on the same network during development, open the app using the computer's network address on the TV browser so the QR points to an address phones can reach. Use `npm run dev -- --hostname 0.0.0.0` when you want other devices on the local network to connect.

## Self-host

```sh
npm ci
npm run build
npm start
```

Run one Node.js process behind your website's reverse proxy. Rooms live in that process and disappear when it restarts. The bundled [question bank](data/README.md) stays on disk across deployments.

The current playtest covers voiced answers, private self-checking, steals, and coin awards. The [game design](GAME_DESIGN.md) also tracks the shop, trophy finish, and board events.
