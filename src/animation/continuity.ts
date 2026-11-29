/**
 * TALEORBIT Continuity & Visual Design Bible
 * "The Summer That Never Came" (1815–1816)
 */

export const TALEORBIT_INK = '#351f22';

export interface CharacterBibleEntry {
  id: 'CHAR-01';
  name: string;
  role: string;
  outlineColor: string;
  headToBodyRatio: number;
  palette: {
    skin: string;
    hair: string;
    shirt: string;
    waistcoat: string;
    trousers: string;
    boots: string;
    hat: string;
    scarfCold: string;
  };
  lipSyncMode: 'NONE';
  appearingScenes: string[];
  notes: string;
}

export const CHARACTER_BIBLE: Record<'CHAR-01', CharacterBibleEntry> = {
  'CHAR-01': {
    id: 'CHAR-01',
    name: 'New England Farmer',
    role: 'Recurring grounded observer across summer planting and 1816 crop failure',
    outlineColor: TALEORBIT_INK,
    headToBodyRatio: 0.42,
    palette: {
      skin: '#FAF4EC',
      hair: '#61473A',
      shirt: '#EFE7D8',
      waistcoat: '#6B5842',
      trousers: '#4B4640',
      boots: '#351f22',
      hat: '#D8B878',
      scarfCold: '#7E4540',
    },
    lipSyncMode: 'NONE',
    appearingScenes: ['01', '03', '09'],
    notes:
      'Flat 2D illustrated character with #351f22 ink outline, rounded pale head, compact waistcoat torso, and tapered stick limbs. Costume and proportions remain locked across Scenes 01, 03, and 09 (adding only a scarf/shivering posture in cold weather without changing waistcoat/shirt/trousers).',
  },
};

export interface EnvironmentBibleEntry {
  id: 'ENV-01' | 'ENV-02' | 'ENV-03' | 'ENV-04' | 'ENV-05';
  name: string;
  era: string;
  keyLightDirection: string;
  landmarks: string[];
  appearingScenes: string[];
  continuityNotes: string;
}

export const ENVIRONMENT_BIBLE: EnvironmentBibleEntry[] = [
  {
    id: 'ENV-01',
    name: 'New England Farmstead',
    era: 'June 1816',
    keyLightDirection: 'Upper-left (-6, 10, 5)',
    landmarks: [
      'Clapboard Farmhouse (left-back at x=-3.6, z=-4.5)',
      'Red Gambrel Barn (right-back at x=4.4, z=-6.2)',
      'Split-Rail Wooden Fence (midground along z=-1.8)',
      'Plowed Crop Rows (foreground z=0.5..5.5)',
      'Rolling Blue-Green Ridge Horizon',
    ],
    appearingScenes: ['01', '03', '09', '10'],
    continuityNotes:
      'Preserves exact farmhouse, barn, fence, crop-row geometry and horizon silhouette across Scenes 01, 03, 09, and aerial retreat 10. Only lighting temperature, crop health, rain/frost/snow accumulation, and market crate vignette change.',
  },
  {
    id: 'ENV-02',
    name: 'North Atlantic Regional Weather Relief',
    era: 'Spring–Summer 1816',
    keyLightDirection: 'Upper-left cool overcast',
    landmarks: [
      'Raised 3D Relief of Eastern North America & Western Europe',
      'Localized Cold Cloud & Frost Bands (strictly regional, never global ice)',
      'Rural European Stone Fence & New England Pine Vignette',
    ],
    appearingScenes: ['02'],
    continuityNotes:
      'Explicitly depicts regional frost and cold fronts over Europe and North America without freezing the entire planet.',
  },
  {
    id: 'ENV-03',
    name: 'Sumbawa Island & Mount Tambora',
    era: 'April 1815',
    keyLightDirection: 'Warm tropical upper-left + volcanic crater glow',
    landmarks: [
      'Sumbawa Coastal Ridge & Stylized Ocean',
      'Mount Tambora Stratovolcano Cone & Glowing Caldera',
      'Dark Volcanic Ash Column vs. Translucent Amber-Violet SO2 Gas Plume',
    ],
    appearingScenes: ['05'],
    continuityNotes:
      'Geographically grounded in Indonesia; establishes April 1815 before 1816 downstream cooling.',
  },
  {
    id: 'ENV-04',
    name: 'Upper Atmosphere & Stratospheric Aerosol Layer',
    era: '1815–1816',
    keyLightDirection: 'High solar limb light',
    landmarks: [
      'Troposphere / Tropopause / Stratosphere Altitude Bands',
      'SO2 Gas Molecules Ascending Above Ash Settling Layer',
      'Macro Sulfate Aerosol Droplet Clusters',
    ],
    appearingScenes: ['06', '07'],
    continuityNotes:
      'Scientific explanatory visualization distinguishing sulfur dioxide gas (SO2) from tiny reflective sulfate aerosol particles.',
  },
  {
    id: 'ENV-05',
    name: 'Earth Globe & Solar Scattering Diagram',
    era: '1815–1816',
    keyLightDirection: 'Directional solar vector from upper-right',
    landmarks: [
      '3D Continents (North America, Europe, Africa, Asia, Indonesia Archipelago)',
      'Stratospheric Aerosol Belt Following Prevailing Winds',
      'Incoming Solar Rays (partial reflection/scattering vs. transmitted warmth)',
    ],
    appearingScenes: ['04', '08', '11'],
    continuityNotes:
      'Geographically accurate arc from New England/Europe across oceans to Sumbawa; shows partial sunlight scattering and regional climate shock without global glaciation.',
  },
];

export interface PropBibleEntry {
  id: 'PROP-01' | 'PROP-02' | 'PROP-03' | 'PROP-04';
  name: string;
  material: string;
  appearingScenes: string[];
  stateProgression: string;
}

export const PROP_BIBLE: PropBibleEntry[] = [
  {
    id: 'PROP-01',
    name: 'Woven Seed Basket',
    material: 'Painted straw ochre (#C89E59) with #351f22 rim',
    appearingScenes: ['01', '03', '09'],
    stateProgression:
      'Full of golden seeds in Scene 01 planting; empty/abandoned beside fence in Scene 03; weathered and frost-dusted in Scene 09.',
  },
  {
    id: 'PROP-02',
    name: 'Split-Rail Wooden Fence',
    material: 'Weathered timber (#7A593E)',
    appearingScenes: ['01', '03', '09', '10'],
    stateProgression:
      'Fixed world coordinates along z=-1.8; dry timber in Scene 01, wet darkened rain timber in Scene 03, frost-rimmed in Scene 09.',
  },
  {
    id: 'PROP-03',
    name: 'Planted Crop Rows',
    material: 'Rich loam soil + articulated green stalks',
    appearingScenes: ['01', '03', '09', '10'],
    stateProgression:
      'Vibrant upright green shoots in Scene 01 -> snow-dusted & soggy in Scene 03 -> wilted, stunted, frost-bent stalks in Scene 09.',
  },
  {
    id: 'PROP-04',
    name: 'Sparse Grain Market Crate & Scale',
    material: 'Aged pine crate (#8B6A47) & iron balance',
    appearingScenes: ['03'],
    stateProgression:
      'Introduced in Scene 03 scarcity beat near farm track with mostly empty burlap sacks.',
  },
];
