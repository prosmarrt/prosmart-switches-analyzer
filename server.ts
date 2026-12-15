import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Generous payload limits for CAD/PDF high-res image transfers
app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ limit: '60mb', extended: true }));

// Server-side Gemini Client helper
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_CATEGORIES = new Set(['light_switch', 'shutter', 'ac', 'gateway', 'unknown'] as const);
type RawCategory = 'light_switch' | 'shutter' | 'ac' | 'gateway' | 'unknown';

export type RawWay = 'oneWay' | 'twoWay';

interface AnalyzedDetection {
  category: RawCategory;
  gangCount: number | null;
  strokeCount: number | null;
  way: RawWay | null;
  label: string;
  roomGuess: string;
  xPercent: number | null;
  yPercent: number | null;
  needsReview: boolean;
  notes?: string;
}

interface AnalyzedBuilding {
  wallThicknessNote: string;
  dimensions: string[];
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  return trimmed;
}

const PREFERRED_MODEL_ORDER = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
] as const;

const HARD_TIMEOUT_MS = 60_000;
const PER_ATTEMPT_TIMEOUT_MS = 20_000;
const RETRY_PAUSE_MS = 3_000;
const BUSY_ERROR_MESSAGE =
  'Both Gemini models (gemini-4-hydrogen and gemini-3.5-flash-lite) failed right now, please try again in a minute';
const TIMEOUT_ERROR_MESSAGE = 'Analysis timed out, please try again';

let resolvedModelChain: string[] = [...PREFERRED_MODEL_ORDER];
let listedAvailableModels = new Set<string>();
let modelChainVerified = false;
let verifyInFlight: Promise<void> | null = null;

function parseUpstreamErrorInfo(error: any): { code?: number; statusText?: string; message: string } {
  const numericStatus = Number(error?.status || error?.code);
  const rawMsg = typeof error?.message === 'string' ? error.message.trim() : '';

  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg);
      const nested = parsed?.error && typeof parsed.error === 'object' ? parsed.error : parsed;
      const nestedCode = Number(nested?.code || numericStatus);
      const nestedStatus = typeof nested?.status === 'string' ? nested.status : undefined;
      const nestedMessage = typeof nested?.message === 'string' ? nested.message.trim() : '';
      return {
        code: Number.isFinite(nestedCode) ? nestedCode : undefined,
        statusText: nestedStatus,
        message: nestedMessage || 'Failed to analyze drawing.',
      };
    } catch {
      // Ignore parse failure and fall back to raw message handling
    }
  }

  return {
    code: Number.isFinite(numericStatus) ? numericStatus : undefined,
    message: rawMsg || 'Failed to analyze drawing.',
  };
}

function isBusyOrQuotaError(error: any): boolean {
  const info = parseUpstreamErrorInfo(error);
  if (info.code === 503 || info.code === 429) return true;
  if (info.statusText === 'UNAVAILABLE' || info.statusText === 'RESOURCE_EXHAUSTED') return true;
  return /\b503\b|UNAVAILABLE|\b429\b|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(
    `${info.message} ${String(error?.message || '')}`
  );
}

function isNotFoundError(error: any): boolean {
  const info = parseUpstreamErrorInfo(error);
  return info.code === 404 || info.statusText === 'NOT_FOUND' || /not found|no longer available/i.test(info.message);
}

