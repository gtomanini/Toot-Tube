import type { IceServer } from '@toot/shared';

/**
 * ICE servers for the voice chat (WebRTC). STUN alone finds a direct route through most home
 * routers, but mobile networks and offices often block it; a TURN server then relays the
 * audio. TURN needs credentials, so they live here on the server (in environment variables)
 * and are only handed to players who are in a room, never baked into the public web page.
 *
 * Sources, first match wins:
 * - METERED_DOMAIN + METERED_API_KEY: Metered TURN. The ICE servers (with the credential) are
 *   fetched from its API and reused for a while.
 * - TURN_KEY_ID + TURN_KEY_API_TOKEN: Cloudflare Realtime TURN. Short-lived credentials are
 *   generated through its API and reused for a while.
 * - ICE_SERVERS: a JSON list of ICE servers, as-is (any TURN provider, or your own coturn).
 * - Otherwise: a public STUN server only.
 */

export const DEFAULT_ICE_SERVERS: IceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

const CLOUDFLARE_API = 'https://rtc.live.cloudflare.com/v1/turn/keys';
/** Cloudflare credentials live 24 hours; we generate new ones after 6, so each lasts long enough. */
const CLOUDFLARE_TTL_S = 24 * 60 * 60;
/** How long fetched ICE servers are reused before asking the provider again. */
const REUSE_MS = 6 * 60 * 60 * 1000;
/** After a failed request, wait this long before trying the API again. */
const RETRY_MS = 60 * 1000;
const API_TIMEOUT_MS = 5000;

type Env = Record<string, string | undefined>;
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** A TURN provider reached through an HTTP API. */
interface ApiSource {
  name: string;
  url: string;
  init: RequestInit;
  /** Picks the ICE server list out of the response body. */
  pick(body: unknown): unknown;
}

export class IceProvider {
  private cached: IceServer[] | null = null;
  private cachedAt = -Infinity;
  private failedAt = -Infinity;
  private pending: Promise<IceServer[]> | null = null;

  constructor(
    private env: Env = process.env,
    private fetchFn: Fetch = (url, init) => fetch(url, init),
    private now: () => number = Date.now,
  ) {}

  /** Which source is configured, for the startup log (never the secrets). */
  describe(): string {
    const api = this.apiSource();
    if (api) return api.name;
    if (this.env.METERED_DOMAIN || this.env.METERED_API_KEY) return 'STUN only (METERED_DOMAIN and METERED_API_KEY are both needed, and the domain must look like yourapp.metered.live)';
    if (this.env.ICE_SERVERS) return this.staticServers() ? 'ICE_SERVERS' : 'STUN only (ICE_SERVERS is not a valid list)';
    return 'STUN only (no TURN configured)';
  }

  async get(): Promise<IceServer[]> {
    const api = this.apiSource();
    if (!api) return this.fallback();
    if (this.cached && this.now() - this.cachedAt < REUSE_MS) return this.cached;
    if (this.now() - this.failedAt < RETRY_MS) return this.cached ?? this.fallback();
    this.pending ??= this.fromApi(api).finally(() => { this.pending = null; });
    return this.pending;
  }

  private apiSource(): ApiSource | null {
    const domain = meteredDomain(this.env.METERED_DOMAIN);
    const apiKey = this.env.METERED_API_KEY;
    if (domain && apiKey) {
      return {
        name: 'Metered TURN',
        url: `https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`,
        init: { method: 'GET' },
        // Metered answers with the list itself.
        pick: (body) => body,
      };
    }
    const { TURN_KEY_ID: keyId, TURN_KEY_API_TOKEN: token } = this.env;
    if (keyId && token) {
      return {
        name: 'Cloudflare TURN',
        url: `${CLOUDFLARE_API}/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
        init: {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ttl: CLOUDFLARE_TTL_S }),
        },
        pick: (body) => (body as { iceServers?: unknown } | null)?.iceServers,
      };
    }
    return null;
  }

  private fallback(): IceServer[] {
    return this.staticServers() ?? DEFAULT_ICE_SERVERS;
  }

  private staticServers(): IceServer[] | null {
    const raw = this.env.ICE_SERVERS;
    if (!raw) return null;
    try {
      const list = JSON.parse(raw) as unknown;
      return Array.isArray(list) && list.every(isIceServer) ? list : null;
    } catch {
      return null;
    }
  }

  private async fromApi(api: ApiSource): Promise<IceServer[]> {
    try {
      const res = await this.fetchFn(api.url, { ...api.init, signal: AbortSignal.timeout(API_TIMEOUT_MS) });
      if (!res.ok) throw new Error(`${api.name} answered ${res.status}`);
      const list = api.pick(await res.json());
      if (!Array.isArray(list) || list.length === 0 || !list.every(isIceServer)) throw new Error(`Unexpected ${api.name} response`);
      this.cached = list;
      this.cachedAt = this.now();
      return list;
    } catch (err) {
      this.failedAt = this.now();
      console.warn(`Could not get TURN credentials, voice falls back to ${this.cached ? 'the previous ones' : 'STUN'}:`, err instanceof Error ? err.message : err);
      return this.cached ?? this.fallback();
    }
  }
}

/** The one provider the whole server shares (it caches the credentials). */
export const iceProvider = new IceProvider();

/**
 * Accepts "yourapp", "yourapp.metered.live" or "https://yourapp.metered.live/" and returns the
 * bare host, or null if it is not a Metered domain.
 */
export function meteredDomain(value: string | undefined): string | null {
  if (!value) return null;
  let host = value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!host.includes('.')) host = `${host}.metered.live`;
  return /^[a-z0-9-]+\.metered\.live$/.test(host) ? host : null;
}

function isIceServer(v: unknown): v is IceServer {
  if (!v || typeof v !== 'object') return false;
  const urls = (v as { urls?: unknown }).urls;
  return typeof urls === 'string' || (Array.isArray(urls) && urls.every((u) => typeof u === 'string'));
}
