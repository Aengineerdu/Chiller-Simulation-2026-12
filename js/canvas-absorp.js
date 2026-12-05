/* Animated Canvas 2D Renderer — LiBr-Water Single-Effect Absorption Chiller */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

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
    ctx.arc(x, y, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#ff8a3d' : '#1b2030';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = active ? '#ffffff' : '#9fb0d0';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10.5px "Segoe UI", system-ui, sans-serif';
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

  class AbsorpCanvasRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.W = 620;
      this.H = 490;
      this.flowPhase = 0;
      this.pumpAngle = 0;
      this.particles = this._initParticles();
    }

    _initParticles() {
      const list = [];
      // 0: weak sol up (Abs->Pump->SHX->Gen)
      // 1: strong sol down (Gen->SHX->Abs)
      // 2: vapor Gen->Cond
      // 3: water Cond->Evap
      // 4: vacuum vapor Evap->Abs
      for (let i = 0; i < 65; i++) {
        list.push({
          seg: i % 5,
          u: (i / 65) + Math.random() * 0.1,
          jitter: (Math.random() - 0.5) * 6,
          isIon: (i % 3 === 0)
        });
      }
      return list;
    }

    step(dt, speed, playing) {
      if (!playing) return;
      const effDt = dt * speed;
      this.flowPhase = (this.flowPhase + effDt * 0.38) % 1;
      this.pumpAngle = (this.pumpAngle + effDt * 6.0) % (Math.PI * 2);
      for (const p of this.particles) {
        const s = (p.seg === 2 || p.seg === 4) ? 0.55 : 0.32;
        p.u = (p.u + effDt * s) % 1;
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

      // Two Vacuum Shell Geometry (left 508px schematic, right 112px T & X colorbars)
      const upperShell = { x: 24, y: 38, w: 468, h: 136 };
      const gen  = { x: 34, y: 50, w: 204, h: 112 };
      const cond = { x: 274, y: 50, w: 208, h: 112 };

      const lowerShell = { x: 24, y: 306, w: 468, h: 136 };
      const abs  = { x: 34, y: 318, w: 204, h: 112 };
      const evap = { x: 274, y: 318, w: 208, h: 112 };

      const shx  = { x: 102, y: 214, w: 116, h: 52 };
      const pump = { x: 64, y: 276, r: 15 };

      // ---- 1. Draw Upper & Lower Vacuum Shell Casings ----
      this._drawShell(ctx, upperShell, `HIGH-PRESSURE VACUUM SHELL · P = ${U.fmtP(data.P_cond, unitSys, 2)}`, '#ff8a3d');
      this._drawShell(ctx, lowerShell, `LOW-PRESSURE DEEP VACUUM SHELL · P = ${U.fmtP(data.P_evap, unitSys, 2)}`, '#38bdf8');

      // ---- 2. Connecting Solution & Water Pipes ----
      this._drawPipes(ctx, gen, cond, abs, evap, shx, pump, data, visualMode);

      // ---- 3. Draw 4 Main Heat Exchanger Vessels ----
      this._drawGenAbsVessel(ctx, gen, 'GENERATOR', `Heat In: ${U.fmtQ(data.Q_gen, unitSys, 1)}`,
        data.T_gen, data.X_s * 100, true, visualMode, unitSys);
      this._drawWaterVessel(ctx, cond, 'CONDENSER', `Reject: ${U.fmtQ(data.Q_cond, unitSys, 1)}`,
        data.T_cond, true, visualMode, unitSys);
      this._drawGenAbsVessel(ctx, abs, 'ABSORBER', `Reject: ${U.fmtQ(data.Q_abs, unitSys, 1)}`,
        data.T_abs, data.X_w * 100, false, visualMode, unitSys);
      this._drawWaterVessel(ctx, evap, 'EVAPORATOR', `Cool: ${U.fmtQ(data.Q_load, unitSys, 1)}`,
        data.T_evap, false, visualMode, unitSys);

      // ---- 4. Draw Solution Heat Exchanger (SHX) & Solution Pump ----
      this._drawSHX(ctx, shx, data, unitSys);
      this._drawPump(ctx, pump, data);

      // ---- 5. External Loop Annotations ----
      ctx.save();
      ctx.font = '10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'left';
      ctx.fillText(`Heat Source ${U.fmtT(data.waterLoops.T_hot_in, unitSys, 0)}→${U.fmtT(data.waterLoops.T_hot_out, unitSys, 0)}`, gen.x, upperShell.y - 5);
      ctx.fillStyle = '#5eead4';
      ctx.textAlign = 'right';
      ctx.fillText(`Cooling Water ${U.fmtT(data.waterLoops.T_cw_in, unitSys, 1)}→${U.fmtT(data.waterLoops.T_cw_out, unitSys, 1)}`, cond.x + cond.w, upperShell.y - 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`CHW ${U.fmtT(data.waterLoops.T_chw_in, unitSys, 1)}→${U.fmtT(data.waterLoops.T_chw_out, unitSys, 1)}`, evap.x + evap.w, lowerShell.y + lowerShell.h + 14);
      ctx.restore();

      // ---- 6. State-Point Badges ----
      drawStateBadge(ctx, 56, 304, 1, highlightStage === 1);
      drawStateBadge(ctx, 114, 192, 3, highlightStage === 1);
      drawStateBadge(ctx, 206, 192, 4, highlightStage === 1);
      drawStateBadge(ctx, 224, 294, 6, highlightStage === 1);
      drawStateBadge(ctx, 256, 94, 7, highlightStage === 2);
      drawStateBadge(ctx, 378, 240, 9, highlightStage === 3);
      drawStateBadge(ctx, 256, 368, 10, highlightStage === 0);

      // ---- 7. Guided Walkthrough Highlight ----
      if (highlightStage === 0) drawHighlightBox(ctx, evap.x, evap.y, evap.w, evap.h, time);
      if (highlightStage === 1) {
        drawHighlightBox(ctx, abs.x, abs.y, abs.w, abs.h, time);
        drawHighlightBox(ctx, gen.x, gen.y, gen.w, gen.h, time);
      }
      if (highlightStage === 2) drawHighlightBox(ctx, cond.x, cond.y, cond.w, cond.h, time);
      if (highlightStage === 3) drawHighlightBox(ctx, 354, 218, 48, 44, time);

      // ---- 8. Crystallization / Low-Gen-Temp Warning Banner ----
      if (data.crystStatus !== 'SAFE') {
        ctx.save();
        const isDanger = data.crystStatus === 'CRYSTALLIZING' || data.crystStatus === 'LOW_GEN_T';
        ctx.fillStyle = isDanger ? 'rgba(185, 28, 28, 0.9)' : 'rgba(161, 98, 7, 0.9)';
        ctx.fillRect(236, 218, 130, 44);
        ctx.strokeStyle = isDanger ? '#ff5a5a' : '#f5b942';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(236, 218, 130, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        const msg1 = data.crystStatus === 'LOW_GEN_T' ? 'LOW GEN TEMP' : (isDanger ? 'CRYSTALLIZATION!' : 'CRYST. WARNING');
        const msg2 = data.crystStatus === 'LOW_GEN_T' ? 'Raise T_gen' : `Margin: ${data.crystMarginPct.toFixed(1)}%`;
        ctx.fillText(msg1, 301, 236);
        ctx.font = '10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(msg2, 301, 251);
        ctx.restore();
      }

      // ---- 9. Bottom Status Bar ----
      ctx.fillStyle = '#9fb0d0';
      ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        `LiBr–H₂O · Xw=${(data.X_w * 100).toFixed(1)}% / Xs=${(data.X_s * 100).toFixed(1)}% · COP_th=${data.COP_th.toFixed(2)} · W_pump=${data.W_pump.toFixed(2)} kW`,
        16, this.H - 12
      );

      // ---- 10. Right-Edge T & LiBr Concentration Colorbars ----
      this._drawColorbars(ctx, data, unitSys);

      ctx.restore();
    }

    _drawShell(ctx, box, label, color) {
      ctx.save();
      ctx.fillStyle = 'rgba(27, 32, 48, 0.45)';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = '#c8a95b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = color;
      ctx.font = 'bold 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, box.x + box.w / 2, box.y + 10);
      ctx.restore();
    }

    _drawPipes(ctx, gen, cond, abs, evap, shx, pump, data, visualMode) {
      const paths = [
        // 0: Weak solution (Abs bottom-left -> Pump -> SHX -> Gen)
        {
          pts: [[64, abs.y], [64, pump.y], [64, shx.y + 38], [shx.x, shx.y + 38], [shx.x + 26, shx.y], [128, gen.y + gen.h]],
          T: data.states[2].T, kind: 'weak'
        },
        // 1: Strong solution (Gen bottom-right -> SHX -> Throttle -> Abs top-right)
        {
          pts: [[194, gen.y + gen.h], [194, shx.y], [194, shx.y + shx.h], [194, abs.y]],
          T: data.states[4].T, kind: 'strong'
        },
        // 2: High-P water vapor (Gen right -> Cond left)
        {
          pts: [[gen.x + gen.w, gen.y + 44], [cond.x, cond.y + 44]],
          T: data.T_gen, kind: 'vapor'
        },
        // 3: Liquid water (Cond bottom -> Throttle -> Evap top)
        {
          pts: [[378, cond.y + cond.h], [378, evap.y]],
          T: data.T_cond, kind: 'water'
        },
        // 4: Deep-vacuum water vapor (Evap left -> Abs right)
        {
          pts: [[evap.x, evap.y + 54], [abs.x + abs.w, abs.y + 54]],
          T: data.T_evap, kind: 'vapor'
        }
      ];

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const path of paths) {
        ctx.beginPath();
        path.pts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
        ctx.strokeStyle = '#2c3550';
        ctx.lineWidth = path.kind === 'vapor' ? 18 : 11;
        ctx.stroke();

        ctx.strokeStyle = path.kind === 'strong'
          ? 'rgba(245, 158, 11, 0.55)'
          : path.kind === 'weak'
            ? 'rgba(251, 191, 36, 0.35)'
            : NS.tempToRGBA(path.T, 0.45, 0, 100);
        ctx.lineWidth = path.kind === 'vapor' ? 14 : 7.5;
        ctx.stroke();
      }

      // Water expansion valve symbol on Cond->Evap line
      ctx.fillStyle = '#1b2030';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(366, 226); ctx.lineTo(390, 226);
      ctx.lineTo(366, 254); ctx.lineTo(390, 254);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Particles
      if (visualMode === 'particles') {
        for (const p of this.particles) {
          const path = paths[p.seg];
          const pos = this._samplePath(path.pts, p.u);
          ctx.beginPath();
          if (path.kind === 'strong' || path.kind === 'weak') {
            // Mix of golden LiBr ions and white H2O molecules!
            const showIon = path.kind === 'strong' ? (p.isIon || p.jitter > -1) : p.isIon;
            ctx.fillStyle = showIon ? '#fbbf24' : '#e0f2fe';
            ctx.arc(pos.x + p.jitter * 0.35, pos.y + p.jitter * 0.35, showIon ? 2.4 : 1.9, 0, Math.PI * 2);
          } else if (path.kind === 'water') {
            ctx.fillStyle = '#7dd3fc';
            ctx.arc(pos.x + p.jitter * 0.3, pos.y + p.jitter * 0.3, 2.5, 0, Math.PI * 2);
          } else {
            ctx.fillStyle = '#ffffff';
            ctx.arc(pos.x + p.jitter * 0.6, pos.y + p.jitter * 0.6, 2.0, 0, Math.PI * 2);
          }
          ctx.fill();
        }
      } else {
        ctx.setLineDash([7, 9]);
        ctx.lineDashOffset = -this.flowPhase * 32;
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        for (const path of paths) {
          ctx.beginPath();
          path.pts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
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

    _drawGenAbsVessel(ctx, box, title, dutyText, T_C, X_pct, isGen, visualMode, unitSys) {
      const U = NS.Units;
      ctx.save();
      ctx.fillStyle = NS.tempToRGBA(T_C, 0.36, 0, 105);
      ctx.fillRect(box.x, box.y, box.w, box.h);

      // Solution pool at bottom + LiBr golden ions + boiling/absorbing H2O molecules
      ctx.fillStyle = isGen ? 'rgba(217, 119, 6, 0.38)' : 'rgba(245, 158, 11, 0.26)';
      ctx.fillRect(box.x, box.y + box.h * 0.56, box.w, box.h * 0.44);

      if (visualMode === 'particles') {
        const ionCount = isGen ? 22 : 14;
        for (let i = 0; i < ionCount; i++) {
          const ix = box.x + 12 + ((i * 29 + Math.floor(this.flowPhase * 40)) % (box.w - 24));
          const iy = box.y + box.h * 0.6 + ((i * 19) % (box.h * 0.34));
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(ix, iy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Water vapor molecules rising (Generator) or being absorbed downward (Absorber)
        for (let i = 0; i < 12; i++) {
          const frac = (i / 12 + this.flowPhase * 0.7) % 1;
          const wx = box.x + 18 + ((i * 33) % (box.w - 36));
          const wy = isGen
            ? box.y + box.h * 0.65 - frac * (box.h * 0.55)
            : box.y + 14 + frac * (box.h * 0.55);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(wx, wy, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = isGen ? '#ff8a3d' : '#f5b942';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, box.x + box.w / 2, box.y + 22);
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`T = ${U.fmtT(T_C, unitSys, 1)}`, box.x + box.w / 2, box.y + 46);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LiBr = ${X_pct.toFixed(1)}% wt`, box.x + box.w / 2, box.y + 68);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(dutyText, box.x + box.w / 2, box.y + 92);
      ctx.restore();
    }

    _drawWaterVessel(ctx, box, title, dutyText, T_C, isCond, visualMode, unitSys) {
      const U = NS.Units;
      ctx.save();
      ctx.fillStyle = NS.tempToRGBA(T_C, 0.36, 0, 105);
      ctx.fillRect(box.x, box.y, box.w, box.h);

      if (visualMode === 'particles') {
        for (let i = 0; i < 16; i++) {
          const frac = (i / 16 + this.flowPhase * 0.55) % 1;
          const px = box.x + 14 + ((i * 31) % (box.w - 28));
          const py = isCond
            ? box.y + 12 + frac * (box.h - 24)
            : box.y + box.h - 12 - frac * (box.h - 24);
          ctx.fillStyle = (isCond && frac > 0.5) ? '#7dd3fc' : '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, (isCond && frac > 0.5) ? 2.5 : 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = isCond ? '#5eead4' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, box.x + box.w / 2, box.y + 22);
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`T = ${U.fmtT(T_C, unitSys, 1)}`, box.x + box.w / 2, box.y + 46);
      ctx.fillStyle = '#bae6fd';
      ctx.font = '11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Pure H₂O Refrigerant', box.x + box.w / 2, box.y + 68);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(dutyText, box.x + box.w / 2, box.y + 92);
      ctx.restore();
    }

    _drawSHX(ctx, box, data, unitSys) {
      const U = NS.Units;
      ctx.save();
      ctx.fillStyle = '#1b2030';
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      // Counterflow diagonal heat-transfer arrow
      ctx.strokeStyle = '#ff8a3d';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(box.x + box.w - 14, box.y + 10);
      ctx.lineTo(box.x + 14, box.y + box.h - 10);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SOLUTION HX', box.x + box.w / 2, box.y + 20);
      ctx.fillStyle = '#9fb0d0';
      ctx.font = '10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`ε=${(data.eff_shx * 100).toFixed(0)}% · ${U.fmtQ(data.Q_shx, unitSys, 0)}`, box.x + box.w / 2, box.y + 38);
      ctx.restore();
    }

    _drawPump(ctx, pump, data) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pump.x, pump.y, pump.r, 0, Math.PI * 2);
      ctx.fillStyle = '#1b2030';
      ctx.fill();
      ctx.strokeStyle = '#4be08a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating tiny impeller blades
      ctx.translate(pump.x, pump.y);
      ctx.rotate(this.pumpAngle);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#4be08a';
      ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Pump', pump.x - 19, pump.y - 2);
      ctx.fillStyle = '#9fb0d0';
      ctx.fillText(`${data.W_pump.toFixed(2)}kW`, pump.x - 19, pump.y + 10);
    }

    _drawColorbars(ctx, data, unitSys) {
      const U = NS.Units;
      const barY = 58, barH = 365, barW = 14;
      const tX = 526, xX = 576;
      const Tmin = 0, Tmax = 105;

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

      const yTg = barY + barH * (1 - Math.max(0, Math.min(1, (data.T_gen - Tmin) / (Tmax - Tmin))));
      const yTe = barY + barH * (1 - Math.max(0, Math.min(1, (data.T_evap - Tmin) / (Tmax - Tmin))));
      drawPointer(ctx, tX - 1, yTg, 'Tg', true);
      drawPointer(ctx, tX - 1, yTe, 'Te', true);

      // LiBr Concentration Colorbar (45% -> 70% wt, with red Crystallization danger zone!)
      const Xmin = 45, Xmax = 70;
      const xGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
      xGrad.addColorStop(0, '#1e3a5f');
      xGrad.addColorStop(0.5, '#d97706');
      xGrad.addColorStop(0.8, '#ea580c');
      xGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = xGrad;
      ctx.fillRect(xX, barY, barW, barH);

      // Mark crystallization limit at State 5
      const crystPct = data.X_cryst_5 * 100;
      const yCryst = barY + barH * (1 - Math.max(0, Math.min(1, (crystPct - Xmin) / (Xmax - Xmin))));
      ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
      ctx.fillRect(xX, barY, barW, Math.max(0, yCryst - barY));
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xX - 2, yCryst);
      ctx.lineTo(xX + barW + 2, yCryst);
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(xX, barY, barW, barH);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LiBr %', xX + barW / 2, barY - 12);
      ctx.font = '9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('70%', xX + barW / 2, barY - 2);
      ctx.fillText('45%', xX + barW / 2, barY + barH + 12);

      const yXs = barY + barH * (1 - Math.max(0, Math.min(1, (data.X_s * 100 - Xmin) / (Xmax - Xmin))));
      const yXw = barY + barH * (1 - Math.max(0, Math.min(1, (data.X_w * 100 - Xmin) / (Xmax - Xmin))));
      drawPointer(ctx, xX + barW + 1, yXs, 'Xs', false);
      drawPointer(ctx, xX + barW + 1, yXw, 'Xw', false);
    }
  }

  NS.AbsorpCanvasRenderer = AbsorpCanvasRenderer;
})(window);
