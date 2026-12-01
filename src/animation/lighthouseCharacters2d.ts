import { TALEORBIT_INK } from './continuity';

export type KeeperPoseId =
  | 'calm_climb'
  | 'polishing_lens'
  | 'stoic_listen'
  | 'cabinet_reach'
  | 'trembling_ignition'
  | 'crank_effort'
  | 'sunrise_watch';

export type TownPoseId =
  | 'mocking_laugh'
  | 'panicked_shore'
  | 'awestruck_beam'
  | 'humbled_silence';

export type BoatCrewPoseId = 'bracing_deck' | 'spotting_beam' | 'relief_harbor';

export type LighthouseLightingMood =
  | 'night_warm'
  | 'day_coastal'
  | 'storm_dark'
  | 'interior_dark'
  | 'golden_beam'
  | 'sunrise_gold';

export interface LighthouseCharacterSlot {
  id: string;
  role: 'CHAR-01' | 'CHAR-02' | 'CHAR-03';
  variantIndex: number;
  worldPos: [number, number, number];
  pose: KeeperPoseId | TownPoseId | BoatCrewPoseId;
  scaleMult: number;
  flipX?: boolean;
  /** True only when CHAR-02 speaker is uttering S4 direct quote */
  lipSyncActive?: boolean;
  /** 0..1 golden beam illumination on character */
  beamGlow?: number;
  /** True uses mustard-ochre oilskin slicker instead of indoor slate sweater */
  wearSlicker?: boolean;
  lightingMood: LighthouseLightingMood;
  visible: boolean;
}

export interface ScreenPlacement {
  screenX: number;
  screenY: number;
  scale: number;
}

function moodAmbientOverlay(mood: LighthouseLightingMood): { tint: string; rim: string; shadowAlpha: number } {
  switch (mood) {
    case 'night_warm':
      return { tint: 'rgba(18, 28, 48, 0.22)', rim: 'rgba(255, 200, 110, 0.55)', shadowAlpha: 0.42 };
    case 'day_coastal':
      return { tint: 'rgba(190, 215, 232, 0.06)', rim: 'rgba(255, 248, 230, 0.35)', shadowAlpha: 0.35 };
    case 'storm_dark':
      return { tint: 'rgba(12, 18, 30, 0.46)', rim: 'rgba(130, 168, 215, 0.48)', shadowAlpha: 0.28 };
    case 'interior_dark':
      return { tint: 'rgba(14, 18, 28, 0.34)', rim: 'rgba(255, 195, 105, 0.48)', shadowAlpha: 0.45 };
    case 'golden_beam':
      return { tint: 'rgba(255, 210, 110, 0.14)', rim: 'rgba(255, 224, 120, 0.85)', shadowAlpha: 0.36 };
    case 'sunrise_gold':
      return { tint: 'rgba(255, 185, 115, 0.12)', rim: 'rgba(255, 215, 145, 0.72)', shadowAlpha: 0.38 };
  }
}

