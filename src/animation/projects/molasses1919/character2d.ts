import { TALEORBIT_INK } from '../../continuity';
import { MOLASSES_CHARACTER_BIBLE } from './continuity';
import type { MolassesTimelineEvaluation } from './timeline';

export interface Projected2dActor {
  screenX: number;
  screenY: number;
  scale: number;
}

/**
 * Draws CHAR-01 (North End Dockside Pedestrian) in TALEORBIT's flat 2D style
 * with #351f22 ink outlines and locked palette. LIP_SYNC: NONE.
 */
export function drawPedestrianChar01(
  ctx: CanvasRenderingContext2D,
  pose: Projected2dActor,
  ev: MolassesTimelineEvaluation,
): void {
  const { screenX, screenY, scale } = pose;
  const pal = MOLASSES_CHARACTER_BIBLE['CHAR-01'].palette;
  const { scene, frame, timeSec } = ev;

  const isStartled = scene.id === '02' && timeSec >= 6.45;
  const isWalking = scene.id === '02' && timeSec < 6.45;
  const isWading = scene.id === '08';
  const blink = (frame % 120) > 115;

  const stride = isWalking ? Math.sin(timeSec * 5.2) * 10 : 0;
  const shudderX = isStartled ? Math.sin(frame * 2.1) * 2.5 : 0;
  const lean = isWading ? 0.18 : isStartled ? -0.06 : 0.05;

  ctx.save();
  ctx.translate(screenX + shudderX, screenY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Legs (hidden below waist when wading in deep molasses in Scene 08)
  if (!isWading) {
    const drawLeg = (hx: number, fx: number) => {
      ctx.beginPath();
      ctx.moveTo(hx, -80);
      ctx.lineTo((hx + fx) * 0.5, -40);
      ctx.lineTo(fx, -6);
      ctx.lineWidth = 12;
      ctx.strokeStyle = TALEORBIT_INK;
      ctx.stroke();
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = pal.trousers;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(fx + 5, -4, 12, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.boots;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = TALEORBIT_INK;
      ctx.stroke();
    };
    drawLeg(-10, -14 - stride);
    drawLeg(10, 14 + stride);
  }

  ctx.save();
  ctx.translate(0, isWading ? -4 : -80);
  ctx.rotate(lean);

  // Wool winter overcoat torso
  ctx.beginPath();
  ctx.roundRect(-24, -64, 48, 72, 12);
  ctx.fillStyle = pal.coat;
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Coat lapels & buttons
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(0, 6);
  ctx.lineWidth = 3;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  for (const by of [-40, -24, -8]) {
    ctx.beginPath();
    ctx.arc(7, by, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = TALEORBIT_INK;
    ctx.fill();
  }

  // Winter scarf
  ctx.beginPath();
  ctx.roundRect(-20, -69, 40, 13, 6);
  ctx.fillStyle = pal.scarf;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Head
  ctx.save();
  ctx.translate(0, -70);
  const headTilt = isStartled ? -0.18 : isWading ? 0.12 : 0;
  ctx.rotate(headTilt);

  ctx.beginPath();
  ctx.ellipse(0, -34, 33, 35, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Cold cheek blush
  ctx.beginPath();
  ctx.ellipse(14, -23, 6, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(205, 132, 128, 0.42)';
  ctx.fill();

  // 1919 wool flat cap
  ctx.beginPath();
  ctx.ellipse(-2, -62, 34, 12, -0.06, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = pal.cap;
  ctx.fill();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(18, -59, 20, 5, 0.08, 0, Math.PI * 2);
  ctx.fillStyle = pal.cap;
  ctx.fill();
  ctx.stroke();

  // Eyes & eyebrows (LIP_SYNC: NONE)
  const drawEye = (ex: number) => {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -36);
      ctx.lineTo(ex + 4, -36);
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, -36, 3.6, isStartled || isWading ? 5.2 : 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = TALEORBIT_INK;
      ctx.fill();
    }
  };
  drawEye(5);
  drawEye(20);

  ctx.lineWidth = 3;
  ctx.strokeStyle = TALEORBIT_INK;
  const shocked = isStartled || isWading;
  ctx.beginPath();
  ctx.moveTo(0, shocked ? -47 : -46);
  ctx.lineTo(10, shocked ? -50 : -46);
  ctx.moveTo(15, shocked ? -50 : -46);
  ctx.lineTo(25, shocked ? -47 : -46);
  ctx.stroke();

  // Closed/silent mouth
  ctx.beginPath();
  if (isStartled || isWading) {
    ctx.ellipse(13, -20, 4.5, 3.6, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(8, -20);
    ctx.quadraticCurveTo(13, -18, 19, -20);
  }
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Subtle cold winter breath puff in Scene 02
  if (scene.id === '02') {
    const bp = (timeSec * 0.75) % 1;
    ctx.beginPath();
    ctx.arc(28 + bp * 20, -19 - bp * 10, 4 + bp * 8, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(232, 240, 248, ${0.4 * (1 - bp)})`;
    ctx.fill();
  }

  ctx.restore(); // head

  // Arms
  ctx.beginPath();
  if (isWading) {
    // Reaching forward toward CHAR-03 rescuer pole
    ctx.moveTo(14, -52);
    ctx.lineTo(34, -46);
    ctx.lineTo(54, -52);
  } else if (isStartled) {
    ctx.moveTo(14, -52);
    ctx.lineTo(30, -36);
    ctx.lineTo(36, -54);
  } else {
    const swing = Math.sin(timeSec * 5.2) * 10;
    ctx.moveTo(14, -52);
    ctx.lineTo(20 + swing * 0.5, -26);
    ctx.lineTo(22 + swing, -6);
  }
  ctx.lineWidth = 11;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.coat;
  ctx.stroke();

  ctx.restore(); // torso
  ctx.restore();
}

/**
 * Draws CHAR-02 (Commercial Street Wagon Teamster). LIP_SYNC: NONE.
 * Seated on the wagon bench holding reins in Scene 02; bracing/running at street level in Scene 07.
 */
export function drawTeamsterChar02(
  ctx: CanvasRenderingContext2D,
  pose: Projected2dActor,
  ev: MolassesTimelineEvaluation,
): void {
  const { screenX, screenY, scale } = pose;
  const pal = MOLASSES_CHARACTER_BIBLE['CHAR-02'].palette;
  const isSeatedOnWagon = ev.scene.id === '02';
  const isFleeingWave = ev.scene.id === '07';
  const runStride = isFleeingWave ? Math.sin(ev.timeSec * 9.5) * 14 : 0;

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isSeatedOnWagon) {
    // Bent seated legs resting on wagon footboard
    ctx.beginPath();
    ctx.moveTo(-6, -54);
    ctx.lineTo(-26, -42);
    ctx.lineTo(-30, -8);
    ctx.lineWidth = 11;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = pal.trousers;
    ctx.stroke();
  } else {
    // Striding / bracing legs on Commercial Street cobblestones
    for (const [hx, fx] of [
      [-8, -14 - runStride],
      [8, 14 + runStride],
    ] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(hx, -76);
      ctx.lineTo((hx + fx) * 0.5, -38);
      ctx.lineTo(fx, -6);
      ctx.lineWidth = 11.5;
      ctx.strokeStyle = TALEORBIT_INK;
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.strokeStyle = pal.trousers;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(fx + 3, -4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.boots;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = TALEORBIT_INK;
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(0, isSeatedOnWagon ? -52 : -76);
  if (isFleeingWave) {
    ctx.rotate(0.18 + Math.sin(ev.timeSec * 6) * 0.06);
  }

  // Work jacket & leather apron
  ctx.beginPath();
  ctx.roundRect(-20, -64, 40, 66, 11);
  ctx.fillStyle = pal.jacket;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-13, -54, 26, 52, 6);
  ctx.fillStyle = pal.apron;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Head + bowler/work cap
  ctx.beginPath();
  ctx.ellipse(0, -96, 29, 31, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-23, -129, 46, 15, [10, 10, 2, 2]);
  ctx.fillStyle = pal.cap;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -114, 33, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.cap;
  ctx.fill();
  ctx.stroke();

  // Eyes (left-facing toward horse reins / looking back in alarm in Scene 07)
  for (const ex of isFleeingWave ? [-4, 10] : [-15, -2]) {
    ctx.beginPath();
    ctx.arc(ex, -98, isFleeingWave ? 4.2 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = TALEORBIT_INK;
    ctx.fill();
  }

  // Arms holding reins (Scene 02) or raised bracing in flood surge (Scene 07)
  ctx.beginPath();
  ctx.moveTo(-14, -48);
  if (isFleeingWave) {
    ctx.lineTo(-32, -68);
    ctx.lineTo(-38, -86);
  } else {
    ctx.lineTo(-38, -32 + Math.sin(ev.timeSec * 3.8) * 3);
  }
  ctx.lineWidth = 10;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = pal.jacket;
  ctx.stroke();

  if (isSeatedOnWagon) {
    // Reins slack curve extending toward horse harness ahead (-x)
    ctx.beginPath();
    ctx.moveTo(-38, -32 + Math.sin(ev.timeSec * 3.8) * 3);
    ctx.quadraticCurveTo(-82, -14, -128, -28);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
  }

  ctx.restore(); // torso
  ctx.restore();
}

/**
 * Draws CHAR-03 (Engine 31 Boston Rescuer straining waist-deep in Scene 08).
 */
export function drawRescuerChar03(
  ctx: CanvasRenderingContext2D,
  pose: Projected2dActor,
  ev: MolassesTimelineEvaluation,
): void {
  const { screenX, screenY, scale } = pose;
  const pal = MOLASSES_CHARACTER_BIBLE['CHAR-03'].palette;
  const pull = Math.sin(ev.timeSec * 2.1);

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Leaning heavily forward against viscous syrup resistance (waist seated at screenY)
  ctx.save();
  ctx.translate(0, -4);
  ctx.rotate(-0.22 + pull * 0.04);

  // Dark wool rescuer coat (lower edge coated in glossy molasses stain)
  ctx.beginPath();
  ctx.roundRect(-25, -72, 50, 74, 12);
  ctx.fillStyle = pal.coat;
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Viscous dark molasses staining lower torso
  ctx.beginPath();
  ctx.roundRect(-24, -18, 48, 22, 6);
  ctx.fillStyle = pal.molassesStain;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Yellow reflective / brass coat trim stripes
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-23, -36, 46, 6);

  // Rounded pale head facing left toward CHAR-01
  ctx.save();
  ctx.translate(-4, -84);
  ctx.beginPath();
  ctx.ellipse(0, -24, 32, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // 1919 Leather Fire Helmet with front shield
  ctx.beginPath();
  ctx.ellipse(2, -48, 36, 13, 0.08, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = pal.helmet;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(4, -44, 42, 6, 0.08, 0, Math.PI * 2);
  ctx.fillStyle = pal.helmet;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-14, -64, 14, 16, 4);
  ctx.fillStyle = pal.trim;
  ctx.fill();
  ctx.stroke();

  // Straining determined eyes & brows (LIP_SYNC: NONE)
  for (const ex of [-17, -4]) {
    ctx.beginPath();
    ctx.ellipse(ex, -24, 3.6, 4.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = TALEORBIT_INK;
    ctx.fill();
  }
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.beginPath();
  ctx.moveTo(-22, -35);
  ctx.lineTo(-12, -32);
  ctx.moveTo(-8, -32);
  ctx.lineTo(2, -35);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-16, -10);
  ctx.lineTo(-6, -11);
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore(); // head

  // Arms extending long timber rescue pole toward CHAR-01
  const poleTipX = -115 - pull * 10;
  const poleTipY = -36;
  ctx.beginPath();
  ctx.moveTo(16, -34);
  ctx.lineTo(poleTipX, poleTipY);
  ctx.lineWidth = 9;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#8F6A44';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-14, -52);
  ctx.lineTo(-42, -39);
  ctx.moveTo(12, -50);
  ctx.lineTo(-18, -36);
  ctx.lineWidth = 11;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.coat;
  ctx.stroke();

  ctx.restore(); // torso
  ctx.restore();
}

/**
 * Draws the stylized 2D freight draft horse positioned AHEAD of PROP-03 wagon,
 * facing forward-left along the travel vector with heavy leather collar & hitch traces.
 */
export function drawMolassesHorse2d(
  ctx: CanvasRenderingContext2D,
  pose: Projected2dActor,
  ev: MolassesTimelineEvaluation,
): void {
  const { screenX, screenY, scale } = pose;
  const { timeSec } = ev;
  const trot = timeSec < 6.45 ? Math.sin(timeSec * 6.4) : 0;

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Four tapered legs with hooves
  const legPairs: [number, number][] = [
    [-26, trot * 10],
    [-16, -trot * 10],
    [18, -trot * 10],
    [28, trot * 10],
  ];
  for (const [lx, dx] of legPairs) {
    ctx.beginPath();
    ctx.moveTo(lx, -56);
    ctx.lineTo(lx + dx * 0.45, -30);
    ctx.lineTo(lx + dx, -4);
    ctx.lineWidth = 10;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#6A4732';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(lx + dx - 1, -3, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2B1F1D';
    ctx.fill();
  }

  // Tail on rear (+x right side toward wagon)
  ctx.beginPath();
  ctx.moveTo(42, -72);
  ctx.quadraticCurveTo(58, -64, 52, -32);
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Barrel draft torso
  ctx.beginPath();
  ctx.ellipse(0, -68, 46, 25, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7C543C';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Leather saddle pad & belly girth strap
  ctx.beginPath();
  ctx.roundRect(-4, -92, 16, 48, 4);
  ctx.fillStyle = '#33221C';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Heavy leather draft harness collar on forward chest (-x) + brass hame rim
  ctx.beginPath();
  ctx.ellipse(-28, -68, 10, 24, 0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#33221C';
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-26, -68, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#C99B4E';
  ctx.fill();

  // Harness trace line connecting collar back toward wagon singletree (+x)
  ctx.beginPath();
  ctx.moveTo(-24, -66);
  ctx.lineTo(54, -58);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Neck & head facing forward-left along travel vector (-x / +z)
  ctx.beginPath();
  ctx.moveTo(-28, -78);
  ctx.lineTo(-54, -118);
  ctx.lineTo(-76, -100);
  ctx.lineTo(-64, -88);
  ctx.lineTo(-36, -62);
  ctx.closePath();
  ctx.fillStyle = '#7C543C';
  ctx.fill();
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Bridle & eye
  ctx.beginPath();
  ctx.moveTo(-64, -106);
  ctx.lineTo(-68, -90);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#33221C';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-57, -105, 3, 0, Math.PI * 2);
  ctx.fillStyle = TALEORBIT_INK;
  ctx.fill();

  ctx.restore();
}
