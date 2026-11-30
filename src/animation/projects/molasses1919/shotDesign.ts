import type { ArtDirectionProfileId, ShotAuditResult, ShotDesignRecord } from '../../shotDesign';

export type MolassesShotDesignRecord = Omit<ShotDesignRecord, 'shotScale' | 'movementType' | 'easing'> & {
  shotScale:
    | 'Low Ground Insert'
    | 'Medium-Wide Establishing'
    | 'Low Heroic Tilt-Up'
    | 'Macro Insert'
    | 'Medium Action'
    | 'Wide Tracking'
    | 'High Oblique Action'
    | 'Medium Dolly-In'
    | 'Elevated Wide'
    | 'Forensic Cross-Section'
    | 'Aerial Extreme Wide';
  movementType:
    | 'Forward Skim'
    | 'Gentle Push-In'
    | 'Vertical Crane Tilt-Up'
    | 'Tight Lateral Creep'
    | 'Snap Pull-Back'
    | 'Fast Reverse Track'
    | 'Sweeping Arc'
    | 'Slow Dolly-In'
    | 'Solemn Pull-Back'
    | 'Orbital Cutaway'
    | 'Twilight Crane Pull-Out';
  easing: string;
};

export const MOLASSES_SHOT_DESIGN_PLAN: MolassesShotDesignRecord[] = [
  {
    sceneId: '01',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Hook — "The day Boston drowned in molasses."',
    shotPurpose: 'Immediate visceral street-level intrigue beneath the looming silhouette of the 50-ft tank',
    shotScale: 'Low Ground Insert',
    cameraAngle: 'Low cobble-skimming perspective looking north along Commercial Street',
    startPose: '(1.8, 0.72, 9.5) -> (-3.2, 2.2, -9.5)',
    endPose: '(1.4, 0.95, 5.2) -> (-3.2, 2.2, -9.5)',
    movementType: 'Forward Skim',
    easing: 'easeOutCubic',
    fovDeg: 54,
    subjectFraming: 'Cobblestone reflections in foreground, looming 50-ft tank silhouette in upper-third',
    focusTarget: 'Damp Commercial Street cobbles & tank silhouette',
    dofNote: 'Foreground cobblestone sheen crisp with subtle depth separation toward tank',
    lightingKeyFillRim: 'Low January afternoon key (-10, 11, 12) + cool harbor slate rim',
    weatherAtmosphere: 'Brisk winter twilight haze (fog 0.014)',
    layers: {
      foreground: 'Wet Commercial Street cobblestones & granite curb reflections',
      midground: 'Cast-iron streetlamp & Engine 31 roofline',
      background: 'Towering 50-ft steel molasses tank (PROP-01) & Boston Harbor masts',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Opening at cobble height turns an everyday street into a menacing question before the first cut.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '02',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Setup — Peaceful Boston street suddenly shudders',
    shotPurpose: 'Establish 1919 North End street scale and deliver the ground-tremor pivot at 6.5s',
    shotScale: 'Medium-Wide Establishing',
    cameraAngle: 'Eye-level 3/4 street corridor view',
    startPose: '(1.3, 1.85, 10.6) -> (-0.8, 1.65, -2.5)',
    endPose: '(0.85, 1.95, 8.6) -> (-0.8, 1.65, -2.5)',
    movementType: 'Gentle Push-In',
    easing: 'easeInOutCubic',
    fovDeg: 54,
    subjectFraming: 'CHAR-01 pedestrian left-center, freight wagon PROP-03 & CHAR-02 right-center, Elevated Railway above',
    focusTarget: 'CHAR-01 & PROP-03 horse wagon',
    dofNote: 'Deep corridor readability from foreground wagon wheel to tank base',
    lightingKeyFillRim: 'Mild winter daylight (0xf7ebd8, 1.75) + warm streetlamp accent',
    weatherAtmosphere: 'Clear crisp January afternoon (~40F mild thaw)',
    layers: {
      foreground: 'Commercial Street cobbles, trembling water puddle & wooden crate',
      midground: 'CHAR-01 bystander, PROP-03 freight wagon (CHAR-02), Engine 31 facade',
      background: 'Atlantic Ave Elevated Railway trestle (PROP-04) & PROP-01 tank',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Holding a calm street scene makes the 6.5s low vibration shock immediately tangible.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '03',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Scale — 50-foot steel tank holding 2.3 million gallons',
    shotPurpose: 'Communicate the monumental vertical scale of PROP-01 at 529 Commercial Street',
    shotScale: 'Low Heroic Tilt-Up',
    cameraAngle: 'Low upward crane along the riveted steel flank',
    startPose: '(1.6, 1.35, -3.2) -> (-4.4, 1.6, -10.2)',
    endPose: '(2.4, 4.4, -2.2) -> (-4.6, 3.2, -10.5)',
    movementType: 'Vertical Crane Tilt-Up',
    easing: 'smoothstep',
    fovDeg: 52,
    subjectFraming: 'Full 9:16 vertical sweep from tank foundation plinth to upper catwalk & domed rim',
    focusTarget: 'Riveted brown-painted tank courses (PROP-01)',
    dofNote: 'Deep focus preserving Engine 31 & Harbor warehouse scale beside tank',
    lightingKeyFillRim: 'Side sunlight grazing riveted steel courses + cool harbor sky',
    weatherAtmosphere: 'Crisp harbor air with faint winter haze',
    layers: {
      foreground: 'Commercial Street stone curb & freight barrels',
      midground: '50-ft tall PROP-01 steel molasses tank & Engine 31 firehouse',
      background: 'Boston Harbor water, wharf pilings & North End sky',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Vertical 9:16 framing is uniquely suited to tilting up a 50-foot cylinder.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '04',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Clue — Years of leaks disguised with brown paint',
    shotPurpose: 'Reveal physical neglect on the lower riveted seam in tight macro framing',
    shotScale: 'Macro Insert',
    cameraAngle: 'Tight lateral profile along east tank base',
    startPose: '(1.15, 1.25, -8.2) -> (-1.15, 1.25, -9.8)',
    endPose: '(1.05, 1.35, -11.4) -> (-1.15, 1.35, -10.8)',
    movementType: 'Tight Lateral Creep',
    easing: 'linear',
    fovDeg: 44,
    subjectFraming: 'Tight seam insert showing dark molasses beads oozing under dark-brown camouflage paint',
    focusTarget: 'PROP-02 oozing rivet seam & fresh brown paint band',
    dofNote: 'Shallow DOF (bokehScale ~2.2) isolating leaking rivets from harbor background',
    lightingKeyFillRim: 'Grazing afternoon rim light catching glossy amber molasses drips',
    weatherAtmosphere: 'Intimate foreground close-up',
    layers: {
      foreground: 'Tank yard timber crate edge (softly defocused)',
      midground: 'Riveted steel seam, dark glossy molasses drips & brown paint patch (PROP-02)',
      background: 'Curved steel hull horizon & blurred harbor backdrop',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Tight lateral macro makes the corporate cover-up concrete and unsettling right before failure.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '05',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Pivot — Sudden structural rupture',
    shotPurpose: 'Show the full 50-ft steel tank wall tearing open and unleashing the dark molasses surge onto Commercial Street',
    shotScale: 'Medium Action',
    cameraAngle: 'High 3/4 drone-style angle above Commercial Street & Elevated Railway',
    startPose: '(3.1, 6.75, -0.8) -> (-3.9, 2.35, -9.8)',
    endPose: '(3.35, 7.35, 4.4) -> (-1.2, 1.8, -5.8)',
    movementType: 'Snap Pull-Back',
    easing: 'easeOutCubic',
    fovDeg: 55,
    subjectFraming: 'Full 50-ft steel cylinder fracturing at 30.00s as curled steel plates blast outward and dense dark fluid pours out',
    focusTarget: 'Tearing riveted steel hull & emerging molasses wave',
    dofNote: 'Deep action focus across tank yard and Commercial Street',
    lightingKeyFillRim: 'High-contrast afternoon directional key + specular glint on tearing steel sheets',
    weatherAtmosphere: 'Crisp harbor winter daylight with spray mist along breach',
    layers: {
      foreground: 'Elevated Railway girders & Commercial Street corridor',
      midground: 'Tearing steel tank wall, curved sheet-metal fragments (Rapier3D), and dark-brown molasses release',
      background: 'West North End brick warehouses & Boston Harbor piers',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Elevating into a high 3/4 wide reveals the full tank rupture geometry and initial wave breakout clearly before cutting to street level.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '06',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Escalation — Towering 35 mph molasses wave',
    shotPurpose: 'Convey terrifying mass and 35 mph velocity down Commercial Street',
    shotScale: 'Wide Tracking',
    cameraAngle: 'Dynamic reverse street tracking just ahead of crest',
    startPose: '(1.2, 2.6, -1.0) -> (-0.2, 1.9, -8.0)',
    endPose: '(1.4, 3.0, 12.2) -> (0.2, 2.0, 2.5)',
    movementType: 'Fast Reverse Track',
    easing: 'linear',
    fovDeg: 58,
    subjectFraming: 'Glossy dark-amber 20-ft wave crest filling street corridor beneath Elevated Railway steel',
    focusTarget: 'Advancing wave lip & churned timber debris',
    dofNote: 'Deep focus keeping towering wave crest and brick facades sharp',
    lightingKeyFillRim: 'Specular afternoon sheen along viscous wave crest vs dark shadows underneath',
    weatherAtmosphere: 'Airborne spray mist along wave front',
    layers: {
      foreground: 'Rushing Commercial Street cobbles & streetlamps ahead of wave',
      midground: 'Sculpted undulating dark-brown molasses tsunami & debris crest',
      background: 'Elevated railway girders & fractured tank shell behind',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Reversing faster along the corridor lets the viewer feel pursued down Commercial Street.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '07',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Destruction — Buildings, vehicles & railway crushed',
    shotPurpose: 'Show multi-structure physical consequences cleanly in one readable oblique sweep',
    shotScale: 'High Oblique Action',
    cameraAngle: 'Elevated 3/4 sweeping arc over Commercial Street intersection',
    startPose: '(2.6, 7.6, 14.8) -> (-1.2, 1.6, 1.0)',
    endPose: '(-1.8, 6.8, 15.6) -> (0.5, 1.8, 2.0)',
    movementType: 'Sweeping Arc',
    easing: 'sinusoidalArc',
    fovDeg: 54,
    subjectFraming: 'Engine 31 (PROP-05) tilting left, crushed wagon (PROP-03) center, bent railway pier (PROP-04) right',
    focusTarget: 'Crushed wagon, Engine 31 shift & buckled railway pier',
    dofNote: 'Deep clarity across street corridor',
    lightingKeyFillRim: 'Dramatic afternoon raking light across tilted structures',
    weatherAtmosphere: 'Swirling spray mist and settling dust',
    layers: {
      foreground: 'Overhead railway trestle span & surging flood crest',
      midground: 'Tilting Engine 31 firehouse, crushed freight wagon, CHAR-02 silhouette & sheared pier',
      background: 'Brick tenements & dark flood wake',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Elevating above the street prevents muddled chaos and keeps every damaged landmark readable.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '08',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Human Struggle — Rescuers trapped by viscous syrup',
    shotPurpose: 'Slow down the pace to emphasize physical drag, empathy, and human effort',
    shotScale: 'Medium Dolly-In',
    cameraAngle: 'Eye-level intimate dolly-in across deep dark molasses',
    startPose: '(0.9, 1.85, 11.4) -> (-0.3, 1.35, 4.2)',
    endPose: '(0.65, 1.75, 8.6) -> (-0.3, 1.35, 4.2)',
    movementType: 'Slow Dolly-In',
    easing: 'easeInOutCubic',
    fovDeg: 48,
    subjectFraming: 'Flat-2D rescuer CHAR-03 leaning forward with timber pole toward stranded CHAR-01',
    focusTarget: 'CHAR-03 & CHAR-01 wading in thick dark syrup',
    dofNote: 'Moderate DOF softening damaged background buildings',
    lightingKeyFillRim: 'Cooling slate twilight + glistening specular sheen on syrup surface',
    weatherAtmosphere: 'Cool damp harbor haze settling into street',
    layers: {
      foreground: 'Thick glossy molasses ripple surface & submerged wheel rim',
      midground: 'CHAR-03 rescuer with rescue pole & stranded CHAR-01 bystander',
      background: 'Tilted Engine 31 firehouse & damaged railway support',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: true,
      phoneReadability: true,
    },
    rationale: 'Slowing camera velocity mirrors the crushing viscosity halting rescuers in their tracks.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '09',
    profileId: 'CINEMATIC_MYSTERY',
    storyBeat: 'Aftermath — 21 dead, 150 injured',
    shotPurpose: 'Provide respectful distance and memorial clarity over the ruined North End block',
    shotScale: 'Elevated Wide',
    cameraAngle: 'Solemn ascending pull-back above Commercial Street',
    startPose: '(0.8, 5.2, 11.8) -> (-1.8, 1.6, -1.5)',
    endPose: '(1.8, 9.2, 18.2) -> (-1.8, 1.6, -1.5)',
    movementType: 'Solemn Pull-Back',
    easing: 'smoothstep',
    fovDeg: 52,
    subjectFraming: 'Wrecked street footprint beneath center-screen memorial card (21 KILLED · 150 INJURED)',
    focusTarget: 'Full Commercial Street wreckage & memorial typography',
    dofNote: 'Deep focus across neighborhood ruins',
    lightingKeyFillRim: 'Desaturated late-afternoon overcast slate',
    weatherAtmosphere: 'Subdued pale winter haze',
    layers: {
      foreground: 'Memorial card overlay ("21 KILLED · 150 INJURED")',
      midground: 'Molasses-blanketed street, tilted Engine 31, bent trestle, crushed wagon',
      background: 'Torn tank ring & distant Boston Harbor',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Pulling upward and backward grants solemnity while keeping memorial stats uncrowded.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '10',
    profileId: 'ENGINEERING_EXPLAINER',
    storyBeat: 'Investigation — Tank owners found negligent (1925)',
    shotPurpose: 'Explain the structural root cause cleanly via forensic engineering cutaway',
    shotScale: 'Forensic Cross-Section',
    cameraAngle: 'Controlled 3/4 orbital inspection around exploded cutaway',
    startPose: '(0.0, 3.2, 9.8) -> (0, 2.1, 0)',
    endPose: '(5.8, 3.8, 8.2) -> (0, 2.1, 0)',
    movementType: 'Orbital Cutaway',
    easing: 'sinusoidalArc',
    fovDeg: 50,
    subjectFraming: 'Exploded steel tank cutaway with glowing amber stress band & snapped rivet rings',
    focusTarget: 'Overstressed lower steel plate & failed rivet seam',
    dofNote: 'Crisp schematic focus across cutaway cross-section',
    lightingKeyFillRim: 'Clean forensic blueprint light separating steel layers from hydrostatic arrows',
    weatherAtmosphere: 'Neutral archival slate void',
    layers: {
      foreground: 'Forensic callout labels & "NEGLIGENCE CONFIRMED" stamp',
      midground: 'Exploded 3D steel plate wall, sheared rivets & hydrostatic pressure arrows',
      background: 'Archival grid ring & slate blueprint backdrop',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'Shifting cleanly to a blueprint cutaway explains Auditor Hugh Ogden’s negligence verdict visually.',
    provenance: 'ORIGINAL_DESIGN_DECISION',
    verificationStatus: 'IMPLEMENTED',
  },
  {
    sceneId: '11',
    profileId: 'LARGE_SCALE_ACTION',
    storyBeat: 'Legacy Finale — "Boston didn’t drown in water. It drowned in molasses."',
    shotPurpose: 'Close on sweeping historical scale linking the ruined tank lot to Boston Harbor',
    shotScale: 'Aerial Extreme Wide',
    cameraAngle: 'High twilight crane pull-out over Commercial Street & harbor',
    startPose: '(2.2, 10.5, 16.0) -> (-2.0, 1.2, -5.5)',
    endPose: '(5.5, 16.5, 25.5) -> (-2.0, 1.2, -5.5)',
    movementType: 'Twilight Crane Pull-Out',
    easing: 'easeOutCubic',
    fovDeg: 54,
    subjectFraming: 'Full North End waterfront scar receding beneath calm winter twilight sky',
    focusTarget: 'Ruined tank ring, flooded street & Boston Harbor',
    dofNote: 'Infinite aerial sharpness',
    lightingKeyFillRim: 'Cool dusk twilight sky + warm surviving North End window lamps',
    weatherAtmosphere: 'Gentle January twilight mist settling cleanly to final frame',
    layers: {
      foreground: 'Elevated railway corridor & tenement rooftops',
      midground: 'Dark molasses footprint across Commercial Street & fractured tank plinth',
      background: 'Boston Harbor waterfront, wharf pilings & winter dusk horizon',
    },
    densityChecklist: {
      foregroundSeparation: true,
      midgroundAction: true,
      backgroundContext: true,
      contactShadows: false,
      phoneReadability: true,
    },
    rationale: 'A measured aerial retreat mirrors the opening street approach at full historical perspective.',
    provenance: 'TALEORBIT_SKILL_PATTERN',
    verificationStatus: 'IMPLEMENTED',
  },
];

export function auditMolassesShotVariety(
  shots: MolassesShotDesignRecord[] = MOLASSES_SHOT_DESIGN_PLAN,
): ShotAuditResult {
  const consecutiveFramingWarnings: string[] = [];
  const layerGaps: string[] = [];

  for (let i = 0; i < shots.length; i++) {
    const cur = shots[i];
    if (!cur.layers.foreground || !cur.layers.midground || !cur.layers.background) {
      layerGaps.push(`Scene ${cur.sceneId} is missing one or more depth layers.`);
    }
    if (i > 0) {
      const prev = shots[i - 1];
      if (prev.shotScale === cur.shotScale || prev.movementType === cur.movementType) {
        consecutiveFramingWarnings.push(
          `Scenes ${prev.sceneId} -> ${cur.sceneId} share scale or movement (${cur.shotScale} / ${cur.movementType}).`,
        );
      }
    }
  }

  return {
    ok: consecutiveFramingWarnings.length === 0 && layerGaps.length === 0,
    consecutiveFramingWarnings,
    layerGaps,
  };
}

export function getMolassesProfileLabel(id: ArtDirectionProfileId): string {
  return id;
}

export function formatMolassesDesignDecisionsMarkdown(
  shots: MolassesShotDesignRecord[] = MOLASSES_SHOT_DESIGN_PLAN,
): string {
  const lines = [
    '# TALEORBIT — Art Direction & Shot Design Decisions (1919 Great Molasses Flood)',
    '',
    '| Scene | Profile | Scale | Movement | Lighting | Rationale | Provenance | Status |',
    '|---|---|---|---|---|---|---|---|',
  ];
  for (const s of shots) {
    lines.push(
      `| ${s.sceneId} | ${s.profileId} | ${s.shotScale} | ${s.movementType} | ${s.lightingKeyFillRim} | ${s.rationale.replace(/\|/g, '\\|')} | ${s.provenance} | ${s.verificationStatus} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}
