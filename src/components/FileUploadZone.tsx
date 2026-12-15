import React, { useState, useRef } from 'react';
import { 
  Upload, 
  FileText, 
  FileCode, 
  AlertCircle, 
  CheckCircle2, 
  Trash2, 
  Sparkles, 
  ArrowRight,
  Eye,
  Loader2,
  FileCheck,
  Info,
  Plus
} from 'lucide-react';
import { Project, DrawingFile, DeviceDetection, DrawingBuildingInfo } from '../types';
import { parsePdfFile, parseDxfFile, validateDwgFile } from '../services/drawingParser';
import { analyzeDrawingViaServer } from '../utils/detectionMapper';
import { ConfirmModal } from './ConfirmModal';

interface FileUploadZoneProps {
  project: Project;
  onAddDrawing: (drawing: DrawingFile, extractedDetections?: Partial<DeviceDetection>[]) => void;
  onRemoveDrawing: (drawingId: string) => void;
  onUpdateDrawingStatus: (
    drawingId: string,
    status: DrawingFile['status'],
    error?: string,
    metadata?: {
      building?: DrawingBuildingInfo;
      unreadable?: string[];
      drawingNotes?: string;
      complete?: boolean;
      unreadAreas?: string[];
    }
  ) => void;
  onAddDetections: (detections: DeviceDetection[]) => void;
  onReplaceDrawingDetections?: (drawingId: string, pageNumber: number, detections: DeviceDetection[]) => void;
  onShowToast?: (message: string, type: 'error' | 'success' | 'info') => void;
  onSwitchToViewer: () => void;
  onNewProject?: () => void;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  project,
  onAddDrawing,
  onRemoveDrawing,
  onUpdateDrawingStatus,
  onAddDetections,
  onReplaceDrawingDetections,
  onShowToast,
  onSwitchToViewer,
  onNewProject,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [analyzingDrawingId, setAnalyzingDrawingId] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [dwgNotice, setDwgNotice] = useState<string | null>(null);
  const [drawingPendingDelete, setDrawingPendingDelete] = useState<DrawingFile | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setDwgNotice(null);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const extension = file.name.split('.').pop()?.toLowerCase();
      const baseDrawingId = `dwg-${Date.now()}-${i}`;

      setProcessingStatus(`Parsing ${file.name}...`);

