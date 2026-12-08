import { DurableObject } from 'cloudflare:workers';

// Only these counter keys can be used, so nobody can create arbitrary objects.
const ALLOWED_KEYS = new Set(['landing6']);

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'no-store',
};

// One instance per key. Durable Objects process requests one at a time and
// storage input gates prevent interleaving, so every call gets a unique number.
export class SplitCounter extends DurableObject {
  async next() {
    const n = ((await this.ctx.storage.get('n')) ?? 0) + 1;
    await this.ctx.storage.put('n', n);
    return n;
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: HEADERS });
    }

    const match = new URL(request.url).pathname.match(/^\/next\/([a-z0-9-]+)$/);
    if (request.method !== 'GET' || !match || !ALLOWED_KEYS.has(match[1])) {
      return new Response('Not found', { status: 404, headers: HEADERS });
    }

    const stub = env.SPLIT_COUNTER.get(env.SPLIT_COUNTER.idFromName(match[1]));
    const n = await stub.next();
    return Response.json({ n }, { headers: HEADERS });
  },
};
