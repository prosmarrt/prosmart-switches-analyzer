import React, { useState } from 'react';
import { Building2, Plus, X, Layers, Upload, Check } from 'lucide-react';
import { Floor, DrawingFile } from '../types';

interface AddFloorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddFloor: (newFloor: Floor, uploadedFile?: File) => void;
  existingFloors: Floor[];
  availableDrawings: DrawingFile[];
}

const PRESET_FLOORS = [
  { name: 'Basement Level', level: -1 },
  { name: 'Ground Floor', level: 0 },
  { name: 'First Floor', level: 1 },
  { name: 'Second Floor', level: 2 },
  { name: 'Third Floor', level: 3 },
  { name: 'Roof Terrace / Penthouse', level: 4 },
];

export const AddFloorModal: React.FC<AddFloorModalProps> = ({
  isOpen,
  onClose,
  onAddFloor,
  existingFloors,
  availableDrawings,
}) => {
  const [floorName, setFloorName] = useState('');
  const [level, setLevel] = useState<number>(existingFloors.length);
  const [selectedDrawingIds, setSelectedDrawingIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorName.trim()) return;

    const newFloor: Floor = {
      id: `floor-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: floorName.trim(),
      level: Number(level),
      drawingIds: selectedDrawingIds,
      notes: notes.trim() || undefined,
    };

    onAddFloor(newFloor, pendingFile || undefined);
    onClose();
  };

  const handleSelectPreset = (preset: { name: string; level: number }) => {
    setFloorName(preset.name);
    setLevel(preset.level);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Add Building Floor / Story</h2>
              <p className="text-xs text-slate-400">Configure multi-story architectural levels for full reporting</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[80vh]">
          {/* Quick Presets */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-2">Quick Floor Presets</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESET_FLOORS.map(preset => (
                <button
                  type="button"
                  key={preset.name}
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2.5 py-1.5 text-xs rounded-lg border text-left transition-colors truncate ${
                    floorName === preset.name
                      ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="font-medium block truncate">{preset.name}</span>
                  <span className="text-[10px] text-slate-400">Story {preset.level}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Floor Name & Level */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">Floor Name *</label>
              <input
                type="text"
                required
                value={floorName}
                onChange={e => setFloorName(e.target.value)}
                placeholder="e.g. Ground Floor, First Floor"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">Story Level</label>
              <input
                type="number"
                value={level}
                onChange={e => setLevel(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-sky-500 font-mono"
              />
            </div>
          </div>

          {/* Upload Drawing directly for this floor */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Upload Architectural Plan for this Floor</span>
              <span className="text-[11px] text-sky-400 font-normal">PDF, DXF, DWG, PNG, JPG</span>
            </label>
            <input
              type="file"
              accept=".pdf,.dxf,.dwg,.png,.jpg,.jpeg,.webp"
              onChange={e => {
                if (e.target.files && e.target.files[0]) {
                  setPendingFile(e.target.files[0]);
                }
              }}
              className="text-xs text-slate-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-sky-600 file:text-white hover:file:bg-sky-500 cursor-pointer w-full"
            />
            {pendingFile && (
              <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Selected: {pendingFile.name}
              </p>
            )}
          </div>

          {/* Attach Existing Drawings */}
          {availableDrawings.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Or Assign Existing Project Drawing
              </label>
              <div className="space-y-1.5 max-h-32 overflow-y-auto p-2 bg-slate-950 border border-slate-800 rounded-lg">
                {availableDrawings.map(d => {
                  const isChecked = selectedDrawingIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-center gap-2 p-1.5 hover:bg-slate-900 rounded cursor-pointer text-xs text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          if (isChecked) {
                            setSelectedDrawingIds(ids => ids.filter(id => id !== d.id));
                          } else {
                            setSelectedDrawingIds(ids => [...ids, d.id]);
                          }
                        }}
                        className="rounded border-slate-700 text-sky-500 focus:ring-0"
                      />
                      <span className="truncate flex-1">{d.name}</span>
                      <span className="text-[10px] text-slate-500 uppercase">{d.fileType}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Floor Notes */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">Floor Notes / Specification</label>
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Master suites & terrace; Glass touch switch series"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!floorName.trim()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-lg shadow-lg shadow-sky-950 transition-all"
            >
              <Plus className="w-4 h-4" />
              Add Floor
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
