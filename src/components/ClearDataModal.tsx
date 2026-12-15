import React, { useState } from 'react';
import { Trash2, AlertTriangle, RefreshCw, X } from 'lucide-react';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClearDetections: () => void;
  onClearDrawings: () => void;
  onResetProject: () => void;
  projectName: string;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose,
  onClearDetections,
  onClearDrawings,
  onResetProject,
  projectName,
}) => {
  const [selectedAction, setSelectedAction] = useState<'detections' | 'drawings' | 'all'>('detections');
  const [confirmText, setConfirmText] = useState('');

  if (!isOpen) return null;

  const handleExecute = () => {
    if (selectedAction === 'detections') {
      onClearDetections();
    } else if (selectedAction === 'drawings') {
      onClearDrawings();
    } else if (selectedAction === 'all') {
      onResetProject();
    }
    setConfirmText('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-md p-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="text-base font-bold text-white">Clear Project Data</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-sm">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300">
          Select what data you want to clear from <strong className="text-white">{projectName}</strong>:
        </p>

        {/* Options */}
        <div className="space-y-2 text-xs">
          <label
            onClick={() => setSelectedAction('detections')}
            className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
              selectedAction === 'detections'
                ? 'bg-rose-500/10 border-rose-500/50 text-slate-100'
                : 'bg-slate-850 border-slate-800 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <input
              type="radio"
              name="clearAction"
              checked={selectedAction === 'detections'}
              onChange={() => setSelectedAction('detections')}
              className="mt-0.5 accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Clear Device Detections Only</span>
              <span className="text-[11px] text-slate-400">
                Resets all counted switches, shutters, and AC controls to 0. Keeps uploaded floor plan drawings intact.
              </span>
            </div>
          </label>

          <label
            onClick={() => setSelectedAction('drawings')}
            className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
              selectedAction === 'drawings'
                ? 'bg-rose-500/10 border-rose-500/50 text-slate-100'
                : 'bg-slate-850 border-slate-800 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <input
              type="radio"
              name="clearAction"
              checked={selectedAction === 'drawings'}
              onChange={() => setSelectedAction('drawings')}
              className="mt-0.5 accent-rose-500"
            />
            <div>
              <span className="font-bold text-white block">Clear Uploaded Drawings & Images</span>
              <span className="text-[11px] text-slate-400">
                Removes all uploaded floor plans, PDF pages, and DXF files from this project so you can upload fresh drawings.
              </span>
            </div>
          </label>

          <label
            onClick={() => setSelectedAction('all')}
            className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
              selectedAction === 'all'
                ? 'bg-rose-500/10 border-rose-500/50 text-slate-100'
                : 'bg-slate-850 border-slate-800 text-slate-400 hover:bg-slate-800'
            }`}
          >
            <input
              type="radio"
              name="clearAction"
              checked={selectedAction === 'all'}
              onChange={() => setSelectedAction('all')}
              className="mt-0.5 accent-rose-500"
            />
            <div>
              <span className="font-bold text-rose-300 block">Reset Entire Project (Drawings + Devices + Mesh)</span>
              <span className="text-[11px] text-slate-400">
                Completely clears all drawings, detections, and Zigbee hub placements back to a clean empty state.
              </span>
            </div>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExecute}
            className="px-4 py-1.5 text-xs bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Confirm Clear
          </button>
        </div>
      </div>
    </div>
  );
};
