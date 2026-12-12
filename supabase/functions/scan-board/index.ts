// Reads a photo of a real backgammon board and returns where the checkers are.
//
// Deploy:   supabase functions deploy scan-board
// Secrets:  supabase secrets set ANTHROPIC_API_KEY=...   (SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided)
// Needs the bg_scans table (migration 20261212120000_bg_scans.sql).
//
// Only signed-in players may call it, and each gets DAILY_LIMIT scans a day, because every scan costs a model call.
// The photo is sent to the Anthropic API for the read and is not stored.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAILY_LIMIT = 20;
const MAX_IMAGE_CHARS = 6_000_000; // base64, about 4.5 MB
const MODEL = 'claude-sonnet-5-5';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const PROMPT = `This is a photo of a backgammon board. Report where the checkers are, exactly as the photo shows them.

- The board has two rows of 12 points. Report "top" (the row nearest the top of the photo) and "bottom", each from the LEFT of the photo to the RIGHT. The bar is the divider in the middle: points 0 to 5 of a row are left of it, 6 to 11 right of it.
- For each point give the number of checkers standing on it: positive for the LIGHT checkers, negative for the DARK ones, 0 for an empty point. Count each stack carefully, one checker at a time; stacks are often five or more.
- "bar": how many light and dark checkers are on the bar (the middle divider), not borne off. Do not count borne-off checkers anywhere.
- If the photo is at an angle, correct for it in your head. Ignore dice, the doubling cube and anything that is not a checker.
- confidence: "high" if every stack was clear, "medium" if you were unsure about a count or two, "low" if the photo is blurry, cut off, or not a backgammon board. Use "note" for one short sentence about anything uncertain.`;

const TOOL = {
  name: 'report_board',
  description: 'Report the checkers on the board in the photo.',
  input_schema: {
    type: 'object',
    properties: {
      top: { type: 'array', items: { type: 'integer' }, minItems: 12, maxItems: 12 },
      bottom: { type: 'array', items: { type: 'integer' }, minItems: 12, maxItems: 12 },
      bar: { type: 'object', properties: { light: { type: 'integer' }, dark: { type: 'integer' } }, required: ['light', 'dark'] },
      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
      note: { type: 'string' },
    },
    required: ['top', 'bottom', 'bar', 'confidence'],
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
  const { data: auth } = await anon.auth.getUser(token);
  const user = auth?.user;
  if (!user) return json({ error: 'Sign in to scan a board.' }, 401);

  let body: { image?: unknown; mediaType?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const image = typeof body.image === 'string' ? body.image : '';
  const mediaType = body.mediaType === 'image/png' || body.mediaType === 'image/webp' ? body.mediaType : 'image/jpeg';
  if (!image || image.length > MAX_IMAGE_CHARS) return json({ error: 'That photo is too large. Try again.' }, 413);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from('bg_scans').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: 'Daily scan limit reached.' }, 429);
  await admin.from('bg_scans').insert({ user_id: user.id });

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY') ?? '', 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: TOOL.name },
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mediaType, data: image } }, { type: 'text', text: PROMPT }] }],
    }),
  });
  if (!res.ok) return json({ error: "Couldn't read that photo. Try again." }, 502);
  const out = await res.json();
  const use = (out.content ?? []).find((c: { type: string }) => c.type === 'tool_use');
  if (!use?.input) return json({ error: "Couldn't read that photo. Try again." }, 502);
  return json(use.input);
});
