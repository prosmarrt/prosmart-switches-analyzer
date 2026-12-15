/**
 * Worker entry for the ProSmart drawing analyzer.
 *
 * The built app is served as static assets from ./dist. Everything goes to the
 * asset layer except the analysis API, which is handled here so the Gemini key
 * stays in a Worker secret and never reaches the browser bundle.
 *
 * run_worker_first is set in wrangler.jsonc so this script sees every request.
 */
import { handleAnalyzeDrawing } from './analyzeDrawing';

const API_PATH = '/api/analyze-drawing';

function json(payload: any, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export default {
  async fetch(request: Request, env: any): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === API_PATH) {
      if (request.method !== 'POST') {
        return json({ success: false, error: 'Use POST with a JSON body.' }, 405);
      }
      let body: any;
      try {
        body = await request.json();
      } catch {
        return json({ success: false, error: 'Invalid JSON body.' }, 400);
      }
      const apiKey = String(env.GEMINI_API_KEY || env.API_KEY || '').trim();
      try {
        const result = await handleAnalyzeDrawing(body, apiKey);
        return json(result.payload, result.status);
      } catch (err: any) {
        console.error('[analyze] unhandled', err?.message ?? err);
        return json({ success: false, error: 'The analysis failed on the server.' }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
