export type DeviceCategory = 'light_switch' | 'shutter_switch' | 'ac_control' | 'gateway' | 'unclassified';

export type ReviewStatus = 'unreviewed' | 'approved' | 'modified' | 'flagged';

export type DetectionSource = 'ai' | 'manual' | 'ai_vision' | 'cad_vector';

export type SmartProtocol = 'wifi' | 'zigbee' | 'matter' | 'thread';

export type SwitchHardwareType = 'mini_switch' | 'touch_push' | 'knx_panel';

export type SwitchWay = 'oneWay' | 'twoWay';

export interface SmartProtocolDefinition {
  id: SmartProtocol;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  frequency: string;
  requiresHub: boolean;
  hubTypeName: string;
  recommendedNodesPerHub: number;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export interface SwitchHardwareDefinition {
  id: SwitchHardwareType;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  formFactor: string;
  installation: string;
  aesthetic: string;
  wiring: string;
  gangOptions: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export interface DeviceDetection {
  id: string;
  projectId: string;
  drawingId: string;
  pageNumber: number;
  category: DeviceCategory;
  gangCount: number | null; // 1, 2, 3, 4, or null when unclear / non-lighting
  strokeCount?: number | null; // Parallel strokes counted on switch stem(s)
  way?: SwitchWay | null; // 'oneWay' (hollow circle) | 'twoWay' (filled circle) | null
  subType: string; // e.g. "2-Gang Light Switch", "Motorized Roller Shutter", "Smart AC Thermostat"
  room: string; // e.g. "Living Room", "Master Bedroom", "Kitchen", "Unknown Room"
  x: number | null; // 0..1000 normalized coordinate, or null when unplaced
  y: number | null; // 0..1000 normalized coordinate, or null when unplaced
  needsReview?: boolean;
  status: ReviewStatus;
  source: DetectionSource;
  notes?: string;
  floorId?: string; // Assigned floor / story level

  // Protocol & Hardware Architecture
  protocol?: SmartProtocol; // 'wifi' | 'zigbee' | 'matter' | 'thread'
  switchHardwareType?: SwitchHardwareType; // 'mini_switch' | 'touch_push' | 'knx_panel'
  
  // Mesh parameters
  isZigbeeRouter: boolean; // Mains-powered AC devices act as mesh routers
  zigbeeSignalLevel?: 'strong' | 'good' | 'marginal' | 'unreachable';
  distanceToHubOrRouterMeters?: number;
  meshHopCount?: number;
}

export interface ZigbeeHub {
  id: string;
  name: string;
  drawingId: string;
  pageNumber: number;
  floorId?: string; // Assigned floor
  x: number; // 0..1000 normalized coordinate
  y: number; // 0..1000 normalized coordinate
  model: string;
  maxChildNodes: number;
  ipOrLocationNotes?: string;
}

export type WallAttenuationType = 'concrete_brick' | 'drywall_gypsum' | 'open_plan';

export interface ZigbeeProjectConfig {
  hubs: ZigbeeHub[];
  indoorRadiusMeters: number; // e.g. 12m indoor reach
  wallType: WallAttenuationType;
  showWaveOverlay: boolean;
  showMeshLinks: boolean;
  highlightDeadZones: boolean;
  showHeatwave: boolean; // Continuous RF mesh heatwave / signal power gradient
  heatwaveIntensity: number; // 0.2 to 1.0 opacity & bloom
  heatwaveAnimated: boolean; // Animated pulsing RF waves
  drawingScaleWidthMeters: number; // Real-world width of floor plan (e.g. 24 meters)
}

export interface Floor {
  id: string;
  name: string; // e.g. "Ground Floor", "1st Floor", "2nd Floor", "Basement", "Roof Penthouse"
  level: number; // e.g. -1, 0, 1, 2, 3
  drawingIds: string[];
  notes?: string;
}

export interface DrawingBuildingInfo {
  wallThicknessNote: string;
  dimensions: string[];
}

export interface DrawingFile {
  id: string;
  name: string;
  fileType: 'pdf' | 'dxf' | 'dwg' | 'png' | 'jpg' | 'jpeg' | 'image';
  fileSize: number;
  pageCount: number;
  activePage: number;
  status: 'uploaded' | 'analyzing' | 'analyzed' | 'error';
  errorMessage?: string;
  dataUrl?: string; // Data URL or base64
  layers?: string[];
  activeLayers?: string[];
  uploadedAt: number;
  floorId?: string; // Assigned floor
  building?: DrawingBuildingInfo;
  unreadable?: string[];
  drawingNotes?: string;
  analysisComplete?: boolean;
  unreadAreas?: string[];
}

export interface ReportSettings {
  includeDrawings: boolean;
  includeZigbeeWaveMap: boolean;
  includeAppendix: boolean;
  engineerName: string;
  notes: string;
}

export interface Project {
  id: string;
  name: string;
  clientName: string;
  location: string;
  date: string;
  notes: string;
  floors?: Floor[];
  activeFloorId?: string;
  defaultProtocol?: SmartProtocol; // 'wifi' | 'zigbee' | 'matter' | 'thread'
  defaultSwitchHardwareType?: SwitchHardwareType; // 'mini_switch' | 'touch_push' | 'knx_panel'
  drawings: DrawingFile[];
  detections: DeviceDetection[];
  zigbeeConfig: ZigbeeProjectConfig;
  reportSettings: ReportSettings;
  createdAt: number;
  updatedAt: number;
}

export interface DeviceCountSummary {
  lighting: {
    oneGang: { units: number; gangs: number };
    twoGang: { units: number; gangs: number };
    threeGang: { units: number; gangs: number };
    fourGang: { units: number; gangs: number };
    otherGang: { units: number; gangs: number };
    oneWay: { units: number; gangs: number };
    twoWay: { units: number; gangs: number };
    totalUnits: number;
    totalGangs: number;
  };
  shutters: {
    totalUnits: number;
    breakdownByType: Record<string, number>;
  };
  acControls: {
    totalUnits: number;
    breakdownByType: Record<string, number>;
  };
  gateways: {
    totalUnits: number;
  };
  unclassified: {
    totalUnits: number;
  };
  totals: {
    totalPhysicalDevices: number;
    totalApproved: number;
    totalUnreviewed: number;
    totalFlagged: number;
  };
}

export interface RoomBreakdownRow {
  room: string;
  oneGang: number;
  twoGang: number;
  threeGang: number;
  fourGang: number;
  otherGang: number;
  shutters: number;
  acControls: number;
  gateways: number;
  unclassified: number;
  totalDevices: number;
  totalLightingGangs: number;
}

export interface FloorBreakdownRow {
  floorId: string;
  floorName: string;
  level: number;
  drawingCount: number;
  oneGang: number;
  twoGang: number;
  threeGang: number;
  fourGang: number;
  otherGang: number;
  totalLightSwitches: number;
  totalLightingGangs: number;
  shutters: number;
  acControls: number;
  gateways: number;
  unclassified: number;
  totalDevices: number;
  zigbeeHubs: number;
}
