# Session 1 → Session 2 Handoff — The Lighthouse Keeper Nobody Respected

## 1. Package Overview

- **Project ID:** `LIGHTHOUSE-KEEPER-NOBODY-RESPECTED`
- **Title:** *The Lighthouse Keeper Nobody Respected*
- **Story Classification:** **Fictional cinematic short video** (grounded in authentic maritime/lighthouse architectural & mechanical references; do **not** present as a verified true historical event).
- **Art Direction:** `2D human/animal characters + low-poly 3D world`
- **Canonical Runtime Authority:** `81.084s` (`2,433` frames at `30 FPS`) measured directly from `narration/voiceover.wav`.

---

## 2. Narration & Timing Anchor

- **Verbatim Script:** `narration/script.txt` (formatted beat breakdown in `narration/script.md`).
- **Voiceover Audio:** `narration/voiceover.wav` (`44.1 kHz`, `16-bit PCM`, mono, `-2.5 dBFS` peak, `81.084s`) converted losslessly from the user-supplied ElevenLabs Mark narration MP3 (`narration/voiceover.mp3`).
- **Measured Sentence Timings:** `narration/sentence_times.json` (23 sentences aligned 1:1 to `ffmpeg silencedetect` boundaries; `estimated: false`).
- **Shot Boundaries & Placement:** `project_notes/shot_times.json` (`SHOT-01`..`SHOT-08`), `project_notes/scene_layout.json`, and `SHOT_ASSET_MAP.md`.

---

## 3. What Is Ready for Session 2

1. **16 Original Stylized Low-Poly 3D Models (`.glb` + editable `.gltf` in `assets/custom_models/`):**
   - **Environments:** `ENV-01` coastal cliff headland & 6 channel danger rocks, `ENV-02` faceted storm ocean & harbor breakwater wall, `ENV-03` storm clouds, rain streaks & `LightningFlashPivot`, `ENV-04` coastal cottages with switchable `TownWindowGlow` emissive.
   - **Lighthouse & Mechanics:** `BLDG-01` exterior tower & glazed lantern room (`BeaconCoreAnchor`, `LightningArrestorRod`, `TowerEntranceDoorPivot`), `BLDG-02` cutaway interior spiral stone staircase (`22` radial steps), `MECH-01` rotating 6-panel Fresnel lens (`FresnelLensPivot`), `MECH-02` hand-wound clockwork gear train (`MainGearPivot`, `PinionGearPivot`, `GovernorPivot`, `HandCrankPivot`).
   - **Props & Maritime:** `PROP-01` emergency pressurized oil burner (`ValvePivot`, `BurnerFlamePivot`), `PROP-02` backup diesel generator & breaker box (`GeneratorFlywheelPivot`, `BreakerSwitchPivot`, `BreakerStatusLamp`), `PROP-03` dusty emergency cabinet (`DoorLeftPivot`, `DoorRightPivot`), `VEH-01` coastal fishing trawler (`BoatHullPivot`, instantiated 3x in Beats 3, 7, 8), `PROP-04` wooden harbor pier & bollards, `PROP-05` maritime fishing kit & channel bell buoy, `PROP-06` maintenance tools & oil cans, `PROP-07` keeper workbench, stool, logbook & padlocked oak door (`DoorLeafPivot`).
2. **3 Rights-Cleared Poly Haven CC0 3D Props (`APPROVED_MODIFY`):**
   - `PROP-08` wooden harbor lantern, `PROP-09` weathered wooden crate, `PROP-10` vintage backup oil lamp — originals retained in `source_originals/`, self-contained `.glb` conversions in `assets/props/` with matte roughness adapted for TALEORBIT harmony.
3. **2 Rights-Cleared Poly Haven CC0 PBR Texture Sets + 3 CC0 Coastal HDRIs:**
   - `TEX-01` weathered stone masonry & `TEX-02` coastal cliff texture in `assets/materials_textures/`.
   - Optional lighting HDRIs in `assets/materials_textures/hdris/` (`abandoned_slipway_1k.hdr` overcast day, `moonless_golf_1k.hdr` storm night, `belfast_sunset_puresky_1k.hdr` sunrise).
4. **6 Rights-Cleared Audio SFX (`assets/audio/`) & Visual Study References (`references/visual_references/`):**
   - Storm wind (CC0), rain & thunder (PD), crashing ocean waves (CC BY 3.0), thunderclap (CC BY 4.0), East Brother Island lighthouse foghorn (CC0), Bremerhaven harbor fog signal (CC0).
   - 5 real-world maritime/lighthouse photographs in `references/visual_references/` (reference study only, never compiled into runtime renders).

---

## 4. Session 2 Action Items (Not Built in Session 1)

1. **2D Character Performance (`characters_2d/CHARACTER_REQUIREMENTS.md`):**
   - Implement illustrated 2D rigs (`#351f22` ink outline) in `character2d.ts` / `compositor2d.ts` for `CHAR-01` (Old Lighthouse Keeper), `CHAR-02` (Mocking/Humbled Townspeople), and `CHAR-03` (Boat Crew), plus optional 2D coastal gulls.
2. **Dynamic Effects & Lighting Choreography:**
   - Volumetric rotating golden lighthouse beam cone attached to `BLDG-01` `BeaconCoreAnchor` / `MECH-01` `FresnelLensPivot` for Beats 1, 6, 7, 8.
   - Toggle `ENV-03` `LightningFlashPivot` + `PROP-02` failure + `ENV-04` `TownWindowGlow` blackout at `31.6s–37.4s` (Beat 4).
   - Animate `PROP-03` cabinet doors, `PROP-01` ignition flame, `MECH-02` hand crank & meshing gears at `42.0s–54.7s` (Beat 5).
3. **Foley Spot Audio & Mixing (`assets/audio/SFX_MANIFEST.md`):**
   - Mix downloaded CC0/CC-BY storm, wave, thunderclap, and foghorn tracks; synthesize or drop in generator shutdown, cabinet hinge creak, match/burner ignition, clockwork ratchet, and boat diesel chug.
4. **Required Attributions (`LICENSES.md`):**
   - Include the `CC BY 3.0` (`Luftrum`) and `CC BY 4.0` (`Richard Humphries`) credits in video description/credits if those audio files are used in the final mix.
