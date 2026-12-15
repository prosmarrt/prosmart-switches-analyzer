import { SmartProtocol, SwitchHardwareType, SmartProtocolDefinition, SwitchHardwareDefinition } from '../types';

export const SMART_PROTOCOLS: Record<SmartProtocol, SmartProtocolDefinition> = {
  zigbee: {
    id: 'zigbee',
    name: 'Zigbee 3.0 Mesh',
    shortName: 'Zigbee 3.0',
    tagline: 'Ultra-low latency, line-powered self-healing mesh',
    description: 'Industry-standard 2.4 GHz IEEE 802.15.4 mesh network. Mains-powered switches act as continuous line-powered repeaters, extending coverage through thick concrete walls.',
    frequency: '2.4 GHz (Channels 11-26)',
    requiresHub: true,
    hubTypeName: 'ProSmart Zigbee 3.0 Ethernet Gateway',
    recommendedNodesPerHub: 64,
    badgeBg: 'bg-purple-950/70',
    badgeBorder: 'border-purple-600/50',
    badgeText: 'text-purple-300',
  },
  thread: {
    id: 'thread',
    name: 'Thread Mesh',
    shortName: 'Thread',
    tagline: 'Self-healing IPv6 mesh with Thread Border Routers',
    description: 'Low-power 2.4 GHz IPv6 mesh with no single point of failure. Border Routers bridge the Thread mesh into local LAN, providing instant, local-first responsiveness.',
    frequency: '2.4 GHz (IEEE 802.15.4 IPv6)',
    requiresHub: true,
    hubTypeName: 'ProSmart Thread Border Router',
    recommendedNodesPerHub: 64,
    badgeBg: 'bg-emerald-950/70',
    badgeBorder: 'border-emerald-600/50',
    badgeText: 'text-emerald-300',
  },
  matter: {
    id: 'matter',
    name: 'Matter Standard',
    shortName: 'Matter',
    tagline: 'Unified interoperability across Apple, Google, Alexa & Home Assistant',
    description: 'Universal smart-home standard running over Thread or Wi-Fi with local cryptographic credentials. Direct integration with Apple HomeKit, Google Home, Alexa, and SmartThings.',
    frequency: 'Over Thread / Wi-Fi',
    requiresHub: true,
    hubTypeName: 'Matter Controller & Commissioning Hub',
    recommendedNodesPerHub: 50,
    badgeBg: 'bg-amber-950/70',
    badgeBorder: 'border-amber-600/50',
    badgeText: 'text-amber-300',
  },
  wifi: {
    id: 'wifi',
    name: 'Wi-Fi (Direct IP)',
    shortName: 'Wi-Fi',
    tagline: 'Standalone direct connection to Wi-Fi Access Points',
    description: 'Standard 2.4 GHz Wi-Fi (802.11 b/g/n) directly connected to local Access Points without specialized hubs. Ideal for installations with existing enterprise Wi-Fi networks.',
    frequency: '2.4 GHz (802.11 b/g/n)',
    requiresHub: false,
    hubTypeName: 'Dual-Band Wi-Fi 6 Access Point (Recommended)',
    recommendedNodesPerHub: 35, // recommended devices per AP
    badgeBg: 'bg-blue-950/70',
    badgeBorder: 'border-blue-600/50',
    badgeText: 'text-blue-300',
  },
};

export const SWITCH_HARDWARE_TYPES: Record<SwitchHardwareType, SwitchHardwareDefinition> = {
  mini_switch: {
    id: 'mini_switch',
    name: 'Mini Switch (In-Wall Relay Module)',
    shortName: 'Mini Switch',
    tagline: 'Concealed in-wall relay puck behind traditional wall plates',
    description: 'Ultra-compact flush-mount smart module installed behind existing mechanical rocker or push switches in standard wall back-boxes (Italian 503, French round, or 86x86 box). Preserves luxury architect faceplates (Bticino, Legrand, Vimar, Schneider).',
    formFactor: 'Flush In-Wall Hidden Puck / Junction Box Module',
    installation: 'Back-box depth >= 45mm, connected to live, neutral & mechanical switch terminals.',
    aesthetic: 'Hidden behind standard faceplates (100% invisible modern retrofit).',
    wiring: 'Requires Phase (Live) + Neutral + Switch Control lines.',
    gangOptions: '1-Gang, 2-Gang, 3-Gang, 4-Gang Micro Relays',
    badgeBg: 'bg-indigo-950/70',
    badgeBorder: 'border-indigo-600/50',
    badgeText: 'text-indigo-300',
  },
  touch_push: {
    id: 'touch_push',
    name: 'Touch / Push Smart Switch',
    shortName: 'Touch / Push Switch',
    tagline: 'Integrated tempered glass touch or tactile push wall plate',
    description: 'Complete replacement wall switch featuring tempered glass capacitive touch or microswitch mechanical tactile push buttons with integrated soft LED status indicator rings and high-power relays.',
    formFactor: 'Complete Wall Switch Replacement Plate (86x86 / 120x74 / 503)',
    installation: 'Replaces standard light switch faceplate directly in standard wall box.',
    aesthetic: 'Sleek luxury tempered glass or matte metal plate with illuminated status rings.',
    wiring: 'Live + Neutral connection with direct load outputs.',
    gangOptions: '1-Gang, 2-Gang, 3-Gang, 4-Gang Integrated Plates',
    badgeBg: 'bg-sky-950/70',
    badgeBorder: 'border-sky-600/50',
    badgeText: 'text-sky-300',
  },
  knx_panel: {
    id: 'knx_panel',
    name: 'Mini Switch Panel (KNX Style)',
    shortName: 'Mini Panel (KNX Style)',
    tagline: 'Architectural multifunction keypad with programmable scenes & icons',
    description: 'High-end KNX-style programmable smart keypad panel with tactile feedback, laser-engraved scene icons, RGB status LEDs, and integrated temperature / climate sensors. Allows multi-scene triggering, dimming, shutter control, and AC regulation from a single compact panel.',
    formFactor: 'KNX-Standard 55mm / 86mm Multifunction Architectural Keypad',
    installation: 'Mounted into standard electrical wall box with bus/smart power connector.',
    aesthetic: 'Architectural precision aluminum/glass finish with customizable icons & backlight.',
    wiring: 'Standard 220V or low-voltage DC bus depending on variant.',
    gangOptions: '2-Key / 4-Key / 6-Key / 8-Key Multifunction Programmable Panels',
    badgeBg: 'bg-amber-950/70',
    badgeBorder: 'border-amber-600/50',
    badgeText: 'text-amber-300',
  },
};

