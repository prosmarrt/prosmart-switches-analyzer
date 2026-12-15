import * as pdfjsLib from 'pdfjs-dist';
import DxfParser from 'dxf-parser';
import { DeviceDetection } from '../types';

// Configure PDF.js worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
}

export interface ParsedDrawingResult {
  pageCount: number;
  pages: {
    pageNumber: number;
    dataUrl: string;
    width: number;
    height: number;
  }[];
  extractedDetections?: Partial<DeviceDetection>[];
  layers?: string[];
  notes?: string;
}

/**
 * Renders PDF pages to high-resolution data URLs
 */
export async function parsePdfFile(file: File): Promise<ParsedDrawingResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDocument = await loadingTask.promise;
  const pageCount = pdfDocument.numPages;

  const pages: ParsedDrawingResult['pages'] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdfDocument.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const baseLongest = Math.max(baseViewport.width, baseViewport.height);
    const scale = Math.min(4.0, Math.max(2.0, 3000 / Math.max(1, baseLongest)));
    const viewport = page.getViewport({ scale }); // High resolution so small switch strokes stay sharp

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // White background for electrical drawings
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas,
      } as any).promise;

      pages.push({
        pageNumber: pageNum,
        dataUrl: canvas.toDataURL('image/png'),
        width: viewport.width,
        height: viewport.height,
      });
    }
  }

  return {
    pageCount,
    pages,
    notes: `Rendered ${pageCount} PDF page(s) at 200 DPI vector fidelity.`,
  };
}

/**
 * Parses AutoCAD DXF file and renders entities to canvas, extracting layer symbols
 */