function isAttemptTimeoutOrTransportError(error: any): boolean {
  if (error?.message === 'ATTEMPT_TIMEOUT' || error?.name === 'AbortError') return true;
  const msg = String(error?.message || '');
  return /GOAWAY|too_many_pings|ECONNRESET|ETIMEDOUT|socket hang up|network/i.test(msg);
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('HARD_TIMEOUT_60S'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('HARD_TIMEOUT_60S'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function initializeModelChain(explicitClient?: GoogleGenAI | null): Promise<void> {
  if (verifyInFlight) return verifyInFlight;

  verifyInFlight = (async () => {
    const aiClient = explicitClient ?? getGeminiClient();
    if (!aiClient) {
      console.warn('[analyze] GEMINI_API_KEY not set at startup; defaulting to preferred 2-model chain.');
      return;
    }

    try {
      const pager = await aiClient.models.list({ config: { pageSize: 100 } });
      const listedNames = new Set<string>();

      for await (const m of pager) {
        const shortName = String(m.name || '').replace(/^models\//, '');
        if (!shortName) continue;
        listedNames.add(shortName);
      }

      listedAvailableModels = listedNames;

      // Strictly check only gemini-4-hydrogen and gemini-3.5-flash-lite against the key's models list
      const verifiedPreferred = PREFERRED_MODEL_ORDER.filter(id => listedNames.has(id));
      for (const id of PREFERRED_MODEL_ORDER) {
        if (!listedNames.has(id)) {
          console.warn(`[analyze] Model ${id} is NOT listed on this API key; skipping.`);
        } else {
          console.log(`[analyze] Verified model on key: ${id}`);
        }
      }

      resolvedModelChain = verifiedPreferred;
      modelChainVerified = true;
      console.log(
        `[analyze] Allowed 2-model chain: ${resolvedModelChain.length > 0 ? resolvedModelChain.join(' -> ') : '(none available on key)'}`
      );
    } catch (err: any) {
      console.warn('[analyze] Startup model discovery failed:', parseUpstreamErrorInfo(err).message);
      console.log(`[analyze] Fallback 2-model chain: ${resolvedModelChain.join(' -> ')}`);
    } finally {
      verifyInFlight = null;
    }
  })();

  return verifyInFlight;
}

async function ensureModelChainVerified(aiClient: GoogleGenAI): Promise<string[]> {
  if (!modelChainVerified) {
    await initializeModelChain(aiClient);
  }
  const baseChain =
    listedAvailableModels.size > 0
      ? PREFERRED_MODEL_ORDER.filter(id => listedAvailableModels.has(id))
      : resolvedModelChain.filter(id =>
          (PREFERRED_MODEL_ORDER as readonly string[]).includes(id)
        );

  return [...baseChain];
}

function parseImageDataUrl(rawImage: string): { mimeType: string; cleanBase64: string } | { error: string } {
  let mimeType = 'image/png';
  let cleanBase64 = rawImage.trim();

  const dataUrlMatch = cleanBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    cleanBase64 = dataUrlMatch[2];
  } else if (cleanBase64.startsWith('data:')) {
    return { error: 'Unsupported image format. Please upload a PNG, JPG, or rendered PDF page.' };
  }

  if (!cleanBase64) {
    return { error: 'Uploaded drawing image data is empty.' };
  }

  return { mimeType, cleanBase64 };
}

async function runGeminiWithFallback(options: {
  aiClient: GoogleGenAI;
  contents: any;
  responseSchema: Record<string, any>;
  passLabel: string;
  contextTag?: string;
  hardAbortController: AbortController;
  hardDeadline: number;
  requestStartedAt: number;
}): Promise<{ response: any; answeredModel: string } | { busyError: string }> {
  const {
    aiClient,
    contents,
    responseSchema,
    passLabel,
    contextTag,
    hardAbortController,
    hardDeadline,
    requestStartedAt,
  } = options;

  const hardTimeoutPromise = new Promise<never>((_, reject) => {
    if (hardAbortController.signal.aborted) {
      reject(new Error('HARD_TIMEOUT_60S'));
      return;
    }
    hardAbortController.signal.addEventListener(
      'abort',
      () => reject(new Error('HARD_TIMEOUT_60S')),
      { once: true }
    );
  });

  const modelsToTry = await ensureModelChainVerified(aiClient);
  if (modelsToTry.length === 0) {
    return {
      busyError:
        'Neither gemini-4-hydrogen nor gemini-3.5-flash-lite is available on this Gemini API key.',
    };
  }

  let enteredFallback = false;
  let lastError: any = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const candidateModel = modelsToTry[i];

    // On 429 or 503: wait 3 seconds and retry once on the same model, then move to the next model
    for (let attempt = 0; attempt < 2; attempt++) {
      const remainingMs = hardDeadline - Date.now();
      if (remainingMs <= 500 || hardAbortController.signal.aborted) {
        throw new Error('HARD_TIMEOUT_60S');
      }

      const attemptController = new AbortController();
      const attemptMs = Math.min(remainingMs, PER_ATTEMPT_TIMEOUT_MS);
      const attemptTimer = setTimeout(() => attemptController.abort(), attemptMs);
      const onHardAbort = () => attemptController.abort();
      hardAbortController.signal.addEventListener('abort', onHardAbort, { once: true });

      try {
        const config: Record<string, any> = {
          abortSignal: attemptController.signal,
          responseMimeType: 'application/json',
          responseSchema,
        };
        if (candidateModel === 'gemini-4-hydrogen') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const geminiPromise = aiClient.models.generateContent({
          model: candidateModel,
          contents,
          config,
        });

        const attemptTimeoutPromise = new Promise<never>((_, reject) => {
          attemptController.signal.addEventListener(
            'abort',
            () => {
              reject(
                new Error(hardAbortController.signal.aborted ? 'HARD_TIMEOUT_60S' : 'ATTEMPT_TIMEOUT')
              );
            },
            { once: true }
          );
        });

        const response = await Promise.race([geminiPromise, attemptTimeoutPromise, hardTimeoutPromise]);
        console.log(
          `[${passLabel}] Model answered: ${candidateModel} (attempt ${attempt + 1}, ${Date.now() - requestStartedAt}ms)${contextTag ? ` [${contextTag}]` : ''}`
        );
        return { response, answeredModel: candidateModel };
      } catch (err: any) {
        if (hardAbortController.signal.aborted || err?.message === 'HARD_TIMEOUT_60S') {
          throw new Error('HARD_TIMEOUT_60S');
        }

        lastError = err;
        const errInfo = parseUpstreamErrorInfo(err);
        const notFound = isNotFoundError(err);
        const busyOrQuota = isBusyOrQuotaError(err);
        const timeoutOrTransport = isAttemptTimeoutOrTransportError(err);
        const retryable = busyOrQuota || timeoutOrTransport || notFound;

        if (notFound) {
          listedAvailableModels.delete(candidateModel);
          console.warn(
            `[${passLabel}] Model ${candidateModel} returned 404 (${errInfo.message}); moving to next model.`
          );
          enteredFallback = true;
          break;
        }

        if (retryable || enteredFallback) {
          enteredFallback = true;
          console.warn(
            `[${passLabel}] Model ${candidateModel} attempt ${attempt + 1} failed (${errInfo.code ?? errInfo.statusText ?? err?.message ?? 'error'}): ${errInfo.message}`
          );

          // Retry once on the same model after waiting 3 seconds for 429/503 (or transport errors)
          if (attempt === 0) {
            const pauseMs = Math.min(RETRY_PAUSE_MS, Math.max(0, hardDeadline - Date.now() - 500));
            if (pauseMs <= 0) {
              throw new Error('HARD_TIMEOUT_60S');
            }
            console.log(`[${passLabel}] Waiting ${pauseMs}ms before retrying ${candidateModel}...`);
            await abortableSleep(pauseMs, hardAbortController.signal);
            continue;
          }

          // Already retried once on this model; move to the next model
          break;
        }

        throw err;
      } finally {
        clearTimeout(attemptTimer);
        hardAbortController.signal.removeEventListener('abort', onHardAbort);
      }
    }
  }

  if (enteredFallback || isBusyOrQuotaError(lastError)) {
    return { busyError: BUSY_ERROR_MESSAGE };
  }
  throw lastError || new Error('Failed to run Gemini analysis.');
}

// Helper functions for 3% Euclidean duplicate merge on sheet coordinates
function isCompatibleCategoryForMerge(a: RawCategory, b: RawCategory): boolean {
  if (a === b) return true;
  if (
    (a === 'light_switch' || a === 'unknown') &&
    (b === 'light_switch' || b === 'unknown')
  ) {
    return true;
  }
  return false;
}

function getDetectionStrokeRank(d: AnalyzedDetection): number {
  if (typeof d.strokeCount === 'number' && Number.isFinite(d.strokeCount) && d.strokeCount > 0) {
    return d.strokeCount;
  }
  if (typeof d.gangCount === 'number' && Number.isFinite(d.gangCount) && d.gangCount > 0) {
    return d.gangCount;
  }
  return -1;
}

function hasUsablePosition(d: AnalyzedDetection): boolean {
  return (
    typeof d.xPercent === 'number' &&
    Number.isFinite(d.xPercent) &&
    typeof d.yPercent === 'number' &&
    Number.isFinite(d.yPercent) &&
    !(d.xPercent === 0 && d.yPercent === 0)
  );
}

function isBetterAnalyzedDetection(candidate: AnalyzedDetection, existing: AnalyzedDetection): boolean {
  const candHasPos = hasUsablePosition(candidate);
  const existHasPos = hasUsablePosition(existing);
  if (candHasPos !== existHasPos) {
    return candHasPos;
  }

  const candStrokes = getDetectionStrokeRank(candidate);
  const existStrokes = getDetectionStrokeRank(existing);
  // Keep the reading with the highest strokeCount and sum nothing
  if (candStrokes !== existStrokes) {
    return candStrokes > existStrokes;
  }

  const tieScore = (d: AnalyzedDetection) =>
    (d.category === 'light_switch' ? 4 : 0) +
    (d.way ? 2 : 0) +
    (!d.needsReview ? 2 : 0) +
    (d.notes && d.notes.trim() ? 1 : 0) +
    (d.roomGuess && d.roomGuess !== 'Unknown Room' ? 1 : 0);

  return tieScore(candidate) > tieScore(existing);
}

function mergeSheetDetections(detections: AnalyzedDetection[]): AnalyzedDetection[] {
  const merged: AnalyzedDetection[] = [];

  for (const candidate of detections) {
    const hasCandCoords =
      typeof candidate.xPercent === 'number' &&
      Number.isFinite(candidate.xPercent) &&
      typeof candidate.yPercent === 'number' &&
      Number.isFinite(candidate.yPercent);

    let duplicateIndex = -1;
    if (hasCandCoords) {
      for (let i = 0; i < merged.length; i++) {
        const existing = merged[i];
        if (!isCompatibleCategoryForMerge(existing.category, candidate.category)) continue;
        if (
          typeof existing.xPercent !== 'number' ||
          !Number.isFinite(existing.xPercent) ||
          typeof existing.yPercent !== 'number' ||
          !Number.isFinite(existing.yPercent)
        ) {
          continue;
        }
        const dist = Math.hypot(
          existing.xPercent - candidate.xPercent!,
          existing.yPercent - candidate.yPercent!
        );
        if (dist <= 3) {
          duplicateIndex = i;
          break;
        }
      }
    }

    if (duplicateIndex === -1) {
      merged.push(candidate);
    } else if (isBetterAnalyzedDetection(candidate, merged[duplicateIndex])) {
      merged[duplicateIndex] = candidate;
    }
  }

  return merged;
}

// POST /api/analyze-drawing
// Supports mode: 'legend' (Call 1: sheet legend + sheetType) | 'quadrant' (Calls 2-5: 2x upscaled full-res quadrant with strokeCount, gangCount, way, and note) | 'full' (single-sheet fallback)
app.post('/api/analyze-drawing', async (req, res) => {
  const requestStartedAt = Date.now();
  const hardDeadline = requestStartedAt + HARD_TIMEOUT_MS;
  const hardAbortController = new AbortController();
  let hardTimeoutHandle: NodeJS.Timeout | null = setTimeout(() => {
    hardAbortController.abort();
  }, HARD_TIMEOUT_MS);

  try {
    const {
      imageBase64,
      pageNumber = 1,
      fileName = 'Drawing',
      quadrantHint = '',
      legendContext = '',
      mode = 'full',
      originX = 0,
      originY = 0,
      quadrantWidth = 100,
      quadrantHeight = 100,
    } = req.body ?? {};

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Drawing image data is required for analysis.',
      });
    }

    const aiClient = getGeminiClient();
    if (!aiClient) {
      return res.status(503).json({
        success: false,
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      });
    }

    const parsedImage = parseImageDataUrl(imageBase64);
    if ('error' in parsedImage) {
      return res.status(400).json({
        success: false,
        error: parsedImage.error,
      });
    }

    const { mimeType, cleanBase64 } = parsedImage;
    const analysisMode = mode === 'legend' || mode === 'quadrant' ? mode : 'full';

    // MODE 1: LEGEND & SHEET TYPE ONLY (Call 1 of 5)
    if (analysisMode === 'legend') {
      const legendPrompt = `You are an expert electrical and smart-home CAD engineer inspecting a full architectural floor plan sheet (${String(fileName)}, page ${Number(pageNumber) || 1}).

Your ONLY task on this call is to read the sheet's Legend block, Title block, and Building notes:
1. Identify what kind of sheet this is in sheetType (e.g., "lighting/switches", "power/outlets", "CCTV", "HVAC / AC", "low current / data", or "combined electrical").
2. Read the sheet's Legend block (if one is printed) and summarize all relevant control/switch/lighting symbols and abbreviations in legendNotes (or "" if no separate legend block is shown).
3. Record building.wallThicknessNote ("Not stated on plan" if none) and building.dimensions ([] if none).
4. List any unreadable title/legend areas in unreadable[] ([] if everything is readable).

Return JSON ONLY matching the schema.`;

      const legendSchema = {
        type: Type.OBJECT,
        properties: {
          sheetType: {
            type: Type.STRING,
            description: 'What kind of sheet this is, e.g. lighting/switches, power/outlets, CCTV, HVAC',
          },
          legendNotes: {
            type: Type.STRING,
            description: 'Summary of sheet legend block if present, or empty string',
          },
          building: {
            type: Type.OBJECT,
            properties: {
              wallThicknessNote: {
                type: Type.STRING,
                description: 'Wall thickness or construction note printed on the plan',
              },
              dimensions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Any dimensions printed on the plan',
              },
            },
            required: ['wallThicknessNote', 'dimensions'],
          },
          unreadable: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'List of legend labels or notes that could not be read',
          },
        },
        required: ['sheetType', 'legendNotes', 'building', 'unreadable'],
      };

      const callResult = await runGeminiWithFallback({
        aiClient,
        contents: {
          parts: [
            { inlineData: { mimeType, data: cleanBase64 } },
            { text: legendPrompt },
          ],
        },
        responseSchema: legendSchema,
        passLabel: 'analyze-drawing Legend',
        contextTag: 'Sheet Legend',
        hardAbortController,
        hardDeadline,
        requestStartedAt,
      });

      if ('busyError' in callResult) {
        return res.status(503).json({
          success: false,
          error: callResult.busyError,
        });
      }

      const { response, answeredModel } = callResult;
      const rawText = response.text;
      if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
        return res.status(502).json({
          success: false,
          error: 'The AI model returned an empty response while reading the sheet legend.',
        });
      }

      let parsedLegend: any;
      try {
        parsedLegend = JSON.parse(stripJsonFences(rawText));
      } catch {
        return res.status(502).json({
          success: false,
          error: 'The AI model returned invalid JSON while reading the sheet legend.',
        });
      }

      const rawBuilding =
        parsedLegend?.building && typeof parsedLegend.building === 'object' ? parsedLegend.building : {};
      const building: AnalyzedBuilding = {
        wallThicknessNote:
          typeof rawBuilding.wallThicknessNote === 'string' && rawBuilding.wallThicknessNote.trim()
            ? rawBuilding.wallThicknessNote.trim()
            : 'Not stated on plan',
        dimensions: Array.isArray(rawBuilding.dimensions)
          ? rawBuilding.dimensions.map((d: any) => String(d).trim()).filter(Boolean)
          : [],
      };
      const unreadable: string[] = Array.isArray(parsedLegend?.unreadable)
        ? parsedLegend.unreadable.map((u: any) => String(u).trim()).filter(Boolean)
        : [];
      const sheetType =
        typeof parsedLegend?.sheetType === 'string' && parsedLegend.sheetType.trim()
          ? parsedLegend.sheetType.trim()
          : '';
      const legendNotes =
        typeof parsedLegend?.legendNotes === 'string' && parsedLegend.legendNotes.trim()
          ? parsedLegend.legendNotes.trim()
          : '';

      const noteParts = [
        sheetType ? `Sheet type: ${sheetType}` : '',
        legendNotes ? `Legend: ${legendNotes}` : '',
        building.wallThicknessNote && building.wallThicknessNote !== 'Not stated on plan'
          ? `Walls: ${building.wallThicknessNote}`
          : '',
        building.dimensions.length > 0 ? `Dimensions: ${building.dimensions.join(', ')}` : '',
        unreadable.length > 0 ? `Unreadable: ${unreadable.join('; ')}` : '',
      ].filter(Boolean);
      const drawingNotes = noteParts.join(' | ') || 'No additional plan notes printed.';

      return res.json({
        success: true,
        model: answeredModel,
        detections: [],
        building,
        unreadable,
        drawingNotes,
        detectedRooms: [],
      });
    }

    // Validated quadrant bounds in full-sheet percentages (0-100).
    // Computed ONCE here on the server:
    // sheetX = originX + xPercent * quadrantWidth / 100
    // sheetY = originY + yPercent * quadrantHeight / 100
    const quadOriginX = Number.isFinite(Number(originX)) ? Number(originX) : 0;
    const quadOriginY = Number.isFinite(Number(originY)) ? Number(originY) : 0;
    const quadW =
      Number.isFinite(Number(quadrantWidth)) && Number(quadrantWidth) > 0
        ? Number(quadrantWidth)
        : 100;
    const quadH =
      Number.isFinite(Number(quadrantHeight)) && Number(quadrantHeight) > 0
        ? Number(quadrantHeight)
        : 100;

    // MODE 2: QUADRANT (2x upscaled full-res) OR FULL SINGLE-SHEET CALL
    const extraContextLines = [
      typeof quadrantHint === 'string' && quadrantHint.trim()
        ? `VIEWPORT: You are inspecting a 2x upscaled full-resolution crop: ${quadrantHint.trim()}.`
        : '',
      typeof legendContext === 'string' && legendContext.trim()
        ? `SHEET LEGEND & TYPE CONTEXT: ${legendContext.trim()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const promptText = `You are an expert electrical and smart-home CAD engineer inspecting an architectural electrical floor plan (${String(fileName)}, page ${Number(pageNumber) || 1}).
${extraContextLines ? `\n${extraContextLines}\n` : ''}
Strict instructions:
1. USE SHEET LEGEND & SCAN EVERY DOORWAY:
   - Use the sheet legend context above (and any legend visible in THIS image) to interpret every symbol.
   - IMPORTANT: Wall light switch symbols are often NOT listed in the sheet's legend block. Even if the legend does NOT list switches, scan EVERY doorway, door swing, entrance, corridor, bathroom, and room wall in THIS image from top-left to bottom-right.

2. STANDARD SWITCH LEGEND — READ LOCATION, STROKE COUNT, CIRCLE FILL & ONE-SENTENCE NOTE IN ONE PASS:
   - Wall light switch symbol: a small circle with ONE or TWO straight stems extending from it, each stem ending in a small fan of 1 to 4 short parallel strokes (ticks).
   - For EVERY switch symbol you see:
     * Read strokeCount directly on THIS image: count the short parallel strokes at the end of each stem (1 to 4).
     * Set gangCount equal to strokeCount (1, 2, 3, or 4).
     * Read the circle fill for way:
       - Hollow or white circle -> way: "oneWay"
       - Filled solid black/dark circle -> way: "twoWay"
     * Write ONE concise sentence in "note" describing what you saw on that symbol (circle fill, stem count, and number of parallel strokes — e.g. "Hollow one-way circle with one stem ending in 3 parallel strokes.").
     * If you see a circle-and-stem switch symbol but cannot clearly read the parallel stroke count, ALWAYS still include it with category "light_switch", strokeCount: null, gangCount: null, needsReview: true, and describe what was visible in "note". Never skip a visible switch symbol!
   - Dimmers:
     * Single small ringed circle (concentric double ring) -> category "light_switch", strokeCount 1, gangCount 1, label "Dimmer Switch".
     * Two circles side by side with no stem -> category "light_switch", strokeCount 2, gangCount 2, label "Double Dimmer Switch".
   - NEVER COUNT LIGHT POINTS AS SWITCHES:
     * A triangle with a line is a light socket (lighting point). NEVER count it as a switch.
     * A square with a diagonal arrow is a floor light socket. NEVER count it as a switch.
     * Ignore ceiling lights, downlights, wall sconces, and regular power sockets.

3. OTHER CONTROL DEVICES:
   - Shutter switches are NOT in the standard legend. Only report category "shutter" when an explicit shutter/blind/curtain switch symbol (from the sheet legend or clearly labeled) is clearly present.
   - Find EVERY AC thermostat or climate controller (AC, FCU, HVAC, thermostat) -> category "ac".
   - Find ANY gateway or smart-home hub symbol -> category "gateway".
   - For non-switch devices (shutter, ac, gateway, unknown), set gangCount: null, strokeCount: null, way: null, and write a short one-sentence note describing the symbol.

4. CENTRE COORDINATES AS A PERCENTAGE OF THIS IMAGE (WORKED EXAMPLE):
   - Return xPercent and yPercent for the CENTRE of each visible symbol as a percentage of THIS image you were just given (0 to 100 from the left edge and 0 to 100 from the top edge of THIS image).
   - 0,0 is NEVER a valid answer for a symbol that is visible. Do not return 0,0 or 100,100.
   - Example: if the symbol centre is 40 percent from the left edge and 25 percent from the top edge of THIS image, return xPercent 40 and yPercent 25. A symbol near the top-left corner of the drawing would be about 2,2, never 0,0.
   - Symbols in different positions MUST have distinct coordinates matching where each symbol centre actually sits in THIS image.
   - Return null for both xPercent and yPercent ONLY if a symbol truly has no usable position.

Return JSON ONLY matching the schema.`;

    const contents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        },
        {
          text: promptText,
        },
      ],
    };

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        sheetType: {
          type: Type.STRING,
          description: 'What kind of sheet this is, e.g. lighting/switches, power/outlets, CCTV, HVAC',
        },
        legendNotes: {
          type: Type.STRING,
          description: 'Summary of sheet legend block if visible, or empty string',
        },
        detections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                enum: ['light_switch', 'shutter', 'ac', 'gateway', 'unknown'],
                description: 'Device category: light_switch, shutter, ac, gateway, or unknown',
              },
              gangCount: {
                type: Type.INTEGER,
                nullable: true,
                description: '1 to 4 equal to strokeCount when legible, otherwise null',
              },
              strokeCount: {
                type: Type.INTEGER,
                nullable: true,
                description: 'Number of short parallel strokes ending each stem (1 to 4), or null if unclear',
              },
              way: {
                type: Type.STRING,
                enum: ['oneWay', 'twoWay'],
                nullable: true,
                description: 'oneWay for hollow/white circle, twoWay for filled solid circle, null if unclear or non-switch',
              },
              note: {
                type: Type.STRING,
                description: 'One concise sentence describing the strokes, stems, and hollow/filled circle observed on this symbol',
              },
              label: {
                type: Type.STRING,
                description: 'Short label describing the detected symbol',
              },
              roomGuess: {
                type: Type.STRING,
                description: 'Room name shown on the plan or Unknown Room',
              },
              xPercent: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Centre horizontal position as percentage (0 to 100) from the left edge of THIS image (never 0,0 for a visible symbol), or null if unplaceable',
              },
              yPercent: {
                type: Type.NUMBER,
                nullable: true,
                description: 'Centre vertical position as percentage (0 to 100) from the top edge of THIS image (never 0,0 for a visible symbol), or null if unplaceable',
              },
              needsReview: {
                type: Type.BOOLEAN,
                description: 'True when the symbol or stroke count is unclear',
              },
            },
            required: [
              'category',
              'gangCount',
              'strokeCount',
              'way',
              'note',
              'label',
              'roomGuess',
              'xPercent',
              'yPercent',
              'needsReview',
            ],
          },
        },
        building: {
          type: Type.OBJECT,
          properties: {
            wallThicknessNote: {
              type: Type.STRING,
              description: 'Wall thickness or construction note printed on the plan',
            },
            dimensions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Any dimensions printed on the plan',
            },
          },
          required: ['wallThicknessNote', 'dimensions'],
        },
        unreadable: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of labels, symbols, or areas that could not be read',
        },
      },
      required: ['sheetType', 'legendNotes', 'detections', 'building', 'unreadable'],
    };

    const passTag =
      typeof quadrantHint === 'string' && quadrantHint.trim() ? quadrantHint.trim() : 'Full Sheet';

    const callResult = await runGeminiWithFallback({
      aiClient,
      contents,
      responseSchema,
      passLabel: analysisMode === 'quadrant' ? 'analyze-drawing Quadrant' : 'analyze-drawing Full',
      contextTag: passTag,
      hardAbortController,
      hardDeadline,
      requestStartedAt,
    });

    if ('busyError' in callResult) {
      return res.status(503).json({
        success: false,
        error: callResult.busyError,
      });
    }

    const { response, answeredModel } = callResult;
    const rawText = response.text;
    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      return res.status(502).json({
        success: false,
        error: 'The AI model returned an empty response instead of drawing JSON.',
      });
    }

    let parsedData: any;
    try {
      parsedData = JSON.parse(stripJsonFences(rawText));
    } catch {
      return res.status(502).json({
        success: false,
        error: 'The AI model returned invalid JSON that could not be parsed. Please try again.',
      });
    }

    if (!parsedData || typeof parsedData !== 'object' || !Array.isArray(parsedData.detections)) {
      return res.status(502).json({
        success: false,
        error: 'The AI response JSON was missing the required detections array.',
      });
    }

    const modelObjects = parsedData.detections.filter(
      (item: any) => item && typeof item === 'object'
    );

    const rawCoordinateList = modelObjects.map((item: any, index: number) => ({
      index,
      category: item.category ?? null,
      label: item.label ?? null,
      strokeCount: item.strokeCount ?? null,
      gangCount: item.gangCount ?? null,
      way: item.way ?? null,
      xPercent: item.xPercent ?? null,
      yPercent: item.yPercent ?? null,
      needsReview: Boolean(item.needsReview),
    }));
    console.log(
      `[analyze-drawing][${passTag}] Raw model detections:`,
      JSON.stringify(rawCoordinateList)
    );

    const rawDetections: AnalyzedDetection[] = modelObjects.map((item: any) => {
      const rawCat = String(item.category || 'unknown').toLowerCase() as RawCategory;
      const category: RawCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'unknown';

      let gangCount: number | null = null;
      let strokeCount: number | null = null;
      let unclearGang = false;
      let way: RawWay | null = null;

      if (category === 'light_switch') {
        const rawStrokeNum =
          typeof item.strokeCount === 'number' && Number.isFinite(item.strokeCount)
            ? Math.round(item.strokeCount)
            : null;
        const rawGangNum =
          typeof item.gangCount === 'number' && Number.isFinite(item.gangCount)
            ? Math.round(item.gangCount)
            : null;

        const effectiveCount =
          rawStrokeNum !== null && rawStrokeNum >= 1 && rawStrokeNum <= 4
            ? rawStrokeNum
            : rawGangNum !== null && rawGangNum >= 1 && rawGangNum <= 4
            ? rawGangNum
            : null;

        if (effectiveCount !== null) {
          gangCount = effectiveCount;
          strokeCount =
            rawStrokeNum !== null && rawStrokeNum >= 1 && rawStrokeNum <= 4
              ? rawStrokeNum
              : effectiveCount;
        } else {
          unclearGang = true;
        }

        const rawWay = typeof item.way === 'string' ? item.way.trim() : '';
        if (rawWay === 'oneWay' || rawWay === '1way' || rawWay === '1-way' || rawWay === '1W') {
          way = 'oneWay';
        } else if (rawWay === 'twoWay' || rawWay === '2way' || rawWay === '2-way' || rawWay === '2W') {
          way = 'twoWay';
        }
      }

      // Validate quadrant/image coordinates (treat missing, null, non-finite, 0,0, or edge/out-of-bounds <=0 / >=100 as unplaced)
      const hasRawX = item.xPercent !== null && item.xPercent !== undefined && item.xPercent !== '';
      const hasRawY = item.yPercent !== null && item.yPercent !== undefined && item.yPercent !== '';
      const rawX = hasRawX ? Number(item.xPercent) : NaN;
      const rawY = hasRawY ? Number(item.yPercent) : NaN;
      const isValidRawPosition =
        Number.isFinite(rawX) &&
        Number.isFinite(rawY) &&
        !(rawX === 0 && rawY === 0) &&
        rawX > 0 &&
        rawX < 100 &&
        rawY > 0 &&
        rawY < 100;

      // Single authoritative conversion to full-sheet percentages:
      // sheetX = originX + xPercent * quadrantWidth / 100
      // sheetY = originY + yPercent * quadrantHeight / 100
      let xPercent: number | null = null;
      let yPercent: number | null = null;
      if (isValidRawPosition) {
        const computedSheetX = Math.round((quadOriginX + (rawX * quadW) / 100) * 100) / 100;
        const computedSheetY = Math.round((quadOriginY + (rawY * quadH) / 100) * 100) / 100;
        if (
          Number.isFinite(computedSheetX) &&
          Number.isFinite(computedSheetY) &&
          !(computedSheetX === 0 && computedSheetY === 0) &&
          computedSheetX > 0 &&
          computedSheetX < 100 &&
          computedSheetY > 0 &&
          computedSheetY < 100
        ) {
          xPercent = computedSheetX;
          yPercent = computedSheetY;
        }
      }

      const hasUsableSheetPosition = xPercent !== null && yPercent !== null;

      const label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim()
          : category === 'light_switch'
          ? gangCount
            ? `${gangCount}-Gang ${way === 'twoWay' ? '2-Way ' : way === 'oneWay' ? '1-Way ' : ''}Light Switch`
            : 'Light Switch (Gang Unclear)'
          : category === 'shutter'
          ? 'Motorized Shutter Switch'
          : category === 'ac'
          ? 'AC Thermostat / Controller'
          : category === 'gateway'
          ? 'Smart Gateway / Hub'
          : 'Unidentified Control Symbol';

      const roomGuess =
        typeof item.roomGuess === 'string' && item.roomGuess.trim()
          ? item.roomGuess.trim()
          : 'Unknown Room';

      const needsReview = Boolean(
        item.needsReview || category === 'unknown' || unclearGang || !hasUsableSheetPosition
      );

      const rawNote =
        typeof item.note === 'string' && item.note.trim()
          ? item.note.trim()
          : typeof item.notes === 'string' && item.notes.trim()
          ? item.notes.trim()
          : category === 'light_switch'
          ? strokeCount !== null
            ? `Observed ${way === 'twoWay' ? 'filled two-way' : way === 'oneWay' ? 'hollow one-way' : 'switch'} circle with ${strokeCount} parallel stem ${strokeCount === 1 ? 'stroke' : 'strokes'}.`
            : 'Switch circle and stem visible, but parallel stroke count could not be read clearly.'
          : `${label} located on floor plan.`;

      return {
        category,
        gangCount,
        strokeCount,
        way,
        label,
        roomGuess,
        xPercent,
        yPercent,
        needsReview,
        notes: rawNote,
      };
    });

    // If every placed detection shares the exact same coordinates, treat all as unplaced (null)
    const placedCoords = rawDetections.filter(
      d => d.xPercent !== null && d.yPercent !== null
    );
    const allShareIdenticalCoords =
      placedCoords.length >= 2 &&
      placedCoords.every(
        d => d.xPercent === placedCoords[0].xPercent && d.yPercent === placedCoords[0].yPercent
      );

    const normalizedDetections: AnalyzedDetection[] = allShareIdenticalCoords
      ? rawDetections.map(d => ({ ...d, xPercent: null, yPercent: null, needsReview: true }))
      : rawDetections;

    // 3% Euclidean duplicate merge on sheet coordinates, preferring placed + highest strokeCount
    const validatedDetections = mergeSheetDetections(normalizedDetections);

    const finalCoordinateList = validatedDetections.map((d, index) => ({
      index,
      category: d.category,
      label: d.label,
      strokeCount: d.strokeCount,
      gangCount: d.gangCount,
      way: d.way,
      xPercent: d.xPercent,
      yPercent: d.yPercent,
      needsReview: d.needsReview,
    }));
    console.log(
      `[analyze-drawing][${passTag}] Converted sheet detections:`,
      JSON.stringify(finalCoordinateList)
    );

    const rawBuilding = parsedData.building && typeof parsedData.building === 'object' ? parsedData.building : {};
    const building: AnalyzedBuilding = {
      wallThicknessNote:
        typeof rawBuilding.wallThicknessNote === 'string' && rawBuilding.wallThicknessNote.trim()
          ? rawBuilding.wallThicknessNote.trim()
          : 'Not stated on plan',
      dimensions: Array.isArray(rawBuilding.dimensions)
        ? rawBuilding.dimensions.map((d: any) => String(d).trim()).filter(Boolean)
        : [],
    };

    const unreadable: string[] = Array.isArray(parsedData.unreadable)
      ? parsedData.unreadable.map((u: any) => String(u).trim()).filter(Boolean)
      : [];

    const sheetType =
      typeof parsedData.sheetType === 'string' && parsedData.sheetType.trim()
        ? parsedData.sheetType.trim()
        : '';
    const legendNotes =
      typeof parsedData.legendNotes === 'string' && parsedData.legendNotes.trim()
        ? parsedData.legendNotes.trim()
        : '';

    const detectedRooms = Array.from(
      new Set(
        validatedDetections
          .map(d => d.roomGuess)
          .filter(room => room && room !== 'Unknown Room')
      )
    );

    const noteParts = [
      sheetType ? `Sheet type: ${sheetType}` : '',
      legendNotes ? `Legend: ${legendNotes}` : '',
      building.wallThicknessNote && building.wallThicknessNote !== 'Not stated on plan'
        ? `Walls: ${building.wallThicknessNote}`
        : '',
      building.dimensions.length > 0 ? `Dimensions: ${building.dimensions.join(', ')}` : '',
      unreadable.length > 0 ? `Unreadable: ${unreadable.join('; ')}` : '',
    ].filter(Boolean);
    const drawingNotes = noteParts.join(' | ') || 'No additional plan notes printed.';

    return res.json({
      success: true,
      model: answeredModel,
      detections: validatedDetections,
      building,
      unreadable,
      drawingNotes,
      detectedRooms,
    });
  } catch (error: any) {
    if (
      error?.message === 'HARD_TIMEOUT_60S' ||
      error?.name === 'AbortError' ||
      hardAbortController.signal.aborted
    ) {
      return res.status(504).json({
        success: false,
        error: TIMEOUT_ERROR_MESSAGE,
      });
    }

    console.error('Drawing analysis failed:', error);
    const info = parseUpstreamErrorInfo(error);
    const status = info.code || 500;

    if (isBusyOrQuotaError(error)) {
      return res.status(503).json({
        success: false,
        error: BUSY_ERROR_MESSAGE,
      });
    }

    let userMessage = info.message;
    if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(userMessage)) {
      userMessage = 'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.';
    }

    return res.status(status >= 400 && status < 600 ? status : 500).json({
      success: false,
      error: userMessage,
    });
  } finally {
    if (hardTimeoutHandle) {
      clearTimeout(hardTimeoutHandle);
      hardTimeoutHandle = null;
    }
  }
});

// Vite / static file serving
async function startServer() {
  await initializeModelChain();
  const isProduction = process.env.NODE_ENV === 'production';
  const fs = await import('fs');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    // In dev mode with Vite middleware, serve transformed index.html for all non-API GET and HEAD requests
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      const rawUrl = req.originalUrl || req.url;
      if (rawUrl.startsWith('/api')) return next();
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(rawUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' });
        if (req.method === 'HEAD') {
          return res.end();
        }
        res.end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const portNum = Number(PORT) || 3000;
  app.listen(portNum, '0.0.0.0', () => {
    console.log(`ProSmart Server listening on http://0.0.0.0:${portNum}`);
  });
}

startServer();
