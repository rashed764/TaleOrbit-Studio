# Missing Assets, Known Gaps & Session 2 Action Items

This document tracks items intentionally deferred to Session 2 or blocked from external automated download in Session 1.

| Item | Category | Reason / Blocker | Recommended Session 2 Resolution |
| --- | --- | --- | --- |
| **Illustrated 2D Characters (`CHAR-01`, `CHAR-02`, `CHAR-03`)** | 2D Character Artwork | TALEORBIT hybrid pipeline builds 2D animated character rigs directly in Session 2 (`character2d.ts` / `compositor2d.ts`), never as 3D models. | Implement 2D canvas/SVG character rigs using exact palette & pose states in `characters_2d/CHARACTER_REQUIREMENTS.md`. |
| **Volumetric Golden Light Beam Cone** | VFX / Shader | Optical sweep cone depends on Session 2 camera framing, rain scattering, and `MECH-01` / `BLDG-01` rotation speed. | Attach translucent additive golden cone mesh + `SpotLight` to `BLDG-01/BeaconCoreAnchor` & `MECH-01/FresnelLensPivot`. |
| **Kenney Game Assets Packs** | External 3D Library | Automated requests to `https://kenney.nl/assets` returned HTTP 403 in the preparation container. | No gap in 3D coverage: replaced cleanly with 16 cohesive original low-poly GLBs + 3 CC0 Poly Haven GLBs. |
| **Quaternius Low-Poly Packs** | External 3D Library | Pack download buttons on `quaternius.com` route through interactive itch.io widgets or Google Drive folders rather than direct API tarballs. | Replaced cleanly with original stylized low-poly coastal, boat, harbor, and mechanical GLBs built directly for TALEORBIT. |
| **Spot Foley Audio (Generator shutdown, cabinet creak, burner ignition, gear ratchet, boat diesel)** | Audio SFX | No verified CC0 direct-download recordings found in Session 1 Wikimedia search for these specific short mechanical cues. | Use Session 2's Web Audio procedural SFX synthesizer (`soundDesign.ts`) synced to animation pivots, or supply Foley WAVs. |
