/* Animated Canvas 2D Renderer — Reciprocating Vapor-Compression Chiller */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  function drawHatchedWall(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#c8a95b';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#5c4b22';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = 6;
    for (let d = -h; d < w + h; d += step) {
      ctx.moveTo(x + Math.max(0, d), y + Math.max(0, -d));
      ctx.lineTo(x + Math.min(w, d + h), y + Math.min(h, h - Math.max(0, (d + h) - w)));
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPointer(ctx, x, y, label, alignRight) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (alignRight) {
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y - 4);
      ctx.lineTo(x - 6, y + 4);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + 6, y - 4);
      ctx.lineTo(x + 6, y + 4);
    }
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, alignRight ? x - 8 : x + 8, y);
    }
    ctx.restore();
  }

  function drawStateBadge(ctx, x, y, num, active) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#ff8a3d' : '#1b2030';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = active ? '#ffffff' : '#9fb0d0';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), x, y + 0.5);
    ctx.restore();
  }

  function drawHighlightBox(ctx, x, y, w, h, pulse) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 138, 61, ${0.65 + 0.35 * Math.sin(pulse * 4)})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
    ctx.restore();
  }

  class RecipCanvasRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.W = 620;
      this.H = 490;
      this.crankAngle = 0;
      this.flowPhase = 0;
      this.particles = this._initParticles();
    }

    _initParticles() {
      const list = [];
      // 4 pipe segments + compressor chamber molecules
      for (let i = 0; i < 48; i++) {
        list.push({
          seg: i % 4, // 0: suction, 1: discharge, 2: liquid, 3: 2-phase
          u: (i / 48) + Math.random() * 0.15,
          jitter: (Math.random() - 0.5) * 6
        });
      }
      // Compressor internal cylinder molecules (36 white dots like Ideal Gas Sim!)
      this.cylMols = [];
      for (let i = 0; i < 36; i++) {
        this.cylMols.push({
          rx: 0.08 + Math.random() * 0.84,
          ry: 0.08 + Math.random() * 0.84,
          vx: (Math.random() - 0.5) * 1.4,
          vy: (Math.random() - 0.5) * 1.4
        });
      }
      return list;
    }

    step(dt, speed, playing) {
      if (!playing) return;
      const effDt = dt * speed;
      this.crankAngle = (this.crankAngle + effDt * 3.4) % (Math.PI * 2);
      this.flowPhase = (this.flowPhase + effDt * 0.42) % 1;

      for (const p of this.particles) {
        const segSpeed = p.seg === 1 ? 0.55 : (p.seg === 2 ? 0.28 : 0.42);
        p.u = (p.u + effDt * segSpeed) % 1;
      }
      for (const m of this.cylMols) {
        m.rx += m.vx * effDt * 0.9;
        m.ry += m.vy * effDt * 0.9;
        if (m.rx < 0.06 || m.rx > 0.94) { m.vx *= -1; m.rx = Math.max(0.06, Math.min(0.94, m.rx)); }
        if (m.ry < 0.06 || m.ry > 0.94) { m.vy *= -1; m.ry = Math.max(0.06, Math.min(0.94, m.ry)); }
      }
    }

    render(data, opts) {
      const { unitSys, visualMode, highlightStage, time } = opts;
      const U = NS.Units;
      const ctx = this.ctx;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (this.canvas.width !== this.W * dpr || this.canvas.height !== this.H * dpr) {
        this.canvas.width = this.W * dpr;
        this.canvas.height = this.H * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background (#0b0d12)
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, this.W, this.H);

      const s1 = data.states[0];
      const s2 = data.states[1];
      const s3 = data.states[2];
      const s4 = data.states[3];
      const wl = data.waterLoops;

      // Component geometry (left 510px for schematic, right 110px for T & P colorbars)
      const comp = { x: 42, y: 58, w: 122, h: 175 };      // Reciprocating Compressor
      const cond = { x: 264, y: 48, w: 215, h: 120 };     // Condenser
      const txv  = { x: 372, y: 242, r: 22 };             // Expansion Valve
      const evap = { x: 230, y: 318, w: 248, h: 122 };    // Evaporator

      // ---- 1. Draw Connecting Refrigerant Pipes ----
      this._drawPipes(ctx, comp, cond, txv, evap, data, visualMode);

      // ---- 2. Draw External Water Loops (Subtle, Clean, Chilled & Condenser Water) ----
      this._drawExternalLoops(ctx, cond, evap, wl, unitSys);

      // ---- 3. Draw Reciprocating Compressor (Ideal Gas Cylinder Style!) ----
      this._drawCompressor(ctx, comp, s1, s2, data, visualMode, unitSys);

      // ---- 4. Draw Condenser Vessel ----
      this._drawVessel(ctx, cond, 'CONDENSER', 'Heat Rejection (High P)', s2.T, s3.T,
        `${U.fmtQ(data.Q_cond, unitSys, 1)} rejected`, '#38bdf8', true, visualMode, data, unitSys);

      // ---- 5. Draw Expansion Valve (TXV) ----
      this._drawTXV(ctx, txv, s3, s4, unitSys);

      // ---- 6. Draw Evaporator Vessel ----
      this._drawVessel(ctx, evap, 'EVAPORATOR', 'Cooling Load (Low P)', s4.T, s1.T,
        `${U.fmtQ(data.Q_load, unitSys, 1)} absorbed`, '#60a5fa', false, visualMode, data, unitSys);

      // ---- 7. State-Point Badges (1, 2, 3, 4) ----
      drawStateBadge(ctx, 134, 344, 1, highlightStage === 0);
      drawStateBadge(ctx, 212, 82, 2, highlightStage === 1);
      drawStateBadge(ctx, 412, 200, 3, highlightStage === 2);
      drawStateBadge(ctx, 372, 294, 4, highlightStage === 3);

      // ---- 8. Guided Walkthrough Highlight ----
      if (highlightStage === 0) drawHighlightBox(ctx, evap.x, evap.y, evap.w, evap.h, time);
      if (highlightStage === 1) drawHighlightBox(ctx, comp.x, comp.y, comp.w, comp.h, time);
      if (highlightStage === 2) drawHighlightBox(ctx, cond.x, cond.y, cond.w, cond.h, time);
      if (highlightStage === 3) drawHighlightBox(ctx, txv.x - 32, txv.y - 26, 64, 52, time);

      // ---- 9. Bottom Status Bar ----
      ctx.fillStyle = '#9fb0d0';
      ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${data.ref.name} · PR = ${data.pressureRatio.toFixed(2)} · COP = ${data.COP.toFixed(2)} · W = ${data.W_comp.toFixed(1)} kW`,
        16, this.H - 12
      );
      ctx.textAlign = 'right';
      ctx.fillText(
        visualMode === 'particles' ? 'Particles + Phase' : 'Continuum Fill',
        500, this.H - 12
      );

      // ---- 10. Right-Edge T & P Colorbars (Signature Ideal Gas Style) ----
      this._drawColorbars(ctx, data, unitSys);

      ctx.restore();
    }

    _drawPipes(ctx, comp, cond, txv, evap, data, visualMode) {
      const s1 = data.states[0], s2 = data.states[1], s3 = data.states[2], s4 = data.states[3];
      const paths = [
        // 0: Suction (Evap left -> Comp intake)
        {
          pts: [[evap.x, evap.y + 42], [103, evap.y + 42], [103, comp.y + comp.h]],
          T: s1.T, color: NS.tempToRGB(s1.T, -10, 95), phase: 'vapor'
        },
        // 1: Discharge (Comp top-right -> Cond left)
        {
          pts: [[comp.x + comp.w, comp.y + 34], [cond.x, comp.y + 34]],
          T: s2.T, color: NS.tempToRGB(s2.T, -10, 95), phase: 'hot-vapor'
        },
        // 2: Liquid line (Cond bottom -> TXV top)
        {
          pts: [[cond.x + 108, cond.y + cond.h], [txv.x, txv.y - txv.r]],
          T: s3.T, color: NS.tempToRGB(s3.T, -10, 95), phase: 'liquid'
        },
        // 3: 2-phase line (TXV bottom -> Evap top)
        {
          pts: [[txv.x, txv.y + txv.r], [txv.x, evap.y]],
          T: s4.T, color: NS.tempToRGB(s4.T, -10, 95), phase: 'twophase'
        }
      ];

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const path of paths) {
        // Outer pipe casing
        ctx.beginPath();
        path.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
        ctx.strokeStyle = '#2c3550';
        ctx.lineWidth = 14;
        ctx.stroke();

        // Inner temperature-colored fluid core
        ctx.strokeStyle = NS.tempToRGBA(path.T, 0.55, -10, 95);
        ctx.lineWidth = 10;
        ctx.stroke();
      }

      // Animated particles or continuum chevron flow
      if (visualMode === 'particles') {
        for (const p of this.particles) {
          const path = paths[p.seg];
          const pos = this._samplePath(path.pts, p.u);
          ctx.beginPath();
          if (path.phase === 'liquid') {
            ctx.fillStyle = 'rgba(210, 238, 255, 0.85)';
            ctx.arc(pos.x + p.jitter * 0.35, pos.y + p.jitter * 0.35, 2.4, 0, Math.PI * 2);
          } else if (path.phase === 'twophase') {
            ctx.fillStyle = p.jitter > 0 ? '#ffffff' : '#7dd3fc';
            ctx.arc(pos.x + p.jitter * 0.45, pos.y + p.jitter * 0.45, p.jitter > 0 ? 2.0 : 2.8, 0, Math.PI * 2);
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.arc(pos.x + p.jitter * 0.5, pos.y + p.jitter * 0.5, 2.0, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      } else {
        // Continuum animated dashes
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -this.flowPhase * 36;
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        for (const path of paths) {
          ctx.beginPath();
          path.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    _samplePath(pts, u) {
      let total = 0;
      const lens = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        lens.push(d);
        total += d;
      }
      let target = u * total;
      for (let i = 0; i < lens.length; i++) {
        if (target <= lens[i] || i === lens.length - 1) {
          const k = lens[i] > 0 ? target / lens[i] : 0;
          return {
            x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k,
            y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k
          };
        }
        target -= lens[i];
      }
      return { x: pts[0][0], y: pts[0][1] };
    }

    _drawExternalLoops(ctx, cond, evap, wl, unitSys) {
      const U = NS.Units;
      ctx.save();
      ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';

      // Condenser Cooling Tower Water Loop (top-right subtle loop)
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cond.x + cond.w + 18, cond.y + 34);
      ctx.lineTo(cond.x + 20, cond.y + 34);
      ctx.lineTo(cond.x + 20, cond.y + 84);
      ctx.lineTo(cond.x + cond.w + 18, cond.y + 84);
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      ctx.textAlign = 'right';
      ctx.fillText(`Tower In ${U.fmtT(wl.T_cw_in, unitSys, 1)}`, cond.x + cond.w, cond.y - 8);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`Tower Out ${U.fmtT(wl.T_cw_out, unitSys, 1)}`, cond.x + cond.w, cond.y + cond.h + 14);

      // Evaporator Chilled Water Loop (bottom-right subtle loop)
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(evap.x + evap.w + 18, evap.y + 34);
      ctx.lineTo(evap.x + 22, evap.y + 34);
      ctx.lineTo(evap.x + 22, evap.y + 86);
      ctx.lineTo(evap.x + evap.w + 18, evap.y + 86);
      ctx.stroke();
      ctx.fillStyle = '#93c5fd';
      ctx.textAlign = 'right';
      ctx.fillText(`CHW Ret ${U.fmtT(wl.T_chw_in, unitSys, 1)}`, evap.x + evap.w, evap.y - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`CHW Sup ${U.fmtT(wl.T_chw_out, unitSys, 1)}`, evap.x + evap.w, evap.y + evap.h + 14);
      ctx.restore();
    }

    _drawCompressor(ctx, comp, s1, s2, data, visualMode, unitSys) {
      const U = NS.Units;
      ctx.save();
      const wallT = 9;
      const innerX = comp.x + wallT;
      const innerW = comp.w - wallT * 2;
      const headY = comp.y + wallT;
      const maxChamberH = 92;
      const minChamberH = 26;

      // Piston stroke from crankAngle (0 = BDC suction complete, PI = TDC compression/discharge)
      const strokeFrac = 0.5 * (1 - Math.cos(this.crankAngle)); // 0 at BDC, 1 at TDC
      const chamberH = maxChamberH - strokeFrac * (maxChamberH - minChamberH);
      const pistonY = headY + chamberH;

      // Instantaneous gas temperature inside cylinder interpolates s1.T -> s2.T with compression
      const instT = s1.T + strokeFrac * (s2.T - s1.T);

      // Cylinder gas fill (color-coded by temperature, brightness scaled by compression!)
      ctx.fillStyle = NS.tempToRGBA(instT, 0.35 + 0.4 * strokeFrac, -10, 95);
      ctx.fillRect(innerX, headY, innerW, chamberH);

      // Molecules inside compressor cylinder (just like Ideal Gas Simulator!)
      if (visualMode === 'particles') {
        ctx.fillStyle = '#ffffff';
        for (const m of this.cylMols) {
          const mx = innerX + m.rx * innerW;
          const my = headY + m.ry * chamberH;
          ctx.beginPath();
          ctx.arc(mx, my, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Hatched tan/gold insulated cylinder walls
      drawHatchedWall(ctx, comp.x, comp.y, wallT, comp.h - 46);
      drawHatchedWall(ctx, comp.x + comp.w - wallT, comp.y, wallT, comp.h - 46);
      drawHatchedWall(ctx, comp.x, comp.y, comp.w, wallT);

      // Suction & Discharge Reed Valves (open/close with stroke)
      const isSuction = Math.sin(this.crankAngle) < -0.15;
      const isDischarge = strokeFrac > 0.72 && Math.sin(this.crankAngle) > 0;
      ctx.fillStyle = isSuction ? '#4be08a' : '#475569';
      ctx.fillRect(innerX + 12, headY - 2, 22, isSuction ? 6 : 3);
      ctx.fillStyle = isDischarge ? '#ff8a3d' : '#475569';
      ctx.fillRect(innerX + innerW - 34, headY - 2, 22, isDischarge ? 6 : 3);

      // Piston Head (grey metallic, matching Ideal Gas Simulator)
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(innerX + 1, pistonY, innerW - 2, 16);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(innerX + 1, pistonY, innerW - 2, 16);

      // Crankcase & Rotating Crankshaft + Connecting Rod
      const crankCx = comp.x + comp.w / 2;
      const crankCy = comp.y + comp.h - 24;
      const crankR = 20;
      const pinX = crankCx + Math.sin(this.crankAngle) * crankR;
      const pinY = crankCy + Math.cos(this.crankAngle) * crankR;

      // Crankcase housing
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(crankCx, crankCy, 28, 0, Math.PI * 2);
      ctx.stroke();

      // Connecting rod
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(crankCx, pistonY + 14);
      ctx.lineTo(pinX, pinY);
      ctx.stroke();

      // Crank arm & pin
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(crankCx, crankCy);
      ctx.lineTo(pinX, pinY);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(crankCx, crankCy, 4, 0, Math.PI * 2);
      ctx.arc(pinX, pinY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Labels
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RECIPROCATING', comp.x + comp.w / 2, comp.y - 22);
      ctx.fillText('COMPRESSOR', comp.x + comp.w / 2, comp.y - 8);

      ctx.fillStyle = '#ff9a5c';
      ctx.font = 'bold 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`W = ${data.W_comp.toFixed(1)} kW`, comp.x + comp.w / 2, comp.y + comp.h + 24);
      ctx.fillStyle = '#9fb0d0';
      ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`T₂ = ${U.fmtT(s2.T, unitSys, 1)}`, comp.x + comp.w / 2, comp.y + comp.h + 39);

      ctx.restore();
    }

    _drawVessel(ctx, box, title, subtitle, T_in, T_out, dutyText, accentColor, isCondenser, visualMode, data, unitSys) {
      const U = NS.Units;
      ctx.save();
      // Gradient fluid fill across vessel
      const grad = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
      grad.addColorStop(0, NS.tempToRGBA(T_in, 0.42, -10, 95));
      grad.addColorStop(1, NS.tempToRGBA(T_out, 0.42, -10, 95));
      ctx.fillStyle = grad;
      ctx.fillRect(box.x, box.y, box.w, box.h);

      // Phase-change particles inside vessel
      if (visualMode === 'particles') {
        const count = 24;
        for (let i = 0; i < count; i++) {
          const frac = (i / count + this.flowPhase * (isCondenser ? 0.4 : 0.6)) % 1;
          const px = box.x + 14 + ((i * 37) % (box.w - 28));
          const py = isCondenser
            ? box.y + 14 + frac * (box.h - 28) // condensing droplets falling
            : box.y + box.h - 14 - frac * (box.h - 28); // boiling bubbles rising
          ctx.beginPath();
          if (isCondenser && frac > 0.55) {
            ctx.fillStyle = '#bae6fd';
            ctx.arc(px, py, 2.7, 0, Math.PI * 2);
          } else if (!isCondenser && frac < 0.4) {
            ctx.fillStyle = '#7dd3fc';
            ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      // Vessel border
      ctx.strokeStyle = '#c8a95b';
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      // Centered bold telemetry (Ideal Gas style)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, box.x + box.w / 2, box.y + 24);

      ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
      const Tsat = isCondenser ? data.T_cond : data.T_evap;
      const Psat = isCondenser ? data.P_cond : data.P_evap;
      ctx.fillText(`T = ${U.fmtT(Tsat, unitSys, 1)}`, box.x + box.w / 2, box.y + 52);
      ctx.font = 'bold 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`P = ${U.fmtP(Psat, unitSys, 0)}`, box.x + box.w / 2, box.y + 72);

      ctx.fillStyle = accentColor;
      ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(dutyText, box.x + box.w / 2, box.y + 96);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(subtitle, box.x + box.w / 2, box.y + 112);

      ctx.restore();
    }

    _drawTXV(ctx, txv, s3, s4, unitSys) {
      ctx.save();
      // Bowtie expansion valve symbol
      ctx.fillStyle = '#1b2030';
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(txv.x - 16, txv.y - 18);
      ctx.lineTo(txv.x + 16, txv.y - 18);
      ctx.lineTo(txv.x - 16, txv.y + 18);
      ctx.lineTo(txv.x + 16, txv.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TXV (Expansion)', txv.x + 24, txv.y - 4);
      ctx.fillStyle = '#9fb0d0';
      ctx.font = '10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Isenthalpic · ${(s4.x * 100).toFixed(0)}% flash`, txv.x + 24, txv.y + 11);
      ctx.restore();
    }

    _drawColorbars(ctx, data, unitSys) {
      const U = NS.Units;
      const barY = 58, barH = 365, barW = 14;
      const tX = 526, pX = 576;
      const Tmin = -10, Tmax = 95;

      // Temperature rainbow colorbar
      const tGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      tGrad.addColorStop(0.0, NS.tempToRGB(Tmin, Tmin, Tmax));
      tGrad.addColorStop(0.25, NS.tempToRGB(Tmin + 0.25 * (Tmax - Tmin), Tmin, Tmax));
      tGrad.addColorStop(0.5, NS.tempToRGB(Tmin + 0.5 * (Tmax - Tmin), Tmin, Tmax));
      tGrad.addColorStop(0.75, NS.tempToRGB(Tmin + 0.75 * (Tmax - Tmin), Tmin, Tmax));
      tGrad.addColorStop(1.0, NS.tempToRGB(Tmax, Tmin, Tmax));
      ctx.fillStyle = tGrad;
      ctx.fillRect(tX, barY, barW, barH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(tX, barY, barW, barH);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`T (${U.tempUnit(unitSys)})`, tX + barW / 2, barY - 12);
      ctx.font = '9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(U.temp(Tmax, unitSys).toFixed(0), tX + barW / 2, barY - 2);
      ctx.fillText(U.temp(Tmin, unitSys).toFixed(0), tX + barW / 2, barY + barH + 12);

      // Pointers for T2 (hot) and T4 (cold)
      const yT2 = barY + barH * (1 - Math.max(0, Math.min(1, (data.states[1].T - Tmin) / (Tmax - Tmin))));
      const yT4 = barY + barH * (1 - Math.max(0, Math.min(1, (data.states[3].T - Tmin) / (Tmax - Tmin))));
      drawPointer(ctx, tX - 1, yT2, 'T₂', true);
      drawPointer(ctx, tX - 1, yT4, 'T₄', true);

      // Pressure log colorbar (dark navy -> bright cyan, exact Ideal Gas style)
      const Pmin = 100, Pmax = 4000;
      const pGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      pGrad.addColorStop(0, '#0f172a');
      pGrad.addColorStop(0.5, '#0369a1');
      pGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pX, barY, barW, barH);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(pX, barY, barW, barH);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`P (${U.pressUnit(unitSys)})`, pX + barW / 2, barY - 12);
      ctx.font = '9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(U.press(Pmax, unitSys).toFixed(0), pX + barW / 2, barY - 2);
      ctx.fillText(U.press(Pmin, unitSys).toFixed(0), pX + barW / 2, barY + barH + 12);

      const logNorm = (P) => {
        const clamped = Math.max(Pmin, Math.min(Pmax, P));
        return (Math.log10(clamped) - Math.log10(Pmin)) / (Math.log10(Pmax) - Math.log10(Pmin));
      };
      const yPc = barY + barH * (1 - logNorm(data.P_cond));
      const yPe = barY + barH * (1 - logNorm(data.P_evap));
      drawPointer(ctx, pX + barW + 1, yPc, 'Hi', false);
      drawPointer(ctx, pX + barW + 1, yPe, 'Lo', false);
    }
  }

  NS.RecipCanvasRenderer = RecipCanvasRenderer;
})(window);
