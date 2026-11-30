import type { AssetProvenanceEntry, FactClaim } from '../../provenance';
import { MOLASSES_AUDIO_SRC, MOLASSES_SCENES } from './timeline';

/**
 * Verified historical fact map & asset provenance manifest for
 * "The Day Boston Drowned in Molasses" (Great Molasses Flood, Jan 15, 1919).
 */
export const MOLASSES_FACT_MAP: FactClaim[] = [
  {
    id: 'CLAIM-01',
    sceneIds: ['01', '03'],
    subtitleCueIds: [1, 5, 6, 7],
    statement:
      'On January 15, 1919, in Boston’s North End (529 Commercial Street), a Purity Distilling Company steel tank nearly 50 feet tall (90 ft diameter) held over 2.3 million gallons of molasses.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.britannica.com/topic/Great-Molasses-Flood',
    sourceTitle: 'Encyclopaedia Britannica — Great Molasses Flood (1919)',
    supportingExcerpt:
      'Confirms the 50-foot-tall, 90-foot-diameter Purity Distilling Company storage tank holding approximately 2.3 million gallons at 529 Commercial Street in Boston’s North End on January 15, 1919.',
  },
  {
    id: 'CLAIM-02',
    sceneIds: ['02'],
    subtitleCueIds: [2, 3, 4],
    statement:
      'Before the wave reached Commercial Street, witnesses reported ground-shaking rumbles and metallic groans as the street appeared to shudder beneath pedestrians and wagons.',
    status: 'DRAMATIZED',
    sourceUrl: 'https://www.massmoments.org/moment-details/great-molasses-flood-of-1919.html',
    sourceTitle: 'Mass Moments (Mass Humanities) — Great Molasses Flood of 1919',
    supportingExcerpt:
      'Representative flat-2D pedestrian (CHAR-01) and horse-wagon teamster (CHAR-02) illustrate documented pre-collapse ground rumbling on Commercial Street without inventing named historical eyewitnesses or quotes.',
  },
  {
    id: 'CLAIM-03',
    sceneIds: ['04'],
    subtitleCueIds: [8, 9, 10],
    statement:
      'The tank had been leaking molasses along its riveted seams for years, and the company painted the tank brown in part to conceal the weeping stains.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.massmoments.org/moment-details/great-molasses-flood-of-1919.html',
    sourceTitle: 'Mass Moments (Mass Humanities) — Great Molasses Flood of 1919',
    supportingExcerpt:
      'Documents persistent leakage from the poorly riveted tank walls and Purity Distilling’s brown paint coat that masked molasses seepage.',
  },
  {
    id: 'CLAIM-04',
    sceneIds: ['05', '06'],
    subtitleCueIds: [11, 12, 13],
    statement:
      'The tank catastrophically ruptured around midday on January 15, 1919, unleashing a massive wave of viscous molasses moving at an estimated 35 miles per hour through the North End.',
    status: 'QUALIFIED',
    sourceUrl: 'https://www.britannica.com/topic/Great-Molasses-Flood',
    sourceTitle: 'Encyclopaedia Britannica & Boston Public Library Historical Records',
    supportingExcerpt:
      'Historical press and court records place the collapse around 12:30–12:41 p.m. EST, unleashing a 15–25 ft crest estimated at ~35 mph.',
    uncertaintyNote:
      'The supplied narration states "just after 1 p.m."; primary Boston Fire / press logs place the rupture between ~12:30 and 12:41 p.m. EST. Both the 35 mph wave estimate and midday timing preserve supplied narration cleanly while noting archival clock precision.',
  },
  {
    id: 'CLAIM-05',
    sceneIds: ['07'],
    subtitleCueIds: [14, 15],
    statement:
      'The molasses surge demolished Engine 31 firehouse off its foundation, crushed wagons and vehicles, damaged Boston Elevated Railway steel support girders, and swept people and horses into its path.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.boston.gov/news/100th-anniversary-great-molasses-flood',
    sourceTitle: 'City of Boston — 100th Anniversary of the Great Molasses Flood',
    supportingExcerpt:
      'Documents the destruction of Boston Fire Department Engine 31 firehouse, sheared Atlantic Avenue Elevated Railway piers, crushed wagons, and fatal sweeps of civilians and horses.',
  },
  {
    id: 'CLAIM-06',
    sceneIds: ['08'],
    subtitleCueIds: [16],
    statement:
      'Rescuers hurried into the wreckage, but cooling winter air thickened the deep molasses, making movement extraordinarily difficult.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.boston.gov/news/100th-anniversary-great-molasses-flood',
    sourceTitle: 'City of Boston & BFD Historical Records — Rescue Operations',
    supportingExcerpt:
      'Confirms rescuers struggled through waist-deep viscous syrup as cooling afternoon air increased viscosity; individual rescuer posture (CHAR-03) is representative dramatization.',
  },
  {
    id: 'CLAIM-07',
    sceneIds: ['09', '11'],
    subtitleCueIds: [17, 18, 20, 21, 22],
    statement:
      'The Great Molasses Flood killed 21 people and injured 150 others across Boston’s North End waterfront.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.boston.gov/news/100th-anniversary-great-molasses-flood',
    sourceTitle: 'City of Boston — Great Molasses Flood Casualty Record',
    supportingExcerpt: 'Official City of Boston casualty tally records 21 fatalities and 150 injured.',
  },
  {
    id: 'CLAIM-08',
    sceneIds: ['10'],
    subtitleCueIds: [19],
    statement:
      'Following multi-year hearings, court-appointed Auditor Hugh W. Ogden ruled in 1925 that the tank’s owners (U.S. Industrial Alcohol / Purity Distilling) were liable for structural negligence.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.massmoments.org/moment-details/great-molasses-flood-of-1919.html',
    sourceTitle: 'Mass Moments — Superior Court Auditor Hugh W. Ogden Ruling (1925)',
    supportingExcerpt:
      'Auditor Hugh W. Ogden rejected claims of anarchist sabotage and found the steel plates far too thin and inadequately inspected, establishing corporate liability and tighter engineering oversight.',
  },
];

