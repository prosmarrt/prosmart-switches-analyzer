/**
 * Gemini call for the Worker.
 *
 * Same contract the Express server exposed to its own call sites: give it
 * contents + a response schema, get back { response: { text } } or { busyError }.
 * The key comes from the Worker secret GEMINI_API_KEY and never reaches the browser.
 */

const PREFERRED_MODEL_ORDER = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
const PER_ATTEMPT_TIMEOUT_MS = 45_000;
const BUSY_ERROR_MESSAGE =
  'Gemini is busy or over its quota right now. Try the analysis again in a minute.';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runGeminiWithFallback(options: {
  apiKey: string;
  contents: any;
  responseSchema: Record<string, any>;
  passLabel: string;
  contextTag?: string;
  hardAbortController: AbortController;
  hardDeadline: number;
  requestStartedAt: number;
}): Promise<{ response: { text: string }; answeredModel: string } | { busyError: string }> {
  const { apiKey, contents, responseSchema, passLabel, contextTag, hardAbortController, hardDeadline } = options;
  if (!apiKey) return { busyError: BUSY_ERROR_MESSAGE };

  const parts = (contents?.parts ?? []).map((p: any) => {
    if (p?.inlineData) {
      return { inline_data: { mime_type: p.inlineData.mimeType, data: p.inlineData.data } };
    }
    return { text: String(p?.text ?? '') };
  });

  let lastError = '';
  for (const model of PREFERRED_MODEL_ORDER) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = hardDeadline - Date.now();
      if (remaining <= 500 || hardAbortController.signal.aborted) {
        return { busyError: 'The analysis took too long. Try a smaller drawing or try again.' };
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), Math.min(remaining, PER_ATTEMPT_TIMEOUT_MS));
      const onHardAbort = () => ctrl.abort();
      hardAbortController.signal.addEventListener('abort', onHardAbort, { once: true });
      try {
        const generationConfig: Record<string, any> = {
          responseMimeType: 'application/json',
          responseSchema,
        };
        if (model === 'gemini-4-hydrogen') generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig }),
            signal: ctrl.signal,
          }
        );
        const raw = await res.text();
        if (!res.ok) {
          lastError = raw.slice(0, 400);
          if (res.status === 429 || res.status === 503 || res.status === 404 || res.status >= 500) {
            await sleep(3000);
            continue;
          }
          return { busyError: `Gemini rejected the request (${res.status}). ${lastError}` };
        }
        const data = JSON.parse(raw);
        const text = (data?.candidates?.[0]?.content?.parts ?? [])
          .map((p: any) => p?.text ?? '')
          .join('');
        if (!text.trim()) {
          lastError = 'Gemini returned an empty answer.';
          continue;
        }
        console.log(`[${passLabel}] ${model} answered${contextTag ? ` [${contextTag}]` : ''}`);
        return { response: { text }, answeredModel: model };
      } catch (err: any) {
        lastError = String(err?.message ?? err);
        if (hardAbortController.signal.aborted) {
          return { busyError: 'The analysis took too long. Try a smaller drawing or try again.' };
        }
        await sleep(1500);
      } finally {
        clearTimeout(timer);
        hardAbortController.signal.removeEventListener('abort', onHardAbort);
      }
    }
  }
  console.warn('[analyze] all models failed:', lastError);
  return { busyError: BUSY_ERROR_MESSAGE };
}
