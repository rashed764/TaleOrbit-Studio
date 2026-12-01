# Research & Asset Source List — The Lighthouse Keeper Nobody Respected

All URLs below were directly fetched and verified during Session 1 preparation (`2026-12-01`).

## 1. Real-World Maritime & Lighthouse Reference Sources

| Topic | Source / Institution | URL | Evidence / Use |
| --- | --- | --- | --- |
| Fresnel lens optics & clockwork drive | U.S. Lighthouse Society (USLHS) / Minnesota Historical Society (Split Rock Lighthouse) | https://www.mnhs.org/splitrock | Architecture, watch room, clockwork weight drop, IOV kerosene burner reference |
| Fresnel lens interior (Umpqua River Lighthouse) | Wikimedia Commons (`File:Interior_of_the_Fresnel_lens_at_the_Umpqua_River_Lighthouse_(45487546554).jpg`) | https://commons.wikimedia.org/wiki/File:Interior_of_the_Fresnel_lens_at_the_Umpqua_River_Lighthouse_(45487546554).jpg | `references/visual_references/ref_01_fresnel_lens.jpg` (CC BY 2.0) |
| Fresnel lens & brass frame (Point Reyes Lighthouse) | Wikimedia Commons (`File:Point_Reyes_Lighthouse_-_Fresnel_Lens_(21109674733).jpg`) | https://commons.wikimedia.org/wiki/File:Point_Reyes_Lighthouse_-_Fresnel_Lens_(21109674733).jpg | `references/visual_references/ref_02_fresnel_clockwork_lens.jpg` (CC BY-SA 2.0) |
| Lighthouse spiral staircase interior (Kinnaird Lighthouse) | Wikimedia Commons (`File:Spiral_staircase,_inside_Kinnaird_Lighthouse_-_geograph.org.uk_-_965674.jpg`) | https://commons.wikimedia.org/wiki/File:Spiral_staircase,_inside_Kinnaird_Lighthouse_-_geograph.org.uk_-_965674.jpg | Visual reference for spiral stairs & inner tower geometry (CC BY-SA 2.0) |
| Incandescent Oil Vapor Lamp | Wikimedia Commons (`File:Incandescent_Oil_Vapor_Lamp.jpg`) | https://commons.wikimedia.org/wiki/File:Incandescent_Oil_Vapor_Lamp.jpg | Visual reference for pressurized oil burner design (CC BY-SA 4.0) |
| Harbor wooden fishing boat & pier | Wikimedia Commons (`File:DZ6_2382_...jpg`) | https://commons.wikimedia.org/wiki/File:DZ6_2382_An_old_fishing_boat_leaning_into_the_evening_tide_beside_a_weathered_wooden_pier_sunset_casting_soft_light_across_the_quiet_harbor.jpg | Harbor proportion & wooden hull visual reference (CC BY-SA 4.0) |

## 2. Verified Rights-Cleared External Asset Libraries Checked

| Source | Status | License Page / Evidence | Used in Production Package |
| --- | --- | --- | --- |
| **Poly Haven** (`https://polyhaven.com`) | Verified HTTP 200 & API accessible | `https://polyhaven.com/license` (`CC0 1.0`, saved in `references/license_evidence/polyhaven_cc0_license_page.txt`) | Yes — 3 HDRIs, 2 PBR stone/cliff texture sets, 3 CC0 props (`wooden_lantern_01`, `wooden_crate_01`, `vintage_oil_lamp`) converted/checked for low-poly runtime use |
| **Wikimedia Commons Audio** (`https://commons.wikimedia.org`) | Verified API accessible | Per-file metadata in `references/license_evidence/wikimedia_evidence.json` | Yes — CC0 storm wind, Public Domain rain/thunder, CC BY 3.0 ocean waves in `assets/audio/` |
| **Quaternius** (`https://quaternius.com`) | Verified HTTP 200; pack downloads hosted via external itch.io widget or Google Drive links | `https://quaternius.com/license.html` (QAL v1.0 / CC0 per pack) | Not downloaded directly into `assets/` due to interactive itch.io/Google Drive folder delivery; bespoke TALEORBIT-cohesive original low-poly GLBs built instead |
| **Kenney** (`https://kenney.nl/assets`) | HTTP 403 automated block from container | `https://kenney.nl/support` | Not accessible programmatically in container; documented in `project_notes/missing_assets.md` |
| **ambientCG** (`https://ambientcg.com`) | API accessible (`CC0 1.0`) | `https://docs.ambientcg.com/license/` | Superseded by Poly Haven CC0 stone/cliff PBR downloads |
