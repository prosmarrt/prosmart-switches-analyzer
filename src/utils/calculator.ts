import { DeviceDetection, DeviceCountSummary, RoomBreakdownRow, ZigbeeProjectConfig, ZigbeeHub } from '../types';

export function calculateDeviceSummaries(detections: DeviceDetection[]): DeviceCountSummary {
  const summary: DeviceCountSummary = {
    lighting: {
      oneGang: { units: 0, gangs: 0 },
      twoGang: { units: 0, gangs: 0 },
      threeGang: { units: 0, gangs: 0 },
      fourGang: { units: 0, gangs: 0 },
      otherGang: { units: 0, gangs: 0 },
      oneWay: { units: 0, gangs: 0 },
      twoWay: { units: 0, gangs: 0 },
      totalUnits: 0,
      totalGangs: 0,
    },
    shutters: {
      totalUnits: 0,
      breakdownByType: {},
    },
    acControls: {
      totalUnits: 0,
      breakdownByType: {},
    },
    gateways: {
      totalUnits: 0,
    },
    unclassified: {
      totalUnits: 0,
    },
    totals: {
      totalPhysicalDevices: 0,
      totalApproved: 0,
      totalUnreviewed: 0,
      totalFlagged: 0,
    },
  };

  for (const item of detections) {
    summary.totals.totalPhysicalDevices++;

    if (item.status === 'approved') summary.totals.totalApproved++;
    else if (item.status === 'unreviewed') summary.totals.totalUnreviewed++;
    else if (item.status === 'flagged') summary.totals.totalFlagged++;

    if (item.category === 'light_switch') {
      summary.lighting.totalUnits++;

      const itemGangs =
        typeof item.gangCount === 'number' && Number.isFinite(item.gangCount) && item.gangCount > 0
          ? item.gangCount
          : 0;
      if (item.way === 'oneWay') {
        summary.lighting.oneWay.units++;
        summary.lighting.oneWay.gangs += itemGangs;
      } else if (item.way === 'twoWay') {
        summary.lighting.twoWay.units++;
        summary.lighting.twoWay.gangs += itemGangs;
      }

      switch (item.gangCount) {
        case 1:
          summary.lighting.oneGang.units++;
          summary.lighting.oneGang.gangs += 1;
          summary.lighting.totalGangs += 1;
          break;
        case 2:
          summary.lighting.twoGang.units++;
          summary.lighting.twoGang.gangs += 2;
          summary.lighting.totalGangs += 2;
          break;
        case 3:
          summary.lighting.threeGang.units++;
          summary.lighting.threeGang.gangs += 3;
          summary.lighting.totalGangs += 3;
          break;
        case 4:
          summary.lighting.fourGang.units++;
          summary.lighting.fourGang.gangs += 4;
          summary.lighting.totalGangs += 4;
          break;
        default:
          summary.lighting.otherGang.units++;
          if (item.gangCount && item.gangCount > 4) {
            summary.lighting.otherGang.gangs += item.gangCount;
            summary.lighting.totalGangs += item.gangCount;
          }
          break;
      }
    } else if (item.category === 'shutter_switch') {
      summary.shutters.totalUnits++;
      const typeKey = item.subType || 'Standard Roller Shutter';
      summary.shutters.breakdownByType[typeKey] = (summary.shutters.breakdownByType[typeKey] || 0) + 1;
    } else if (item.category === 'ac_control') {
      summary.acControls.totalUnits++;
      const typeKey = item.subType || 'Smart AC Thermostat';
      summary.acControls.breakdownByType[typeKey] = (summary.acControls.breakdownByType[typeKey] || 0) + 1;
    } else if (item.category === 'gateway') {
      summary.gateways.totalUnits++;
    } else {
      summary.unclassified.totalUnits++;
    }
  }

  return summary;
}

