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
- Voice chat works over HTTPS. For friends on mobile networks or strict networks, set up a
  TURN relay (next section).

## Voice chat relay (TURN)

Voice goes directly between players (WebRTC). A public STUN server finds that direct route on
most home networks, but mobile carriers (4G/5G) and many office networks block it, and then
the players cannot hear each other. A **TURN server** relays the audio in those cases.

The game server hands out the TURN credentials only to players who are in a room, so they
never end up in the public web page. It supports Metered and Cloudflare out of the box.

### Metered (used by the live game)

1. Sign up at [dashboard.metered.ca](https://dashboard.metered.ca/signup) (no credit card).
   Pick the free TURN plan if the dashboard asks for one.
2. Open **TURN Server & SFU → Credentials** and click **Create Credential** (the options can
   stay empty). On its row, click **Get credential → Show API Key** and copy the key.
3. Open **Developers** and copy your Metered domain, `yourappname.metered.live`.
4. On Render, open the `toot-tube-server` service → **Environment** and add:
   - `METERED_DOMAIN` = your Metered domain (`yourappname.metered.live`, or just `yourappname`)
   - `METERED_API_KEY` = the credential's API key
5. Save. Render redeploys the server. Its log then says `Voice chat ICE servers: Metered TURN`.

When a player joins the voice chat, the game server fetches the ICE servers from Metered
(reusing them for 6 hours) and sends them to that player only. If Metered does not answer,
voice falls back to STUN. Metered's free plan has a monthly TURN allowance (check the amount on
its pricing page; it counts only the audio that goes through the relay). Voice is light, and
only players whose direct connection fails use the relay, so a group of friends uses little.
The credential's API key can only read that one credential; keep the account's **Secret key**
(on the Developers page) out of the game entirely.

### Cloudflare (alternative)

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Realtime → TURN
   Server** and create a TURN key. Copy its **key ID** and its **secret** (it starts with
   `k1` and is shown only once).
2. On the game server, set `TURN_KEY_ID` = the key ID and `TURN_KEY_API_TOKEN` = the secret
   (and leave the Metered variables empty: Metered wins when both are set).

The server then generates Cloudflare credentials that last 24 hours, renewed every 6 hours.
Cloudflare charges per GB relayed beyond its free allowance (see its TURN pricing).

### Anything else

Other providers or your own [coturn](https://github.com/coturn/coturn) server: instead of the
variables above, set `ICE_SERVERS` on the game server to a JSON list, for example
`[{"urls":"turn:turn.example.com:3478","username":"user","credential":"pass"}]`. It is also
sent only to players in a room.
