import {
  DeviceCategory,
  DeviceDetection,
  DrawingBuildingInfo,
  DrawingFile,
  Project,
  SwitchWay,
} from '../types';

export interface ServerAnalysisDetection {
  category: 'light_switch' | 'shutter' | 'ac' | 'gateway' | 'unknown';
  gangCount: number | null;
  strokeCount: number | null;
  way: SwitchWay | null;
  label: string;
  roomGuess: string;
  xPercent: number | null;
  yPercent: number | null;
  needsReview: boolean;
  notes?: string;
}

export interface ServerAnalysisResult {
  model?: string;
  detections: DeviceDetection[];
  building: DrawingBuildingInfo;
  unreadable: string[];
  drawingNotes?: string;
  detectedRooms?: string[];
  complete: boolean;
  unreadAreas: string[];
  crops?: { id: string; dataUrl: string; label: string; strokeCount: number; way: SwitchWay }[];
}

function sanitizeServerErrorMessage(rawError: unknown, status: number): string {
  const busyFallback =
    'Both Gemini models (gemini-4-hydrogen and gemini-3.5-flash-lite) failed right now, please try again in a minute';

  if (typeof rawError === 'object' && rawError !== null) {
    const nested = (rawError as any).error && typeof (rawError as any).error === 'object'
      ? (rawError as any).error
      : (rawError as any);
    if (
      nested.code === 503 ||
      nested.code === 429 ||
      nested.status === 'UNAVAILABLE' ||
      nested.status === 'RESOURCE_EXHAUSTED'
    ) {
      return busyFallback;
    }
    if (typeof nested.message === 'string' && nested.message.trim()) {
      return sanitizeServerErrorMessage(nested.message, status);
    }
  }

  const text = typeof rawError === 'string' ? rawError.trim() : '';
  if (!text) {
    return status === 503 || status === 429
      ? busyFallback
      : `Drawing analysis failed (HTTP ${status}).`;
  }

  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      return sanitizeServerErrorMessage(parsed, status);
    } catch {
      return status === 503 || status === 429
        ? busyFallback
        : `Drawing analysis failed (HTTP ${status}).`;
    }
  }

  return text;
}

function mapCategory(rawCategory: string | undefined): DeviceCategory {
  switch (String(rawCategory || '').toLowerCase()) {
    case 'light_switch':
      return 'light_switch';
    case 'shutter':
    case 'shutter_switch':
      return 'shutter_switch';
    case 'ac':
    case 'ac_control':
      return 'ac_control';
    case 'gateway':
      return 'gateway';
    default:
      return 'unclassified';
  }
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Drawing image could not be loaded in the browser.'));
    img.src = dataUrl;
  });
}

interface RenderedRegion {
  dataUrl: string;
  originX: number;
  originY: number;
  quadrantWidth: number;
  quadrantHeight: number;
}

function renderRegionToJpeg(
  img: HTMLImageElement,
  cropXFrac: number,
  cropYFrac: number,
  cropWFrac: number,
  cropHFrac: number,
  options: {
    upscaleFactor?: number;
    targetLongestSide?: number;
    maxLongestSide?: number;
    jpegQuality?: number;
  }
): RenderedRegion {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Drawing image could not be decoded for resizing.');
  }

  const sx = Math.max(0, Math.floor(srcW * cropXFrac));
  const sy = Math.max(0, Math.floor(srcH * cropYFrac));
  const sw = Math.max(1, Math.min(srcW - sx, Math.ceil(srcW * cropWFrac)));
  const sh = Math.max(1, Math.min(srcH - sy, Math.ceil(srcH * cropHFrac)));

  let targetW: number;
  let targetH: number;
  if (options.targetLongestSide && options.targetLongestSide > 0) {
    const longSide = Math.max(sw, sh);
    const scale = options.targetLongestSide / longSide;
    targetW = Math.max(1, Math.round(sw * scale));
    targetH = Math.max(1, Math.round(sh * scale));
  } else {
    const upscaleFactor = options.upscaleFactor ?? 1;
    targetW = Math.max(1, Math.round(sw * upscaleFactor));
    targetH = Math.max(1, Math.round(sh * upscaleFactor));

    const maxSide = options.maxLongestSide;
    if (maxSide && Math.max(targetW, targetH) > maxSide) {
      const clampScale = maxSide / Math.max(targetW, targetH);
      targetW = Math.max(1, Math.round(targetW * clampScale));
      targetH = Math.max(1, Math.round(targetH * clampScale));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable for image rendering.');
  }

  // Fill white first so transparent PNG/PDF renderings do not become black in JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', options.jpegQuality ?? 0.9),
    originX: (sx / srcW) * 100,
    originY: (sy / srcH) * 100,
    quadrantWidth: (sw / srcW) * 100,
    quadrantHeight: (sh / srcH) * 100,
  };
}

