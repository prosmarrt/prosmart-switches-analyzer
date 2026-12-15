import React, { useState } from 'react';
import { Project, SmartProtocol, SwitchHardwareType } from '../types';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (projectData: {
    name: string;
    clientName: string;
    location: string;
    date: string;
    notes: string;
    defaultProtocol?: SmartProtocol;
    defaultSwitchHardwareType?: SwitchHardwareType;
  }) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  onCreateProject,
}) => {
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [defaultProtocol, setDefaultProtocol] = useState<SmartProtocol>('zigbee');
  const [defaultSwitchHardwareType, setDefaultSwitchHardwareType] = useState<SwitchHardwareType>('touch_push');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onCreateProject({
      name: name.trim(),
      clientName: clientName.trim(),
      location: location.trim(),
      date,
      notes: notes.trim(),
      defaultProtocol,
      defaultSwitchHardwareType,
    });

    setName('');
    setClientName('');
    setLocation('');
    setNotes('');
    setDefaultProtocol('zigbee');
    setDefaultSwitchHardwareType('touch_push');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-lg p-6 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white">Create New Smart Home Project</h2>
            <p className="text-[11px] text-slate-400">Configure building metadata, wireless standard & switch hardware type</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-sm">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="text-slate-300 font-medium block mb-1">
              Project Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Palm Hills Villa 42 - Ground Floor"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-medium block mb-1">Client Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Eng. Ahmed El-Sayed"
                value={clientName}
                onChange={e => setClientName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="text-slate-300 font-medium block mb-1">Location / Site (Optional)</label>
              <input
                type="text"
                placeholder="e.g. New Cairo, Fifth Settlement"
                value={location}
                onChange={e => setLocation(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Communication Protocol Selector */}
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-200 font-bold uppercase tracking-wider text-[11px]">
                Wireless Protocol Standard
              </label>
              <span className="text-[10px] text-sky-400 font-mono">
                {defaultProtocol === 'wifi' ? 'Wi-Fi 2.4GHz Direct IP' : defaultProtocol === 'zigbee' ? 'Zigbee 3.0 Mesh' : defaultProtocol === 'matter' ? 'Matter Universal' : 'Thread IPv6 Mesh'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['wifi', 'zigbee', 'matter', 'thread'] as SmartProtocol[]).map(proto => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => setDefaultProtocol(proto)}
                  className={`py-1.5 px-2 rounded-lg text-center font-bold text-[11px] transition-all border ${
                    defaultProtocol === proto
                      ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span className="uppercase">{proto}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Switch Hardware Type Selector */}
          <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-200 font-bold uppercase tracking-wider text-[11px]">
                Switch Hardware Form Factor
              </label>
              <span className="text-[10px] text-indigo-400 font-mono">
                {defaultSwitchHardwareType === 'mini_switch' ? 'In-Wall Module Puck' : defaultSwitchHardwareType === 'touch_push' ? 'Glass/Push Wall Plate' : 'KNX-Style Keypad Panel'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'mini_switch' as SwitchHardwareType, label: 'Mini Switch', sub: 'In-Wall Puck' },
                { id: 'touch_push' as SwitchHardwareType, label: 'Touch / Push', sub: 'Wall Plate' },
                { id: 'knx_panel' as SwitchHardwareType, label: 'KNX Panel', sub: 'Keypad Style' },
              ].map(hw => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => setDefaultSwitchHardwareType(hw.id)}
                  className={`py-1.5 px-2 rounded-lg text-center transition-all border ${
                    defaultSwitchHardwareType === hw.id
                      ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <div className="font-bold text-[11px]">{hw.label}</div>
                  <div className="text-[9px] text-slate-300 opacity-80">{hw.sub}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-slate-300 font-medium block mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="text-slate-300 font-medium block mb-1">Project Notes / Specs (Optional)</label>
            <textarea
              rows={2}
              placeholder="e.g. ProSmart Zigbee 3.0 touch panels, motorized curtains in reception and bedrooms..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg shadow-sm transition-all"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