      try {
        if (extension === 'pdf') {
          const pdfResult = await parsePdfFile(file);
          const newDrawing: DrawingFile = {
            id: baseDrawingId,
            name: file.name,
            fileType: 'pdf',
            fileSize: file.size,
            pageCount: pdfResult.pageCount,
            activePage: 1,
            status: 'uploaded',
            dataUrl: pdfResult.pages[0]?.dataUrl,
            uploadedAt: Date.now(),
          };
          onAddDrawing(newDrawing);
        } else if (extension === 'dxf') {
          const dxfResult = await parseDxfFile(file);
          const newDrawing: DrawingFile = {
            id: baseDrawingId,
            name: file.name,
            fileType: 'dxf',
            fileSize: file.size,
            pageCount: 1,
            activePage: 1,
            status: 'analyzed',
            dataUrl: dxfResult.pages[0]?.dataUrl,
            layers: dxfResult.layers,
            activeLayers: dxfResult.layers,
            uploadedAt: Date.now(),
          };

          const fullDetections: DeviceDetection[] = (dxfResult.extractedDetections || []).map((d, idx) => ({
            id: `det-dxf-${Date.now()}-${idx}`,
            projectId: project.id,
            drawingId: baseDrawingId,
            pageNumber: 1,
            category: d.category || 'light_switch',
            gangCount: d.category === 'light_switch' ? (d.gangCount ?? null) : null,
            subType: d.subType || 'Smart Switch',
            room: d.room || 'Unknown Room',
            x: d.x ?? 500,
            y: d.y ?? 500,
            status: 'approved',
            source: 'ai',
            isZigbeeRouter: true,
            notes: d.notes,
          }));

          onAddDrawing(newDrawing, dxfResult.extractedDetections);
          if (fullDetections.length > 0) {
            onAddDetections(fullDetections);
          }
        } else if (extension === 'dwg') {
          const dwgDiag = await validateDwgFile(file);
          if (dwgDiag.isDwg) {
            setDwgNotice(
              `Uploaded "${file.name}" is a verified ${dwgDiag.versionHeader} file. ${dwgDiag.recommendation}`
            );
            const newDrawing: DrawingFile = {
              id: baseDrawingId,
              name: file.name,
              fileType: 'dwg',
              fileSize: file.size,
              pageCount: 1,
              activePage: 1,
              status: 'error',
              errorMessage: `AutoCAD DWG binary requires conversion: Please save as DXF or plot to PDF.`,
              uploadedAt: Date.now(),
            };
            onAddDrawing(newDrawing);
          } else {
            throw new Error('Unsupported or corrupted DWG binary header.');
          }
        } else if (['png', 'jpg', 'jpeg', 'webp'].includes(extension || '')) {
          const reader = new FileReader();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          const newDrawing: DrawingFile = {
            id: baseDrawingId,
            name: file.name,
            fileType: (extension === 'png' ? 'png' : 'jpg') as any,
            fileSize: file.size,
            pageCount: 1,
            activePage: 1,
            status: 'uploaded',
            dataUrl,
            uploadedAt: Date.now(),
          };
          onAddDrawing(newDrawing);
        } else {
          throw new Error(`Unsupported file type: .${extension}. Supported: PDF, DXF, DWG, PNG, JPG.`);
        }
      } catch (err: any) {
        console.error('File processing error:', err);
        const errorMessage = err.message || 'Failed to read file.';
        const errorDrawing: DrawingFile = {
          id: baseDrawingId,
          name: file.name,
          fileType: (extension as any) || 'pdf',
          fileSize: file.size,
          pageCount: 0,
          activePage: 1,
          status: 'error',
          errorMessage,
          uploadedAt: Date.now(),
        };
        onAddDrawing(errorDrawing);
        onShowToast?.(errorMessage, 'error');
      }
    }

    setIsProcessing(false);
    setProcessingStatus('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Run AI Drawing Analysis via server-side Gemini Vision
  const handleRunAiAnalysis = async (drawing: DrawingFile) => {
    if (!drawing.dataUrl) {
      onShowToast?.('Drawing image data is missing. Please re-upload the drawing.', 'error');
      return;
    }

    const activePage = drawing.activePage || 1;
    onUpdateDrawingStatus(drawing.id, 'analyzing', undefined);
    setAnalyzingDrawingId(drawing.id);
    setIsProcessing(true);
    setProcessingStatus(`Analyzing ${drawing.name}...`);

    try {
      const result = await analyzeDrawingViaServer(project, drawing, activePage);

      if (onReplaceDrawingDetections) {
        onReplaceDrawingDetections(drawing.id, activePage, result.detections);
      } else {
        onAddDetections(result.detections);
      }

      onUpdateDrawingStatus(drawing.id, 'analyzed', undefined, {
        building: result.building,
        unreadable: result.unreadable,
        drawingNotes: result.drawingNotes,
        complete: result.complete,
        unreadAreas: result.unreadAreas,
      });

      const reviewCount = result.detections.filter(d => d.needsReview).length;
      const summaryMsg = !result.complete
        ? `Analysis incomplete for ${drawing.name} (partial count — unread areas: ${result.unreadAreas.join(', ')}).`
        : result.detections.length === 0
        ? `Analysis finished for ${drawing.name}: no control symbols were found on this page.`
        : `Analyzed ${drawing.name}: found ${result.detections.length} device(s)${
            reviewCount > 0 ? ` (${reviewCount} marked "Check this one")` : ''
          }.`;
      onShowToast?.(
        summaryMsg,
        !result.complete ? 'info' : result.detections.length > 0 ? 'success' : 'info'
      );
    } catch (err: any) {
      const errMsg = err?.message || 'Drawing analysis failed.';
      console.error('AI Analysis error:', err);
      onUpdateDrawingStatus(drawing.id, 'error', errMsg);
      onShowToast?.(errMsg, 'error');
    } finally {
      setAnalyzingDrawingId(null);
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-slate-950 text-slate-100 space-y-6">
      {/* Title */}
      <div className="pb-5 border-b border-slate-800">
        <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          Drawing File Management & Analysis
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Upload multi-page architectural PDFs, AutoCAD DXF files, or DWG drawings for smart-home symbol recognition.
        </p>
      </div>

      {/* DWG Advisory Notice if triggered */}
      {dwgNotice && (
        <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-start gap-3">
          <Info className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <span className="font-bold text-purple-300 block">AutoCAD DWG Format Verified</span>
            <p className="text-slate-300 leading-relaxed">{dwgNotice}</p>
          </div>
        </div>
      )}

      {/* Upload Drag & Drop Box */}
      <div
        onDragOver={e => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={e => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`p-10 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-800 bg-slate-900/60 hover:bg-slate-900 hover:border-slate-700'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.dxf,.dwg,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={e => handleFiles(e.target.files)}
        />

        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 mb-3">
          <Upload className="w-6 h-6" />
        </div>

        <span className="text-sm font-bold text-white mb-1">
          Click to upload drawings or drag and drop
        </span>
        <span className="text-xs text-slate-400 max-w-md">
          Supports multi-page <strong className="text-slate-300">PDF</strong>, vector{' '}
          <strong className="text-slate-300">DXF</strong> (AutoCAD),{' '}
          <strong className="text-slate-300">DWG</strong>, and{' '}
          <strong className="text-slate-300">PNG / JPG</strong> drawing images.
        </span>

        {isProcessing && (
          <div className="flex items-center gap-2 mt-4 px-3 py-1.5 rounded-lg bg-slate-800 text-sky-400 text-xs font-semibold">
            <Loader2 className="w-4 h-4 animate-spin" />
            {processingStatus || 'Analyzing...'}
          </div>
        )}
      </div>

      {/* Uploaded Files Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            Project Drawings ({project.drawings.length})
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            {project.detections.length} devices mapped across all drawings
          </span>
        </div>

        {project.drawings.length === 0 ? (
          <div className="p-8 text-center border border-slate-800 rounded-xl bg-slate-900/40 text-slate-400 text-xs space-y-3">
            <p>No drawings uploaded for this project yet. Upload a floor plan above or start a new project.</p>
            {onNewProject && (
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 font-semibold rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Project
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {project.drawings.map(drawing => {
              const isAnalyzingThis = analyzingDrawingId === drawing.id || drawing.status === 'analyzing';

              return (
                <div
                  key={drawing.id}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 shrink-0">
                      {drawing.fileType === 'pdf' ? (
                        <FileText className="w-5 h-5 text-red-400" />
                      ) : (
                        <FileCode className="w-5 h-5 text-sky-400" />
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-white">{drawing.name}</span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                          {drawing.fileType}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 block font-mono">
                        {Math.round(drawing.fileSize / 1024)} KB · {drawing.pageCount} page(s)
                        {drawing.layers ? ` · ${drawing.layers.length} CAD layers` : ''}
                      </span>
                      {drawing.errorMessage && (
                        <span className="text-[11px] text-rose-400 flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {drawing.errorMessage}
                        </span>
                      )}
                      {drawing.drawingNotes && (
                        <div className="text-[11px] text-sky-200 bg-sky-950/40 border border-sky-500/30 rounded-lg px-2.5 py-1.5 mt-1">
                          <span className="text-sky-300 font-semibold">Sheet & Plan Notes:</span>{' '}
                          {drawing.drawingNotes}
                        </div>
                      )}
                      {drawing.building && (
                        <div className="text-[11px] text-slate-300 bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 mt-1 space-y-0.5">
                          <div>
                            <span className="text-slate-400 font-semibold">Wall note:</span>{' '}
                            {drawing.building.wallThicknessNote}
                          </div>
                          {drawing.building.dimensions.length > 0 && (
                            <div>
                              <span className="text-slate-400 font-semibold">Dimensions:</span>{' '}
                              {drawing.building.dimensions.join(', ')}
                            </div>
                          )}
                        </div>
                      )}
                      {drawing.unreadable && drawing.unreadable.length > 0 && (
                        <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-2.5 py-1 mt-1">
                          <span className="font-semibold">Unreadable items:</span>{' '}
                          {drawing.unreadable.join('; ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    {/* Analysis Trigger Button */}
                    {drawing.dataUrl && (
                      <button
                        onClick={() => handleRunAiAnalysis(drawing)}
                        disabled={isProcessing}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-semibold rounded-lg shadow-sm transition-all disabled:opacity-50 ${
                          drawing.status === 'analyzed'
                            ? 'bg-slate-800 hover:bg-slate-700 border border-slate-700'
                            : 'bg-sky-600 hover:bg-sky-500'
                        }`}
                      >
                        {isAnalyzingThis ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            {drawing.status === 'error'
                              ? 'Retry AI Analysis'
                              : drawing.status === 'analyzed'
                              ? 'Re-analyze'
                              : 'Run AI Analysis'}
                          </>
                        )}
                      </button>
                    )}

                    {drawing.status === 'analyzed' && (
                      <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Analyzed
                      </span>
                    )}

                    {/* Open in Viewer Button */}
                    <button
                      onClick={onSwitchToViewer}
                      className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                      title="Open in Drawing Viewer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    {/* Remove Button */}
                    <button
                      type="button"
                      onClick={() => setDrawingPendingDelete(drawing)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                      title="Remove Drawing"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {(() => {
        const pendingDetectionCount = drawingPendingDelete
          ? project.detections.filter(d => d.drawingId === drawingPendingDelete.id).length
          : 0;
        return (
          <ConfirmModal
            isOpen={Boolean(drawingPendingDelete)}
            title="Delete Drawing"
            message={
              drawingPendingDelete
                ? `Delete drawing ${drawingPendingDelete.name} and its ${pendingDetectionCount} detections?`
                : ''
            }
            confirmLabel="Delete"
            cancelLabel="Cancel"
            variant="danger"
            onCancel={() => setDrawingPendingDelete(null)}
            onConfirm={() => {
              if (drawingPendingDelete) {
                onRemoveDrawing(drawingPendingDelete.id);
                setDrawingPendingDelete(null);
              }
            }}
          />
        );
      })()}
    </div>
  );
};
