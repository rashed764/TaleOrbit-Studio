# 2D Character Requirements & Visual Direction — TALEORBIT Hybrid Style

> **CRITICAL STYLE RULE:**  
> All human characters (and any incidental coastal seabirds/animals if added in Session 2) MUST be **illustrated 2D characters** composited onto the low-poly 3D world via `compositor2d.ts` / `character2d.ts` (never modeled as 3D low-poly humanoids).

---

## 1. Visual Language Specifications

- **Linework:** Crisp hand-inked `#351F22` dark sepia-plum outline matching the TALEORBIT character bible (`character2d.ts`).
- **Shading:** Cel/flat painterly fill with 1-step shadow band and rim highlight driven by scene key light (warm amber lantern light inside tower / cold storm rim light outdoors).
- **Scale & Grounding:**
  - Adult figure world height reference: `1.72m` (anchoring cleanly to `charAnchorWorld` / deck pivots inside 3D sets).
  - Grounded contact shadow ellipse (`#0C100C`, soft alpha) beneath feet on stairs, lantern deck, harbor pier, and shore.

---

## 2. Character Roster & Required States

### `CHAR-01` — The Old Lighthouse Keeper (Protagonist)

- **Role:** Elderly dedicated maritime keeper mocked by the town, steadfast under pressure.
- **Silhouette & Wardrobe:**
  - Stocky weathered posture, thick white beard and brows, knitted dark-navy mariner cap.
  - Heavy ribbed wool fisherman's sweater (slate-navy `#243447`) for routine indoor scenes; heavy weathered mustard-ochre oilskin storm slicker (`#C88A2B`) worn during the storm blackout beats.
  - Tall rubber/leather sea boots (`#26292E`).
- **Required Expression & Pose States (for Session 2 2D Rig):**
  1. `calm_climb`: Climbing spiral steps holding brass hand lantern (`Beat 1`, `00:03–00:08`).
  2. `polishing_lens`: Reaching up with polishing cloth against Fresnel glass (`Beat 1`, `00:08–00:12`).
  3. `stoic_listen`: Quiet, dignified stillness while fishermen mock in background (`Beat 2`, `00:13–00:21`).
  4. `cabinet_reach`: Opening dusty emergency cabinet door with urgency (`Beat 5`, `00:42–00:48`).
  5. `trembling_ignition`: Close-up / medium of weathered hands trembling as match lights the oil burner (`Beat 5`, `00:51–00:53`).
  6. `crank_effort`: Leaning full body weight into the hand-wound gear crank (`Beat 5`, `00:53–00:55`).
  7. `sunrise_watch`: Standing quietly at gallery railing looking out at safe harbor (`Beat 8`, `01:08–01:20`).

### `CHAR-02` — Mocking Townspeople & Harbor Fishermen (Chorus)

- **Role:** Skeptical modern coastal townsfolk & younger mariners who believe diesel engines and VHF radios have made the lighthouse obsolete, later humbled during the blackout and sunrise.
- **Silhouette & Wardrobe:**
  - 3–5 distinct 2D character variants (dockworkers in flat caps and quilted vests `#465768`, boat captains in oilskin jackets `#384B59`, townspeople in muted wool coats `#6B4C43`, `#5E6B64`).
- **Required States:**
  1. `mocking_laugh`: Pointing/gesturing dismissively near harbor pier beside moored diesel boats (`Beat 2`, `00:13–00:18`).
  2. `panicked_shore`: Clustered on dark rain-lashed shore shielding eyes from wind, gazing helplessly out to sea (`Beat 4`, `00:37–00:41`).
  3. `awestruck_beam`: Turning heads upward toward the sudden golden beam (`Beat 6`, `00:56–01:02`).
  4. `humbled_silence`: Standing still along the harbor quay in golden sunrise light as the boats return (`Beat 8`, `01:07–01:15`).

### `CHAR-03` — Fishermen Aboard the Trapped Boats

- **Role:** Crew aboard the three fishing boats (`VEH-01` instances) fighting storm swells and navigating by the restored beam.
- **Silhouette & Wardrobe:**
  - Rain-soaked dark navy/yellow foul-weather slickers and sou'wester hats (`#2A3E52`, `#B88228`), simplified mid/distant 2D silhouette readability inside wheelhouse windows and on pitching foredecks.
- **Required States:**
  1. `bracing_deck`: Holding rail on pitching boat deck during storm (`Beat 3`, `00:28–00:31`).
  2. `spotting_beam`: Looking up into rain as golden light sweeps over bow (`Beat 6`, `01:01–01:02`).
  3. `relief_harbor`: Waving / standing quietly on deck gliding into calm sunrise harbor (`Beat 7–8`, `01:04–01:15`).

---

## 3. Optional Atmospheric 2D Animals (If Used in Session 2)

- Distant coastal **seagulls** circling harbor pier in Beat 1 / Beat 8 sunrise: MUST remain flat-painted 2D animated silhouettes (`#EAE6DC` with `#351f22` wingtip ink accents), never 3D bird meshes.
