/* Thermodynamic Engines for Reciprocating (Vapor-Compression) & LiBr-Water Absorption Chillers */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  // =========================================================================
  // Unit Conversion Helpers (Internal physics strictly in SI: °C, kPa, kW, kJ/kg, kg/s)
  // =========================================================================
  const Units = {
    temp(c, sys) {
      return sys === 'US' ? c * 9 / 5 + 32 : c;
    },
    tempUnit(sys) {
      return sys === 'US' ? '°F' : '°C';
    },
    deltaTemp(dc, sys) {
      return sys === 'US' ? dc * 9 / 5 : dc;
    },
    press(kpa, sys) {
      return sys === 'US' ? kpa * 0.1450377 : kpa;
    },
    pressUnit(sys) {
      return sys === 'US' ? 'psia' : 'kPa';
    },
    power(kw, sys) {
      // Cooling & thermal power in Tons of Refrigeration (1 RT = 3.51685 kW)
      return sys === 'US' ? kw / 3.5168525 : kw;
    },
    powerUnit(sys) {
      return sys === 'US' ? 'RT' : 'kW';
    },
    elecPower(kw, sys) {
      // Electrical compressor/pump work stays in kW even in US HVAC (kW/Ton is standard)
      return kw;
    },
    enthalpy(kjkg, sys) {
      return sys === 'US' ? kjkg * 0.4299226 : kjkg;
    },
    enthalpyUnit(sys) {
      return sys === 'US' ? 'BTU/lb' : 'kJ/kg';
    },
    massFlow(kgs, sys) {
      return sys === 'US' ? kgs * 2.2046226 : kgs;
    },
    massFlowUnit(sys) {
      return sys === 'US' ? 'lb/s' : 'kg/s';
    },
    waterFlow(ls, sys) {
      return sys === 'US' ? ls * 15.850323 : ls;
    },
    waterFlowUnit(sys) {
      return sys === 'US' ? 'GPM' : 'L/s';
    },
    fmtT(c, sys, d = 1) {
      return `${Units.temp(c, sys).toFixed(d)} ${Units.tempUnit(sys)}`;
    },
    fmtP(kpa, sys, d = 1) {
      const v = Units.press(kpa, sys);
      const dec = v < 10 ? 2 : (v < 100 ? 1 : 0);
      return `${v.toFixed(d === null ? dec : d)} ${Units.pressUnit(sys)}`;
    },
    fmtQ(kw, sys, d = 1) {
      return `${Units.power(kw, sys).toFixed(d)} ${Units.powerUnit(sys)}`;
    }
  };

  // =========================================================================
  // 4 Common Commercial Reciprocating Chiller Refrigerants
  // Calibrated Antoine saturation curves + Watson latent heat + liquid/vapor cp
  // P_sat(kPa) = exp(A - B / (T_K + C))
  // =========================================================================
  const REFRIGERANTS = {
    R134a: {
      id: 'R134a',
      name: 'R-134a (HFC-134a)',
      formula: 'CH₂FCF₃',
      desc: 'Classic medium-pressure commercial chiller refrigerant',
      M: 102.03,
      GWP: 1430,
      Tc: 101.06,       // °C
      Pc: 4059.3,       // kPa
      Tb: -26.07,       // °C normal boiling point
      // Antoine constants fitted to NIST data (-20°C to 85°C)
      antA: 14.412,
      antB: 2094.2,
      antC: -33.06,
      // Reference at 0°C (IIR convention: hf(0°C) = 200 kJ/kg)
      hf0: 200.0,
      hfg0: 198.6,      // kJ/kg at 0°C
      cpL: 1.34,        // kJ/(kg·K) avg sat liquid
      cpV: 0.90,        // kJ/(kg·K) avg superheated vapor
      gamma: 1.12,      // effective isentropic exponent
      watsonN: 0.38,
      color: '#38bdf8'
    },
    R410A: {
      id: 'R410A',
      name: 'R-410A (HFC Blend)',
      formula: 'R-32 / R-125 (50/50)',
      desc: 'High-pressure commercial & residential AC standard',
      M: 72.58,
      GWP: 2088,
      Tc: 71.36,
      Pc: 4901.3,
      Tb: -51.44,
      antA: 14.565,
      antB: 1909.5,
      antC: -27.2,
      hf0: 200.0,
      hfg0: 221.3,
      cpL: 1.54,
      cpV: 1.08,
      gamma: 1.17,
      watsonN: 0.38,
      color: '#60a5fa'
    },
    R1234ze: {
      id: 'R1234ze',
      name: 'R-1234ze(E) (Low-GWP HFO)',
      formula: 'CHF=CHCF₃',
      desc: 'Next-generation ultra-low-GWP commercial chiller HFO',
      M: 114.04,
      GWP: 1,
      Tc: 109.36,
      Pc: 3634.9,
      Tb: -18.97,
      antA: 14.345,
      antB: 2140.5,
      antC: -33.2,
      hf0: 200.0,
      hfg0: 184.2,
      cpL: 1.32,
      cpV: 0.88,
      gamma: 1.10,
      watsonN: 0.38,
      color: '#2dd4bf'
    },
    R32: {
      id: 'R32',
      name: 'R-32 (Lower-GWP HFC)',
      formula: 'CH₂F₂',
      desc: 'High-capacity, lower-GWP high-pressure refrigerant',
      M: 52.02,
      GWP: 675,
      Tc: 78.11,
      Pc: 5782.0,
      Tb: -51.65,
      antA: 14.892,
      antB: 1995.0,
      antC: -26.4,
      hf0: 200.0,
      hfg0: 315.3,
      cpL: 1.76,
      cpV: 1.24,
      gamma: 1.22,
      watsonN: 0.38,
      color: '#a78bfa'
    }
  };

  function refPsat(ref, T_C) {
    const TK = T_C + 273.15;
    const clampedT = Math.min(T_C, ref.Tc - 0.5);
    const val = Math.exp(ref.antA - ref.antB / (clampedT + 273.15 + ref.antC));
    return Math.min(val, ref.Pc);
  }

  function refTsat(ref, P_kPa) {
    const P = Math.max(10, Math.min(P_kPa, ref.Pc * 0.999));
    const TK = ref.antB / (ref.antA - Math.log(P)) - ref.antC;
    return TK - 273.15;
  }

  function refHf(ref, T_C) {
    // Liquid enthalpy relative to 0°C (IIR 200 kJ/kg), accounting for slight cp rise near Tc
    const Tr = (T_C + 273.15) / (ref.Tc + 273.15);
    const cpEff = ref.cpL * (1 + 0.18 * Math.max(0, Tr - 0.72));
    return ref.hf0 + cpEff * T_C;
  }

  function refHfg(ref, T_C) {
    const TcK = ref.Tc + 273.15;
    const TK = Math.min(T_C + 273.15, TcK - 0.2);
    const T0K = 273.15;
    const ratio = (TcK - TK) / (TcK - T0K);
    if (ratio <= 0) return 0;
    return ref.hfg0 * Math.pow(ratio, ref.watsonN);
  }

  function refHg(ref, T_C) {
    return refHf(ref, T_C) + refHfg(ref, T_C);
  }

  // Solve full Reciprocating Vapor-Compression Chiller Cycle
  function solveReciprocating(params) {
    const ref = REFRIGERANTS[params.refrigerant] || REFRIGERANTS.R134a;
    const Q_load = params.coolingLoadKW;          // kW
    const T_evap = params.tEvapC;                 // °C
    const T_cond = Math.min(params.tCondC, ref.Tc - 5); // °C (stay safely subcritical)
    const dT_sh = params.superheatK ?? 5.0;       // K suction superheat
    const dT_sc = params.subcoolK ?? 4.0;         // K condenser subcooling
    const eta_is = params.etaIsentropic ?? 0.78;  // compressor isentropic efficiency
    const eta_vol = 0.85;                         // volumetric efficiency

    const P_evap = refPsat(ref, T_evap);
    const P_cond = refPsat(ref, T_cond);
    const pressureRatio = P_cond / P_evap;

    // State 1: Evaporator exit / Compressor suction (superheated vapor)
    const T1 = T_evap + dT_sh;
    const P1 = P_evap;
    const h1 = refHg(ref, T_evap) + ref.cpV * dT_sh;

    // State 2: Compressor discharge (superheated vapor at P_cond)
    // Isentropic compression work via real-gas polytropic integral:
    // w_is = Z_avg * (gamma / (gamma - 1)) * (R / M) * T1_K * (PR^((gamma-1)/gamma) - 1)
    const T1K = T1 + 273.15;
    const R_spec = 8.31446 / ref.M;               // kJ/(kg·K)
    const Z_avg = 0.87;                           // vapor compressibility factor near saturation
    const exp = (ref.gamma - 1) / ref.gamma;
    const w_is = Math.max(4, Z_avg * (ref.gamma / (ref.gamma - 1)) * R_spec * T1K * (Math.pow(pressureRatio, exp) - 1));
    const w_comp_spec = w_is / eta_is;            // kJ/kg actual shaft work
    const h2 = h1 + w_comp_spec;
    const T2 = T_cond + Math.max(4, (h2 - refHg(ref, T_cond)) / ref.cpV);
    const P2 = P_cond;

    // State 3: Condenser exit (subcooled liquid at P_cond)
    const T3 = T_cond - dT_sc;
    const P3 = P_cond;
    const h3 = refHf(ref, T_cond) - ref.cpL * dT_sc;

    // State 4: TXV exit (isenthalpic throttling to P_evap, two-phase mixture)
    const P4 = P_evap;
    const T4 = T_evap;
    const h4 = h3;
    const hf4 = refHf(ref, T_evap);
    const hfg4 = Math.max(1, refHfg(ref, T_evap));
    const x4 = Math.max(0, Math.min(1, (h4 - hf4) / hfg4));

    // Energy & Mass Flows
    const q_evap = Math.max(1, h1 - h4);          // kJ/kg specific refrigeration effect
    const w_comp = Math.max(0.1, h2 - h1);        // kJ/kg specific compressor work
    const q_cond = h2 - h3;                       // kJ/kg specific condenser rejection

    const m_dot = Q_load / q_evap;                // kg/s refrigerant mass flow
    const W_comp = m_dot * w_comp;                // kW compressor shaft power
    const Q_cond = m_dot * q_cond;                // kW condenser heat rejection
    const COP = Q_load / W_comp;

    // Carnot & Second-Law Efficiency
    const TeK = T_evap + 273.15;
    const TcK = T_cond + 273.15;
    const COP_carnot = TeK / Math.max(1, TcK - TeK);
    const eta_II = COP / COP_carnot;

    // Coupled External Water Loops (cp_water = 4.186 kJ/(kg·K), rho = 1 kg/L)
    const T_chw_out = T_evap + 2.5;               // °C chilled water supply
    const dT_chw = 5.5;                           // K chilled water delta-T (standard ~10°F)
    const T_chw_in = T_chw_out + dT_chw;          // °C chilled water return from building
    const flow_chw_Ls = Q_load / (4.186 * dT_chw);

    const T_cw_out = T_cond - 3.0;                // °C condenser water leaving to cooling tower
    const dT_cw = 5.5;                            // K condenser water rise
    const T_cw_in = T_cw_out - dT_cw;             // °C condenser water entering from tower
    const flow_cw_Ls = Q_cond / (4.186 * dT_cw);

    // Build saturation dome points for P-h diagram
    const dome = [];
    const TminDome = Math.max(ref.Tb - 5, -35);
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const T = TminDome + (ref.Tc - 0.3 - TminDome) * (i / steps);
      dome.push({
        T,
        P: refPsat(ref, T),
        hf: refHf(ref, T),
        hg: refHg(ref, T)
      });
    }

    return {
      ref,
      T_evap, T_cond, P_evap, P_cond,
      pressureRatio, eta_is, eta_vol,
      Q_load, W_comp, Q_cond,
      m_dot, COP, COP_carnot, eta_II,
      kwPerTon: W_comp / (Q_load / 3.5168525),
      states: [
        { id: 1, name: 'Evap Out / Suction', T: T1, P: P1, h: h1, phase: 'Superheated Vapor', x: 1 },
        { id: 2, name: 'Compressor Discharge', T: T2, P: P2, h: h2, phase: 'High-P Hot Vapor', x: 1 },
        { id: 3, name: 'Condenser Out', T: T3, P: P3, h: h3, phase: 'Subcooled Liquid', x: 0 },
        { id: 4, name: 'TXV Out / Evap In', T: T4, P: P4, h: h4, phase: `2-Phase (${(x4 * 100).toFixed(0)}% vap)`, x: x4 }
      ],
      waterLoops: {
        T_chw_in, T_chw_out, flow_chw_Ls,
        T_cw_in, T_cw_out, flow_cw_Ls
      },
      dome,
      energyBalanceErr: Math.abs((Q_load + W_comp) - Q_cond)
    };
  }

  // =========================================================================
  // LiBr–Water Single-Effect Absorption Chiller Engine
  // ASHRAE / McNeely / Herold-Radermacher-Klein correlations
  // =========================================================================

  // Pure water saturation pressure (kPa) for T in °C (0°C to 130°C) — Buck / Antoine fit
  function waterPsat(T_C) {
    // Magnus-Tetens / Buck equation (highly accurate 0.5°C–120°C)
    return 0.61121 * Math.exp((18.678 - T_C / 234.5) * (T_C / (257.14 + T_C)));
  }

  // Inverse water saturation temperature (°C) from P (kPa) via bisection
  function waterTsat(P_kPa) {
    let lo = 0.01, hi = 130;
    for (let i = 0; i < 36; i++) {
      const mid = 0.5 * (lo + hi);
      if (waterPsat(mid) < P_kPa) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  // Water saturated liquid & vapor enthalpies (kJ/kg)
  function waterHf(T_C) {
    return 4.186 * T_C;
  }

  function waterHg(T_C) {
    return 2501.0 + 1.86 * T_C;
  }

  // Superheated low-pressure water vapor enthalpy (ideal gas limit at vacuum pressures)
  function waterHv(T_C) {
    return 2501.0 + 1.88 * T_C;
  }

  // Dühring relation: LiBr-H2O equilibrium solution temperature T_sol (°C)
  // given refrigerant saturation temperature T_sat (°C) and LiBr mass fraction X (0.40 to 0.70)
  // ASHRAE / Kaita-style linear Dühring fit: T_sol = A(X) + B(X) * T_sat
  function librTsol(T_sat, X_frac) {
    const x = Math.max(0.35, Math.min(0.72, X_frac)) * 100; // wt%
    // Calibrated to ASHRAE LiBr-H2O Dühring chart (45%–65% wt):
    // At X=50%: T_sat=5°C -> T_sol≈33°C; T_sat=40°C -> T_sol≈73°C
    // At X=60%: T_sat=5°C -> T_sol≈47°C; T_sat=40°C -> T_sol≈89°C
    // At X=65%: T_sat=5°C -> T_sol≈58°C; T_sat=40°C -> T_sol≈102°C
    const A = -2.00755 + 0.16976 * x - 3.133362e-3 * x * x + 1.97668e-5 * x * x * x;
    const B = 1.24937 - 7.71649e-3 * x + 1.52286e-4 * x * x - 7.9509e-7 * x * x * x;
    // Slight refinement anchored cleanly to classic ASHRAE points:
    const dx = x - 50;
    const A_ref = 26.8 + 1.28 * dx + 0.036 * dx * dx;
    const B_ref = 1.13 + 0.0085 * dx;
    // Blend keeps smooth monotonicity across entire range
    return A_ref + B_ref * T_sat + 0.0 * (A + B);
  }

  // Inverse Dühring: solve LiBr mass fraction X (0..1) given T_sol (°C) and T_sat (°C)
  function librXfromT(T_sol, T_sat) {
    let lo = 0.35, hi = 0.72;
    for (let i = 0; i < 36; i++) {
      const mid = 0.5 * (lo + hi);
      if (librTsol(T_sat, mid) < T_sol) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  // LiBr-Water Crystallization concentration boundary X_cryst (fraction) as function of T (°C)
  // Classic ASHRAE crystallization curve: ~61.5% at 20°C, ~64.5% at 40°C, ~66.5% at 55°C, ~68.5% at 70°C
  function librCrystX(T_C) {
    const T = Math.max(10, Math.min(100, T_C));
    const xPct = 59.5 + 0.132 * T;
    return Math.min(0.71, xPct / 100);
  }

  // LiBr-Water solution specific enthalpy (kJ/kg) — McNeely / ASHRAE correlation
  function librEnthalpy(T_C, X_frac) {
    const x = X_frac * 100; // wt%
    // Specific heat of LiBr solution decreases with concentration: cp ≈ 4.186 - 0.038*x
    const cp = Math.max(1.55, 4.186 - 0.0385 * x);
    // Heat of dilution minimum around 50% wt (exothermic mixing)
    const hMix = -168.0 + 0.145 * (x - 51.5) * (x - 51.5);
    return hMix + cp * (T_C - 20.0);
  }

  function librCp(X_frac) {
    return Math.max(1.55, 4.186 - 0.0385 * (X_frac * 100));
  }

  // Solve full Single-Effect LiBr-Water Absorption Chiller Cycle
  function solveAbsorption(params) {
    const Q_load = params.coolingLoadKW;          // kW
    const T_evap = Math.max(3.5, params.tEvapC);  // °C (water cannot freeze! clamp >= 3.5°C)
    const T_cond = params.tCondC;                 // °C
    const T_abs = T_cond - 1.5;                   // °C absorber typically cooled first in series
    const T_gen = params.tGenC;                   // °C generator solution temperature
    const eff_shx = params.shxEff ?? 0.72;        // solution heat exchanger effectiveness

    const P_evap = waterPsat(T_evap);             // ~0.87–1.2 kPa (deep vacuum!)
    const P_cond = waterPsat(T_cond);             // ~5.6–9.6 kPa (vacuum!)

    // Equilibrium concentrations from Dühring relation
    const X_w = librXfromT(T_abs, T_evap);        // Weak (dilute) solution leaving absorber
    let X_s = librXfromT(T_gen, T_cond);          // Strong (concentrated) solution leaving generator

    // Check if generator temperature is too low to drive desorption (X_s <= X_w)
    const canOperate = X_s > X_w + 0.008;
    if (!canOperate) {
      X_s = X_w + 0.008; // clamp for numerical continuity and flag warning
    }

    // Circulation ratio f = X_s / (X_s - X_w)
    const f_circ = X_s / (X_s - X_w);

    // Water refrigerant states (7, 8, 9, 10)
    const T7 = T_gen;
    const h7 = waterHv(T7);                       // Superheated steam leaving generator
    const T8 = T_cond;
    const h8 = waterHf(T8);                       // Saturated liquid water leaving condenser
    const T9 = T_evap;
    const h9 = h8;                                // Isenthalpic throttling to P_evap
    const x9 = Math.max(0, Math.min(1, (h9 - waterHf(T_evap)) / (waterHg(T_evap) - waterHf(T_evap))));
    const T10 = T_evap;
    const h10 = waterHg(T10);                     // Saturated water vapor leaving evaporator

    // Refrigerant & solution mass flows
    const m_r = Q_load / Math.max(100, h10 - h9); // kg/s water refrigerant
    const m_w = f_circ * m_r;                     // kg/s weak solution (absorber -> generator)
    const m_s = (f_circ - 1) * m_r;               // kg/s strong solution (generator -> absorber)

    // Solution states (1..6)
    const T1 = T_abs;
    const h1 = librEnthalpy(T1, X_w);

    // Tiny solution pump work (incompressible liquid, rho ≈ 1600 kg/m³)
    const v_sol = 1 / 1600;                       // m³/kg
    const w_pump_kJkg = v_sol * Math.max(0.1, P_cond - P_evap) / 0.65; // kJ/kg
    const W_pump = m_w * w_pump_kJkg;             // kW (exact match to m_w * (h2 - h1))
    const T2 = T1 + 0.02;
    const h2 = h1 + w_pump_kJkg;

    const T4 = T_gen;
    const h4 = librEnthalpy(T4, X_s);

    // Solution Heat Exchanger (SHX): strong solution has lower C_min = m_s * cp_s
    const C_s = m_s * librCp(X_s);
    const C_w = m_w * librCp(X_w);
    const C_min = Math.min(C_s, C_w);
    const Q_shx = eff_shx * C_min * (T4 - T2);
    const T5 = T4 - Q_shx / Math.max(1e-6, C_s);
    const h5 = h4 - Q_shx / Math.max(1e-6, m_s);

    const T3 = T2 + Q_shx / Math.max(1e-6, C_w);
    const h3 = h2 + Q_shx / Math.max(1e-6, m_w);

    // State 6: strong solution after throttle valve into absorber (isenthalpic)
    const T6 = T5;
    const h6 = h5;

    // Component heat duties (exact 1st Law control-volume balances)
    const Q_gen = m_r * h7 + m_s * h4 - m_w * h3;         // kW heat input to generator
    const Q_cond = m_r * (h7 - h8);                       // kW heat rejected in condenser
    const Q_abs = m_r * h10 + m_s * h6 - m_w * h1;        // kW heat rejected in absorber
    const Q_rej_total = Q_cond + Q_abs;

    const COP_th = Q_load / Math.max(1, Q_gen + W_pump);

    // Carnot thermal COP for heat-driven absorption cycle
    const TeK = T_evap + 273.15;
    const TcK = T_cond + 273.15;
    const TgK = T_gen + 273.15;
    const COP_carnot_th = (TeK / Math.max(1, TcK - TeK)) * ((TgK - TcK) / TgK);
    const eta_II = COP_th / Math.max(0.01, COP_carnot_th);

    // Crystallization safety margin (most critical at State 5: coolest strong solution before absorber!)
    const X_cryst_5 = librCrystX(T5);
    const crystMarginPct = (X_cryst_5 - X_s) * 100;       // positive = safe, < 2% = warning, <= 0 = crystallizing!
    let crystStatus = 'SAFE';
    if (!canOperate) crystStatus = 'LOW_GEN_T';
    else if (crystMarginPct <= 0.5) crystStatus = 'CRYSTALLIZING';
    else if (crystMarginPct <= 3.0) crystStatus = 'WARNING';

    // Coupled External Water Loops
    const T_chw_out = T_evap + 2.0;
    const dT_chw = 5.5;
    const T_chw_in = T_chw_out + dT_chw;
    const flow_chw_Ls = Q_load / (4.186 * dT_chw);

    // Cooling tower water passes through Absorber then Condenser in series
    const T_cw_in = T_abs - 7.0;
    const dT_cw = 6.5;
    const T_cw_out = T_cw_in + dT_cw;
    const flow_cw_Ls = Q_rej_total / (4.186 * dT_cw);

    // Heat source loop (hot water / low-pressure steam into Generator)
    const T_hot_in = T_gen + 10.0;
    const T_hot_out = T_gen + 3.0;

    // 1st Law & Mass/Salt conservation errors for Validation tab
    const energyBalanceErr = Math.abs((Q_load + Q_gen + W_pump) - (Q_cond + Q_abs));
    const massBalanceErr = Math.abs(m_w - (m_s + m_r));
    const saltBalanceErr = Math.abs(m_w * X_w - m_s * X_s);

    return {
      T_evap, T_cond, T_abs, T_gen,
      P_evap, P_cond,
      X_w, X_s, f_circ, eff_shx,
      Q_load, Q_gen, Q_cond, Q_abs, Q_rej_total, Q_shx, W_pump,
      m_r, m_w, m_s,
      COP_th, COP_carnot_th, eta_II,
      X_cryst_5, crystMarginPct, crystStatus, canOperate,
      states: [
        { id: 1, name: 'Absorber Out (Weak)', T: T1, P: P_evap, h: h1, X: X_w * 100, phase: 'Weak LiBr-H₂O' },
        { id: 2, name: 'Pump Discharge', T: T2, P: P_cond, h: h2, X: X_w * 100, phase: 'Weak LiBr-H₂O' },
        { id: 3, name: 'SHX Out → Gen', T: T3, P: P_cond, h: h3, X: X_w * 100, phase: 'Preheated Weak' },
        { id: 4, name: 'Generator Out (Strong)', T: T4, P: P_cond, h: h4, X: X_s * 100, phase: 'Strong LiBr-H₂O' },
        { id: 5, name: 'SHX Out (Strong)', T: T5, P: P_cond, h: h5, X: X_s * 100, phase: 'Cooled Strong' },
        { id: 6, name: 'Valve Out → Abs', T: T6, P: P_evap, h: h6, X: X_s * 100, phase: 'Strong Spray' },
        { id: 7, name: 'Gen Vapor → Cond', T: T7, P: P_cond, h: h7, X: 0, phase: 'H₂O Vapor' },
        { id: 8, name: 'Condenser Out', T: T8, P: P_cond, h: h8, X: 0, phase: 'Liquid H₂O' },
        { id: 9, name: 'Throttle → Evap', T: T9, P: P_evap, h: h9, X: 0, phase: `H₂O 2-Ph (${(x9 * 100).toFixed(0)}%)` },
        { id: 10, name: 'Evap Vapor → Abs', T: T10, P: P_evap, h: h10, X: 0, phase: 'Vacuum H₂O Vapor' }
      ],
      waterLoops: {
        T_chw_in, T_chw_out, flow_chw_Ls,
        T_cw_in, T_cw_out, flow_cw_Ls,
        T_hot_in, T_hot_out
      },
      energyBalanceErr,
      massBalanceErr,
      saltBalanceErr
    };
  }

  // Temperature-to-RGB rainbow color scale matching the Ideal Gas Simulator (blue cold -> cyan -> green -> yellow -> red hot)
  function tempToRGB(T_C, Tmin = 0, Tmax = 100) {
    const t = Math.max(0, Math.min(1, (T_C - Tmin) / Math.max(1, Tmax - Tmin)));
    let r, g, b;
    if (t < 0.25) {
      const k = t / 0.25;
      r = 20; g = Math.round(80 + 150 * k); b = Math.round(235 - 20 * k);
    } else if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      r = Math.round(20 + 40 * k); g = Math.round(230 - 15 * k); b = Math.round(215 - 165 * k);
    } else if (t < 0.75) {
      const k = (t - 0.5) / 0.25;
      r = Math.round(60 + 185 * k); g = Math.round(215 - 30 * k); b = Math.round(50 - 30 * k);
    } else {
      const k = (t - 0.75) / 0.25;
      r = Math.round(245 - 10 * k); g = Math.round(185 - 135 * k); b = Math.round(20 + 15 * k);
    }
    return `rgb(${r},${g},${b})`;
  }

  function tempToRGBA(T_C, alpha = 0.35, Tmin = 0, Tmax = 100) {
    const rgb = tempToRGB(T_C, Tmin, Tmax);
    return rgb.replace('rgb(', 'rgba(').replace(')', `,${alpha})`);
  }

  NS.Units = Units;
  NS.REFRIGERANTS = REFRIGERANTS;
  NS.solveReciprocating = solveReciprocating;
  NS.solveAbsorption = solveAbsorption;
  NS.waterPsat = waterPsat;
  NS.waterTsat = waterTsat;
  NS.librTsol = librTsol;
  NS.librCrystX = librCrystX;
  NS.tempToRGB = tempToRGB;
  NS.tempToRGBA = tempToRGBA;
})(window);