export function calculateRoomBreakdown(detections: DeviceDetection[]): RoomBreakdownRow[] {
  const roomMap: Record<string, RoomBreakdownRow> = {};

  for (const item of detections) {
    const roomName = (item.room || 'Unknown Room').trim() || 'Unknown Room';

    if (!roomMap[roomName]) {
      roomMap[roomName] = {
        room: roomName,
        oneGang: 0,
        twoGang: 0,
        threeGang: 0,
        fourGang: 0,
        otherGang: 0,
        shutters: 0,
        acControls: 0,
        gateways: 0,
        unclassified: 0,
        totalDevices: 0,
        totalLightingGangs: 0,
      };
    }

    const row = roomMap[roomName];
    row.totalDevices++;

    if (item.category === 'light_switch') {
      if (item.gangCount === 1) {
        row.oneGang++;
        row.totalLightingGangs += 1;
      } else if (item.gangCount === 2) {
        row.twoGang++;
        row.totalLightingGangs += 2;
      } else if (item.gangCount === 3) {
        row.threeGang++;
        row.totalLightingGangs += 3;
      } else if (item.gangCount === 4) {
        row.fourGang++;
        row.totalLightingGangs += 4;
      } else {
        row.otherGang++;
        if (item.gangCount && item.gangCount > 4) {
          row.totalLightingGangs += item.gangCount;
        }
      }
    } else if (item.category === 'shutter_switch') {
      row.shutters++;
    } else if (item.category === 'ac_control') {
      row.acControls++;
    } else if (item.category === 'gateway') {
      row.gateways++;
    } else {
      row.unclassified++;
    }
  }

  // Sort by room name, keeping Unknown Room at the bottom
  return Object.values(roomMap).sort((a, b) => {
    if (a.room === 'Unknown Room') return 1;
    if (b.room === 'Unknown Room') return -1;
    return a.room.localeCompare(b.room);
  });
}

/**
 * Calculates Zigbee RF Mesh Coverage, Link Quality, and Dead Zones
 */
export function calculateZigbeeMeshStatus(
  detections: DeviceDetection[],
  config: ZigbeeProjectConfig
) {
  const { hubs, indoorRadiusMeters, wallType, drawingScaleWidthMeters } = config;

  // Wall attenuation factor reduces effective radius
  const wallFactor =
    wallType === 'concrete_brick' ? 0.8 : wallType === 'drywall_gypsum' ? 0.95 : 1.1;
  const effectiveRadiusMeters = indoorRadiusMeters * wallFactor;

  // Real meters per normalized coordinate unit (1000 width = drawingScaleWidthMeters)
  const metersPerUnit = drawingScaleWidthMeters / 1000;

  // Effective normalized radius
  const normalizedRadius = effectiveRadiusMeters / metersPerUnit;

  let inRangeCount = 0;
  let deadZoneCount = 0;

  // Map each detection to its nearest hub or router
  const evaluatedDetections = detections.map(device => {
    if (device.x === null || device.y === null) {
      return {
        ...device,
        zigbeeSignalLevel: undefined,
        distanceToHubOrRouterMeters: undefined,
        meshHopCount: undefined,
      };
    }

    // Distance to nearest hub
    let minDistanceToHub = Infinity;

    for (const hub of hubs) {
      if (hub.drawingId !== device.drawingId || hub.pageNumber !== device.pageNumber) continue;
      const dx = (device.x - hub.x) * metersPerUnit;
      const dy = (device.y - hub.y) * metersPerUnit;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDistanceToHub) {
        minDistanceToHub = dist;
      }
    }

    // Also check distance to nearest Zigbee Router (mains powered switch)
    let minDistanceToRouter = Infinity;
    for (const other of detections) {
      if (other.id === device.id) continue;
      if (!other.isZigbeeRouter) continue;
      if (other.x === null || other.y === null) continue;
      if (other.drawingId !== device.drawingId || other.pageNumber !== device.pageNumber) continue;

      const dx = (device.x - other.x) * metersPerUnit;
      const dy = (device.y - other.y) * metersPerUnit;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDistanceToRouter) {
        minDistanceToRouter = dist;
      }
    }

    // Effective mesh hop distance (can connect via direct hub OR 1-hop router)
    const effectiveDistance = Math.min(minDistanceToHub, minDistanceToRouter * 0.9);

    let signalLevel: 'strong' | 'good' | 'marginal' | 'unreachable' = 'unreachable';
    let hopCount = 1;

    if (effectiveDistance <= effectiveRadiusMeters * 0.5) {
      signalLevel = 'strong';
      hopCount = minDistanceToHub <= effectiveRadiusMeters ? 1 : 2;
    } else if (effectiveDistance <= effectiveRadiusMeters * 0.8) {
      signalLevel = 'good';
      hopCount = minDistanceToHub <= effectiveRadiusMeters ? 1 : 2;
    } else if (effectiveDistance <= effectiveRadiusMeters) {
      signalLevel = 'marginal';
      hopCount = minDistanceToHub <= effectiveRadiusMeters ? 1 : 3;
    } else {
      signalLevel = 'unreachable';
      hopCount = 0;
    }

    const isConnected = signalLevel !== 'unreachable';
    if (isConnected) inRangeCount++;
    else deadZoneCount++;

    return {
      ...device,
      zigbeeSignalLevel: signalLevel,
      distanceToHubOrRouterMeters: Number.isFinite(effectiveDistance) ? Math.round(effectiveDistance * 10) / 10 : undefined,
      meshHopCount: hopCount,
    };
  });

  const totalDevices = detections.length;
  const coveragePercentage = totalDevices > 0 ? Math.round((inRangeCount / totalDevices) * 100) : 0;
  const maxNodesPerHub = hubs.length > 0 ? hubs[0].maxChildNodes : 100;
  const recommendedHubs = totalDevices > 0 ? Math.max(1, Math.ceil(totalDevices / maxNodesPerHub)) : 0;

  return {
    evaluatedDetections,
    totalDevices,
    inRangeCount,
    deadZoneCount,
    coveragePercentage,
    recommendedHubs,
    currentHubsCount: hubs.length,
    effectiveRadiusMeters: Math.round(effectiveRadiusMeters * 10) / 10,
    normalizedRadius,
  };
}

