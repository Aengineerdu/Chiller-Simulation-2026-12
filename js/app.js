/* Main UI Controller & Animation Loop — Chiller Cycle Simulator */
(function (global) {
  'use strict';

  const NS = (global.ChillerSim = global.ChillerSim || {});

  const DEFAULTS = {
    coolingLoadKW: 350,
    tEvapC: 5.5,
    tCondC: 38.0,
    refrigerant: 'R134a',
    etaIsentropic: 0.78,
    superheatK: 5.0,
    subcoolK: 4.0,
    tGenC: 88.0,
    shxEff: 0.72
  };

  const WALKTHROUGH_STAGES = [
    {
      title: 'Stage 1 of 4 — Evaporation (Delivering Building Cooling)',
      desc: 'Both chillers absorb the exact same building cooling load from the chilled-water loop. The reciprocating chiller boils high-pressure refrigerant (~350–950 kPa), while the LiBr–H₂O chiller boils pure water at ~5.5 °C by holding the lower shell under deep vacuum (~0.9 kPa)!'
    },
    {
      title: 'Stage 2 of 4 — Mechanical Compression vs. Chemical Absorption + Thermal Regeneration',
      desc: 'This is the core difference! The reciprocating chiller uses an electric motor and piston to mechanically compress vapor (high shaft work, high COP). The chemistry-based chiller absorbs water vapor into hygroscopic LiBr salt, pumps the liquid with <0.2 kW of electricity, and uses heat in the Generator to boil the water back out.'
    },
    {
      title: 'Stage 3 of 4 — Condensation (Rejecting Heat to Cooling Tower)',
      desc: 'High-pressure vapor condenses back into liquid by rejecting heat to cooling-tower water. Notice that the LiBr–H₂O chiller rejects nearly twice as much total heat (Condenser + Absorber) because it must reject both the building cooling load AND the thermal energy added in the Generator.'
    },
    {
      title: 'Stage 4 of 4 — Expansion / Throttling (Resetting Low Pressure)',
      desc: 'High-pressure liquid expands isenthalpically through a throttling valve (TXV or orifice) back down to evaporator pressure. A fraction flashes into cold vapor, cooling the remaining liquid so it is ready to absorb building heat again.'
    }
  ];

  const state = {
    tab: 'sim',
    viewMode: 'side',       // 'side' | 'recip' | 'absorp'
    unitSys: 'SI',          // 'SI' | 'US'
    visualMode: 'particles',// 'particles' | 'continuum'
    playing: true,
    speed: 1.0,
    walkthrough: false,
    wtStage: 0,
    params: Object.assign({}, DEFAULTS),
    recipData: null,
    absorpData: null,
    cyclePhase: 0,
    elapsed: 0
  };

  const el = (id) => document.getElementById(id);

  let recipRenderer, absorpRenderer;

  function recompute() {
    state.recipData = NS.solveReciprocating(state.params);
    state.absorpData = NS.solveAbsorption(state.params);
    updateReadouts();
    updateValidationTab();
  }

  function buildRecipTableHTML(data, sys) {
    const U = NS.Units;
    const rows = data.states.map(s => `
      <tr>
        <td><strong>${s.id}</strong></td>
        <td>${s.name}</td>
        <td class="num">${U.fmtT(s.T, sys, 1)}</td>
        <td class="num">${U.fmtP(s.P, sys, 0)}</td>
        <td class="num">${U.enthalpy(s.h, sys).toFixed(1)}</td>
        <td>${s.phase}</td>
      </tr>
    `).join('');
    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th><th>State</th>
            <th class="num">T</th><th class="num">P</th>
            <th class="num">h (${U.enthalpyUnit(sys)})</th><th>Phase</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function buildAbsorpTableHTML(data, sys) {
    const U = NS.Units;
    const rows = data.states.map(s => `
      <tr>
        <td><strong>${s.id}</strong></td>
        <td>${s.name}</td>
        <td class="num">${U.fmtT(s.T, sys, 1)}</td>
        <td class="num">${U.fmtP(s.P, sys, 2)}</td>
        <td class="num">${s.X > 0 ? s.X.toFixed(1) + '%' : '0% (H₂O)'}</td>
        <td>${s.phase}</td>
      </tr>
    `).join('');
    return `
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th><th>State</th>
            <th class="num">T</th><th class="num">P</th>
            <th class="num">LiBr %</th><th>Phase</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function updateReadouts() {
    const U = NS.Units;
    const sys = state.unitSys;
    const r = state.recipData;
    const a = state.absorpData;

    // Slider labels
    el('valLoad').textContent = U.fmtQ(state.params.coolingLoadKW, sys, 0);
    el('valTevap').textContent = U.fmtT(state.params.tEvapC, sys, 1);
    el('valTcond').textContent = U.fmtT(state.params.tCondC, sys, 1);
    el('valEtaIs').textContent = `${Math.round(state.params.etaIsentropic * 100)}%`;
    el('valSuperheat').textContent = `${U.deltaTemp(state.params.superheatK, sys).toFixed(1)} ${sys === 'US' ? '°F' : 'K'}`;
    el('valTgen').textContent = U.fmtT(state.params.tGenC, sys, 1);
    el('valShx').textContent = `${Math.round(state.params.shxEff * 100)}%`;

    // KPI Strip
    el('kpiLoad').textContent = U.fmtQ(r.Q_load, sys, 1);
    el('kpiLoadSub').textContent = `CHW: ${U.fmtT(r.waterLoops.T_chw_in, sys, 1)} → ${U.fmtT(r.waterLoops.T_chw_out, sys, 1)}`;

    el('kpiRecipCOP').textContent = r.COP.toFixed(2);
    el('kpiRecipWork').textContent = `W_comp = ${r.W_comp.toFixed(1)} kW (${r.kwPerTon.toFixed(2)} kW/RT)`;

    el('kpiAbsorpCOP').textContent = a.COP_th.toFixed(2);
    el('kpiAbsorpHeat').textContent = `Q_gen = ${U.fmtQ(a.Q_gen, sys, 0)} · W_p = ${a.W_pump.toFixed(2)} kW`;

    el('kpiRecipRej').textContent = U.fmtQ(r.Q_cond, sys, 1);
    el('kpiRecipPR').textContent = `PR = ${r.pressureRatio.toFixed(2)} · ṁ = ${U.massFlow(r.m_dot, sys).toFixed(2)} ${U.massFlowUnit(sys)}`;

    el('kpiAbsorpRej').textContent = U.fmtQ(a.Q_rej_total, sys, 1);
    el('kpiCrystStatus').textContent = `Crystallization: ${a.crystStatus} (${a.crystMarginPct.toFixed(1)}% margin)`;

    // Pane Badges
    el('badgeRef').textContent = r.ref.id;
    const badgeCryst = el('badgeCryst');
    badgeCryst.textContent = a.crystStatus === 'SAFE' ? 'SAFE' : a.crystStatus;
    badgeCryst.className = 'badge ' + (
      a.crystStatus === 'SAFE' ? 'orange' :
      a.crystStatus === 'WARNING' ? 'warn' : 'danger'
    );

    // Side-by-side Physics Contrast Box & Constant Bars
    const elecRatio = r.W_comp / Math.max(0.01, a.W_pump);
    const rejRatio = a.Q_rej_total / Math.max(1, r.Q_cond);
    el('contrastSummary').innerHTML =
      `To deliver <strong>${U.fmtQ(r.Q_load, sys, 1)}</strong> of cooling, the reciprocating chiller uses ` +
      `<strong>${r.W_comp.toFixed(1)} kW</strong> of electricity (<code>${elecRatio.toFixed(0)}×</code> more electric power than the ` +
      `absorption pump's <strong>${a.W_pump.toFixed(2)} kW</strong>), whereas the LiBr–H₂O chiller requires ` +
      `<strong>${U.fmtQ(a.Q_gen, sys, 1)}</strong> of thermal heat and a <strong>${rejRatio.toFixed(2)}×</strong> larger cooling tower.`;

    el('refConstBar').innerHTML =
      `<span><strong>${r.ref.name}</strong> (${r.ref.formula})</span>` +
      `<span>M = ${r.ref.M} g/mol · T_c = ${U.fmtT(r.ref.Tc, sys, 1)} · GWP = ${r.ref.GWP}</span>`;

    el('absorpConstBar').innerHTML =
      `<span>Circ. Ratio f = ${a.f_circ.toFixed(1)}</span>` +
      `<span>X_w = ${(a.X_w * 100).toFixed(1)}% · X_s = ${(a.X_s * 100).toFixed(1)}%</span>`;

    // State-point tables
    const recipTable = buildRecipTableHTML(r, sys);
    const absorpTable = buildAbsorpTableHTML(a, sys);
    el('sideTableRecip').innerHTML = recipTable;
    el('sideTableAbsorp').innerHTML = absorpTable;

    if (state.viewMode === 'recip') {
      el('ddTableTitle').textContent = `Reciprocating State Points (${r.ref.id})`;
      el('ddTableContainer').innerHTML = recipTable;
    } else if (state.viewMode === 'absorp') {
      el('ddTableTitle').textContent = 'LiBr–Water Absorption State Points (1–10)';
      el('ddTableContainer').innerHTML = absorpTable;
    }
  }

  function updateValidationTab() {
    const checks = NS.runValidationSuite(state.params, state.recipData, state.absorpData);
    const passed = checks.filter(c => c.pass).length;
    el('validationSummary').innerHTML =
      `<span class="${passed === checks.length ? 'pass' : 'fail'}">` +
      `${passed} / ${checks.length} automated thermodynamic checks PASSED` +
      `</span> at current operating conditions (${state.recipData.ref.id}, Q = ${state.params.coolingLoadKW} kW).`;

    el('validationTableBody').innerHTML = checks.map(c => `
      <tr>
        <td><strong>${c.chiller}</strong></td>
        <td>${c.test}</td>
        <td><code>${c.expected}</code></td>
        <td>${c.measured}</td>
        <td class="${c.pass ? 'pass' : 'fail'}">${c.pass ? 'PASS' : 'FAIL'}</td>
      </tr>
    `).join('');
  }

  function setTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll('#mainNav button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'tab-' + tabName);
    });
    // Light reading theme on Hardware, Validation & Credits (exact Ideal Gas Simulator pattern)
    document.body.classList.toggle('light-page', tabName === 'hardware' || tabName === 'validation' || tabName === 'credits');
    if (tabName === 'hardware' && NS.HardwareUI) {
      NS.HardwareUI.render();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    el('viewSide').classList.toggle('on', mode === 'side');
    el('viewRecip').classList.toggle('on', mode === 'recip');
    el('viewAbsorp').classList.toggle('on', mode === 'absorp');

    const layout = el('simLayout');
    const paneRecip = el('paneRecip');
    const paneAbsorp = el('paneAbsorp');
    const paneDD = el('paneDeepDive');
    const cardSideCmp = el('cardSideCompare');
    const sideTables = el('sideTablesDetails');

    if (mode === 'side') {
      layout.className = 'sim-grid-side';
      paneRecip.style.display = '';
      paneAbsorp.style.display = '';
      el('cvPh').parentElement.style.display = '';
      el('cvDuhring').parentElement.style.display = '';
      paneDD.style.display = 'none';
      cardSideCmp.style.display = '';
      sideTables.style.display = '';
    } else if (mode === 'recip') {
      layout.className = 'sim-grid-single';
      paneRecip.style.display = '';
      paneAbsorp.style.display = 'none';
      el('cvPh').parentElement.style.display = 'none';
      paneDD.style.display = '';
      cardSideCmp.style.display = 'none';
      sideTables.style.display = 'none';
      el('ddChartTitle').textContent = 'Reciprocating Pressure–Enthalpy (P–h) Diagram';
    } else {
      layout.className = 'sim-grid-single';
      paneRecip.style.display = 'none';
      paneAbsorp.style.display = '';
      el('cvDuhring').parentElement.style.display = 'none';
      paneDD.style.display = '';
      cardSideCmp.style.display = 'none';
      sideTables.style.display = 'none';
      el('ddChartTitle').textContent = 'LiBr–Water Dühring (P–T–X) Equilibrium Chart';
    }
    updateReadouts();
  }

  function setWalkthrough(active, stageIdx) {
    state.walkthrough = active;
    if (typeof stageIdx === 'number') {
      state.wtStage = (stageIdx + WALKTHROUGH_STAGES.length) % WALKTHROUGH_STAGES.length;
    }
    el('walkthroughBar').classList.toggle('active', active);
    el('btnWalkthrough').classList.toggle('big', active);
    if (active) {
      const st = WALKTHROUGH_STAGES[state.wtStage];
      el('wtStageTitle').textContent = st.title;
      el('wtStageDesc').textContent = st.desc;
    }
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('#mainNav button').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.jump));
    });
    el('btnStartSim').addEventListener('click', () => setTab('sim'));
    el('btnStartWalkthrough').addEventListener('click', () => {
      setTab('sim');
      setViewMode('side');
      setWalkthrough(true, 0);
    });

    // Units
    el('unitSI').addEventListener('click', () => {
      state.unitSys = 'SI';
      el('unitSI').classList.add('on');
      el('unitUS').classList.remove('on');
      updateReadouts();
      if (NS.HardwareUI) NS.HardwareUI.render();
    });
    el('unitUS').addEventListener('click', () => {
      state.unitSys = 'US';
      el('unitUS').classList.add('on');
      el('unitSI').classList.remove('on');
      updateReadouts();
      if (NS.HardwareUI) NS.HardwareUI.render();
    });

    // View Modes
    el('viewSide').addEventListener('click', () => setViewMode('side'));
    el('viewRecip').addEventListener('click', () => setViewMode('recip'));
    el('viewAbsorp').addEventListener('click', () => setViewMode('absorp'));

    // Visual Mode
    el('visParticles').addEventListener('click', () => {
      state.visualMode = 'particles';
      el('visParticles').classList.add('on');
      el('visContinuum').classList.remove('on');
    });
    el('visContinuum').addEventListener('click', () => {
      state.visualMode = 'continuum';
      el('visContinuum').classList.add('on');
      el('visParticles').classList.remove('on');
    });

    // Playback & Walkthrough
    el('btnPlayPause').addEventListener('click', () => {
      state.playing = !state.playing;
      el('btnPlayPause').textContent = state.playing ? 'Pause' : 'Play';
    });
    el('slSpeed').addEventListener('input', (e) => {
      state.speed = parseFloat(e.target.value);
      el('valSpeed').textContent = `${state.speed.toFixed(2).replace(/\.00$/, '.0')}×`;
    });
    el('btnWalkthrough').addEventListener('click', () => setWalkthrough(!state.walkthrough, 0));
    el('wtPrev').addEventListener('click', () => setWalkthrough(true, state.wtStage - 1));
    el('wtNext').addEventListener('click', () => setWalkthrough(true, state.wtStage + 1));
    el('wtClose').addEventListener('click', () => setWalkthrough(false));

    el('btnReset').addEventListener('click', () => {
      state.params = Object.assign({}, DEFAULTS);
      el('slLoad').value = DEFAULTS.coolingLoadKW;
      el('slTevap').value = DEFAULTS.tEvapC;
      el('slTcond').value = DEFAULTS.tCondC;
      el('selRef').value = DEFAULTS.refrigerant;
      el('slEtaIs').value = Math.round(DEFAULTS.etaIsentropic * 100);
      el('slSuperheat').value = DEFAULTS.superheatK;
      el('slTgen').value = DEFAULTS.tGenC;
      el('slShx').value = Math.round(DEFAULTS.shxEff * 100);
      el('slSpeed').value = 1;
      state.speed = 1;
      el('valSpeed').textContent = '1.0×';
      recompute();
    });

    // Parameter Sliders
    el('slLoad').addEventListener('input', (e) => { state.params.coolingLoadKW = parseFloat(e.target.value); recompute(); });
    el('slTevap').addEventListener('input', (e) => { state.params.tEvapC = parseFloat(e.target.value); recompute(); });
    el('slTcond').addEventListener('input', (e) => { state.params.tCondC = parseFloat(e.target.value); recompute(); });
    el('selRef').addEventListener('change', (e) => { state.params.refrigerant = e.target.value; recompute(); });
    el('slEtaIs').addEventListener('input', (e) => { state.params.etaIsentropic = parseFloat(e.target.value) / 100; recompute(); });
    el('slSuperheat').addEventListener('input', (e) => { state.params.superheatK = parseFloat(e.target.value); recompute(); });
    el('slTgen').addEventListener('input', (e) => { state.params.tGenC = parseFloat(e.target.value); recompute(); });
    el('slShx').addEventListener('input', (e) => { state.params.shxEff = parseFloat(e.target.value) / 100; recompute(); });
  }

  let lastTs = 0;
  function animate(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    state.elapsed += dt;
    if (state.playing) {
      state.cyclePhase = (state.cyclePhase + dt * 0.16 * state.speed) % 1;
    }

    if (state.tab === 'sim') {
      recipRenderer.step(dt, state.speed, state.playing);
      absorpRenderer.step(dt, state.speed, state.playing);

      const renderOpts = {
        unitSys: state.unitSys,
        visualMode: state.visualMode,
        highlightStage: state.walkthrough ? state.wtStage : -1,
        time: state.elapsed
      };

      if (state.viewMode === 'side') {
        recipRenderer.render(state.recipData, renderOpts);
        absorpRenderer.render(state.absorpData, renderOpts);
        NS.drawPhDiagram(el('cvPh'), state.recipData, state.unitSys, state.cyclePhase);
        NS.drawDuhringChart(el('cvDuhring'), state.absorpData, state.unitSys, state.cyclePhase);
        NS.drawEnergyComparisonChart(el('cvSideCompare'), state.recipData, state.absorpData, state.unitSys);
      } else if (state.viewMode === 'recip') {
        recipRenderer.render(state.recipData, renderOpts);
        NS.drawPhDiagram(el('cvDeepThermo'), state.recipData, state.unitSys, state.cyclePhase);
        NS.drawEnergyComparisonChart(el('cvDeepCompare'), state.recipData, state.absorpData, state.unitSys);
      } else {
        absorpRenderer.render(state.absorpData, renderOpts);
        NS.drawDuhringChart(el('cvDeepThermo'), state.absorpData, state.unitSys, state.cyclePhase);
        NS.drawEnergyComparisonChart(el('cvDeepCompare'), state.recipData, state.absorpData, state.unitSys);
      }
    }

    requestAnimationFrame(animate);
  }

  function init() {
    recipRenderer = new NS.RecipCanvasRenderer(el('cvRecip'));
    absorpRenderer = new NS.AbsorpCanvasRenderer(el('cvAbsorp'));
    bindEvents();
    recompute();
    setViewMode('side');
    if (NS.HardwareUI) {
      NS.HardwareUI.init(() => state.unitSys);
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener('DOMContentLoaded', init);
})(window);
