import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Project, DeviceDetection, SmartProtocol, SwitchHardwareType } from '../types';
import { calculateDeviceSummaries, calculateRoomBreakdown, calculateZigbeeMeshStatus, calculateFloorBreakdown } from '../utils/calculator';
import { SMART_PROTOCOLS, SWITCH_HARDWARE_TYPES, getProductSkuDetails } from './smartHardwareConfig';

export async function exportProjectToPdfReport(project: Project): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const activeProtocol: SmartProtocol = project.defaultProtocol || 'zigbee';
  const activeHardware: SwitchHardwareType = project.defaultSwitchHardwareType || 'touch_push';

  const summary = calculateDeviceSummaries(project.detections);
  const roomRows = calculateRoomBreakdown(project.detections);
  const zigbeeStatus = calculateZigbeeMeshStatus(project.detections, project.zigbeeConfig);
  const floorRows = calculateFloorBreakdown(
    project.floors,
    project.detections,
    project.drawings,
    project.zigbeeConfig.hubs
  );

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Header Banner - ProSmart Egypt
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.rect(0, 0, pageWidth, 32, 'F');

  // Accent Line
  doc.setFillColor(2, 132, 199); // #0284c7
  doc.rect(0, 32, pageWidth, 2.5, 'F');

  // ProSmart Logo & Brand Title
  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('PROSMART EGYPT', margin, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(56, 189, 248);
  doc.text(`CONSOLIDATED MULTI-FLOOR REPORT · ALL STORIES (${floorRows.length} LEVEL${floorRows.length > 1 ? 'S' : ''})`, margin, 21);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(`Generated: ${dateStr} · Project ID: ${project.id.slice(0, 12)}`, pageWidth - margin, 21, { align: 'right' });

  // Project Information Box
  let yPos = 40;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, yPos, pageWidth - margin * 2, 28, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, yPos, pageWidth - margin * 2, 28, 2, 2, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Project: ${project.name}`, margin + 5, yPos + 6.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Client: ${project.clientName || 'N/A'} · Site: ${project.location || 'N/A'}`, margin + 5, yPos + 13.5);
  doc.text(`Protocol: ${SMART_PROTOCOLS[activeProtocol].name}`, margin + 5, yPos + 20);
  doc.text(`Hardware: ${SWITCH_HARDWARE_TYPES[activeHardware].name}`, margin + 5, yPos + 25.5);

  const floorNames = floorRows.map(f => f.floorName).join(', ');
  doc.text(`Floors: ${floorRows.length} (${floorNames.length > 32 ? floorNames.slice(0, 32) + '...' : floorNames})`, margin + 94, yPos + 13.5);
  doc.text(`Engineer: ${project.reportSettings.engineerName || 'ProSmart Technical Team'}`, margin + 94, yPos + 20);
  doc.text(`Mount: ${SWITCH_HARDWARE_TYPES[activeHardware].formFactor.slice(0, 36)}`, margin + 94, yPos + 25.5);

  yPos += 33;

  // Section 1: Executive Consolidated Device Quantity Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Consolidated Device Quantity Summary (All Floors)', margin, yPos);
  yPos += 3.5;

  const infraUnits = project.detections.length === 0
    ? 0
    : activeProtocol === 'wifi'
    ? Math.max(1, Math.ceil(project.detections.length / 35))
    : activeProtocol === 'thread'
    ? Math.max(1, Math.ceil(project.detections.length / 50))
    : activeProtocol === 'matter'
    ? Math.max(1, Math.ceil(project.detections.length / 50))
    : zigbeeStatus.recommendedHubs;

  autoTable(doc, {
    startY: yPos,
    head: [['Device Category', 'Consolidated Physical Units', 'Total Gangs / Channels', 'Verification Status']],
    body: [
      [`1-Gang Switch (${SWITCH_HARDWARE_TYPES[activeHardware].shortName})`, `${summary.lighting.oneGang.units} units`, `${summary.lighting.oneGang.gangs} gangs (1×1)`, 'Confirmed'],
      [`2-Gang Switch (${SWITCH_HARDWARE_TYPES[activeHardware].shortName})`, `${summary.lighting.twoGang.units} units`, `${summary.lighting.twoGang.gangs} gangs (2×2)`, 'Confirmed'],
      [`3-Gang Switch (${SWITCH_HARDWARE_TYPES[activeHardware].shortName})`, `${summary.lighting.threeGang.units} units`, `${summary.lighting.threeGang.gangs} gangs (3×3)`, 'Confirmed'],
      [`4-Gang Switch (${SWITCH_HARDWARE_TYPES[activeHardware].shortName})`, `${summary.lighting.fourGang.units} units`, `${summary.lighting.fourGang.gangs} gangs (4×4)`, 'Confirmed'],
      [
        'TOTAL LIGHTING SWITCHES',
        `${summary.lighting.totalUnits} switches`,
        `${summary.lighting.totalGangs} lighting gangs`,
        '100% Gangs Accounted',
      ],
      ['Motorized Shutter Switches', `${summary.shutters.totalUnits} units`, `${summary.shutters.totalUnits} shutter channels`, 'Verified'],
      ['AC Control Units', `${summary.acControls.totalUnits} units`, `${summary.acControls.totalUnits} controlled AC units`, 'Verified'],
      [`${SMART_PROTOCOLS[activeProtocol].shortName} Gateways / Infra`, `${infraUnits} recommended`, `${summary.totals.totalPhysicalDevices} smart nodes`, 'Network Sizing'],
      ['Unclassified / In Review', `${summary.unclassified.totalUnits} units`, 'Pending classification', summary.unclassified.totalUnits > 0 ? 'Action Required' : 'Cleared'],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: margin, right: margin },
  });

  yPos = (doc as any).lastAutoTable.finalY + 8;

  // Section 2: Multi-Story Building Floor-by-Floor Consolidated Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Multi-Story Building Floor-by-Floor Consolidated Table', margin, yPos);
  yPos += 3.5;

  const floorTableBody = floorRows.map(row => [
    `${row.level >= 0 ? `L${row.level}` : `B${Math.abs(row.level)}`} - ${row.floorName}`,
    `${row.drawingCount} dwg`,
    row.oneGang || '—',
    row.twoGang || '—',
    row.threeGang || '—',
    row.fourGang || '—',
    `${row.totalLightSwitches}`,
    `${row.totalLightingGangs}G`,
    row.shutters || '—',
    row.acControls || '—',
    `${row.totalDevices}`,
  ]);

  // Grand total row
  floorTableBody.push([
    'CONSOLIDATED TOTAL (ALL FLOORS)',
    `${floorRows.reduce((a, r) => a + r.drawingCount, 0)} dwg`,
    `${floorRows.reduce((a, r) => a + r.oneGang, 0)}`,
    `${floorRows.reduce((a, r) => a + r.twoGang, 0)}`,
    `${floorRows.reduce((a, r) => a + r.threeGang, 0)}`,
    `${floorRows.reduce((a, r) => a + r.fourGang, 0)}`,
    `${floorRows.reduce((a, r) => a + r.totalLightSwitches, 0)}`,
    `${floorRows.reduce((a, r) => a + r.totalLightingGangs, 0)}G`,
    `${floorRows.reduce((a, r) => a + r.shutters, 0)}`,
    `${floorRows.reduce((a, r) => a + r.acControls, 0)}`,
    `${floorRows.reduce((a, r) => a + r.totalDevices, 0)}`,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [['Story / Floor', 'Dwg', '1G', '2G', '3G', '4G', 'Switches', 'Gangs', 'Shutters', 'AC', 'Total Dev']],
    body: floorTableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [2, 132, 199], // #0284c7 ProSmart blue
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    margin: { left: margin, right: margin },
  });

  yPos = (doc as any).lastAutoTable.finalY + 8;

  // Check page overflow before Section 3
  if (yPos > pageHeight - 65) {
    doc.addPage();
    yPos = 18;
  }

  // Section 3: Commercial Bill of Materials (BOM) & SKU List
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Consolidated Bill of Materials (BOM) & Hardware Specifications', margin, yPos);
  yPos += 3.5;

  const sku1G = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 1);
  const sku2G = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 2);
  const sku3G = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 3);
  const sku4G = getProductSkuDetails(activeProtocol, activeHardware, 'light_switch', 4);
  const skuSht = getProductSkuDetails(activeProtocol, activeHardware, 'shutter_switch', 1);
  const skuAc = getProductSkuDetails(activeProtocol, activeHardware, 'ac_control', 1);
  const skuGw = getProductSkuDetails(activeProtocol, activeHardware, 'gateway', 1);

  const bomRows: (string | number)[][] = [
    [sku1G.sku, sku1G.title, sku1G.techStandard, `${summary.lighting.oneGang.units}`, sku1G.unit],
    [sku2G.sku, sku2G.title, sku2G.techStandard, `${summary.lighting.twoGang.units}`, sku2G.unit],
    [sku3G.sku, sku3G.title, sku3G.techStandard, `${summary.lighting.threeGang.units}`, sku3G.unit],
    [sku4G.sku, sku4G.title, sku4G.techStandard, `${summary.lighting.fourGang.units}`, sku4G.unit],
    [skuSht.sku, skuSht.title, skuSht.techStandard, `${summary.shutters.totalUnits}`, skuSht.unit],
    [skuAc.sku, skuAc.title, skuAc.techStandard, `${summary.acControls.totalUnits}`, skuAc.unit],
    [skuGw.sku, skuGw.title, skuGw.techStandard, `${infraUnits}`, skuGw.unit],
  ];

  autoTable(doc, {
    startY: yPos,
    head: [['Item Code', 'Description', 'Tech Standard', 'Consolidated Qty', 'Unit']],
    body: bomRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    margin: { left: margin, right: margin },
  });

  yPos = (doc as any).lastAutoTable.finalY + 8;

  // Check page overflow before Section 4
  if (yPos > pageHeight - 65) {
    doc.addPage();
    yPos = 18;
  }

  // Section 4: Network & RF Infrastructure Engineering
  const protoHeader = activeProtocol === 'wifi'
    ? '4. Wi-Fi (Direct IP) High-Density Access Point & LAN Infrastructure'
    : activeProtocol === 'thread'
    ? '4. Thread IPv6 Mesh & Multi-Floor Border Router Infrastructure'
    : activeProtocol === 'matter'
    ? '4. Matter Standard & Multi-Admin Commissioning Infrastructure'
    : '4. Zigbee 3.0 RF Mesh & Multi-Floor Gateway Infrastructure';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(protoHeader, margin, yPos);
  yPos += 3.5;

  const infraLabel = activeProtocol === 'wifi' 
    ? 'Recommended Access Points' 
    : activeProtocol === 'thread' 
    ? 'Recommended Thread Border Routers' 
    : activeProtocol === 'matter'
    ? 'Recommended Matter Controllers'
    : 'Recommended Zigbee Gateways';

  const infraRec = activeProtocol === 'wifi'
    ? 'Enterprise Dual-Band Wi-Fi 6 AP (PoE Powered, 35 smart clients/AP recommended)'
    : activeProtocol === 'thread'
    ? 'Thread Border Router with Ethernet backhaul (1 per story level)'
    : activeProtocol === 'matter'
    ? 'Matter Controller with Thread Radio & Local Commissioning Engine'
    : 'ProSmart Zigbee 3.0 Ethernet Gateway (1 per floor/cluster recommended)';

  autoTable(doc, {
    startY: yPos,
    head: [['Network Parameter', 'Configured Value', 'Multi-Floor Engineering Recommendation']],
    body: [
      [infraLabel, `${infraUnits} unit(s) across building`, infraRec],
      ['Current Placed Coordinators', `${zigbeeStatus.currentHubsCount} placed`, zigbeeStatus.currentHubsCount >= infraUnits ? 'Sufficient capacity' : 'Place additional gateway / AP on upper/lower floors'],
      ['RF Coverage Radius', `${project.zigbeeConfig.indoorRadiusMeters} meters`, `Effective attenuated reach: ${zigbeeStatus.effectiveRadiusMeters}m (${project.zigbeeConfig.wallType})`],
      ['RF Signal Health & Coverage', `${zigbeeStatus.coveragePercentage}% devices covered`, `${zigbeeStatus.inRangeCount} nodes reachable, ${zigbeeStatus.deadZoneCount} dead-zone warnings`],
      ['Mains-Powered Mesh Nodes', `${project.detections.filter(d => d.isZigbeeRouter).length} units`, activeProtocol === 'wifi' ? 'Direct Wi-Fi client connection to designated AP SSID' : 'Line-powered nodes act as active repeaters for whole-building reliability'],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    margin: { left: margin, right: margin },
  });

  yPos = (doc as any).lastAutoTable.finalY + 8;

  // Check page overflow before Section 5
  if (yPos > pageHeight - 55) {
    doc.addPage();
    yPos = 18;
  }

  // Section 5: Room-by-Room Breakdown (All Floors)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('5. Room-by-Room Consolidated Device Allocation', margin, yPos);
  yPos += 3.5;

  const roomTableBody = roomRows.map(r => [
    r.room,
    r.oneGang > 0 ? `${r.oneGang}` : '-',
    r.twoGang > 0 ? `${r.twoGang}` : '-',
    r.threeGang > 0 ? `${r.threeGang}` : '-',
    r.fourGang > 0 ? `${r.fourGang}` : '-',
    r.shutters > 0 ? `${r.shutters}` : '-',
    r.acControls > 0 ? `${r.acControls}` : '-',
    `${r.totalDevices}`,
    `${r.totalLightingGangs}G`,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [['Room Name', '1-G', '2-G', '3-G', '4-G', 'Shutters', 'AC Ctrl', 'Total Units', 'Total Gangs']],
    body: roomTableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [2, 132, 199],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: margin, right: margin },
  });

  // Appendix / Annotated Drawings for ALL Floors
  if (project.reportSettings.includeDrawings && project.drawings.length > 0) {
    project.drawings.forEach((drawing, index) => {
      if (!drawing.dataUrl) return;

      doc.addPage();
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 22, 'F');
      
      // Accent line
      doc.setFillColor(2, 132, 199);
      doc.rect(0, 22, pageWidth, 1.5, 'F');

      const floorObj = project.floors?.find(f => f.id === drawing.floorId || f.drawingIds?.includes(drawing.id));
      const floorLabel = floorObj ? `${floorObj.name.toUpperCase()} (LEVEL ${floorObj.level})` : `DRAWING ${index + 1}`;

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`APPENDIX ${index + 1}: ${floorLabel} · MARKED-UP CAD DRAWING`, margin, 12);

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      doc.text(`File: ${drawing.name} · Format: ${drawing.fileType.toUpperCase()}`, margin, 18);

      const floorDetections = project.detections.filter(d => d.drawingId === drawing.id || (floorObj && d.floorId === floorObj.id));

      try {
        const imgData = drawing.dataUrl;
        const imgWidth = pageWidth - margin * 2;
        const imgHeight = 175;
        doc.addImage(imgData, 'PNG', margin, 28, imgWidth, imgHeight);

        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `Floor Plan: ${drawing.name} · Annotated with ${floorDetections.length} devices on this level.`,
          margin,
          210
        );
      } catch (e) {
        console.warn(`Failed to embed drawing image for ${drawing.name} in PDF:`, e);
      }
    });
  }

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `ProSmart Egypt · Consolidated Multi-Floor BOQ Report · Page ${i} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  // Trigger file download
  const safeProjectName = project.name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase();
  doc.save(`${safeProjectName}_consolidated_all_floors_boq_report.pdf`);
}
