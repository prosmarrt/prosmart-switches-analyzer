import React from 'react';
import { 
  Wifi, 
  Radio, 
  Cpu, 
  Sparkles, 
  Box, 
  LayoutGrid, 
  Sliders, 
  Settings,
  ChevronRight
} from 'lucide-react';
import { SmartProtocol, SwitchHardwareType } from '../types';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES } from '../services/smartHardwareConfig';

interface SmartArchitectureBarProps {
  activeProtocol: SmartProtocol;
  activeHardware: SwitchHardwareType;
  onChangeProtocol: (protocol: SmartProtocol) => void;
  onChangeHardware: (hardware: SwitchHardwareType) => void;
  onOpenDetailedModal?: () => void;
  compact?: boolean;
}

export const SmartArchitectureBar: React.FC<SmartArchitectureBarProps> = ({
  activeProtocol,
  activeHardware,
  onChangeProtocol,
  onChangeHardware,
  onOpenDetailedModal,
  compact = false,
}) => {
  const protocols: { id: SmartProtocol; icon: React.ReactNode; label: string; color: string }[] = [
    { id: 'wifi', icon: <Wifi className="w-3.5 h-3.5" />, label: 'Wi-Fi', color: 'hover:border-blue-500/60' },
    { id: 'zigbee', icon: <Radio className="w-3.5 h-3.5" />, label: 'Zigbee 3.0', color: 'hover:border-purple-500/60' },
    { id: 'matter', icon: <Sparkles className="w-3.5 h-3.5" />, label: 'Matter', color: 'hover:border-amber-500/60' },
    { id: 'thread', icon: <Cpu className="w-3.5 h-3.5" />, label: 'Thread', color: 'hover:border-emerald-500/60' },
  ];

  const hardwareTypes: { id: SwitchHardwareType; icon: React.ReactNode; label: string; badge: string }[] = [
    { id: 'mini_switch', icon: <Box className="w-3.5 h-3.5" />, label: 'Mini Switch', badge: 'In-Wall Puck' },
    { id: 'touch_push', icon: <LayoutGrid className="w-3.5 h-3.5" />, label: 'Touch / Push Switch', badge: 'Glass/Plate' },
    { id: 'knx_panel', icon: <Sliders className="w-3.5 h-3.5" />, label: 'Mini Switch Panel', badge: 'KNX Style' },
  ];

  return (
    <div className={`bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${compact ? 'py-1.5' : ''}`}>
      {/* Left: Group 1 - Protocol Segmented Control */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 shrink-0">
          <Radio className="w-3.5 h-3.5 text-sky-400" />
          Protocol:
        </span>
        <div className="inline-flex rounded-lg p-0.5 bg-slate-950 border border-slate-800 shrink-0">
          {protocols.map(p => {
            const isSelected = activeProtocol === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeProtocol(p.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                  isSelected
                    ? p.id === 'wifi'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : p.id === 'zigbee'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : p.id === 'matter'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
                title={SMART_PROTOCOLS[p.id].description}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Center: Group 2 - Switch Hardware Form Factor Segmented Control */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 shrink-0">
          <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" />
          Switch Hardware:
        </span>
        <div className="inline-flex rounded-lg p-0.5 bg-slate-950 border border-slate-800 shrink-0">
          {hardwareTypes.map(h => {
            const isSelected = activeHardware === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => onChangeHardware(h.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                  isSelected
                    ? h.id === 'mini_switch'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : h.id === 'touch_push'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
                title={SWITCH_HARDWARE_TYPES[h.id].description}
              >
                {h.icon}
                <span>{h.label}</span>
                <span className={`text-[10px] px-1 py-0.2 rounded font-mono ${
                  isSelected ? 'bg-black/30 text-white/90' : 'bg-slate-800 text-slate-400'
                }`}>
                  {h.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Detailed Architecture Specs / Compare Button */}
      {onOpenDetailedModal && (
        <button
          type="button"
          onClick={onOpenDetailedModal}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap ml-auto"
          title="Compare technical specifications, wiring requirements & back-box dimensions"
        >
          <Settings className="w-3.5 h-3.5 text-sky-400" />
          <span>Architecture Specs</span>
          <ChevronRight className="w-3 h-3 text-slate-400" />
        </button>
      )}
    </div>
  );
};