export function calculateFloorBreakdown(
  floors: import('../types').Floor[] | undefined,
  detections: DeviceDetection[],
  drawings: import('../types').DrawingFile[],
  hubs: ZigbeeHub[] = []
): import('../types').FloorBreakdownRow[] {
  const floorList = (floors && floors.length > 0)
    ? [...floors].sort((a, b) => a.level - b.level)
    : [
        {
          id: 'ground-floor',
          name: 'Ground Floor (Story 0)',
          level: 0,
          drawingIds: drawings.map(d => d.id),
        },
      ];

  // Map drawing ID -> floor ID
  const drawingToFloorMap: Record<string, string> = {};
  drawings.forEach(d => {
    if (d.floorId) drawingToFloorMap[d.id] = d.floorId;
  });
  floorList.forEach(f => {
    f.drawingIds.forEach(did => {
      drawingToFloorMap[did] = f.id;
    });
  });

  const breakdownRows: import('../types').FloorBreakdownRow[] = floorList.map(floor => {
    // Floor detections: match either detection.floorId === floor.id OR drawingId belongs to this floor
    const floorDetections = detections.filter(d => {
      if (d.floorId === floor.id) return true;
      if (!d.floorId && drawingToFloorMap[d.drawingId] === floor.id) return true;
      // If single floor and nothing matched, assign here
      if (floorList.length === 1) return true;
      return false;
    });

    const floorHubs = hubs.filter(h => {
      if (h.floorId === floor.id) return true;
      if (!h.floorId && drawingToFloorMap[h.drawingId] === floor.id) return true;
      if (floorList.length === 1) return true;
      return false;
    });

    const floorDrawings = drawings.filter(d => {
      return d.floorId === floor.id || floor.drawingIds.includes(d.id);
    });

    let oneG = 0;
    let twoG = 0;
    let threeG = 0;
    let fourG = 0;
    let otherG = 0;
    let totalLightSwitches = 0;
    let totalLightingGangs = 0;
    let shutters = 0;
    let acControls = 0;
    let gateways = 0;
    let unclassified = 0;

    for (const d of floorDetections) {
      if (d.category === 'light_switch') {
        totalLightSwitches++;
        if (d.gangCount === 1) {
          oneG++;
          totalLightingGangs += 1;
        } else if (d.gangCount === 2) {
          twoG++;
          totalLightingGangs += 2;
        } else if (d.gangCount === 3) {
          threeG++;
          totalLightingGangs += 3;
        } else if (d.gangCount === 4) {
          fourG++;
          totalLightingGangs += 4;
        } else {
          otherG++;
          if (d.gangCount && d.gangCount > 4) {
            totalLightingGangs += d.gangCount;
          }
        }
      } else if (d.category === 'shutter_switch') {
        shutters++;
      } else if (d.category === 'ac_control') {
        acControls++;
      } else if (d.category === 'gateway') {
        gateways++;
      } else {
        unclassified++;
      }
    }

    return {
      floorId: floor.id,
      floorName: floor.name,
      level: floor.level,
      drawingCount: floorDrawings.length,
      oneGang: oneG,
      twoGang: twoG,
      threeGang: threeG,
      fourGang: fourG,
      otherGang: otherG,
      totalLightSwitches,
      totalLightingGangs,
      shutters,
      acControls,
      gateways,
      unclassified,
      totalDevices: floorDetections.length,
      zigbeeHubs: floorHubs.length + gateways,
    };
  });

  return breakdownRows;
}