function strokeInk(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function drawContactShadow(ctx: CanvasRenderingContext2D, radiusX: number, radiusY: number, alpha: number): void {
  ctx.save();
  const grad = ctx.createRadialGradient(0, 0, radiusX * 0.12, 0, 0, radiusX);
  grad.addColorStop(0, `rgba(10, 14, 18, ${alpha})`);
  grad.addColorStop(1, 'rgba(10, 14, 18, 0)');
  ctx.fillStyle = grad;
  ctx.scale(1, radiusY / radiusX);
  ctx.beginPath();
  ctx.arc(0, 0, radiusX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * CHAR-01: The Old Lighthouse Keeper.
 * Stocky weathered mariner silhouette, thick white beard & brows, knitted dark-navy cap,
 * slate-navy ribbed sweater (#243447) indoors or weathered mustard-ochre oilskin slicker (#C88A2B),
 * sea boots (#26292E), and crisp #351f22 ink outline.
 */
export function drawLighthouseKeeperChar01(
  ctx: CanvasRenderingContext2D,
  placement: ScreenPlacement,
  timeSec: number,
  slot: LighthouseCharacterSlot,
): void {
  const pose = slot.pose as KeeperPoseId;
  const { screenX, screenY, scale } = placement;
  const moodStyle = moodAmbientOverlay(slot.lightingMood);
  const flip = slot.flipX ? -1 : 1;

  // Gentle organic breathing + pose-driven motion
  const breath = Math.sin(timeSec * 2.4) * 1.4;
  let bodyTilt = 0;
  let headTilt = 0;
  let walkPhase = 0;
  let trembleX = 0;
  let trembleY = 0;

  if (pose === 'calm_climb') {
    walkPhase = timeSec * 5.2;
    bodyTilt = 0.08;
  } else if (pose === 'polishing_lens') {
    bodyTilt = 0.04;
    headTilt = -0.08;
  } else if (pose === 'cabinet_reach') {
    bodyTilt = 0.14;
    headTilt = -0.04;
  } else if (pose === 'trembling_ignition') {
    bodyTilt = 0.12;
    headTilt = 0.06;
    trembleX = Math.sin(timeSec * 41) * 1.8;
    trembleY = Math.cos(timeSec * 37) * 1.3;
  } else if (pose === 'crank_effort') {
    const push = Math.sin(timeSec * 4.4);
    bodyTilt = 0.22 + push * 0.09;
    headTilt = 0.05;
  } else if (pose === 'sunrise_watch') {
    bodyTilt = -0.02;
    headTilt = -0.06;
  }

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(scale, scale);

  // Soft grounded contact shadow beneath boots
  drawContactShadow(ctx, 44, 13, moodStyle.shadowAlpha);

  ctx.scale(flip, 1);

  // Legs + heavy sea boots (#26292E)
  const strideL = pose === 'calm_climb' ? Math.sin(walkPhase) * 11 : pose === 'crank_effort' ? -10 : -5;
  const strideR = pose === 'calm_climb' ? -Math.sin(walkPhase) * 11 : pose === 'crank_effort' ? 12 : 6;
  const liftL = pose === 'calm_climb' ? Math.max(0, Math.cos(walkPhase)) * 10 : 0;
  const liftR = pose === 'calm_climb' ? Math.max(0, -Math.cos(walkPhase)) * 10 : 0;

  // Left trouser/boot
  strokeInk(ctx, 5.2);
  ctx.beginPath();
  ctx.moveTo(-11, -68 + breath * 0.4);
  ctx.lineTo(strideL - 4, -22 - liftL);
  ctx.lineTo(strideL, -4 - liftL);
  ctx.stroke();

  // Right trouser/boot
  ctx.beginPath();
  ctx.moveTo(11, -68 + breath * 0.4);
  ctx.lineTo(strideR + 4, -22 - liftR);
  ctx.lineTo(strideR, -4 - liftR);
  ctx.stroke();

  // Boots
  for (const [bx, by] of [
    [strideL, -liftL],
    [strideR, -liftR],
  ]) {
    ctx.fillStyle = '#26292E';
    strokeInk(ctx, 3.8);
    ctx.beginPath();
    ctx.roundRect(bx - 10, by - 22, 22, 22, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Torso pivot
  ctx.save();
  ctx.translate(0, -68 + breath * 0.4);
  ctx.rotate(bodyTilt);

  const torsoFill = slot.wearSlicker ? '#C88A2B' : '#243447';
  const torsoShadow = slot.wearSlicker ? '#9B651A' : '#182433';

  // Stocky mariner coat / sweater silhouette
  ctx.fillStyle = torsoFill;
  strokeInk(ctx, 4.4);
  ctx.beginPath();
  ctx.moveTo(-24, 6);
  ctx.quadraticCurveTo(-27, -34, -20, -60);
  ctx.lineTo(20, -60);
  ctx.quadraticCurveTo(28, -34, 24, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 1-step shadow band on right flank
  ctx.fillStyle = torsoShadow;
  ctx.beginPath();
  ctx.moveTo(4, -58);
  ctx.lineTo(18, -58);
  ctx.quadraticCurveTo(25, -34, 21, 4);
  ctx.lineTo(6, 4);
  ctx.closePath();
  ctx.fill();

  // Key-light rim highlight on coat/sweater edge
  ctx.strokeStyle = slot.beamGlow && slot.beamGlow > 0.2 ? 'rgba(255, 224, 120, 0.9)' : moodStyle.rim;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-20, -56);
  ctx.quadraticCurveTo(-24, -32, -21, 2);
  ctx.stroke();

  if (slot.wearSlicker) {
    // Oilskin storm buttons & storm flap
    strokeInk(ctx, 2.4);
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 4);
    ctx.stroke();
    ctx.fillStyle = '#53381E';
    for (const by of [-44, -28, -12]) {
      ctx.beginPath();
      ctx.arc(-4, by, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Ribbed sweater knit collar + subtle cable stripes
    ctx.strokeStyle = '#364D68';
    ctx.lineWidth = 2;
    for (const sx of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(sx, -50);
      ctx.lineTo(sx, 0);
      ctx.stroke();
    }
  }

  // Head + thick white beard + knitted navy mariner cap
  ctx.save();
  ctx.translate(2, -76 + breath * 0.5);
  ctx.rotate(headTilt);

  // Rounded weathered pale head
  ctx.fillStyle = '#F2E5D5';
  strokeInk(ctx, 4.2);
  ctx.beginPath();
  ctx.arc(0, -14, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Thick white mariner beard & mustache
  ctx.fillStyle = '#F7F4EC';
  strokeInk(ctx, 3.6);
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.quadraticCurveTo(-22, 12, 0, 19);
  ctx.quadraticCurveTo(22, 12, 18, -10);
  ctx.quadraticCurveTo(8, -4, 0, -6);
  ctx.quadraticCurveTo(-8, -4, -18, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knitted dark-navy mariner watch cap
  ctx.fillStyle = '#1E2C3E';
  strokeInk(ctx, 4.0);
  ctx.beginPath();
  ctx.arc(0, -24, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2A3B52';
  ctx.beginPath();
  ctx.roundRect(-24, -30, 48, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Expressive simple eyes & thick white brows (stoic / determined)
  ctx.fillStyle = TALEORBIT_INK;
  const eyeX1 = 4;
  const eyeX2 = 14;
  const eyeY = -16;
  ctx.beginPath();
  ctx.arc(eyeX1, eyeY, 2.5, 0, Math.PI * 2);
  ctx.arc(eyeX2, eyeY, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Thick white brows
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  if (pose === 'crank_effort' || pose === 'trembling_ignition') {
    ctx.moveTo(eyeX1 - 5, eyeY - 7);
    ctx.lineTo(eyeX1 + 4, eyeY - 4);
    ctx.moveTo(eyeX2 - 3, eyeY - 4);
    ctx.lineTo(eyeX2 + 5, eyeY - 7);
  } else {
    ctx.moveTo(eyeX1 - 4, eyeY - 6);
    ctx.lineTo(eyeX1 + 4, eyeY - 6);
    ctx.moveTo(eyeX2 - 4, eyeY - 6);
    ctx.lineTo(eyeX2 + 4, eyeY - 6);
  }
  ctx.stroke();

  ctx.restore(); // end head

  // Arms & acting hands + held props
  const sleeveColor = torsoFill;
  const drawArm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number) => {
    strokeInk(ctx, 9.5);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = sleeveColor;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    // Hand
    ctx.fillStyle = '#EFE0CE';
    strokeInk(ctx, 3.0);
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  if (pose === 'calm_climb') {
    const sway = Math.sin(walkPhase) * 5;
    drawArm(-18, -48, -28, -28, -22, -10 + sway * 0.4);
    drawArm(18, -48, 34, -36, 40, -44);
    // Warm glowing brass hand lantern held forward
    ctx.save();
    ctx.translate(40, -34);
    ctx.fillStyle = 'rgba(255, 198, 95, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F6C15A';
    strokeInk(ctx, 2.8);
    ctx.beginPath();
    ctx.roundRect(-7, -2, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (pose === 'polishing_lens') {
    const wipe = Math.sin(timeSec * 4.5) * 9;
    drawArm(-16, -48, -24, -26, -12, -18);
    drawArm(16, -50, 32, -72 + wipe * 0.5, 44, -84 + wipe);
    // Polishing cloth in raised hand
    ctx.fillStyle = '#EAE2CF';
    strokeInk(ctx, 2.4);
    ctx.beginPath();
    ctx.roundRect(38, -92 + wipe, 15, 12, 3);
    ctx.fill();
    ctx.stroke();
  } else if (pose === 'cabinet_reach') {
    drawArm(-18, -48, -24, -24, -14, -10);
    drawArm(18, -48, 36, -52, 50, -54);
  } else if (pose === 'trembling_ignition') {
    drawArm(-16, -48, 8, -42, 26, -46 + trembleY);
    drawArm(16, -48, 24, -40, 36 + trembleX, -48 + trembleY);
    // Flickering warm match flame at fingertips
    const flick = 0.85 + 0.3 * Math.sin(timeSec * 31);
    ctx.save();
    ctx.translate(39 + trembleX, -53 + trembleY);
    ctx.fillStyle = 'rgba(255, 178, 64, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, 16 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE08A';
    ctx.beginPath();
    ctx.ellipse(0, -2, 4 * flick, 7 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (pose === 'crank_effort') {
    const crankAngle = timeSec * 4.6;
    const cx = 38 + Math.cos(crankAngle) * 14;
    const cy = -38 + Math.sin(crankAngle) * 14;
    drawArm(-16, -48, 12, -44, cx, cy);
    drawArm(16, -48, 26, -42, cx + 4, cy + 3);
  } else if (pose === 'sunrise_watch') {
    drawArm(-18, -48, -24, -22, -16, -4);
    drawArm(18, -48, 28, -32, 32, -24);
  } else {
    // stoic_listen
    drawArm(-18, -48, -24, -22, -18, -4);
    drawArm(18, -48, 24, -22, 18, -4);
  }

  ctx.restore(); // end torso
  ctx.restore(); // end placement
}

const TOWN_COAT_PALETTE = ['#465768', '#384B59', '#6B4C43', '#5E6B64'];

/**
 * CHAR-02: Townspeople & Harbor Fishermen Chorus.
 * Supports mocking laugh (with CHARACTER_QUOTE lip-sync on variant 0 at 14.53-17.79s),
 * panicked shore crowd, awestruck beam watchers, and humbled sunrise silence.
 */
export function drawTownspersonChar02(
  ctx: CanvasRenderingContext2D,
  placement: ScreenPlacement,
  timeSec: number,
  slot: LighthouseCharacterSlot,
): void {
  const pose = slot.pose as TownPoseId;
  const idx = Math.abs(slot.variantIndex) % TOWN_COAT_PALETTE.length;
  const coatColor = TOWN_COAT_PALETTE[idx];
  const moodStyle = moodAmbientOverlay(slot.lightingMood);
  const flip = slot.flipX ? -1 : 1;

  const laughBob = pose === 'mocking_laugh' ? Math.sin(timeSec * 8.5 + idx * 1.4) * 2.5 : 0;
  const shiver = pose === 'panicked_shore' ? Math.sin(timeSec * 14 + idx * 2.1) * 1.2 : 0;

  ctx.save();
  ctx.translate(placement.screenX + shiver, placement.screenY);
  ctx.scale(placement.scale, placement.scale);

  drawContactShadow(ctx, 36, 10, moodStyle.shadowAlpha);
  ctx.scale(flip, 1);

  // Legs
  strokeInk(ctx, 5.2);
  ctx.beginPath();
  ctx.moveTo(-9, -62);
  ctx.lineTo(-10, -4);
  ctx.moveTo(9, -62);
  ctx.lineTo(10, -4);
  ctx.stroke();

  // Boots
  ctx.fillStyle = '#25282E';
  strokeInk(ctx, 3.2);
  for (const bx of [-10, 10]) {
    ctx.beginPath();
    ctx.roundRect(bx - 7, -14, 16, 14, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Coat silhouette
  ctx.save();
  ctx.translate(0, -62 + laughBob);
  ctx.fillStyle = coatColor;
  strokeInk(ctx, 4.0);
  ctx.beginPath();
  ctx.moveTo(-20, 4);
  ctx.quadraticCurveTo(-22, -32, -16, -54);
  ctx.lineTo(16, -54);
  ctx.quadraticCurveTo(22, -32, 20, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden rim glow when lighthouse beam sweeps across town/shore
  if ((slot.beamGlow ?? 0) > 0.15) {
    ctx.strokeStyle = `rgba(255, 224, 120, ${Math.min(0.9, slot.beamGlow ?? 0.5)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-16, -52);
    ctx.quadraticCurveTo(-20, -28, -18, 2);
    ctx.stroke();
  }

  // Head
  ctx.save();
  const lookUp = pose === 'awestruck_beam' ? -0.22 : pose === 'mocking_laugh' ? -0.1 : 0.04;
  ctx.translate(0, -72);
  ctx.rotate(lookUp);

  ctx.fillStyle = '#F3E5D4';
  strokeInk(ctx, 4.0);
  ctx.beginPath();
  ctx.arc(0, -10, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Flat cap / knit beanie
  ctx.fillStyle = idx % 2 === 0 ? '#2D3A46' : '#523C34';
  strokeInk(ctx, 3.4);
  ctx.beginPath();
  ctx.ellipse(2, -26, 20, 7, -0.08, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -24);
  ctx.lineTo(25, -21);
  ctx.stroke();

  // Eyes & Mouth (CHARACTER_QUOTE lip-sync ONLY on active S4 speaker!)
  ctx.fillStyle = TALEORBIT_INK;
  ctx.beginPath();
  ctx.arc(4, -12, 2.2, 0, Math.PI * 2);
  ctx.arc(12, -12, 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (slot.lipSyncActive) {
    // Crisp 2D cartoon speech mouth synchronized to S4 quote
    const open = 2.5 + Math.abs(Math.sin(timeSec * 15.5)) * 5.5;
    ctx.fillStyle = '#6D262B';
    strokeInk(ctx, 2.2);
    ctx.beginPath();
    ctx.ellipse(8, -3, 5.2, open, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pose === 'mocking_laugh') {
    ctx.fillStyle = '#6D262B';
    ctx.beginPath();
    ctx.arc(8, -4, 4.5, 0, Math.PI);
    ctx.fill();
  } else if (pose === 'awestruck_beam') {
    ctx.fillStyle = TALEORBIT_INK;
    ctx.beginPath();
    ctx.ellipse(8, -3, 3.0, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    strokeInk(ctx, 2.4);
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(12, -3);
    ctx.stroke();
  }
  ctx.restore(); // end head

  // Arms per pose
  strokeInk(ctx, 7.5);
  ctx.beginPath();
  if (pose === 'mocking_laugh') {
    const pointBob = Math.sin(timeSec * 7 + idx) * 5;
    ctx.moveTo(14, -44);
    ctx.lineTo(36, -54 + pointBob);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-22, -20);
  } else if (pose === 'panicked_shore') {
    // Shielding eyes against driving rain
    ctx.moveTo(14, -44);
    ctx.lineTo(20, -64);
    ctx.lineTo(8, -74);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-24, -22);
  } else if (pose === 'awestruck_beam') {
    ctx.moveTo(14, -44);
    ctx.lineTo(26, -56);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-20, -16);
  } else {
    // humbled_silence
    ctx.moveTo(14, -44);
    ctx.lineTo(18, -14);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-18, -14);
  }
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * CHAR-03: Fishermen Aboard Trapped Fishing Boats (VEH-01).
 * Compact weathered mariners in sou'wester hats and foul-weather slickers.
 */
export function drawBoatCrewChar03(
  ctx: CanvasRenderingContext2D,
  placement: ScreenPlacement,
  timeSec: number,
  slot: LighthouseCharacterSlot,
): void {
  const pose = slot.pose as BoatCrewPoseId;
  const idx = Math.abs(slot.variantIndex) % 2;
  const slicker = idx === 0 ? '#B88228' : '#2A3E52';
  const flip = slot.flipX ? -1 : 1;

  ctx.save();
  ctx.translate(placement.screenX, placement.screenY);
  ctx.scale(placement.scale * flip, placement.scale);

  drawContactShadow(ctx, 30, 8, 0.34);

  // Legs braced wide on pitching deck
  strokeInk(ctx, 5.2);
  ctx.beginPath();
  ctx.moveTo(-8, -52);
  ctx.lineTo(-13, -3);
  ctx.moveTo(8, -52);
  ctx.lineTo(13, -3);
  ctx.stroke();

  // Slicker body
  ctx.fillStyle = slicker;
  strokeInk(ctx, 4.0);
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(-16, -54);
  ctx.lineTo(16, -54);
  ctx.lineTo(20, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden beam rim illumination when Beat 6/7 light sweeps boat deck
  if ((slot.beamGlow ?? 0) > 0.1) {
    ctx.strokeStyle = `rgba(255, 226, 128, ${Math.min(0.95, slot.beamGlow ?? 0.6)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -52);
    ctx.lineTo(-20, -6);
    ctx.stroke();
  }

  // Head + sou'wester storm hat
  ctx.save();
  ctx.translate(0, -68);
  if (pose === 'spotting_beam') ctx.rotate(-0.18);

  ctx.fillStyle = '#F2E3D0';
  strokeInk(ctx, 3.8);
  ctx.beginPath();
  ctx.arc(0, -8, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sou'wester brimmed hat
  ctx.fillStyle = '#B88228';
  strokeInk(ctx, 3.4);
  ctx.beginPath();
  ctx.arc(0, -18, 17, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, -16);
  ctx.quadraticCurveTo(0, -21, 24, -15);
  ctx.stroke();

  ctx.fillStyle = TALEORBIT_INK;
  ctx.beginPath();
  ctx.arc(5, -9, 2.2, 0, Math.PI * 2);
  ctx.arc(12, -9, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Arms bracing rail / pointing up at beam / waving in harbor relief
  strokeInk(ctx, 7.2);
  ctx.beginPath();
  if (pose === 'bracing_deck') {
    ctx.moveTo(14, -44);
    ctx.lineTo(28, -28);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-26, -30);
  } else if (pose === 'spotting_beam') {
    ctx.moveTo(14, -44);
    ctx.lineTo(32, -68);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-24, -26);
  } else {
    const wave = Math.sin(timeSec * 6.5 + idx) * 8;
    ctx.moveTo(14, -44);
    ctx.lineTo(30, -70 + wave);
    ctx.moveTo(-14, -44);
    ctx.lineTo(-18, -14);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Flat-painted 2D coastal seagulls (#EAE6DC with #351f22 wingtips) gliding in sky.
 * Strictly 2D per CHARACTER_REQUIREMENTS.md (never 3D birds).
 */
export function drawCoastalGulls2d(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  alpha: number,
  width: number,
): void {
  if (alpha <= 0.02) return;
  const gulls = [
    { xBase: 0.22, yBase: 260, speed: 0.025, flap: 4.2, size: 22 },
    { xBase: 0.34, yBase: 215, speed: 0.02, flap: 4.9, size: 17 },
    { xBase: 0.72, yBase: 290, speed: 0.018, flap: 3.8, size: 19 },
  ];

  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < gulls.length; i++) {
    const g = gulls[i];
    const gx = ((g.xBase + timeSec * g.speed) % 1.15) * width - width * 0.07;
    const gy = g.yBase + Math.sin(timeSec * 1.4 + i) * 14;
    const wing = Math.sin(timeSec * g.flap + i * 1.7) * (g.size * 0.45);

    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = '#EAE6DC';
    strokeInk(ctx, 2.4);
    ctx.beginPath();
    ctx.moveTo(-g.size, wing);
    ctx.quadraticCurveTo(-g.size * 0.45, -g.size * 0.35, 0, 0);
    ctx.quadraticCurveTo(g.size * 0.45, -g.size * 0.35, g.size, wing);
    ctx.stroke();
    // Tiny wingtip ink accent
    ctx.fillStyle = TALEORBIT_INK;
    ctx.beginPath();
    ctx.arc(-g.size, wing, 2.0, 0, Math.PI * 2);
    ctx.arc(g.size, wing, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
