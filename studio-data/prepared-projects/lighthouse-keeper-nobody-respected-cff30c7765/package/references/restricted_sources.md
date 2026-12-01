# Restricted, Rejected & Excluded Sources Log

Per Stage E and Stage H of `TALEORBIT_ASSET_PREPARATION_SKILL.md`, no `REJECTED`, `REVIEW_REQUIRED`, non-commercial, NoDerivatives, or style-incompatible files are placed inside `assets/`.

| Candidate / Source | URL / Identifier | Status | Reason Excluded / Action Taken |
| --- | --- | --- | --- |
| **Poly Haven — `ship_pinnace`** | `https://polyhaven.com/a/ship_pinnace` | `REJECTED` (Style & Polycount Mismatch) | Although CC0 1.0, inspection of `/api/info/ship_pinnace` showed `183,837` polygons depicting an ornate 18th-century colonial naval pinnace. Completely unsuitable for stylized low-poly 20th-century coastal fishing boats. Built original low-poly `VEH-01_fishing_boat.glb` from generic trawler functional requirements. |
| **Poly Haven — `vintage_cabinet_01`** | `https://polyhaven.com/a/vintage_cabinet_01` | `REJECTED` (Polycount & Rigging Mismatch) | `61,096` polygons, ornate farmhouse parlor styling, static doors without independent opening pivots needed for Beat 5 ("opened a dusty emergency cabinet"). Built original low-poly `PROP-03_emergency_cabinet.glb` with hinged `DoorLeftPivot` / `DoorRightPivot`. |
| **Poly Haven — `wooden_barrels_01`, `stone_01`** | `https://polyhaven.com/a/wooden_barrels_01`, `https://polyhaven.com/a/stone_01` | `REJECTED` (High-Poly Photogrammetry) | `33,142` and `71,916` polygons (high-res photogrammetry). Built lightweight stylized low-poly barrel/rope/rock geometry directly in `PROP-05` and `ENV-01`. |
| **Kenney Game Assets** | `https://kenney.nl/assets` | `UNAVAILABLE_IN_ENV` | Direct automated requests returned HTTP 403 from container network; no files downloaded. Replaced with original procedural low-poly 3D assets. |
| **Sketchfab Editorial / CC-BY-NC / Standard Models** | `https://sketchfab.com/3d-models` | `NOT_USED` | Editorial, Non-Commercial (`NC`), and Standard Sketchfab licenses are incompatible with monetized commercial video / modification workflows; omitted entirely to maintain clean CC0 / original asset provenance. |
| **Wikimedia Commons — CC BY-SA 2.0/4.0 Reference Photos** | `references/visual_references/ref_01`..`ref_05` | `REFERENCE_ONLY` | Visual study photos only (kept strictly inside `references/visual_references/`, NOT used as 3D textures or runtime render assets, avoiding share-alike ambiguity in rendered video frames). |
