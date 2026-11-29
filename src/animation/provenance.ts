import { AUDIO_SRC, SCENES, SUBTITLE_CUES, type SceneId, type SubtitleCue } from './timeline';

export type ClaimStatus = 'VERIFIED' | 'QUALIFIED' | 'INFERENCE' | 'DRAMATIZED';

export interface FactClaim {
  id: string;
  sceneIds: SceneId[];
  subtitleCueIds: number[];
  statement: string;
  status: ClaimStatus;
  sourceUrl: string | null;
  sourceTitle: string;
  supportingExcerpt: string;
  uncertaintyNote?: string;
}

export type AssetOrigin = 'USER_PROVIDED' | 'PROCEDURAL' | 'EXTERNAL' | 'GENERATED';

export interface AssetProvenanceEntry {
  assetId: string;
  type: 'audio' | 'texture' | 'font' | 'geometry';
  name: string;
  origin: AssetOrigin;
  sourceUrlOrHelper: string;
  creatorOrLicense: string;
  parameters?: string;
  localPath: string;
  sha256?: string;
  intendedScenes: SceneId[];
}

/**
 * Verified historical/scientific fact map linking narration sentences and on-screen labels
 * to authoritative primary institutional sources retrieved during production.
 */
export const FACT_MAP: FactClaim[] = [
  {
    id: 'CLAIM-01',
    sceneIds: ['01', '03', '09', '10'],
    subtitleCueIds: [1, 2, 3, 4, 7, 8, 9, 10, 18, 19, 20],
    statement:
      'In June 1816, abnormal frost and snow fell in New England, damaging crops and leading to food scarcity and the name "Year Without a Summer".',
    status: 'VERIFIED',
    sourceUrl: 'https://www.nps.gov/articles/000/1816-the-year-without-summer.htm',
    sourceTitle: 'National Park Service — 1816: The Year Without a Summer',
    supportingExcerpt:
      'Documents unseasonable May frosts, June snowstorms in the Northeast (including New England), crop destruction, and grain shortages in 1816.',
  },
  {
    id: 'CLAIM-02',
    sceneIds: ['02'],
    subtitleCueIds: [5, 6],
    statement:
      'In 1816, parts of Europe and North America experienced an abnormally cold growing season ("broken season").',
    status: 'VERIFIED',
    sourceUrl: 'https://www.nesdis.noaa.gov/news/day-history-mount-tambora-explosively-erupts-1815',
    sourceTitle: 'NOAA NESDIS — Mount Tambora Explosively Erupts (1815)',
    supportingExcerpt:
      'Records severe 1816 summer cold anomalies and agricultural failures across North America and Europe.',
  },
  {
    id: 'CLAIM-03',
    sceneIds: ['04', '05'],
    subtitleCueIds: [11, 12, 13],
    statement:
      'In April 1815, Mount Tambora erupted on Sumbawa Island, Indonesia, thousands of miles from New England.',
    status: 'VERIFIED',
    sourceUrl: 'https://www.nesdis.noaa.gov/news/day-history-mount-tambora-explosively-erupts-1815',
    sourceTitle: 'NOAA NESDIS — Mount Tambora Explosively Erupts (1815)',
    supportingExcerpt:
      'Confirms the April 1815 cataclysmic VEI-7 eruption of Mount Tambora on Sumbawa Island in the Indonesian archipelago.',
  },
  {
    id: 'CLAIM-04',
    sceneIds: ['05', '06'],
    subtitleCueIds: [14],
    statement:
      'Mount Tambora injected enormous amounts of sulfur dioxide (SO2) high into the upper atmosphere (stratosphere, ~20–40 km).',
    status: 'VERIFIED',
    sourceUrl: 'https://gml.noaa.gov/outreach/info_activities/pdfs/PSA_volcanoes_and_climate_change.pdf',
    sourceTitle: 'NOAA Global Monitoring Laboratory — Volcanoes and Climate Change',
    supportingExcerpt:
      'Explains how major explosive eruptions inject SO2 gas above the troposphere into the stratosphere while heavier volcanic ash settles lower.',
    uncertaintyNote: 'Exact SO2 mass estimates vary across ice-core and modeling reconstructions; narration avoids quoting a single disputed tonnage.',
  },
  {
    id: 'CLAIM-05',
    sceneIds: ['07'],
    subtitleCueIds: [15],
    statement:
      'In the stratosphere, SO2 chemically transformed (via OH and H2O) into tiny reflective sulfate aerosol droplets.',
    status: 'VERIFIED',
    sourceUrl: 'https://gml.noaa.gov/outreach/info_activities/pdfs/PSA_volcanoes_and_climate_change.pdf',
    sourceTitle: 'NOAA Global Monitoring Laboratory — Volcanoes and Climate Change',
    supportingExcerpt:
      'Details oxidation of volcanic SO2 gas into sulfuric acid / sulfate aerosol droplets in the stratosphere.',
  },
  {
    id: 'CLAIM-06',
    sceneIds: ['08'],
    subtitleCueIds: [16, 17],
    statement:
      'Stratospheric winds spread the sulfate aerosols globally, scattering incoming sunlight and cooling Earth’s surface.',
    status: 'VERIFIED',
    sourceUrl: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/eokids/wp-content/uploads/sites/6/2018/08/EOKids_Volcanos508-1-1.pdf',
    sourceTitle: 'NASA Earth Observatory — Volcanoes & Atmospheric Cooling',
    supportingExcerpt:
      'Confirms global stratospheric dispersal by winds and partial reflection/scattering of incoming solar radiation causing surface cooling.',
  },
  {
    id: 'CLAIM-07',
    sceneIds: ['11'],
    subtitleCueIds: [21, 22, 23],
    statement:
      'Tambora was the primary trigger, though natural climate patterns also shaped regional weather; it did not freeze the entire planet.',
    status: 'QUALIFIED',
    sourceUrl: 'https://forces.si.edu/atmosphere/02_03_01.html',
    sourceTitle: 'Smithsonian Institution — Forces of Change: Atmosphere & Volcanic Cooling',
    supportingExcerpt:
      'Notes uneven regional cooling and interaction with existing atmospheric circulation patterns rather than uniform global glaciation.',
    uncertaintyNote: 'Qualified statement reflecting climate-modeling nuance alongside natural variability (e.g., North Atlantic / ENSO patterns).',
  },
  {
    id: 'CLAIM-08',
    sceneIds: ['01', '03', '09'],
    subtitleCueIds: [3, 4, 10, 18, 19],
    statement:
      'CHAR-01 individual New England farmer planting seeds, inspecting damaged stalks beside a sparse crate, and shivering in cold frost.',
    status: 'DRAMATIZED',
    sourceUrl: 'https://www.nps.gov/articles/000/1816-the-year-without-summer.htm',
    sourceTitle: 'Representative dramatization grounded in NPS 1816 agricultural accounts',
    supportingExcerpt:
      'Individual farmer actions and farmstead layout are dramatized visual staging representing documented 1816 New England crop losses.',
  },
];

