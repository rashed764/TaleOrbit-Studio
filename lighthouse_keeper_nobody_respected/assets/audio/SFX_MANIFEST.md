# Sound Effects & Audio Assets — Session 1 Preparation

> **Manifest Note:** `asset_manifest.json` validates visual/3D runtime files (`glb, gltf, png, jpg, ...`). Audio SFX files are staged cleanly in `assets/audio/` and tracked here with verified license evidence (`references/license_evidence/wikimedia_evidence.json`) so Session 2 (`soundDesign.ts` / `audioPlan.ts`) can mix them without blocking 3D asset readiness.

## 1. Acquired & License-Verified Audio Files (`assets/audio/`)

| ID | Category | Local File | Source & Creator | License | Attribution Required | Target Beats |
| --- | --- | --- | --- | --- | --- | --- |
| `SFX-01` | Storm wind | `assets/audio/sfx_storm_wind_killiney_cc0.ogg` | Wikimedia Commons (`Killiney Hill Storm Floris 20250804 1537.ogg`) | **CC0 1.0** | No | Beats 3–7 |
| `SFX-02` | Heavy rain & thunder ambience | `assets/audio/sfx_rain_thunder_veranda_pd.ogg` | Wikimedia Commons (`Rain on a veranda and t.ogg`) | **Public Domain** | No | Beats 3–7 |
| `SFX-03` | Crashing ocean waves | `assets/audio/sfx_ocean_waves_crushing_ccby3.ogg` | Wikimedia Commons (`Oceanwavescrushing.ogg`) | **CC BY 3.0** | **Yes** — check creator field in `references/license_evidence/wikimedia_evidence.json` | Beats 1, 3, 4, 6, 7 |
| `SFX-04` | Thunderclap / lightning strike | `assets/audio/sfx_thunderclap_ccby4.wav` | Wikimedia Commons (`Nosferatu thunderclap - Richard Humphries.wav`), Richard Humphries | **CC BY 4.0** | **Yes** — "Richard Humphries, CC BY 4.0 (via Wikimedia Commons)" | Beat 4 (`00:31.6`) |
| `SFX-05` | Lighthouse foghorn / maritime warning | `assets/audio/sfx_lighthouse_foghorn_cc0.ogg` | Wikimedia Commons (`Original foghorn at East Brother Island Lighthouse.ogg`) | **CC0 1.0** | No | Beats 2, 6, 7 |
| `SFX-06` | Harbor fog signal / boat horn | `assets/audio/sfx_harbor_fog_signal_cc0.ogg` | Wikimedia Commons (`Fog signal Bremerhaven.ogg`) | **CC0 1.0** | No | Beats 2, 7, 8 |

## 2. Remaining SFX Categories (Procedural Synthesis Ready or Session 2 Supply)

The following specialized spot SFX were not found with verified direct CC0 downloads on Wikimedia Commons during Session 1. Session 2's Web Audio / `soundDesign.ts` procedural synthesizer already covers or can synthesize these deterministically, or user/library SFX can be dropped in before final mix:

| Category | Beats | Status | Session 2 Fallback / Action |
| --- | --- | --- | --- |
| **Coastal breeze & calm harbor ambience (Seagulls / rigging creaks)** | Beats 1, 2, 8 | Partial (`SFX-03` low-passed) | Synthesize calm lapping water & gull calls or supply clean CC0 coastal morning loop. |
| **Generator electrical power-down / transformer hum drop** | Beat 4 (`00:34.1`) | Missing external file | Synthesize descending 60Hz hum + relay clunk via Web Audio (`soundDesign.ts`). |
| **Dusty cabinet hinge creak & wooden door open** | Beat 5 (`00:42.0`) | Missing external file | Synthesize resonant woody creak or record/supply Foley WAV. |
| **Oil burner ignition (match strike + pressurized kerosene whoosh)** | Beat 5 (`00:51.1`) | Missing external file | Synthesize filtered white-noise ignition burst + low burner hiss. |
| **Mechanical gear cranking & clockwork ratchet** | Beats 1, 5 (`00:52.5`) | Missing external file | Synthesize metallic click-ratchet train synced to `HandCrankPivot` / `MainGearPivot` RPM. |
| **Fishing boat diesel chug** | Beats 2, 3, 7 | Missing external file | Synthesize low-pass rhythmic thump synced to `VEH-01` proximity. |