interface RawServerResponse {
  model?: string;
  detections: ServerAnalysisDetection[];
  building: DrawingBuildingInfo;
  unreadable: string[];
  drawingNotes?: string;
  detectedRooms?: string[];
}

async function postAnalyzeDrawingRequest(payload: {
  imageBase64: string;
  fileName: string;
  pageNumber: number;
  mode: 'legend' | 'quadrant';
  quadrantHint?: string;
  legendContext?: string;
  originX?: number;
  originY?: number;
  quadrantWidth?: number;
  quadrantHeight?: number;
}): Promise<RawServerResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65_000);

  let response: Response;
  try {
    response = await fetch('/api/analyze-drawing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new Error('Analysis timed out, please try again');
    }
    throw new Error(err?.message || 'Could not reach the drawing analysis server.');
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  let parsed: any = null;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    throw new Error(`Server returned an invalid response (HTTP ${response.status}).`);
  }

  if (!response.ok || !parsed?.success) {
    throw new Error(sanitizeServerErrorMessage(parsed?.error, response.status));
  }

  if (!Array.isArray(parsed.detections)) {
    throw new Error('Server analysis response was missing the detections list.');
  }

  const building: DrawingBuildingInfo = {
    wallThicknessNote:
      typeof parsed.building?.wallThicknessNote === 'string' && parsed.building.wallThicknessNote.trim()
        ? parsed.building.wallThicknessNote.trim()
        : 'Not stated on plan',
    dimensions: Array.isArray(parsed.building?.dimensions)
      ? parsed.building.dimensions.map((d: any) => String(d).trim()).filter(Boolean)
      : [],
  };

  const unreadable: string[] = Array.isArray(parsed.unreadable)
    ? parsed.unreadable.map((u: any) => String(u).trim()).filter(Boolean)
    : [];

  return {
    model: typeof parsed.model === 'string' ? parsed.model : undefined,
    detections: parsed.detections as ServerAnalysisDetection[],
    building,
    unreadable,
    drawingNotes: typeof parsed.drawingNotes === 'string' ? parsed.drawingNotes : undefined,
    detectedRooms: Array.isArray(parsed.detectedRooms) ? parsed.detectedRooms : undefined,
  };
}

function areCompatibleForMerge(a: DeviceCategory, b: DeviceCategory): boolean {
  if (a === b) return true;
  if (
    (a === 'light_switch' || a === 'unclassified') &&
    (b === 'light_switch' || b === 'unclassified')
  ) {
    return true;
  }
  return false;
}

function hasUsableSheetPosition(d: ServerAnalysisDetection): boolean {
  return (
    typeof d.xPercent === 'number' &&
    Number.isFinite(d.xPercent) &&
    typeof d.yPercent === 'number' &&
    Number.isFinite(d.yPercent) &&
    !(d.xPercent === 0 && d.yPercent === 0) &&
    d.xPercent > 0 &&
    d.xPercent < 100 &&
    d.yPercent > 0 &&
    d.yPercent < 100
  );
}

function getStrokeRank(d: ServerAnalysisDetection): number {
  if (typeof d.strokeCount === 'number' && Number.isFinite(d.strokeCount) && d.strokeCount > 0) {
    return d.strokeCount;
  }
  if (typeof d.gangCount === 'number' && Number.isFinite(d.gangCount) && d.gangCount > 0) {
    return d.gangCount;
  }
  return -1;
}

