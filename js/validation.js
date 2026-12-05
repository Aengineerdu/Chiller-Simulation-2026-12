/* Live Automated Thermodynamic Validation Suite */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  function runValidationSuite(params, recip, absorp) {
    const checks = [];

    // 1. Reciprocating First Law Energy Balance: Q_evap + W_comp = Q_cond
    const rErrRel = recip.energyBalanceErr / Math.max(1, recip.Q_cond);
    checks.push({
      chiller: 'Reciprocating',
      test: 'First Law Energy Balance (Q_evap + W_comp = Q_cond)',
      expected: '|ΔE| / Q_cond < 10⁻⁶',
      measured: `${rErrRel.toExponential(2)} (${recip.Q_load.toFixed(2)} + ${recip.W_comp.toFixed(2)} = ${recip.Q_cond.toFixed(2)} kW)`,
      pass: rErrRel < 1e-6
    });

    // 2. Reciprocating Second Law Carnot Ceiling: COP < COP_Carnot
    checks.push({
      chiller: 'Reciprocating',
      test: 'Second Law Carnot COP Bound (0 < COP < COP_Carnot)',
      expected: `COP < ${recip.COP_carnot.toFixed(2)}`,
      measured: `COP = ${recip.COP.toFixed(2)} (η_II = ${(recip.eta_II * 100).toFixed(1)}%)`,
      pass: recip.COP > 0 && recip.COP < recip.COP_carnot
    });

    // 3. Reciprocating Isenthalpic Expansion Valve: h4 = h3
    const dhValve = Math.abs(recip.states[3].h - recip.states[2].h);
    checks.push({
      chiller: 'Reciprocating',
      test: 'Isenthalpic Throttling Across TXV (h₄ = h₃)',
      expected: '|h₄ − h₃| < 10⁻⁶ kJ/kg',
      measured: `${dhValve.toExponential(2)} kJ/kg (x₄ = ${(recip.states[3].x * 100).toFixed(1)}%)`,
      pass: dhValve < 1e-6 && recip.states[3].x > 0 && recip.states[3].x < 1
    });

    // 4. All 4 Refrigerants Parametric Convergence Check
    const allRefsOk = Object.keys(NS.REFRIGERANTS).every(id => {
      const r = NS.solveReciprocating(Object.assign({}, params, { refrigerant: id }));
      return Number.isFinite(r.COP) && r.COP > 1.0 && r.COP < r.COP_carnot && r.energyBalanceErr < 1e-6;
    });
    checks.push({
      chiller: 'Reciprocating',
      test: 'All 4 Refrigerants Converge Cleanly (R-134a, R-410A, R-1234ze, R-32)',
      expected: '4 / 4 valid cycles',
      measured: allRefsOk ? '4 / 4 valid cycles' : 'Failed on one or more refrigerants',
      pass: allRefsOk
    });

    // 5. Absorption First Law Energy Balance: Q_evap + Q_gen + W_pump = Q_cond + Q_abs
    const aErrRel = absorp.energyBalanceErr / Math.max(1, absorp.Q_rej_total);
    checks.push({
      chiller: 'LiBr–H₂O',
      test: 'First Law Energy Balance (Q_evap + Q_gen + W_pump = Q_cond + Q_abs)',
      expected: '|ΔE| / Q_rej < 10⁻⁶',
      measured: `${aErrRel.toExponential(2)} (${(absorp.Q_load + absorp.Q_gen + absorp.W_pump).toFixed(2)} = ${absorp.Q_rej_total.toFixed(2)} kW)`,
      pass: aErrRel < 1e-6
    });

    // 6. Absorption Second Law Thermal Carnot Ceiling: COP_th < COP_Carnot,th
    checks.push({
      chiller: 'LiBr–H₂O',
      test: 'Second Law Thermal Carnot Bound (0 < COP_th < COP_Carnot,th)',
      expected: `COP_th < ${absorp.COP_carnot_th.toFixed(2)}`,
      measured: `COP_th = ${absorp.COP_th.toFixed(2)} (η_II = ${(absorp.eta_II * 100).toFixed(1)}%)`,
      pass: absorp.COP_th > 0 && absorp.COP_th < absorp.COP_carnot_th
    });

    // 7. Absorption Mass & LiBr Salt Conservation
    const massOk = absorp.massBalanceErr < 1e-9 && absorp.saltBalanceErr < 1e-9;
    checks.push({
      chiller: 'LiBr–H₂O',
      test: 'Total Mass & LiBr Salt Conservation (ṁ_w = ṁ_s + ṁ_r; ṁ_w X_w = ṁ_s X_s)',
      expected: 'Residuals < 10⁻⁹ kg/s',
      measured: `Δṁ = ${absorp.massBalanceErr.toExponential(1)}, Δ(ṁX) = ${absorp.saltBalanceErr.toExponential(1)}`,
      pass: massOk
    });

    // 8. Absorption Vacuum Operation & Solution Pump Work Dominance
    const vacOk = absorp.P_evap < absorp.P_cond && absorp.P_cond < 30.0 && absorp.W_pump < 0.01 * absorp.Q_gen;
    checks.push({
      chiller: 'LiBr–H₂O',
      test: 'Deep Vacuum Operation & Negligible Pump Work (W_pump ≪ Q_gen)',
      expected: 'P_evap < P_cond < 30 kPa; W_pump < 1% Q_gen',
      measured: `P_e=${absorp.P_evap.toFixed(2)} kPa, P_c=${absorp.P_cond.toFixed(2)} kPa, W_p/Q_g=${((absorp.W_pump / absorp.Q_gen) * 100).toFixed(3)}%`,
      pass: vacOk
    });

    return checks;
  }

  NS.runValidationSuite = runValidationSuite;
})(window);