export const MOLASSES_ASSET_MANIFEST: AssetProvenanceEntry[] = [
  {
    assetId: 'ASSET-AUDIO-MOLASSES-01',
    type: 'audio',
    name: 'ElevenLabs Narration Voiceover (Mark - Great Molasses Flood)',
    origin: 'USER_PROVIDED',
    sourceUrlOrHelper: 'Supplied local asset in public/assets/aistudio/',
    creatorOrLicense: 'User-provided ElevenLabs narration recording',
    parameters: 'MP3, 44.1 kHz, mono, 128 kbps, 75.650563s',
    localPath: `public${MOLASSES_AUDIO_SRC}`,
    intendedScenes: MOLASSES_SCENES.map((s) => s.id),
  },
  {
    assetId: 'ASSET-TEX-MOLASSES-COBBLE',
    type: 'texture',
    name: '1919 Boston Cobblestone & Brick Masonry CanvasTextures',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/projects/molasses1919/proceduralTextures.ts',
    creatorOrLicense: 'Original procedural CanvasTexture (project internal)',
    parameters: '256x256 brick mortar & cobblestone radial relief with #351f22 mortar seams',
    localPath: 'src/animation/projects/molasses1919/proceduralTextures.ts',
    intendedScenes: ['01', '02', '03', '05', '06', '07', '08', '09', '11'],
  },
  {
    assetId: 'ASSET-TEX-MOLASSES-TANK',
    type: 'texture',
    name: 'Riveted Brown-Painted Steel Tank Plate & Seam Texture',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/projects/molasses1919/proceduralTextures.ts#createRivetedSteelTexture',
    creatorOrLicense: 'Original procedural CanvasTexture',
    parameters: '512x512 riveted horizontal steel courses with weathered brown paint & dark seam drips',
    localPath: 'src/animation/projects/molasses1919/proceduralTextures.ts',
    intendedScenes: ['01', '02', '03', '04', '05', '09', '11'],
  },
  {
    assetId: 'ASSET-PBR-STONE-01',
    type: 'texture',
    name: 'Weathered Stone & Masonry PBR Set (Track B Reuse)',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/assetPipeline.ts#createStylizedPbrMaps',
    creatorOrLicense: 'TALEORBIT Studio Procedural PBR Generator',
    parameters: '128x128 RGBA tileable albedo, roughness & bump maps',
    localPath: 'src/animation/assetPipeline.ts',
    intendedScenes: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '11'],
  },
  {
    assetId: 'ASSET-GEO-MOLASSES-2D',
    type: 'geometry',
    name: 'CHAR-01 / CHAR-02 / CHAR-03 Flat-2D 1919 Boston Figures',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/projects/molasses1919/character2d.ts',
    creatorOrLicense: 'Original procedural Canvas2D vector characters',
    parameters: 'TALEORBIT #351f22 ink outline, period winter attire, LIP_SYNC=NONE',
    localPath: 'src/animation/projects/molasses1919/character2d.ts',
    intendedScenes: ['02', '07', '08'],
  },
  {
    assetId: 'ASSET-FONT-01',
    type: 'font',
    name: 'Fraunces, Plus Jakarta Sans & JetBrains Mono',
    origin: 'EXTERNAL',
    sourceUrlOrHelper:
      'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    creatorOrLicense: 'Google Fonts CDN (SIL Open Font License 1.1; offline system fallbacks)',
    parameters: 'Loaded via index.html',
    localPath: 'index.html',
    intendedScenes: MOLASSES_SCENES.map((s) => s.id),
  },
];

export function formatMolassesFactMapMarkdown(factMap: FactClaim[] = MOLASSES_FACT_MAP): string {
  const lines: string[] = [
    '# TALEORBIT — Fact Map & Source Verification',
    '',
    'Project: **The Day Boston Drowned in Molasses (Great Molasses Flood, Jan 15, 1919)**',
    '',
    '| Claim ID | Status | Scenes | Cues | Statement | Source |',
    '|---|---|---|---|---|---|',
  ];
  for (const c of factMap) {
    const src = c.sourceUrl ? `[${c.sourceTitle}](${c.sourceUrl})` : c.sourceTitle;
    lines.push(
      `| ${c.id} | ${c.status} | ${c.sceneIds.join(', ')} | ${c.subtitleCueIds.join(', ')} | ${c.statement.replace(/\|/g, '\\|')} | ${src} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}

export function buildMolassesAssetManifestJson(
  assets: AssetProvenanceEntry[] = MOLASSES_ASSET_MANIFEST,
): string {
  return JSON.stringify(
    {
      project: 'TALEORBIT — The Day Boston Drowned in Molasses',
      generatedAt: new Date().toISOString(),
      assetCount: assets.length,
      externalDependencies: assets.filter((a) => a.origin === 'EXTERNAL').map((a) => a.assetId),
      assets,
    },
    null,
    2,
  );
}
