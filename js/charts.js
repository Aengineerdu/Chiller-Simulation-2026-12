/* Live Synced Thermodynamic Charts (P-h, Duhring P-T-X, Energy Comparison) */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  function setupCanvas(canvas, W, H) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, W, H);
    return ctx;
  }

  // =========================================================================
  // 1. Reciprocating Chiller P–h Diagram (log P vs h)
  // =========================================================================
  function drawPhDiagram(canvas, data, unitSys, phase) {
    const W = 600, H = 250;
    const ctx = setupCanvas(canvas, W, H);
    const U = NS.Units;

    const pad = { l: 58, r: 22, t: 26, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    // Determine bounds from refrigerant dome + cycle states
    const dome = data.dome;
    const hVals = dome.map(d => d.hf).concat(dome.map(d => d.hg)).concat(data.states.map(s => s.h));
    const hMin = Math.floor((Math.min(...hVals) - 25) / 25) * 25;
    const hMax = Math.ceil((Math.max(...hVals) + 30) / 25) * 25;

    const pMin = Math.max(40, Math.min(dome[0].P, data.P_evap * 0.55));
    const pMax = Math.max(data.ref.Pc * 1.18, data.P_cond * 1.35);
    const logPmin = Math.log10(pMin);
    const logPmax = Math.log10(pMax);

    const xOf = (h) => pad.l + ((h - hMin) / (hMax - hMin)) * pw;
    const yOf = (P) => pad.t + (1 - (Math.log10(Math.max(pMin, P)) - logPmin) / (logPmax - logPmin)) * ph;

    // Gridlines
    ctx.strokeStyle = '#1e273d';
    ctx.lineWidth = 1;
    const pTicks = [100, 200, 500, 1000, 2000, 4000, 6000].filter(p => p >= pMin && p <= pMax);
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fb0d0';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const pt of pTicks) {
      const y = yOf(pt);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(W - pad.r, y);
      ctx.stroke();
      ctx.fillText(U.press(pt, unitSys).toFixed(0), pad.l - 6, y);
    }

    const hStep = (hMax - hMin) > 350 ? 100 : 50;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let h = Math.ceil(hMin / hStep) * hStep; h <= hMax; h += hStep) {
      const x = xOf(h);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, H - pad.b);
      ctx.stroke();
      ctx.fillText(U.enthalpy(h, unitSys).toFixed(0), x, H - pad.b + 5);
    }

    // Saturation Dome (Liquid line blue, Vapor line coral-red)
    ctx.lineWidth = 2;
    ctx.beginPath();
    dome.forEach((d, i) => i === 0 ? ctx.moveTo(xOf(d.hf), yOf(d.P)) : ctx.lineTo(xOf(d.hf), yOf(d.P)));
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();

    ctx.beginPath();
    dome.forEach((d, i) => i === 0 ? ctx.moveTo(xOf(d.hg), yOf(d.P)) : ctx.lineTo(xOf(d.hg), yOf(d.P)));
    ctx.strokeStyle = '#f87171';
    ctx.stroke();

    // Close dome peak at critical point
    const topD = dome[dome.length - 1];
    ctx.beginPath();
    ctx.moveTo(xOf(topD.hf), yOf(topD.P));
    ctx.lineTo(xOf(topD.hg), yOf(topD.P));
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    // Subtle two-phase label inside dome
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const midDome = dome[Math.floor(dome.length * 0.35)];
    ctx.fillText('2-Phase Liquid + Vapor', xOf((midDome.hf + midDome.hg) / 2), yOf(midDome.P));

    // Cycle Loop (1 -> 2 -> 3 -> 4 -> 1) in Ideal Gas Signature Yellow!
    const pts = data.states.map(s => ({ x: xOf(s.h), y: yOf(s.P), s }));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.closePath();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // State-Point Markers
    pts.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff8a3d';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      const ox = (idx === 0 || idx === 1) ? 10 : -11;
      const oy = (idx === 1 || idx === 2) ? -10 : 12;
      ctx.fillText(String(idx + 1), p.x + ox, p.y + oy);
    });

    // Orbiting Live Tracer Dot
    const segIdx = Math.floor(phase * 4) % 4;
    const segU = (phase * 4) % 1;
    const a = pts[segIdx], b = pts[(segIdx + 1) % 4];
    const tx = a.x + (b.x - a.x) * segU;
    const ty = a.y + (b.y - a.y) * segU;
    ctx.beginPath();
    ctx.arc(tx, ty, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Title & Axis Labels
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`P–h Diagram (${data.ref.name})`, pad.l, 7);

    ctx.fillStyle = '#9fb0d0';
    ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Specific Enthalpy h (${U.enthalpyUnit(unitSys)})`, pad.l + pw / 2, H - 15);

    ctx.save();
    ctx.translate(14, pad.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`log P (${U.pressUnit(unitSys)})`, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  // =========================================================================
  // 2. LiBr–Water Dühring Chart (log P vs Solution Temperature T, isosteres X)
  // =========================================================================
  function drawDuhringChart(canvas, data, unitSys, phase) {
    const W = 600, H = 250;
    const ctx = setupCanvas(canvas, W, H);
    const U = NS.Units;

    const pad = { l: 58, r: 24, t: 26, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const Tmin = 0, Tmax = 115;
    const Pmin = 0.5, Pmax = 22.0; // kPa (vacuum!)
    const logPmin = Math.log10(Pmin);
    const logPmax = Math.log10(Pmax);

    const xOf = (T) => pad.l + ((T - Tmin) / (Tmax - Tmin)) * pw;
    const yOf = (P) => pad.t + (1 - (Math.log10(Math.max(Pmin, P)) - logPmin) / (logPmax - logPmin)) * ph;

    // Gridlines
    ctx.strokeStyle = '#1e273d';
    ctx.lineWidth = 1;
    const pTicks = [0.6, 1, 2, 5, 10, 20];
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fb0d0';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const pt of pTicks) {
      const y = yOf(pt);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(W - pad.r, y);
      ctx.stroke();
      ctx.fillText(U.press(pt, unitSys).toFixed(unitSys === 'US' ? 2 : 1), pad.l - 6, y);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let T = 0; T <= 110; T += 20) {
      const x = xOf(T);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, H - pad.b);
      ctx.stroke();
      ctx.fillText(U.temp(T, unitSys).toFixed(0), x, H - pad.b + 5);
    }

    // Pure Water Saturation Line (0% LiBr)
    ctx.beginPath();
    for (let T = 2; T <= 62; T += 2) {
      const P = NS.waterPsat(T);
      if (P > Pmax) break;
      const x = xOf(T), y = yOf(P);
      T === 2 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Constant-Concentration Isosteres (45%, 50%, 55%, 60%, 65% LiBr)
    const xLevels = [0.45, 0.50, 0.55, 0.60, 0.65];
    ctx.font = '9.5px "Segoe UI", system-ui, sans-serif';
    for (const X of xLevels) {
      ctx.beginPath();
      let started = false;
      let lastX = 0, lastY = 0;
      for (let Tsat = 2; Tsat <= 56; Tsat += 2) {
        const P = NS.waterPsat(Tsat);
        const Tsol = NS.librTsol(Tsat, X);
        if (P < Pmin || P > Pmax || Tsol > Tmax) continue;
        const x = xOf(Tsol), y = yOf(P);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        lastX = x; lastY = y;
      }
      ctx.strokeStyle = 'rgba(159, 176, 208, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      if (started) {
        ctx.fillStyle = '#9fb0d0';
        ctx.textAlign = 'left';
        ctx.fillText(`${(X * 100).toFixed(0)}%`, Math.min(W - pad.r - 22, lastX + 2), Math.max(pad.t + 6, lastY - 8));
      }
    }

    // Dashed Red Crystallization Boundary!
    ctx.beginPath();
    let crystStarted = false;
    for (let Tsat = 2; Tsat <= 55; Tsat += 1.5) {
      const P = NS.waterPsat(Tsat);
      // Find Tsol where X_eq(Tsol, Tsat) == X_cryst(Tsol)
      // Approximate directly via iterating Tsol = librTsol(Tsat, librCrystX(Tsol))
      let Tsol = 55;
      for (let k = 0; k < 6; k++) Tsol = NS.librTsol(Tsat, NS.librCrystX(Tsol));
      if (P < Pmin || P > Pmax || Tsol > Tmax) continue;
      const x = xOf(Tsol), y = yOf(P);
      if (!crystStarted) { ctx.moveTo(x, y); crystStarted = true; } else ctx.lineTo(x, y);
    }
    ctx.save();
    ctx.strokeStyle = '#ff5a5a';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Crystallization Limit', W - pad.r - 4, H - pad.b - 14);

    // Live Absorption Solution Cycle Polygon (1 -> 3 -> 4 -> 5 -> 1) + Vapor links to Evap (10) & Cond (8)
    const p1 = { x: xOf(data.states[0].T), y: yOf(data.P_evap), lbl: '1(Abs)' };
    const p3 = { x: xOf(data.states[2].T), y: yOf(data.P_cond), lbl: '3' };
    const p4 = { x: xOf(data.states[3].T), y: yOf(data.P_cond), lbl: '4(Gen)' };
    const p5 = { x: xOf(data.states[4].T), y: yOf(data.P_cond), lbl: '5' };
    const p8 = { x: xOf(data.T_cond), y: yOf(data.P_cond), lbl: '8(Cond)' };
    const p10 = { x: xOf(data.T_evap), y: yOf(data.P_evap), lbl: '10(Evap)' };

    // Water vapor & condensate horizontal/vertical links (cyan dashed)
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(p4.x, p4.y); ctx.lineTo(p8.x, p8.y);
    ctx.lineTo(p10.x, p10.y); ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.restore();

    // Solution cycle (bright yellow)
    const solPts = [p1, p3, p4, p5];
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.closePath();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Plot state markers
    [p1, p4, p5, p8, p10].forEach(pt => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = (pt === p8 || pt === p10) ? '#38bdf8' : '#ff8a3d';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pt.lbl, pt.x, pt.y - 12);
    });

    // Orbiting Live Tracer Dot along solution cycle
    const segIdx = Math.floor(phase * 4) % 4;
    const segU = (phase * 4) % 1;
    const a = solPts[segIdx], b = solPts[(segIdx + 1) % 4];
    ctx.beginPath();
    ctx.arc(a.x + (b.x - a.x) * segU, a.y + (b.y - a.y) * segU, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Title & Axis Labels
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Dühring Chart (LiBr–H₂O P–T–X Equilibrium)', pad.l, 7);

    ctx.fillStyle = '#9fb0d0';
    ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Solution / Water Temperature (${U.tempUnit(unitSys)})`, pad.l + pw / 2, H - 15);

    ctx.save();
    ctx.translate(14, pad.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`log P (${U.pressUnit(unitSys)})`, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  // =========================================================================
  // 3. Side-by-Side Energy Balance Comparison Chart
  // =========================================================================
  function drawEnergyComparisonChart(canvas, recip, absorp, unitSys) {
    const W = 600, H = 195;
    const ctx = setupCanvas(canvas, W, H);
    const U = NS.Units;

    const pad = { l: 138, r: 70, t: 28, b: 22 };
    const pw = W - pad.l - pad.r;

    const rows = [
      { label: 'Cooling Delivered', rVal: recip.Q_load, aVal: absorp.Q_load },
      { label: 'Drive Input (W / Q_g)', rVal: recip.W_comp, aVal: absorp.Q_gen + absorp.W_pump },
      { label: 'Total Heat Rejected', rVal: recip.Q_cond, aVal: absorp.Q_rej_total }
    ];

    const maxKW = Math.max(10, ...rows.flatMap(r => [r.rVal, r.aVal])) * 1.12;

    // Title & Legend
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Energy Balance Comparison (${U.powerUnit(unitSys)})`, 14, 16);

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(W - 240, 7, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Reciprocating', W - 226, 16);

    ctx.fillStyle = '#ff8a3d';
    ctx.fillRect(W - 135, 7, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('LiBr–H₂O', W - 121, 16);

    const rowH = (H - pad.t - pad.b) / rows.length;
    rows.forEach((row, idx) => {
      const y0 = pad.t + idx * rowH;
      // Label
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.label, pad.l - 10, y0 + rowH / 2);

      // Recip bar (top half)
      const rw = (row.rVal / maxKW) * pw;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(pad.l, y0 + 7, Math.max(2, rw), 13);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(U.fmtQ(row.rVal, unitSys, 1), pad.l + rw + 6, y0 + 14);

      // Absorp bar (bottom half)
      const aw = (row.aVal / maxKW) * pw;
      ctx.fillStyle = '#ff8a3d';
      ctx.fillRect(pad.l, y0 + 24, Math.max(2, aw), 13);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(U.fmtQ(row.aVal, unitSys, 1), pad.l + aw + 6, y0 + 31);
    });

    ctx.restore();
  }

  NS.drawPhDiagram = drawPhDiagram;
  NS.drawDuhringChart = drawDuhringChart;
  NS.drawEnergyComparisonChart = drawEnergyComparisonChart;
})(window);
