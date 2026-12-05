/* Physical Reality: True-to-Scale Elevation & Interactive Engineering Cutaways */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  function setupHiDPI(canvas, W, H) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    return ctx;
  }

  function drawDimArrow(ctx, x1, y1, x2, y2, label, color) {
    ctx.save();
    ctx.strokeStyle = color || '#9fb0d0';
    ctx.fillStyle = color || '#e2e8f0';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const ang = Math.atan2(y2 - y1, x2 - x1);
    const head = 6;
    // Start arrow
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + head * Math.cos(ang - 0.45), y1 + head * Math.sin(ang - 0.45));
    ctx.lineTo(x1 + head * Math.cos(ang + 0.45), y1 + head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    // End arrow
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();

    if (label) {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(mx - tw / 2 - 4, my - 8, tw + 8, 16);
      ctx.fillStyle = color || '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mx, my);
    }
    ctx.restore();
  }

  function drawScaleBar(ctx, x, y, pxPerMeter, unitSys) {
    ctx.save();
    const meters = 1.0;
    const w = pxPerMeter * meters;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w / 2, 5);
    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(x + w / 2, y, w / 2, 5);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 5);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('0', x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillText(unitSys === 'US' ? '3.28 ft (1.0 m)' : '1.0 m', x + w, y - 5);
    ctx.restore();
  }

  function drawCalloutDot(ctx, x, y, num, selected) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, selected ? 12 : 10, 0, Math.PI * 2);
    ctx.fillStyle = selected ? '#ff8a3d' : '#1b2030';
    ctx.fill();
    ctx.lineWidth = selected ? 2.4 : 1.8;
    ctx.strokeStyle = selected ? '#ffffff' : '#ff8a3d';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), x, y + 0.5);
    ctx.restore();
  }

  // =========================================================================
  // 1. TRUE-TO-SCALE SIDE-BY-SIDE PHYSICAL ELEVATION (at ~350 kW / 100 RT)
  // =========================================================================
  function drawScaleComparison(canvas, unitSys) {
    const W = 1120, H = 310;
    const ctx = setupHiDPI(canvas, W, H);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, W, H);

    const floorY = 258;
    const pxPerM = 74; // 1 meter = 74 px (both chillers & human drawn at identical scale!)

    // Subtle 0.5 m engineering grid
    ctx.strokeStyle = '#182032';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < W - 20; gx += pxPerM / 2) {
      ctx.beginPath(); ctx.moveTo(gx, 24); ctx.lineTo(gx, floorY); ctx.stroke();
    }
    for (let gy = floorY; gy > 24; gy -= pxPerM / 2) {
      ctx.beginPath(); ctx.moveTo(40, gy); ctx.lineTo(W - 20, gy); ctx.stroke();
    }

    // Floor datum line
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, floorY);
    ctx.lineTo(W - 30, floorY);
    ctx.stroke();

    const fmtLen = (m) => unitSys === 'US' ? `${(m * 3.28084).toFixed(1)} ft` : `${m.toFixed(2)} m`;
    const fmtWt = (t) => unitSys === 'US' ? `${Math.round(t * 2204.6).toLocaleString()} lb` : `${t.toFixed(1)} t`;

    // ---- A. Reciprocating Chiller (~350 kW / 100 RT): 2.90 m L × 1.10 m W × 1.80 m H ----
    const rL = 2.90 * pxPerM;
    const rH = 1.80 * pxPerM;
    const rX = 95;
    const rY = floorY - rH;

    // Steel skid base
    ctx.fillStyle = '#334155';
    ctx.fillRect(rX, floorY - 12, rL, 12);
    // Evaporator & Condenser stacked horizontal barrels
    ctx.fillStyle = '#1e3a5f';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(rX + 12, floorY - 58, rL - 52, 42);
    ctx.strokeRect(rX + 12, floorY - 58, rL - 52, 42);
    ctx.fillStyle = '#28344c';
    ctx.strokeStyle = '#94a3b8';
    ctx.fillRect(rX + 12, floorY - 102, rL - 52, 40);
    ctx.strokeRect(rX + 12, floorY - 102, rL - 52, 40);

    // Dual Semi-Hermetic Reciprocating Compressors on top
    for (let i = 0; i < 2; i++) {
      const cx = rX + 26 + i * 74;
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx, rY + 6, 56, 42);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(cx, rY + 6, 56, 42);
      // Cylinder heads
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx + 8, rY, 16, 8);
      ctx.fillRect(cx + 32, rY, 16, 8);
    }
    // Control panel cabinet on right end
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#38bdf8';
    ctx.fillRect(rX + rL - 36, rY + 18, 34, rH - 30);
    ctx.strokeRect(rX + rL - 36, rY + 18, 34, rH - 30);

    // Dimensions for Reciprocating
    drawDimArrow(ctx, rX, floorY + 22, rX + rL, floorY + 22, `L ≈ ${fmtLen(2.90)}`, '#38bdf8');
    drawDimArrow(ctx, rX - 24, floorY, rX - 24, rY, `H ≈ ${fmtLen(1.80)}`, '#38bdf8');
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Reciprocating Chiller (~350 kW / 100 RT)', rX + rL / 2, 42);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Depth W ≈ ${fmtLen(1.10)} · Operating Weight ≈ ${fmtWt(2.6)}`, rX + rL / 2, 60);

    // ---- B. Human Technician Silhouette (1.75 m / 5'9") in Center ----
    const hH = 1.75 * pxPerM;
    const hX = 485;
    const hTop = floorY - hH;
    ctx.save();
    ctx.fillStyle = '#e2e8f0';
    // Head
    ctx.beginPath();
    ctx.arc(hX, hTop + 11, 10, 0, Math.PI * 2);
    ctx.fill();
    // Hard hat (orange safety helmet!)
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.arc(hX, hTop + 8, 10.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(hX - 13, hTop + 7, 26, 3);
    // Torso
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(hX - 13, hTop + 23, 26, 46);
    // Arms
    ctx.fillRect(hX - 20, hTop + 25, 6, 40);
    ctx.fillRect(hX + 14, hTop + 25, 6, 40);
    // Legs
    ctx.fillRect(hX - 11, hTop + 69, 9, hH - 69);
    ctx.fillRect(hX + 2, hTop + 69, 9, hH - 69);
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Technician', hX, hTop - 18);
    ctx.fillStyle = '#ff9a5c';
    ctx.fillText(unitSys === 'US' ? '5\'9" (1.75 m)' : '1.75 m (5\'9")', hX, hTop - 5);

    // ---- C. LiBr–Water Absorption Chiller (~350 kW / 100 RT): 3.60 m L × 1.60 m W × 2.35 m H ----
    const aL = 3.60 * pxPerM;
    const aH = 2.35 * pxPerM;
    const aX = 635;
    const aY = floorY - aH;

    // Steel structural legs
    ctx.fillStyle = '#334155';
    ctx.fillRect(aX + 18, floorY - 36, 18, 36);
    ctx.fillRect(aX + aL - 36, floorY - 36, 18, 36);
    // Canned-motor pumps under shell
    ctx.fillStyle = '#4be08a';
    ctx.fillRect(aX + 85, floorY - 24, 34, 20);
    ctx.fillRect(aX + 145, floorY - 24, 34, 20);

    // Lower Deep-Vacuum Cylindrical Shell (Evap + Absorber)
    ctx.fillStyle = '#253147';
    ctx.strokeStyle = '#ff8a3d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(aX + 10, floorY - 118, aL - 20, 82, 22);
    ctx.fill();
    ctx.stroke();

    // Upper High-Pressure Vacuum Cylindrical Shell (Gen + Cond)
    ctx.fillStyle = '#352622';
    ctx.strokeStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.roundRect(aX + 18, aY + 6, aL - 36, 76, 20);
    ctx.fill();
    ctx.stroke();

    // External vertical vapor/solution risers & control box
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(aX + 56, aY + 82, 12, 58);
    ctx.fillRect(aX + aL - 68, aY + 82, 12, 58);
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#ff8a3d';
    ctx.fillRect(aX + aL - 24, floorY - 110, 26, 76);
    ctx.strokeRect(aX + aL - 24, floorY - 110, 26, 76);

    // Dimensions for Absorption
    drawDimArrow(ctx, aX, floorY + 22, aX + aL, floorY + 22, `L ≈ ${fmtLen(3.60)}`, '#ff8a3d');
    drawDimArrow(ctx, aX + aL + 26, floorY, aX + aL + 26, aY, `H ≈ ${fmtLen(2.35)}`, '#ff8a3d');
    ctx.fillStyle = '#ff8a3d';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LiBr–Water Absorption Chiller (~350 kW / 100 RT)', aX + aL / 2, 42);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Depth W ≈ ${fmtLen(1.60)} · Operating Weight ≈ ${fmtWt(6.8)} (~2.6× heavier)`, aX + aL / 2, 60);

    // Scale bar bottom-left
    drawScaleBar(ctx, 440, floorY + 24, pxPerM, unitSys);

    ctx.restore();
  }

  // =========================================================================
  // 2. RECIPROCATING CHILLER INTERACTIVE ENGINEERING CUTAWAY
  // =========================================================================
  const RECIP_PARTS = [
    {
      id: 1, x: 185, y: 122,
      name: 'Semi-Hermetic Reciprocating Compressor (V-Block)',
      simState: 'States 1 → 2',
      material: 'Cast-iron crankcase, aluminum pistons, forged steel crankshaft, spring-steel reed valves',
      desc: 'Draws cool low-pressure refrigerant vapor across the electric motor windings (cooling the motor), then compresses it via reciprocating pistons driven by an eccentric crankshaft to high condensing pressure.'
    },
    {
      id: 2, x: 356, y: 88,
      name: 'Discharge Line & Oil Separator',
      simState: 'State 2',
      material: 'Welded steel pressure vessel with stainless coalescing mesh',
      desc: 'Hot superheated discharge vapor (~55–85 °C) passes through an oil separator that captures entrained POE compressor oil and returns it to the crankcase sump.'
    },
    {
      id: 3, x: 495, y: 155,
      name: 'Shell-and-Tube Condenser (Cutaway)',
      simState: 'States 2 → 3',
      material: 'Carbon-steel shell, externally finned copper tubes, removable cast-iron waterboxes',
      desc: 'Hot refrigerant vapor condenses on the outside of copper tubes carrying cooling-tower water (29–35 °C). Subcooled liquid collects in the bottom of the shell.'
    },
    {
      id: 4, x: 545, y: 266,
      name: 'Liquid Line Filter-Drier & Sight Glass',
      simState: 'State 3',
      material: 'Desiccant core (molecular sieve), brass sight glass with moisture indicator',
      desc: 'Removes trace moisture and particulates from high-pressure subcooled liquid refrigerant before it reaches the precision expansion orifice.'
    },
    {
      id: 5, x: 472, y: 294,
      name: 'Thermostatic Expansion Valve (TXV)',
      simState: 'States 3 → 4',
      material: 'Brass/stainless valve body, diaphragm actuator, remote suction sensing bulb',
      desc: 'Throttles high-pressure liquid isenthalpically down to evaporator pressure, flashing ~20% into vapor while modulating flow to maintain constant suction superheat.'
    },
    {
      id: 6, x: 298, y: 342,
      name: 'Shell-and-Tube Evaporator (Insulated Cutaway)',
      simState: 'States 4 → 1',
      material: 'Closed-cell foam insulated steel shell, copper tubes, segmental flow baffles',
      desc: 'Cold two-phase refrigerant (~5.5 °C) boils inside or around copper tubes, chilling the building chilled-water loop from ~13 °C down to ~7.5 °C.'
    },
    {
      id: 7, x: 86, y: 292,
      name: 'Control Panel, VFD & Safety Cutouts',
      simState: 'System Protection',
      material: 'NEMA steel enclosure, PLC controller, high/low pressure switches',
      desc: 'Monitors chilled-water supply temperature, stages compressor cylinders (unloaders) for part-load efficiency, and trips on high discharge pressure or freeze risk.'
    }
  ];

  function drawRecipCutaway(canvas, selectedId, unitSys) {
    const W = 680, H = 430;
    const ctx = setupHiDPI(canvas, W, H);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, W, H);

    // Steel Base Skid
    ctx.fillStyle = '#263042';
    ctx.fillRect(42, 392, 596, 14);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(42, 392, 596, 14);

    // 7. Control Panel (left)
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.fillRect(52, 212, 68, 178);
    ctx.strokeRect(52, 212, 68, 178);
    // HMI screen
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(62, 228, 48, 28);
    ctx.fillStyle = '#0b0d12';
    ctx.font = 'bold 8.5px Consolas, monospace';
    ctx.fillText('7.5°C', 69, 245);
    ctx.fillStyle = '#4be08a';
    ctx.beginPath(); ctx.arc(72, 272, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath(); ctx.arc(92, 272, 4, 0, Math.PI * 2); ctx.fill();

    // 1. Semi-Hermetic Reciprocating Compressor Cutaway (top-left)
    ctx.save();
    // Motor housing (left half)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.fillRect(102, 108, 72, 74);
    ctx.strokeRect(102, 108, 72, 74);
    // Copper motor stator windings (orange-copper bands)
    ctx.fillStyle = '#b45309';
    ctx.fillRect(112, 114, 52, 14);
    ctx.fillRect(112, 162, 52, 14);
    // Rotor & shaft
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(116, 134, 44, 22);
    ctx.fillRect(160, 141, 68, 8);

    // Crankcase & V-block cylinders (right half)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(174, 108, 106, 74);
    ctx.strokeRect(174, 108, 106, 74);
    // Two angled V-cylinders cut open
    [-0.36, 0.36].forEach((ang, idx) => {
      ctx.save();
      ctx.translate(226, 140);
      ctx.rotate(ang);
      // Cylinder bore walls
      ctx.fillStyle = '#475569';
      ctx.fillRect(-18, -74, 36, 56);
      ctx.fillStyle = idx === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(255,138,61,0.32)';
      ctx.fillRect(-13, -68, 26, 48);
      // Piston & rings
      const py = idx === 0 ? -42 : -56;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-12, py, 24, 15);
      // Connecting rod
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, py + 14); ctx.lineTo(0, 0); ctx.stroke();
      // Valve plate & head
      ctx.fillStyle = '#c8a95b';
      ctx.fillRect(-19, -76, 38, 6);
      ctx.restore();
    });
    // Oil sump at bottom of crankcase
    ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.fillRect(176, 166, 102, 14);
    ctx.restore();

    // 2. Discharge Pipe + Oil Separator
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(256, 78);
    ctx.lineTo(356, 78);
    ctx.lineTo(356, 126);
    ctx.lineTo(395, 126);
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(338, 64, 36, 56, 12);
    ctx.fill(); ctx.stroke();

    // 3. Shell-and-Tube Condenser Cutaway (top-right)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(392, 116, 234, 96, 14);
    ctx.fill(); ctx.stroke();
    // Waterboxes on left/right ends
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(392, 124, 18, 80);
    ctx.fillRect(608, 124, 18, 80);
    // Copper finned condenser tube bundle
    for (let row = 0; row < 5; row++) {
      const ty = 132 + row * 15;
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(410, ty); ctx.lineTo(608, ty); ctx.stroke();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(410, ty - 1); ctx.lineTo(608, ty - 1); ctx.stroke();
    }
    // Condensed subcooled liquid pool at bottom
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.fillRect(410, 192, 198, 18);

    // 4 & 5. Liquid Line -> Filter-Drier -> TXV -> Evaporator
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(545, 212);
    ctx.lineTo(545, 294);
    ctx.lineTo(435, 294);
    ctx.stroke();
    // Filter-Drier canister
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.fillRect(533, 246, 24, 34);
    ctx.strokeRect(533, 246, 24, 34);
    // TXV bowtie
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(458, 282); ctx.lineTo(486, 282);
    ctx.lineTo(458, 306); ctx.lineTo(486, 306);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Cold 2-phase feed into Evaporator
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(458, 294);
    ctx.lineTo(434, 294);
    ctx.lineTo(434, 322);
    ctx.stroke();

    // 6. Shell-and-Tube Evaporator Cutaway (bottom-center, foam insulated!)
    // Outer black elastomeric insulation jacket
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(148, 290, 296, 98, 16);
    ctx.fill(); ctx.stroke();
    // Cold blue liquid/vapor boiling interior
    ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
    ctx.fillRect(168, 298, 256, 82);
    // Waterboxes
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(150, 298, 18, 82);
    ctx.fillRect(424, 298, 18, 82);
    // Copper chilled-water tube bundle + vertical baffles
    for (let row = 0; row < 5; row++) {
      const ty = 310 + row * 14;
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(168, ty); ctx.lineTo(424, ty); ctx.stroke();
    }
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    [225, 295, 365].forEach((bx, i) => {
      ctx.beginPath();
      ctx.moveTo(bx, i % 2 === 0 ? 298 : 316);
      ctx.lineTo(bx, i % 2 === 0 ? 364 : 380);
      ctx.stroke();
    });

    // Suction return pipe (Evap -> Compressor motor cooling)
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(192, 290);
    ctx.lineTo(192, 218);
    ctx.lineTo(138, 218);
    ctx.lineTo(138, 182);
    ctx.stroke();

    // Labels & Scale Bar
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Cutaway Section — Water-Cooled Reciprocating Chiller (~350 kW / 100 RT)', 16, 22);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Click any numbered component below to inspect physical construction & materials', 16, 38);
    drawScaleBar(ctx, 515, 376, 130, unitSys);

    // Draw numbered hotspots
    for (const p of RECIP_PARTS) {
      drawCalloutDot(ctx, p.x, p.y, p.id, p.id === selectedId);
    }

    ctx.restore();
  }

  // =========================================================================
  // 3. LIBR–WATER ABSORPTION CHILLER INTERACTIVE ENGINEERING CUTAWAY
  // =========================================================================
  const ABSORP_PARTS = [
    {
      id: 1, x: 185, y: 120,
      name: 'Generator Tube Bundle (Upper High-P Shell)',
      simState: 'States 3 → 4 & 7',
      material: 'Copper-Nickel (90/10 Cu-Ni) or Titanium tubes in welded carbon-steel vacuum shell',
      desc: 'Hot water (~95–105 °C) or low-pressure steam flows inside the tubes, boiling pure water vapor out of the submerged dilute LiBr solution pool.'
    },
    {
      id: 2, x: 330, y: 108,
      name: 'Mist Eliminators (Demister Baffles)',
      simState: 'State 7',
      material: 'Stainless steel chevron / mesh baffle plates',
      desc: 'Traps entrained liquid LiBr salt droplets so only pure water vapor crosses into the condenser—preventing salt contamination of the refrigerant.'
    },
    {
      id: 3, x: 478, y: 120,
      name: 'Condenser Tube Bundle (Upper High-P Shell)',
      simState: 'States 7 → 8',
      material: 'Externally enhanced Cu-Ni or copper tubes (~6–8 kPa vacuum)',
      desc: 'Cooling-tower water flows inside the tubes, condensing the pure water vapor from the generator into liquid water condensate that drains to the evaporator.'
    },
    {
      id: 4, x: 478, y: 274,
      name: 'Evaporator Spray Header & Chilled-Water Bundle',
      simState: 'States 9 → 10',
      material: 'Copper chilled-water tubes, stainless spray nozzles, deep vacuum (~0.9 kPa)',
      desc: 'Pure water is sprayed evenly over copper tubes carrying building chilled water. Under ~0.9 kPa deep vacuum, water boils at ~5 °C, chilling the loop.'
    },
    {
      id: 5, x: 185, y: 274,
      name: 'Absorber Spray Header & Cooling-Water Bundle',
      simState: 'States 6 & 10 → 1',
      material: 'Cu-Ni cooling tubes, corrosion-inhibited LiBr spray tree',
      desc: 'Concentrated strong LiBr solution sprays over cooling-water tubes, chemically absorbing water vapor from the evaporator while rejecting the heat of absorption.'
    },
    {
      id: 6, x: 245, y: 378,
      name: 'Solution Heat Exchanger (SHX)',
      simState: 'States 2→3 & 4→5',
      material: 'Stainless steel brazed/welded plate or shell-and-tube counterflow exchanger',
      desc: 'Preheats cool dilute solution heading to the generator using hot strong solution returning to the absorber—dramatically improving thermal COP.'
    },
    {
      id: 7, x: 112, y: 378,
      name: 'Hermetic Canned-Motor Solution & Refrigerant Pumps',
      simState: 'States 1 → 2',
      material: 'Seal-less canned-motor centrifugal pumps (<0.2 kW total)',
      desc: 'Because the entire chiller operates under deep vacuum, conventional shaft seals would leak air inward. Hermetic canned-motor pumps circulate solution and water with zero leakage.'
    },
    {
      id: 8, x: 595, y: 200,
      name: 'Automatic Vacuum Purge System & Rupture Disc',
      simState: 'Vacuum Integrity',
      material: 'Palladium cell / vacuum pump + safety rupture disc',
      desc: 'Continuously removes trace non-condensable gases (air infiltration or minor H₂ from steel corrosion) to maintain ~0.9 kPa vacuum and prevent capacity loss.'
    }
  ];

  function drawAbsorpCutaway(canvas, selectedId, unitSys) {
    const W = 680, H = 430;
    const ctx = setupHiDPI(canvas, W, H);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, W, H);

    // Structural Support Frame
    ctx.fillStyle = '#263042';
    ctx.fillRect(58, 394, 530, 12);
    ctx.fillRect(72, 344, 16, 50);
    ctx.fillRect(558, 344, 16, 50);

    // ---- UPPER CYLINDRICAL VACUUM SHELL (Generator + Condenser) ----
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#c8a95b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(68, 56, 510, 122, 26);
    ctx.fill(); ctx.stroke();

    // Generator warm amber solution bath (left)
    ctx.fillStyle = 'rgba(217, 119, 6, 0.34)';
    ctx.fillRect(86, 102, 210, 72);
    // Generator tube bundle
    for (let r = 0; r < 4; r++) {
      const y = 114 + r * 14;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(92, y); ctx.lineTo(286, y); ctx.stroke();
    }

    // 2. Mist Eliminators (center divider baffles)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 4; k++) {
      const bx = 316 + k * 9;
      ctx.beginPath();
      ctx.moveTo(bx, 64);
      ctx.lineTo(bx + 5, 92);
      ctx.lineTo(bx, 120);
      ctx.lineTo(bx + 5, 148);
      ctx.stroke();
    }
    ctx.fillStyle = '#475569';
    ctx.fillRect(306, 150, 44, 24); // lower baffle weir

    // 3. Condenser cooling-water tube bundle (right)
    ctx.fillStyle = 'rgba(45, 212, 191, 0.16)';
    ctx.fillRect(366, 78, 194, 92);
    for (let r = 0; r < 4; r++) {
      const y = 92 + r * 16;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(374, y); ctx.lineTo(552, y); ctx.stroke();
    }
    // Condensate drip tray
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(372, 166); ctx.lineTo(554, 166); ctx.stroke();

    // ---- LOWER DEEP-VACUUM SHELL (Absorber + Evaporator) ----
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(68, 212, 510, 134, 26);
    ctx.fill(); ctx.stroke();

    // 5. Absorber spray header + cooling-water tubes (left)
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.fillRect(86, 232, 210, 108);
    // Spray nozzles
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(100, 234); ctx.lineTo(280, 234); ctx.stroke();
    for (let sx = 115; sx <= 265; sx += 30) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, 236); ctx.lineTo(sx - 8, 254); ctx.moveTo(sx, 236); ctx.lineTo(sx + 8, 254); ctx.stroke();
    }
    for (let r = 0; r < 4; r++) {
      const y = 260 + r * 16;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(94, y); ctx.lineTo(284, y); ctx.stroke();
    }

    // Center vapor-pass eliminator screen between Evap & Abs
    ctx.strokeStyle = '#64748b';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(324, 224); ctx.lineTo(324, 336); ctx.stroke();
    ctx.setLineDash([]);

    // 4. Evaporator spray header + chilled-water tubes (right)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fillRect(360, 232, 200, 108);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(374, 234); ctx.lineTo(548, 234); ctx.stroke();
    for (let sx = 388; sx <= 534; sx += 29) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, 236); ctx.lineTo(sx - 7, 254); ctx.moveTo(sx, 236); ctx.lineTo(sx + 7, 254); ctx.stroke();
    }
    for (let r = 0; r < 4; r++) {
      const y = 260 + r * 16;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(368, y); ctx.lineTo(552, y); ctx.stroke();
    }

    // ---- UNDER-SHELL PUMPS & SHX + INTERCONNECTING PIPES ----
    // Water drain U-tube (Condenser -> Evaporator)
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(465, 178); ctx.lineTo(465, 212);
    ctx.stroke();

    // 7. Canned-Motor Solution Pump
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#4be08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(112, 378, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 6. Solution Heat Exchanger (SHX)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#ff8a3d';
    ctx.lineWidth = 2;
    ctx.fillRect(190, 358, 114, 34);
    ctx.strokeRect(190, 358, 114, 34);
    // Plate corrugations
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    for (let px = 200; px < 298; px += 10) {
      ctx.beginPath(); ctx.moveTo(px, 362); ctx.lineTo(px, 388); ctx.stroke();
    }

    // Solution piping
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(112, 346); ctx.lineTo(112, 362);
    ctx.moveTo(128, 378); ctx.lineTo(190, 378);
    ctx.moveTo(304, 368); ctx.lineTo(340, 368); ctx.lineTo(340, 178);
    ctx.stroke();

    // 8. Automatic Vacuum Purge Unit (far right)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2;
    ctx.fillRect(584, 168, 44, 64);
    ctx.strokeRect(584, 168, 44, 64);
    ctx.strokeStyle = '#a78bfa';
    ctx.beginPath(); ctx.moveTo(578, 224); ctx.lineTo(584, 224); ctx.stroke();

    // Title & Scale Bar
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Cutaway Section — Single-Effect LiBr–Water Absorption Chiller (~350 kW / 100 RT)', 16, 22);
    ctx.fillStyle = '#9fb0d0';
    ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Click any numbered component below to inspect physical construction & materials', 16, 38);
    drawScaleBar(ctx, 415, 378, 120, unitSys);

    // Draw numbered hotspots
    for (const p of ABSORP_PARTS) {
      drawCalloutDot(ctx, p.x, p.y, p.id, p.id === selectedId);
    }

    ctx.restore();
  }

  // Interactive controller for the Hardware & Cutaways tab
  const HardwareUI = {
    selRecip: 1,
    selAbsorp: 1,

    init(getUnitSys) {
      this.getUnitSys = getUnitSys;
      const cvR = document.getElementById('cvCutRecip');
      const cvA = document.getElementById('cvCutAbsorp');
      if (!cvR || !cvA) return;

      this._buildPills('pillsRecip', RECIP_PARTS, (id) => { this.selRecip = id; this.render(); });
      this._buildPills('pillsAbsorp', ABSORP_PARTS, (id) => { this.selAbsorp = id; this.render(); });

      this._bindCanvasClick(cvR, 680, 430, RECIP_PARTS, (id) => { this.selRecip = id; this.render(); });
      this._bindCanvasClick(cvA, 680, 430, ABSORP_PARTS, (id) => { this.selAbsorp = id; this.render(); });

      this.render();
    },

    _buildPills(containerId, parts, onPick) {
      const box = document.getElementById(containerId);
      if (!box) return;
      box.innerHTML = parts.map(p =>
        `<button type="button" class="part-pill" data-id="${p.id}"><strong>${p.id}</strong> ${p.name.split('(')[0].trim()}</button>`
      ).join('');
      box.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => onPick(parseInt(btn.dataset.id, 10)));
      });
    },

    _bindCanvasClick(canvas, W, H, parts, onPick) {
      canvas.style.cursor = 'pointer';
      canvas.addEventListener('click', (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (W / rect.width);
        const y = (e.clientY - rect.top) * (H / rect.height);
        let best = null, bestD = 32;
        for (const p of parts) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestD) { bestD = d; best = p.id; }
        }
        if (best !== null) onPick(best);
      });
    },

    _updateInspector(boxId, pillsId, parts, selectedId) {
      const p = parts.find(item => item.id === selectedId) || parts[0];
      const box = document.getElementById(boxId);
      if (box) {
        box.innerHTML =
          `<div class="insp-head"><strong>#${p.id} ${p.name}</strong> <span class="badge">${p.simState}</span></div>` +
          `<p style="margin:6px 0 4px; font-size:13.5px;">${p.desc}</p>` +
          `<p class="muted" style="margin:0; font-size:12.5px;"><strong>Typical construction:</strong> ${p.material}</p>`;
      }
      const pills = document.getElementById(pillsId);
      if (pills) {
        pills.querySelectorAll('button').forEach(btn => {
          btn.classList.toggle('active', parseInt(btn.dataset.id, 10) === selectedId);
        });
      }
    },

    render() {
      const sys = this.getUnitSys ? this.getUnitSys() : 'SI';
      const cvScale = document.getElementById('cvScaleCompare');
      const cvR = document.getElementById('cvCutRecip');
      const cvA = document.getElementById('cvCutAbsorp');
      if (cvScale) drawScaleComparison(cvScale, sys);
      if (cvR) drawRecipCutaway(cvR, this.selRecip, sys);
      if (cvA) drawAbsorpCutaway(cvA, this.selAbsorp, sys);
      this._updateInspector('inspRecip', 'pillsRecip', RECIP_PARTS, this.selRecip);
      this._updateInspector('inspAbsorp', 'pillsAbsorp', ABSORP_PARTS, this.selAbsorp);
    }
  };

  NS.HardwareUI = HardwareUI;
})(window);