export const ASSET_MANIFEST: AssetProvenanceEntry[] = [
  {
    assetId: 'ASSET-AUDIO-01',
    type: 'audio',
    name: 'ElevenLabs Narration Voiceover (Mark - Natural Conversations)',
    origin: 'USER_PROVIDED',
    sourceUrlOrHelper: 'Supplied local asset in public/assets/aistudio/',
    creatorOrLicense: 'User-provided ElevenLabs audio recording',
    parameters: 'MP3, 44.1 kHz, mono, 128 kbps, 73.090563s',
    localPath: `public${AUDIO_SRC}`,
    sha256: '46c728518332ce1bbdfde4e1508d97f331d0d92ab568bec0e4acb49e744ecb9a',
    intendedScenes: SCENES.map((s) => s.id),
  },
  {
    assetId: 'ASSET-TEX-01',
    type: 'texture',
    name: 'Contact Shadow Radial Texture',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/proceduralTextures.ts#createContactShadowTexture',
    creatorOrLicense: 'Original procedural CanvasTexture (MIT/project internal)',
    parameters: '128x128 RGBA radial gradient (#1e1216)',
    localPath: 'src/animation/proceduralTextures.ts',
    intendedScenes: ['01', '03', '09'],
  },
  {
    assetId: 'ASSET-TEX-02',
    type: 'texture',
    name: 'Soft Snow & Aerosol Particle Sprite',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/proceduralTextures.ts#createParticleSpriteTexture',
    creatorOrLicense: 'Original procedural CanvasTexture',
    parameters: '64x64 RGBA soft radial sprite (#ffffff)',
    localPath: 'src/animation/proceduralTextures.ts',
    intendedScenes: ['01', '03', '08', '09', '10', '11'],
  },
  {
    assetId: 'ASSET-TEX-03',
    type: 'texture',
    name: 'Clapboard & Barn Plank Wall Textures',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/proceduralTextures.ts#createPlankedWallTexture',
    creatorOrLicense: 'Original procedural CanvasTexture',
    parameters: '256x256 horizontal (#EFE5D2, 14 planks) & vertical (#9E3B33, 10 planks)',
    localPath: 'src/animation/proceduralTextures.ts',
    intendedScenes: ['01', '03', '09', '10'],
  },
  {
    assetId: 'ASSET-TEX-04',
    type: 'texture',
    name: 'Farm Meadow Ground Texture',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/proceduralTextures.ts#createFieldGroundTexture',
    creatorOrLicense: 'Original procedural CanvasTexture',
    parameters: '512x512 tiled grayscale furrow & speckle variation (repeat 4x4)',
    localPath: 'src/animation/proceduralTextures.ts',
    intendedScenes: ['01', '03', '09', '10'],
  },
  {
    assetId: 'ASSET-TEX-05',
    type: 'texture',
    name: 'Cartographic Equirectangular Earth Texture',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/proceduralTextures.ts#createEarthCartographyTexture',
    creatorOrLicense: 'Original procedural CanvasTexture',
    parameters: '1024x512 equirectangular projection with #351f22 coastlines & Sumbawa highlight',
    localPath: 'src/animation/proceduralTextures.ts',
    intendedScenes: ['04', '08', '11'],
  },
  {
    assetId: 'ASSET-GEO-01',
    type: 'geometry',
    name: 'CHAR-01 Flat-2D Farmer Illustration',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/character2d.ts#drawFarmerChar01',
    creatorOrLicense: 'Original procedural Canvas2D vector character',
    parameters: 'TALEORBIT #351f22 ink outline, locked proportions, LIP_SYNC=NONE',
    localPath: 'src/animation/character2d.ts',
    intendedScenes: ['01', '03', '09'],
  },
  {
    assetId: 'ASSET-PBR-01',
    type: 'texture',
    name: 'Volcanic Basalt Albedo / Roughness / Bump PBR Set',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/assetPipeline.ts#createStylizedPbrMaps',
    creatorOrLicense: 'Original procedural DataTexture PBR bundle (MIT/project internal)',
    parameters: '128x128 RGBA tileable albedo (sRGB), roughness & bump (linear), repeat 3x3',
    localPath: 'src/animation/assetPipeline.ts',
    intendedScenes: ['05'],
  },
  {
    assetId: 'ASSET-PBR-02',
    type: 'texture',
    name: 'Weathered Stone Plinth Albedo / Roughness / Bump PBR Set',
    origin: 'PROCEDURAL',
    sourceUrlOrHelper: 'src/animation/assetPipeline.ts#createStylizedPbrMaps',
    creatorOrLicense: 'Original procedural DataTexture PBR bundle (MIT/project internal)',
    parameters: '128x128 RGBA tileable stone albedo, roughness & bump, repeat 2x2',
    localPath: 'src/animation/assetPipeline.ts',
    intendedScenes: ['01', '02', '03', '09', '10'],
  },
  {
    assetId: 'ASSET-FONT-01',
    type: 'font',
    name: 'Fraunces, Plus Jakarta Sans & JetBrains Mono',
    origin: 'EXTERNAL',
    sourceUrlOrHelper:
      'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    creatorOrLicense: 'Google Fonts CDN (SIL Open Font License 1.1; falls back to system Georgia/sans-serif/monospace offline)',
    parameters: 'Loaded via <link rel="stylesheet"> in index.html:12-15',
    localPath: 'index.html',
    intendedScenes: SCENES.map((s) => s.id),
  },
];

