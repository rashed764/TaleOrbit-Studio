# Licenses & Attribution — The Lighthouse Keeper Nobody Respected

> **Scope note:** This file documents preliminary production license checks and attribution obligations for all prepared assets, HDRIs, audio SFX, and visual study references in `LIGHTHOUSE-KEEPER-NOBODY-RESPECTED`. It is a production audit record, not legal advice. Every external asset links to saved evidence under `references/license_evidence/`.

---

## 1. Original Procedural 3D Models (`ORIGINAL_READY` — 16 Assets)

Created from scratch for this project using independent procedural geometry and flat/faceted coastal materials (`.glb` runtime files + editable `.gltf` sources in `assets/custom_models/`). No external restricted geometry or textures were copied or traced.

| ID | Asset Name | Runtime File | Editable Source | Origin | Commercial Use | Modification | Attribution |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ENV-01` | Coastal rocky peninsula, cliffs & channel danger rocks | `assets/environments/ENV-01_coastal_cliff_peninsula.glb` | `assets/custom_models/ENV-01_coastal_cliff_peninsula.gltf` | Original procedural | Yes | Yes | Not required |
| `ENV-02` | Coastal ocean storm surface & harbor breakwater wall | `assets/environments/ENV-02_coastal_ocean_surface.glb` | `assets/custom_models/ENV-02_coastal_ocean_surface.gltf` | Original procedural | Yes | Yes | Not required |
| `ENV-03` | Storm cloud deck, rain streaks & lightning strike pivot | `assets/environments/ENV-03_storm_clouds_and_rain.glb` | `assets/custom_models/ENV-03_storm_clouds_and_rain.gltf` | Original procedural | Yes | Yes | Not required |
| `ENV-04` | Restrained coastal harbor village cottages cluster | `assets/buildings/ENV-04_harbor_village_cluster.glb` | `assets/custom_models/ENV-04_harbor_village_cluster.gltf` | Original procedural | Yes | Yes | Not required |
| `BLDG-01` | Coastal masonry lighthouse tower & glazed lantern room | `assets/buildings/BLDG-01_lighthouse_tower.glb` | `assets/custom_models/BLDG-01_lighthouse_tower.gltf` | Original procedural | Yes | Yes | Not required |
| `BLDG-02` | Lighthouse interior cutaway & spiral stone staircase | `assets/buildings/BLDG-02_lighthouse_spiral_staircase.glb` | `assets/custom_models/BLDG-02_lighthouse_spiral_staircase.gltf` | Original procedural | Yes | Yes | Not required |
| `MECH-01` | Rotating Fresnel lens & brass carriage assembly | `assets/machinery/MECH-01_fresnel_lens_assembly.glb` | `assets/custom_models/MECH-01_fresnel_lens_assembly.gltf` | Original procedural | Yes | Yes | Not required |
| `MECH-02` | Hand-wound mechanical clockwork gear train & fly-governor | `assets/machinery/MECH-02_mechanical_gear_system.glb` | `assets/custom_models/MECH-02_mechanical_gear_system.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-01` | Emergency pressurized oil vapor burner lamp | `assets/props/PROP-01_emergency_oil_burner.glb` | `assets/custom_models/PROP-01_emergency_oil_burner.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-02` | Diesel backup generator & electrical breaker cabinet | `assets/machinery/PROP-02_generator_and_breakers.glb` | `assets/custom_models/PROP-02_generator_and_breakers.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-03` | Dusty emergency equipment cabinet with hinged doors | `assets/props/PROP-03_emergency_cabinet.glb` | `assets/custom_models/PROP-03_emergency_cabinet.gltf` | Original procedural | Yes | Yes | Not required |
| `VEH-01` | Low-poly coastal wooden fishing boat (trawler) | `assets/vehicles/VEH-01_fishing_boat.glb` | `assets/custom_models/VEH-01_fishing_boat.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-04` | Timber harbor pier, mooring bollards & dock ladder | `assets/environments/PROP-04_harbor_pier_and_mooring.glb` | `assets/custom_models/PROP-04_harbor_pier_and_mooring.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-05` | Maritime fishing kit (barrel, rope coil, net, crate & channel buoy) | `assets/props/PROP-05_maritime_fishing_kit.glb` | `assets/custom_models/PROP-05_maritime_fishing_kit.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-06` | Lighthouse maintenance tools, oil cans, cloth & storm lantern | `assets/weapons_tools/PROP-06_maintenance_tools_and_oil_cans.glb` | `assets/custom_models/PROP-06_maintenance_tools_and_oil_cans.gltf` | Original procedural | Yes | Yes | Not required |
| `PROP-07` | Keeper workshop workbench, stool, logbook & padlocked oak door | `assets/props/PROP-07_workshop_furniture_and_door.glb` | `assets/custom_models/PROP-07_workshop_furniture_and_door.gltf` | Original procedural | Yes | Yes | Not required |

---

## 2. External Rights-Cleared 3D Models & Textures (Poly Haven — CC0 1.0)

Poly Haven license evidence saved in `references/license_evidence/polyhaven_cc0_license_page.txt` (`CC0 1.0 Universal` — commercial use, modification, and redistribution permitted without attribution). Untouched originals of modified 3D models are preserved under `source_originals/`.

| ID | Asset | Creator | Source URL | License | Status | Saved Evidence | Modifications |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `PROP-08` | Wooden harbor lantern | James Ray Cock (via Poly Haven) | <https://polyhaven.com/a/wooden_lantern_01> | CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>) | `APPROVED_MODIFY` | `references/license_evidence/polyhaven_wooden_lantern_01_info.json` | Packed to self-contained `.glb`; clamped `roughnessFactor >= 0.58` and `metallicFactor <= 0.35`. |
| `PROP-09` | Weathered wooden dock crate | James Ray Cock (via Poly Haven) | <https://polyhaven.com/a/wooden_crate_01> | CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>) | `APPROVED_MODIFY` | `references/license_evidence/polyhaven_wooden_crate_01_info.json` | Packed to self-contained `.glb`; clamped `roughnessFactor >= 0.58`. |
| `PROP-10` | Vintage backup oil lamp | Monsta3D (via Poly Haven) | <https://polyhaven.com/a/vintage_oil_lamp> | CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>) | `APPROVED_MODIFY` | `references/license_evidence/polyhaven_vintage_oil_lamp_info.json` | Packed to self-contained `.glb`; clamped `roughnessFactor >= 0.58` and `metallicFactor <= 0.35`. |
| `TEX-01` | Weathered castle masonry stone texture (1K diffuse + roughness) | Rob Tuytel (via Poly Haven) | <https://polyhaven.com/a/castle_wall_varriation> | CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>) | `APPROVED_DIRECT` | `references/license_evidence/polyhaven_castle_wall_varriation_info.json` | Direct unmodified 1K JPG maps. |
| `TEX-02` | Coastal cliff rock texture (1K diffuse + roughness) | James Ray Cock, Jenelle van Heerden, Dario Barresi (via Poly Haven) | <https://polyhaven.com/a/cliff_side> | CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>) | `APPROVED_DIRECT` | `references/license_evidence/polyhaven_cliff_side_info.json` | Direct unmodified 1K JPG maps. |

---

## 3. Lighting HDRIs (`assets/materials_textures/hdris/` — Poly Haven CC0 1.0)

Optional environment maps for Session 2 lighting (kept outside `asset_manifest.json` because manifest runtime formats are limited to `glb/gltf/images`):

| File | Creator | Source URL | License | Saved Evidence |
| --- | --- | --- | --- | --- |
| `assets/materials_textures/hdris/abandoned_slipway_1k.hdr` | Philip Modin | <https://polyhaven.com/a/abandoned_slipway> | CC0 1.0 | `references/license_evidence/polyhaven_abandoned_slipway_info.json` |
| `assets/materials_textures/hdris/moonless_golf_1k.hdr` | Greg Zaal | <https://polyhaven.com/a/moonless_golf> | CC0 1.0 | `references/license_evidence/polyhaven_moonless_golf_info.json` |
| `assets/materials_textures/hdris/belfast_sunset_puresky_1k.hdr` | Greg Zaal, Dimitrios Savva, Jarod Guest | <https://polyhaven.com/a/belfast_sunset_puresky> | CC0 1.0 | `references/license_evidence/polyhaven_belfast_sunset_puresky_info.json` |

---

## 4. Narration Audio (`narration/`)

- `narration/voiceover.mp3` & `narration/voiceover.wav` (`81.084s`, `44.1 kHz` mono PCM): User-supplied ElevenLabs narration recording (`ElevenLabs_2026-12-01T14_18_49_Mark_-_Natural_Conversations_pvc_s50_sim75_v4`). Approved for this project's Session 2 timeline.

---

## 5. Sound Effects (`assets/audio/` — Wikimedia Commons)

Evidence saved in `references/license_evidence/wikimedia_evidence.json` and documented in `assets/audio/SFX_MANIFEST.md`.

| ID | File | Creator / Uploader | Source Page | License | Attribution Obligation |
| --- | --- | --- | --- | --- | --- |
| `SFX-01` | `assets/audio/sfx_storm_wind_killiney_cc0.ogg` | Karlunun | <https://commons.wikimedia.org/wiki/File:Killiney_Hill_Storm_Floris_20250804_1537.ogg> | CC0 1.0 | Not required |
| `SFX-02` | `assets/audio/sfx_rain_thunder_veranda_pd.ogg` | ezwa | <https://commons.wikimedia.org/wiki/File:Rain_on_a_veranda_and_t.ogg> | Public Domain | Not required |
| `SFX-03` | `assets/audio/sfx_ocean_waves_crushing_ccby3.ogg` | **Luftrum** | <https://commons.wikimedia.org/wiki/File:Oceanwavescrushing.ogg> | **CC BY 3.0** (<https://creativecommons.org/licenses/by/3.0>) | **REQUIRED if used in Session 2 final mix:** *"Ocean waves crushing" by Luftrum, licensed under CC BY 3.0 (via Wikimedia Commons).* |
| `SFX-04` | `assets/audio/sfx_thunderclap_ccby4.wav` | **Richard Humphries** | <https://commons.wikimedia.org/wiki/File:Nosferatu_thunderclap_-_Richard_Humphries.wav> | **CC BY 4.0** (<https://creativecommons.org/licenses/by/4.0>) | **REQUIRED if used in Session 2 final mix:** *"Nosferatu thunderclap" by Richard Humphries, licensed under CC BY 4.0 (via Wikimedia Commons).* |
| `SFX-05` | `assets/audio/sfx_lighthouse_foghorn_cc0.ogg` | Elwood P. Dowd | <https://commons.wikimedia.org/wiki/File:Original_foghorn_at_East_Brother_Island_Lighthouse.ogg> | CC0 1.0 | Not required |
| `SFX-06` | `assets/audio/sfx_harbor_fog_signal_cc0.ogg` | Tvabutzku1234 | <https://commons.wikimedia.org/wiki/File:Fog_signal_Bremerhaven.ogg> | CC0 1.0 | Not required |

---

## 6. Visual Study References Only (`references/visual_references/`)

These real-world reference photographs are stored strictly for architectural, optical, and maritime proportion reference (`references/` only — **not** included in `asset_manifest.json` or 3D renders). Because they carry `CC BY-SA` or `CC BY` share-alike terms, they must **not** be bundled as textures or raster assets inside any rendered output.

| File | Photographer | Source Page | License | Usage Boundary |
| --- | --- | --- | --- | --- |
| `references/visual_references/ref_01_fresnel_lens.jpg` | Rick Obst | <https://commons.wikimedia.org/wiki/File:Interior_of_the_Fresnel_lens_at_the_Umpqua_River_Lighthouse_(45487546554).jpg> | CC BY 2.0 | Reference study only |
| `references/visual_references/ref_02_fresnel_clockwork_lens.jpg` | Dennis G. Jarvis | <https://commons.wikimedia.org/wiki/File:Point_Reyes_Lighthouse_-_Fresnel_Lens_(21109674733).jpg> | CC BY-SA 2.0 | Reference study only |
| `references/visual_references/ref_03_spiral_staircase.jpg` | hayley green | <https://commons.wikimedia.org/wiki/File:Spiral_staircase,_inside_Kinnaird_Lighthouse_-_geograph.org.uk_-_965674.jpg> | CC BY-SA 2.0 | Reference study only |
| `references/visual_references/ref_04_oil_vapor_lamp.jpg` | GertrudesDaughter | <https://commons.wikimedia.org/wiki/File:Incandescent_Oil_Vapor_Lamp.jpg> | CC BY-SA 4.0 | Reference study only |
| `references/visual_references/ref_05_harbor_fishing_boat.jpg` | PattayaPatrol | <https://commons.wikimedia.org/wiki/File:DZ6_2382_An_old_fishing_boat_leaning_into_the_evening_tide_beside_a_weathered_wooden_pier_sunset_casting_soft_light_across_the_quiet_harbor.jpg> | CC BY-SA 4.0 | Reference study only |

---

## 7. Restricted References Excluded from Production (`references/restricted_sources.md`)

External models inspected and explicitly **REJECTED** due to incompatible non-commercial/editorial/unclear terms are logged by URL only in `references/restricted_sources.md`. Zero restricted files or copies exist inside the package.
