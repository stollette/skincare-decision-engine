export interface Env {
  DB: D1Database;
  ENGINE_VERSION: string;
}

type Json = Record<string, unknown>;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);
      const { pathname } = url;

      // Basic CORS
      if (request.method === 'OPTIONS') {
        return withCors(new Response(null, { status: 204 }));
      }

      if (pathname === '/' || pathname === '/health') {
        return withCors(json({ ok: true, engine_version: env.ENGINE_VERSION || 'unknown' }));
      }

      if (pathname === '/v1/datasets' && request.method === 'GET') {
        const rows = await env.DB.prepare('SELECT name, row_count, updated_at FROM datasets ORDER BY name').all();
        return withCors(json({ datasets: rows.results }));
      }

      if (pathname === '/v1/compliance/analyze' && request.method === 'POST') {
        const body = await safeJson(request);
        const text = String(body.text ?? '');
        const analysis = await analyzeCompliance(text, env);
        return withCors(json(analysis));
      }

      if (pathname === '/v1/compliance/rewrite' && request.method === 'POST') {
        const body = await safeJson(request);
        const text = String(body.text ?? '');
        const rewritten = await rewriteText(text, env);
        const analysis = await analyzeCompliance(rewritten, env);
        return withCors(json({ original: text, rewritten, post_rewrite: analysis }));
      }

      if (pathname === '/v1/translate' && request.method === 'POST') {
        const body = await safeJson(request);
        const condition = String(body.condition ?? '').toLowerCase().trim();
        const translation = await translateCondition(condition, env);
        return withCors(json({ condition, translation }));
      }

      return withCors(json({ ok: false, error: 'Not found', path: pathname }, 404));
    } catch (err) {
      return withCors(json({ ok: false, error: (err as Error).message ?? String(err) }, 500));
    }
  }
};

function withCors(res: Response): Response {
  const h = new Headers(res.headers);
  h.set('Access-Control-Allow-Origin', '*');
  h.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return new Response(res.body, { status: res.status, headers: h });
}

function json(obj: Json, status = 200): Response {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function safeJson(req: Request): Promise<any> {
  const ct = req.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error('Expected application/json');
  }
  return await req.json();
}

async function getDatasetRecords(env: Env, datasetName: string): Promise<any[]> {
  const res = await env.DB.prepare('SELECT data_json FROM records WHERE dataset = ? ORDER BY idx').bind(datasetName).all();
  return (res.results ?? []).map((r: any) => JSON.parse(r.data_json));
}

async function getConfigMap(env: Env): Promise<Map<string, { points: number; action: string }>> {
  const rows = await getDatasetRecords(env, 'SDE_Compliance_Engine_Config_v1');
  const map = new Map<string, { points: number; action: string }>();
  for (const r of rows) {
    const k = String(r['Rule_Type'] ?? '').trim();
    if (!k) continue;
    const pts = Number(String(r['Severity_Points'] ?? '0').trim() || 0);
    const action = String(r['Action'] ?? '').trim();
    map.set(k, { points: Number.isFinite(pts) ? pts : 0, action });
  }
  return map;
}

async function analyzeCompliance(text: string, env: Env): Promise<Json> {
  // Uses: SDE_Regex_Compliance_Library_v1 + SDE_Compliance_Engine_Config_v1
  const rules = await getDatasetRecords(env, 'SDE_Regex_Compliance_Library_v1');
  const cfg = await getConfigMap(env);

  const matches: any[] = [];
  let totalPoints = 0;
  const byLevel: Record<string, number> = {};

  for (const r of rules) {
    const level = String(r['Compliance Level'] ?? '').trim();
    const pattern = String(r['Regex Pattern'] ?? '').trim();
    const guidance = String(r['Replacement / Guidance'] ?? '').trim();
    if (!level || !pattern) continue;

    let re: RegExp;
    try {
      re = new RegExp(pattern, 'gi');
    } catch {
      continue;
    }

    const found = text.match(re);
    if (!found || found.length === 0) continue;

    const cfgEntry = cfg.get(level);
    const points = cfgEntry?.points ?? 0;
    const action = cfgEntry?.action ?? '';

    const hitCount = found.length;
    const score = points * hitCount;

    totalPoints += score;
    byLevel[level] = (byLevel[level] ?? 0) + hitCount;

    matches.push({
      level,
      pattern,
      guidance,
      hitCount,
      pointsPerHit: points,
      score,
      action
    });
  }

  matches.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  // Simple severity summary (not yet rolling 30d: that would require user identity + storage)
  let severity: 'Green' | 'Yellow' | 'Red' = 'Green';
  if (totalPoints >= 50 || (byLevel['Do-not-use'] ?? 0) >= 2) severity = 'Red';
  else if (totalPoints >= 20) severity = 'Yellow';

  return {
    ok: true,
    inputLength: text.length,
    severity,
    totalPoints,
    countsByLevel: byLevel,
    matches
  };
}

async function rewriteText(text: string, env: Env): Promise<string> {
  // Uses: SDE_Rewrite_Mappings_v1
  const rows = await getDatasetRecords(env, 'SDE_Rewrite_Mappings_v1');
  let out = text;

  for (const r of rows) {
    const unsafe = String(r['Unsafe Phrase'] ?? '').trim();
    const replacement = String(r['Approved Replacement'] ?? '');
    if (!unsafe) continue;

    // Replace whole-word-ish when unsafe is a single word; otherwise do substring (case-insensitive)
    const isWord = /^[a-zA-Z]+$/.test(unsafe);
    const pattern = isWord ? `\\b${escapeRegExp(unsafe)}\\b` : escapeRegExp(unsafe);
    const re = new RegExp(pattern, 'gi');
    out = out.replace(re, replacement);
  }

  // normalize extra spaces
  out = out.replace(/\s{2,}/g, ' ').trim();
  return out;
}

async function translateCondition(condition: string, env: Env): Promise<string | null> {
  const rows = await getDatasetRecords(env, 'SDE_Condition_to_Appearance_Translator_v1');
  for (const r of rows) {
    const key = String(r['User Input (Condition)'] ?? '').toLowerCase().trim();
    if (key === condition) {
      return String(r['Safe Appearance-Based Translation'] ?? '').trim() || null;
    }
  }
  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