export interface ProvenanceAuditResult {
  ok: boolean;
  uncoveredSubtitleCues: number[];
  uncoveredScenes: SceneId[];
  claimsMissingUrl: string[];
  scenesWithAssets: Record<SceneId, string[]>;
  scenesWithClaims: Record<SceneId, string[]>;
}

export function validateProvenanceCompleteness(
  scenes = SCENES,
  subtitleCues: SubtitleCue[] = SUBTITLE_CUES,
  factMap: FactClaim[] = FACT_MAP,
  assets: AssetProvenanceEntry[] = ASSET_MANIFEST,
): ProvenanceAuditResult {
  const coveredCues = new Set<number>();
  const claimsMissingUrl: string[] = [];
  const scenesWithClaims = {} as Record<SceneId, string[]>;
  const scenesWithAssets = {} as Record<SceneId, string[]>;

  for (const s of scenes) {
    scenesWithClaims[s.id] = [];
    scenesWithAssets[s.id] = [];
  }

  for (const claim of factMap) {
    if ((claim.status === 'VERIFIED' || claim.status === 'QUALIFIED') && !claim.sourceUrl) {
      claimsMissingUrl.push(claim.id);
    }
    for (const cid of claim.subtitleCueIds) coveredCues.add(cid);
    for (const sid of claim.sceneIds) {
      if (scenesWithClaims[sid]) scenesWithClaims[sid].push(claim.id);
    }
  }

  for (const asset of assets) {
    for (const sid of asset.intendedScenes) {
      if (scenesWithAssets[sid]) scenesWithAssets[sid].push(asset.assetId);
    }
  }

  const uncoveredSubtitleCues = subtitleCues
    .filter((c) => !coveredCues.has(c.id))
    .map((c) => c.id);
  const uncoveredScenes = scenes
    .filter((s) => scenesWithClaims[s.id].length === 0)
    .map((s) => s.id);

  return {
    ok:
      uncoveredSubtitleCues.length === 0 &&
      uncoveredScenes.length === 0 &&
      claimsMissingUrl.length === 0,
    uncoveredSubtitleCues,
    uncoveredScenes,
    claimsMissingUrl,
    scenesWithAssets,
    scenesWithClaims,
  };
}

export function formatFactMapMarkdown(factMap: FactClaim[] = FACT_MAP): string {
  const lines: string[] = [
    '# TALEORBIT — Fact Map & Source Verification',
    '',
    'Project: **The Summer That Never Came (Mount Tambora 1815 / 1816)**',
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

export function buildAssetManifestJson(assets: AssetProvenanceEntry[] = ASSET_MANIFEST): string {
  return JSON.stringify(
    {
      project: 'TALEORBIT — The Summer That Never Came',
      generatedAt: new Date().toISOString(),
      assetCount: assets.length,
      externalDependencies: assets.filter((a) => a.origin === 'EXTERNAL').map((a) => a.assetId),
      assets,
    },
    null,
    2,
  );
}
