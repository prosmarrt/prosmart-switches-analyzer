import React, { useState } from 'react';
import { 
  Wifi, 
  Radio, 
  Cpu, 
  Layers, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Info, 
  ArrowRight, 
  X,
  Sliders,
  CheckCircle2,
  Share2,
  Box,
  LayoutGrid
} from 'lucide-react';
import { SmartProtocol, SwitchHardwareType, Project, DeviceDetection } from '../types';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES } from '../services/smartHardwareConfig';
import { ProSmartLogo } from './ProSmartLogo';

interface ProtocolSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  onSavePreferences: (protocol: SmartProtocol, hardwareType: SwitchHardwareType, applyToAllExisting: boolean) => void;
}

export const ProtocolSelectorModal: React.FC<ProtocolSelectorModalProps> = ({
  isOpen,
  onClose,
  project,
  onSavePreferences,
}) => {
  const currentProto = project.defaultProtocol || 'zigbee';
  const currentHw = project.defaultSwitchHardwareType || 'touch_push';

  const [selectedProtocol, setSelectedProtocol] = useState<SmartProtocol>(currentProto);
  const [selectedHardware, setSelectedHardware] = useState<SwitchHardwareType>(currentHw);
  const [applyToExisting, setApplyToExisting] = useState<boolean>(true);

  if (!isOpen) return null;

  const handleApply = () => {
    onSavePreferences(selectedProtocol, selectedHardware, applyToExisting);
    onClose();
  };

  const protocolList: SmartProtocol[] = ['wifi', 'zigbee', 'matter', 'thread'];
  const hardwareList: SwitchHardwareType[] = ['mini_switch', 'touch_push', 'knx_panel'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto animate-in fade-in duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <ProSmartLogo size="md" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Smart Home Architecture & Hardware Selector
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-sky-500/10 text-sky-400 border border-sky-500/30 rounded-md">
                  ProSmart Specifier
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure your communication protocol (Wi-Fi, Zigbee, Matter, Thread) and physical switch hardware style.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          
          {/* SECTION 1: COMMUNICATION PROTOCOL SELECTION */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider block">
                  STEP 1 · COMMUNICATION PROTOCOL
                </span>
                <h3 className="text-sm font-bold text-white">
                  Choose Wireless Network Standard
                </h3>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                Active: <strong className="text-sky-300 uppercase">{selectedProtocol}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {protocolList.map(protoKey => {
                const proto = SMART_PROTOCOLS[protoKey];
                const isSelected = selectedProtocol === protoKey;

                return (
                  <button
                    key={protoKey}
                    type="button"
                    onClick={() => setSelectedProtocol(protoKey)}
                    className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      isSelected
                        ? 'bg-slate-800/90 border-sky-500 shadow-md shadow-sky-950/40 ring-1 ring-sky-500'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/50'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-sky-500 text-slate-950 flex items-center justify-center font-bold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}

                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        {protoKey === 'wifi' && <Wifi className="w-4 h-4 text-blue-400" />}
                        {protoKey === 'zigbee' && <Radio className="w-4 h-4 text-purple-400" />}
                        {protoKey === 'matter' && <Sparkles className="w-4 h-4 text-amber-400" />}
                        {protoKey === 'thread' && <Cpu className="w-4 h-4 text-emerald-400" />}

                        <span className="text-xs font-bold text-white uppercase tracking-tight">
                          {proto.name}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 font-medium leading-relaxed mb-2">
                        {proto.tagline}
                      </p>

                      <p className="text-[10px] text-slate-400 leading-normal">
                        {proto.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-col gap-1 text-[10px] font-mono text-slate-400">
                      <div className="flex items-center justify-between">
                        <span>Frequency:</span>
                        <span className="text-slate-300">{proto.frequency}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Gateway:</span>
                        <span className={proto.requiresHub ? 'text-amber-300' : 'text-emerald-400'}>
                          {proto.requiresHub ? 'Hub Required' : 'Direct to AP'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: SWITCH HARDWARE FORM FACTOR SELECTION */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-[11px] font-bold text-sky-400 uppercase tracking-wider block">
                  STEP 2 · SWITCH HARDWARE FORM FACTOR
                </span>
                <h3 className="text-sm font-bold text-white">
                  Choose Physical Switch Installation Type
                </h3>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                Active: <strong className="text-indigo-300">{SWITCH_HARDWARE_TYPES[selectedHardware].shortName}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {hardwareList.map(hwKey => {
                const hw = SWITCH_HARDWARE_TYPES[hwKey];
                const isSelected = selectedHardware === hwKey;

                return (
                  <button
                    key={hwKey}
                    type="button"
                    onClick={() => setSelectedHardware(hwKey)}
                    className={`p-4 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      isSelected
                        ? 'bg-slate-800/90 border-indigo-500 shadow-md shadow-indigo-950/40 ring-1 ring-indigo-500'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/50'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}

                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        {hwKey === 'mini_switch' && <Box className="w-4 h-4 text-indigo-400" />}
                        {hwKey === 'touch_push' && <LayoutGrid className="w-4 h-4 text-sky-400" />}
                        {hwKey === 'knx_panel' && <Sliders className="w-4 h-4 text-amber-400" />}

                        <span className="text-xs font-bold text-white">
                          {hw.name}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 font-medium leading-relaxed mb-2">
                        {hw.tagline}
                      </p>

                      <p className="text-[10px] text-slate-400 leading-normal mb-3">
                        {hw.description}
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-slate-800/80 text-[10px]">
                      <div className="flex items-start gap-1.5 text-slate-300">
                        <strong className="text-slate-400 uppercase font-mono shrink-0">Mount:</strong>
                        <span className="truncate">{hw.formFactor}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-slate-300">
                        <strong className="text-slate-400 uppercase font-mono shrink-0">Plates:</strong>
                        <span className="truncate">{hw.aesthetic}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-slate-300">
                        <strong className="text-slate-400 uppercase font-mono shrink-0">Wiring:</strong>
                        <span className="truncate">{hw.wiring}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: SYSTEM IMPACT & ARCHITECTURAL SUMMARY */}
          <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold text-white">
                  Active Configuration Impact
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Switches will be specified as{' '}
                <strong className="text-indigo-300">
                  {SWITCH_HARDWARE_TYPES[selectedHardware].name}
                </strong>{' '}
                communicating via{' '}
                <strong className="text-sky-300 uppercase">
                  {SMART_PROTOCOLS[selectedProtocol].name}
                </strong>
                . This configures the Tender BOQ, PDF Report, and equipment bill.
              </p>
            </div>

            {/* Apply checkbox */}
            <label className="flex items-center gap-2.5 cursor-pointer bg-slate-900 px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 shrink-0">
              <input
                type="checkbox"
                checked={applyToExisting}
                onChange={e => setApplyToExisting(e.target.checked)}
                className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500 focus:ring-offset-slate-900 border-slate-700 bg-slate-800"
              />
              <div className="text-left">
                <span className="text-xs font-semibold text-slate-200 block">
                  Update all existing devices ({project.detections.length})
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Converts existing switches to {SMART_PROTOCOLS[selectedProtocol].shortName} & {SWITCH_HARDWARE_TYPES[selectedHardware].shortName}
                </span>
              </div>
            </label>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-900/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span>Selected combo:</span>
            <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-sky-500/10 text-sky-300 border border-sky-500/30 uppercase">
              {selectedProtocol}
            </span>
            <span>+</span>
            <span className="px-2 py-0.5 rounded font-mono text-[11px] font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
              {SWITCH_HARDWARE_TYPES[selectedHardware].shortName}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-sky-950 transition-all border border-sky-300/30"
            >
              <Check className="w-4 h-4" />
              Apply System Architecture
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
