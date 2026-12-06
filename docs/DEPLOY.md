# Deploying Toot Tube

The live game at [toot-tube.onrender.com](https://toot-tube.onrender.com/) runs on Render's
free plan. This page explains how that is set up, so you can redeploy it or run your own copy.
To run the game on your own computer, see [Getting started](../README.md#getting-started).

## Render (free)

The repository has a [render.yaml](../render.yaml) Blueprint that creates two free services:

| Service | What it is | Address |
|---|---|---|
| `toot-tube-server` | The multiplayer server (Node, WebSocket) | `wss://toot-tube-server.onrender.com` |
| `toot-tube` | The game page (static files, HTTPS) | `https://toot-tube.onrender.com` |

1. Create a free account at [render.com](https://render.com) and connect your GitHub account.
   Give Render access to this repository (if it is private, you have to allow it explicitly).
2. In the Render dashboard, choose **New → Blueprint**, pick this repository and confirm.
   Render reads `render.yaml` and creates both services.
3. When the server finishes deploying, check its URL on its page in the dashboard. If it is
   not exactly `toot-tube-server.onrender.com` (Render adds a suffix when a name is taken),
   open the `toot-tube` site → **Environment**, set `VITE_SERVER_URL` to
   `wss://<the server address>` and redeploy the site.
4. Open the site's URL and play. Share it with your friends.

Every push to `main` redeploys both services automatically.

Things to know about the free plan:

- The server **sleeps after about 15 minutes without players**. The first person to connect
  waits up to a minute while it wakes up (the menu says so). During a race it stays awake.
- Free web services have limited CPU, memory and bandwidth; a few casual rooms at a time are
  fine.
- Voice chat works over HTTPS. For players on strict networks, add a TURN server: create
  credentials with a TURN provider and set `VITE_ICE_SERVERS` on the site (see
  [Server settings](../README.md#server-settings)), then redeploy. Anything in `VITE_*`
  ends up in the page, so use credentials meant to be public or short-lived.
