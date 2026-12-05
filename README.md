# Chiller-Simulation-2026-12

Interactive HTML5 Canvas 2D laboratory simulation comparing a complete operating cycle for two commercial air conditioning chillers delivering the same cooling load:

1. **Reciprocating Vapor-Compression Chiller** (work-driven; supports **R-134a**, **R-410A**, **R-1234ze(E)**, and **R-32**)
2. **LiBr–Water Single-Effect Absorption Chiller** (heat-driven; deep vacuum with live **crystallization margin** monitoring)

## Features

- **Side-by-Side & Deep-Dive Modes**: Compare both cycles simultaneously or inspect one chiller with full engineering state-point tables.
- **Particle & Phase-Change Visualization**: Animated reciprocating piston with reed valves, condensing/boiling phase transitions, LiBr solution ions, and `Particles | Continuum` toggle.
- **Live Synced Thermodynamic Diagrams**: Real-time $P$–$h$ diagram with saturation dome, Dühring ($P$–$T$–$X$) equilibrium chart with crystallization boundary, and Energy Balance Comparison chart.
- **Hardware & Cutaways Tab**: True-to-scale elevation comparison (~350 kW / 100 RT with a 1.75 m technician silhouette), open-licensed real-world photographs with physical scale context, and interactive engineering cutaways of both chillers.
- **SI & US/HVAC Unit Toggle**: Switch live between SI (`°C`, `kPa`, `kW`, `m`, `t`) and US/HVAC (`°F`, `psia`, `RT`, `ft`, `lb`).
- **Live Automated Validation Suite**: Continuously verifies First Law energy balances, Second Law Carnot COP bounds, isenthalpic throttling, and LiBr mass/salt conservation.

## Credits & AI Provenance

This project separates **human authorship and legal ownership** from **AI tool and model provenance**.

- **Human Author & Copyright Holder:** **James E. Mitchell** — *Concept, Domain Director* (project concept, thermodynamic direction, scope, review, and copyright stewardship).
- **AI Tool & Model Provenance:** **Google Antigravity** (*Gemini 4 Neon*) — thermodynamic cycle models, particle/phase-change visualization, engineering cutaways, synced charts, layout, page design, automated validation suite, and coding.
- **Third-Party Software Libraries:** None (zero external dependencies; plain HTML, CSS, JavaScript, and HTML5 Canvas 2D API).
- **Open-Licensed Hardware Photographs (self-hosted in `images/`, retaining their respective Creative Commons licenses separately from the MIT-licensed code):**
  - `images/bitzer-recip-compressor.jpg` (*Cold Room Condensing Unit - Bitzer Compressor.jpg*, BITZER semi-hermetic reciprocating compressor) by **Mesadbal**, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cold_Room_Condensing_Unit_-_Bitzer_Compressor.jpg).
  - `images/libr-absorption-chiller.jpg` (*Absorptionskältemaschine am Transporter.jpg*, 1.4 MW industrial LiBr–water absorption chiller & LiBr drums) by **Sensenschmied**, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Absorptionsk%C3%A4ltemaschine_am_Transporter.jpg).
- **Non-Proprietary Manufacturer Credits:** All engineering cutaways and scale elevations are original MIT-licensed illustrations. Referenced manufacturers (BITZER, Carrier, Trane, York / Johnson Controls, Copeland, Thermax, BROAD, Yazaki, Shuangliang) are credited strictly for public nominal sizing context; no proprietary drawings or data are used.
- **Repository:** [https://github.com/Aengineerdu/Chiller-Simulation-2026-12](https://github.com/Aengineerdu/Chiller-Simulation-2026-12)
- **License:** MIT License (`© 2026 James E. Mitchell` — see [LICENSE](LICENSE)). Only the human author appears in `LICENSE`, as AI systems are tools and cannot hold copyright.
- **Contact:** mitcheje@drexel.edu