/**
 * Returns dynamic product SKU, title, and description according to protocol and hardware type.
 */
export function getProductSkuDetails(
  protocol: SmartProtocol,
  hardwareType: SwitchHardwareType,
  category: string,
  gangCount: number
): {
  sku: string;
  title: string;
  techStandard: string;
  unit: string;
} {
  const protoSuffix = protocol === 'zigbee' ? 'ZB' : protocol === 'thread' ? 'TH' : protocol === 'matter' ? 'MTR' : 'WF';
  const protoLabel = SMART_PROTOCOLS[protocol].shortName;

  if (category === 'light_switch') {
    const gangs = Math.min(Math.max(gangCount, 1), 4);
    if (hardwareType === 'mini_switch') {
      return {
        sku: `PS-MINI-SW${gangs}-${protoSuffix}`,
        title: `ProSmart Mini In-Wall ${gangs}-Gang Smart Relay Module (${protoLabel})`,
        techStandard: `${protoLabel} / In-Wall Flush Puck / Mains Powered`,
        unit: 'PCS',
      };
    } else if (hardwareType === 'touch_push') {
      return {
        sku: `PS-TOUCH-SW${gangs}-${protoSuffix}`,
        title: `ProSmart Luxury Touch/Push ${gangs}-Gang Smart Wall Switch (${protoLabel})`,
        techStandard: `${protoLabel} / Capacitive Touch & Push / Tempered Glass`,
        unit: 'PCS',
      };
    } else {
      // knx_panel
      const keys = gangs * 2; // e.g. 1-gang = 2 keys, 2-gang = 4 keys, etc.
      return {
        sku: `PS-KNX-PNL${keys}-${protoSuffix}`,
        title: `ProSmart KNX-Style ${keys}-Button Smart Multifunction Keypad Panel (${protoLabel})`,
        techStandard: `${protoLabel} / Architectural Keypad / RGB LEDs & Temp Sensor`,
        unit: 'PCS',
      };
    }
  }

  if (category === 'shutter_switch') {
    if (hardwareType === 'mini_switch') {
      return {
        sku: `PS-MINI-SHT-${protoSuffix}`,
        title: `ProSmart Mini In-Wall Motorized Shutter Module (${protoLabel})`,
        techStandard: `${protoLabel} / Dual Relay Interlocked / Motor Calibration`,
        unit: 'PCS',
      };
    } else if (hardwareType === 'touch_push') {
      return {
        sku: `PS-TOUCH-SHT-${protoSuffix}`,
        title: `ProSmart Luxury Touch Shutter Controller Plate (${protoLabel})`,
        techStandard: `${protoLabel} / Up-Stop-Down Glass Touch Panel`,
        unit: 'PCS',
      };
    } else {
      return {
        sku: `PS-KNX-SHT-${protoSuffix}`,
        title: `ProSmart KNX-Style Shutter & Blind Controller Panel (${protoLabel})`,
        techStandard: `${protoLabel} / Precision Slat Tilt & Percentage Control`,
        unit: 'PCS',
      };
    }
  }

  if (category === 'ac_control') {
    return {
      sku: `PS-AC-${protoSuffix}`,
      title: `ProSmart Smart AC Thermostat & HVAC Controller (${protoLabel})`,
      techStandard: `${protoLabel} / LCD Display / Fan-Coil & Split Controller`,
      unit: 'PCS',
    };
  }

  // Network infrastructure
  if (protocol === 'zigbee') {
    return {
      sku: 'PS-GW-ZB3',
      title: 'ProSmart Zigbee 3.0 Multi-Floor Ethernet Gateway',
      techStandard: 'Zigbee 3.0 / RJ45 Ethernet PoE / DIN Rail & Wall Mount',
      unit: 'PCS',
    };
  } else if (protocol === 'thread') {
    return {
      sku: 'PS-BR-TH1',
      title: 'ProSmart Thread Border Router (IPv6 Mesh Coordinator)',
      techStandard: 'Thread 1.3 / Matter over Thread / Ethernet Backhaul',
      unit: 'PCS',
    };
  } else if (protocol === 'matter') {
    return {
      sku: 'PS-MTR-GW',
      title: 'ProSmart Matter Multi-Protocol Bridge & Commissioning Hub',
      techStandard: 'Matter Standard / Local Controller / Apple & Google Certified',
      unit: 'PCS',
    };
  } else {
    return {
      sku: 'PS-WIFI-AP6',
      title: 'ProSmart High-Density Wi-Fi 6 Access Point (Smart Home Optimized)',
      techStandard: 'Wi-Fi 6 AX3000 / Dual-Band 2.4GHz & 5GHz / PoE Powered',
      unit: 'PCS',
    };
  }
}