export async function parseDxfFile(file: File): Promise<ParsedDrawingResult> {
  const text = await file.text();
  const parser = new DxfParser();
  let dxf: any;

  try {
    dxf = parser.parseSync(text);
  } catch (err: any) {
    throw new Error(`DXF Parsing failed: ${err.message || 'Corrupted DXF file'}`);
  }

  if (!dxf || !dxf.entities) {
    throw new Error('DXF file contains no drawable entities or blocks.');
  }

  const layers = dxf.tables?.layer?.layers ? Object.keys(dxf.tables.layer.layers) : [];

  // Determine bounding box of entities to normalize coordinates
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const ent of dxf.entities) {
    if (ent.position) {
      minX = Math.min(minX, ent.position.x);
      maxX = Math.max(maxX, ent.position.x);
      minY = Math.min(minY, ent.position.y);
      maxY = Math.max(maxY, ent.position.y);
    }
    if (ent.vertices) {
      for (const v of ent.vertices) {
        minX = Math.min(minX, v.x);
        maxX = Math.max(maxX, v.x);
        minY = Math.min(minY, v.y);
        maxY = Math.max(maxY, v.y);
      }
    }
  }

  if (minX === Infinity) {
    minX = 0;
    maxX = 1000;
    minY = 0;
    maxY = 1000;
  }

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);

  // Render DXF to Canvas
  const canvas = document.createElement('canvas');
  const width = 1600;
  const height = 1200;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const extractedDetections: Partial<DeviceDetection>[] = [];

  if (ctx) {
    ctx.fillStyle = '#0f172a'; // CAD slate background
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;

    // Helper to map DXF coords to Canvas coords
    const mapX = (x: number) => 60 + ((x - minX) / spanX) * (width - 120);
    const mapY = (y: number) => height - 60 - ((y - minY) / spanY) * (height - 120); // DXF Y is inverted

    for (const ent of dxf.entities) {
      const layer = ent.layer || '0';
      const isElectrical = /LGT|ELEC|SWITCH|SW|HVAC|AC|SHUTTER|CURTAIN/i.test(layer);

      ctx.strokeStyle = isElectrical ? '#38bdf8' : '#475569';
      ctx.lineWidth = isElectrical ? 2 : 1;

      if (ent.type === 'LINE' && ent.vertices && ent.vertices.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(mapX(ent.vertices[0].x), mapY(ent.vertices[0].y));
        ctx.lineTo(mapX(ent.vertices[1].x), mapY(ent.vertices[1].y));
        ctx.stroke();
      } else if (ent.type === 'LWPOLYLINE' && ent.vertices) {
        ctx.beginPath();
        ent.vertices.forEach((v: any, idx: number) => {
          if (idx === 0) ctx.moveTo(mapX(v.x), mapY(v.y));
          else ctx.lineTo(mapX(v.x), mapY(v.y));
        });
        if (ent.shape) ctx.closePath();
        ctx.stroke();
      } else if (ent.type === 'CIRCLE' && ent.center) {
        ctx.beginPath();
        const r = (ent.radius / spanX) * (width - 120);
        ctx.arc(mapX(ent.center.x), mapY(ent.center.y), Math.max(r, 2), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Check for Switch / Smart Home Blocks and Text Labels
      const textVal = (ent.text || ent.block || ent.name || '').toUpperCase();
      const posX = ent.position ? ent.position.x : ent.center ? ent.center.x : null;
      const posY = ent.position ? ent.position.y : ent.center ? ent.center.y : null;

      if (posX !== null && posY !== null) {
        const normX = Math.round(((posX - minX) / spanX) * 1000);
        const normY = Math.round((1 - (posY - minY) / spanY) * 1000);

        if (/S4|4G|SW4|4-GANG/i.test(textVal) || /S4/i.test(layer)) {
          extractedDetections.push({
            category: 'light_switch',
            gangCount: 4,
            subType: '4-Gang Smart Light Switch',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        } else if (/S3|3G|SW3|3-GANG/i.test(textVal) || /S3/i.test(layer)) {
          extractedDetections.push({
            category: 'light_switch',
            gangCount: 3,
            subType: '3-Gang Smart Light Switch',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        } else if (/S2|2G|SW2|2-GANG/i.test(textVal) || /S2/i.test(layer)) {
          extractedDetections.push({
            category: 'light_switch',
            gangCount: 2,
            subType: '2-Gang Smart Light Switch',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        } else if (/S1|1G|SW1|1-GANG/i.test(textVal) || /S1|LIGHT/i.test(layer)) {
          extractedDetections.push({
            category: 'light_switch',
            gangCount: 1,
            subType: '1-Gang Smart Light Switch',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        } else if (/SHUTTER|CURTAIN|BLIND|ROLLER/i.test(textVal) || /SHUTTER/i.test(layer)) {
          extractedDetections.push({
            category: 'shutter_switch',
            gangCount: null,
            subType: 'Motorized Roller Shutter Switch',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        } else if (/THERMOSTAT|AC|FCU|HVAC/i.test(textVal) || /HVAC|AC/i.test(layer)) {
          extractedDetections.push({
            category: 'ac_control',
            gangCount: null,
            subType: 'Smart AC Thermostat',
            room: 'Unknown Room',
            x: normX,
            y: normY,
            source: 'ai',
            isZigbeeRouter: true,
            notes: `Extracted from DXF entity ${ent.type} on layer ${layer}`,
          });
        }
      }
    }
  }

  return {
    pageCount: 1,
    pages: [
      {
        pageNumber: 1,
        dataUrl: canvas.toDataURL('image/png'),
        width,
        height,
      },
    ],
    extractedDetections,
    layers,
    notes: `Parsed DXF vector geometry (${dxf.entities.length} entities, ${layers.length} layers).`,
  };
}

/**
 * Validates DWG binary file format and returns structured diagnostic
 */
export async function validateDwgFile(file: File): Promise<{
  isDwg: boolean;
  versionHeader?: string;
  recommendation: string;
}> {
  const buffer = await file.slice(0, 16).arrayBuffer();
  const headerStr = new TextDecoder().decode(buffer);

  if (headerStr.startsWith('AC10')) {
    // Recognized AutoCAD DWG magic header (e.g. AC1032 = AutoCAD 2018-2024, AC1027 = 2013, AC1024 = 2010)
    const versionMap: Record<string, string> = {
      AC1032: 'AutoCAD 2018 - 2024 (R32)',
      AC1027: 'AutoCAD 2013 - 2017 (R27)',
      AC1024: 'AutoCAD 2010 - 2012 (R24)',
      AC1021: 'AutoCAD 2007 - 2009 (R21)',
    };
    const verKey = headerStr.slice(0, 6);
    const verName = versionMap[verKey] || `AutoCAD Format (${verKey})`;

    return {
      isDwg: true,
      versionHeader: verName,
      recommendation:
        'DWG is Autodesk proprietary binary. To analyze this drawing with full layer and vector precision: open the file in AutoCAD or DWG TrueView and use "Save As DXF" or "Plot to PDF", then upload here.',
    };
  }

  return {
    isDwg: false,
    recommendation: 'The uploaded file does not match standard AutoCAD DWG binary headers.',
  };
}