function isBetterReading(candidate: ServerAnalysisDetection, existing: ServerAnalysisDetection): boolean {
  const candHasPos = hasUsableSheetPosition(candidate);
  const existHasPos = hasUsableSheetPosition(existing);
  // Prefer the detection that has a position and the higher strokeCount
  if (candHasPos !== existHasPos) {
    return candHasPos;
  }

  const candStrokes = getStrokeRank(candidate);
  const existStrokes = getStrokeRank(existing);
  if (candStrokes !== existStrokes) {
    return candStrokes > existStrokes;
  }

  const tieScore = (d: ServerAnalysisDetection) =>
    (d.category === 'light_switch' ? 4 : 0) +
    (d.way ? 2 : 0) +
    (!d.needsReview ? 2 : 0) +
    (d.notes && d.notes.trim() ? 1 : 0) +
    (d.roomGuess && d.roomGuess !== 'Unknown Room' ? 1 : 0);

  return tieScore(candidate) > tieScore(existing);
}

function mergeQuadrantDetections(passes: ServerAnalysisDetection[][]): ServerAnalysisDetection[] {
  const merged: ServerAnalysisDetection[] = [];

  for (const passList of passes) {
    for (const candidate of passList) {
      const candCat = mapCategory(candidate.category);
      const hasCandCoords = hasUsableSheetPosition(candidate);

      let duplicateIndex = -1;
      if (hasCandCoords) {
        for (let i = 0; i < merged.length; i++) {
          const existing = merged[i];
          if (!areCompatibleForMerge(mapCategory(existing.category), candCat)) continue;
          if (!hasUsableSheetPosition(existing)) {
            continue;
          }
          const dist = Math.hypot(
            existing.xPercent! - candidate.xPercent!,
            existing.yPercent! - candidate.yPercent!
          );
          if (dist <= 3) {
            duplicateIndex = i;
            break;
          }
        }
      }

      if (duplicateIndex === -1) {
        merged.push(candidate);
      } else if (isBetterReading(candidate, merged[duplicateIndex])) {
        merged[duplicateIndex] = candidate;
      }
    }
  }

  return merged;
}

import { runDeterministicSwitchCounter, CodeCounterSettings } from './switchCounterEngine';

export async function analyzeDrawingViaServer(
  project: Project,
  drawing: DrawingFile,
  pageNumber: number,
  codeSettings?: CodeCounterSettings
): Promise<ServerAnalysisResult> {
  if (!drawing.dataUrl) {
    throw new Error('Drawing image data is missing. Please re-upload the drawing first.');
  }

  const img = await loadImageElement(drawing.dataUrl);

  // Vision model is kept ONLY for reading the legend and sheet-type note
  const legendRegion = renderRegionToJpeg(img, 0, 0, 1, 1, {
    upscaleFactor: 1,
    maxLongestSide: 2200,
    jpegQuality: 0.85,
  });
  
  let legendResult: RawServerResponse;
  try {
    legendResult = await postAnalyzeDrawingRequest({
      imageBase64: legendRegion.dataUrl,
      fileName: drawing.name,
      pageNumber,
      mode: 'legend',
    });
  } catch (err) {
    console.warn('[analyze-drawing] Legend read failed, continuing with default sheet notes:', err);
    legendResult = {
      detections: [],
      building: { wallThicknessNote: 'Not stated on plan', dimensions: [] },
      unreadable: [],
      drawingNotes: 'Sheet type: lighting/switches',
      detectedRooms: [],
    };
  }

  const answeredModel = legendResult.model;

  // Run deterministic client-side switch counter on the full-resolution drawing image in the browser
  const codeResult = runDeterministicSwitchCounter(project, drawing, pageNumber, img, codeSettings);

  return {
    model: answeredModel,
    detections: codeResult.detections,
    building: legendResult.building,
    unreadable: legendResult.unreadable,
    drawingNotes: legendResult.drawingNotes,
    detectedRooms: [],
    complete: true,
    unreadAreas: [],
    crops: codeResult.crops,
  };
}

export function formatDetectionSource(source: DeviceDetection['source']): string {
  return source === 'manual' ? 'Added by hand' : 'Detected by AI';
}
