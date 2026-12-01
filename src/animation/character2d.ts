import { CHARACTER_BIBLE, TALEORBIT_INK } from './continuity';
import { smoothstep, type TimelineEvaluation } from './timeline';

export interface ProjectedCharacterPose {
  screenX: number;
  screenY: number;
  scale: number;
}

/**
 * Draws CHAR-01 (New England Farmer) in TALEORBIT's signature flat-2D illustrated style
 * with #351f22 ink outlines, locked proportions, and fixed waistcoat/shirt/trousers palette.
 * LIP_SYNC is strictly NONE (off-screen narrator exposition mode).
 */
export interface FarmerCharacterOptions {
  /** Use the locked neutral standing pose for prepared/imported projects. */
  neutral?: boolean;
}

export function drawFarmerChar01(
  ctx: CanvasRenderingContext2D,
  pose: ProjectedCharacterPose,
  ev: TimelineEvaluation,
  options: FarmerCharacterOptions = {},
): void {
  const { screenX, screenY, scale } = pose;
  const char = CHARACTER_BIBLE['CHAR-01'];
  const pal = char.palette;
  const { scene, sceneProgress, frame, coldFactor } = ev;
  const t = frame / 30;
  const neutral = options.neutral === true;

  // Determine character action state
  const isPlanting = !neutral && scene.id === '01' && sceneProgress < 0.52;
  const isCatchingSnow = !neutral && scene.id === '01' && sceneProgress >= 0.52;
  const isInspecting = !neutral && scene.id === '03';
  const isShivering = !neutral && scene.id === '09';

  const shiverX = isShivering ? Math.sin(frame * 1.4) * 3.2 : 0;
  const shiverY = isShivering ? Math.abs(Math.cos(frame * 1.4)) * 1.5 : 0;
  const bendAngle = neutral
    ? 0.035
    : isPlanting
      ? 0.32 + Math.sin(t * 4.2) * 0.14
      : isInspecting
        ? 0.15
        : 0.04;
  const blink = neutral ? false : (frame % 115) > 110;

  ctx.save();
  ctx.translate(screenX + shiverX, screenY + shiverY);
  ctx.scale(scale, scale);

  const lineW = 4.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.lineWidth = lineW;

  // Foot anchor is at (0, 0). Total character height ~ 230 local px.
  // Legs & Boots
  const stride = isInspecting ? Math.sin(t * 2.2) * 6 : 0;
  const drawLeg = (hipX: number, footX: number, footY: number) => {
    ctx.beginPath();
    ctx.moveTo(hipX, -82);
    ctx.lineTo((hipX + footX) * 0.5 + 3, -42);
    ctx.lineTo(footX, footY - 8);
    ctx.lineWidth = 13;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.strokeStyle = pal.trousers;
    ctx.stroke();

    // Boot
    ctx.beginPath();
    ctx.ellipse(footX + 5, footY - 4, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.boots;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
  };

  drawLeg(-11, -16 - stride, 0);
  drawLeg(11, 16 + stride, 0);

  // Upper body pivot at hip (0, -82)
  ctx.save();
  ctx.translate(0, -82);
  ctx.rotate(bendAngle);

  // Back arm
  ctx.beginPath();
  if (isShivering) {
    ctx.moveTo(-16, -54);
    ctx.lineTo(-26, -34);
    ctx.lineTo(8, -28);
  } else if (isCatchingSnow) {
    ctx.moveTo(-16, -54);
    ctx.lineTo(-34, -36);
    ctx.lineTo(-42, -52);
  } else {
    ctx.moveTo(-16, -54);
    ctx.lineTo(-28, -28);
    ctx.lineTo(-18, -10);
  }
  ctx.lineWidth = 11;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.shirt;
  ctx.stroke();

  // Torso (cream shirt + olive waistcoat)
  ctx.beginPath();
  ctx.roundRect(-22, -62, 44, 62, 14);
  ctx.fillStyle = pal.shirt;
  ctx.fill();
  ctx.lineWidth = lineW;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Waistcoat panels
  ctx.beginPath();
  ctx.roundRect(-22, -60, 44, 54, 12);
  ctx.fillStyle = pal.waistcoat;
  ctx.fill();
  ctx.stroke();

  // Shirt V-neck reveal
  ctx.beginPath();
  ctx.moveTo(-9, -60);
  ctx.lineTo(0, -34);
  ctx.lineTo(9, -60);
  ctx.closePath();
  ctx.fillStyle = pal.shirt;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();

  // Waistcoat buttons
  ctx.fillStyle = '#D5BC84';
  for (const by of [-26, -15]) {
    ctx.beginPath();
    ctx.arc(0, by, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cold scarf added ONLY in cold scenes (03, 09) while keeping waistcoat/shirt unchanged
  if (!neutral && coldFactor > 0.65 && (scene.id === '03' || scene.id === '09')) {
    ctx.beginPath();
    ctx.roundRect(-20, -67, 40, 14, 7);
    ctx.fillStyle = pal.scarfCold;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(6, -58, 12, 28, 4);
    ctx.fillStyle = pal.scarfCold;
    ctx.fill();
    ctx.stroke();
  }

  // Woven Seed Basket (PROP-01) during Scene 01 planting
  if (isPlanting) {
    ctx.save();
    ctx.translate(-32, -20);
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(12, 19);
    ctx.lineTo(-12, 19);
    ctx.closePath();
    ctx.fillStyle = '#C89E59';
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.stroke();
    ctx.restore();
  }

  // Head (large rounded pale head per TALEORBIT design bible)
  ctx.save();
  const headTilt = isCatchingSnow
    ? -0.26 * smoothstep(0.52, 0.68, sceneProgress)
    : isShivering
      ? 0.08
      : isPlanting
        ? 0.14
        : 0.05;
  ctx.translate(0, -68);
  ctx.rotate(headTilt);

  // Head silhouette
  ctx.beginPath();
  ctx.ellipse(0, -34, 34, 36, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = lineW;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Subtle rosy/cold nose & cheek tint
  ctx.beginPath();
  ctx.ellipse(15, -24, 6, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = coldFactor > 0.5 ? 'rgba(182, 122, 134, 0.48)' : 'rgba(222, 152, 132, 0.35)';
  ctx.fill();

  // Hair tuft
  ctx.beginPath();
  ctx.moveTo(-30, -45);
  ctx.quadraticCurveTo(-15, -72, 12, -66);
  ctx.quadraticCurveTo(28, -60, 31, -46);
  ctx.quadraticCurveTo(10, -54, -8, -50);
  ctx.quadraticCurveTo(-20, -48, -30, -45);
  ctx.fillStyle = pal.hair;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Straw hat in Scene 01 & 03/09 continuity
  ctx.beginPath();
  ctx.ellipse(0, -62, 42, 8, -0.05, 0, Math.PI * 2);
  ctx.fillStyle = pal.hat;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-20, -82, 40, 21, [10, 10, 2, 2]);
  ctx.fillStyle = pal.hat;
  ctx.fill();
  ctx.stroke();
  // Hat band
  ctx.beginPath();
  ctx.rect(-20, -67, 40, 5);
  ctx.fillStyle = '#5E4235';
  ctx.fill();

  // Eyes (facing 3/4 right toward field)
  const drawEye = (ex: number, ey: number) => {
    if (blink) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey);
      ctx.lineTo(ex + 4, ey);
      ctx.lineWidth = 3;
      ctx.strokeStyle = TALEORBIT_INK;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, ey, 3.6, isCatchingSnow ? 4.8 : 4.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = TALEORBIT_INK;
      ctx.fill();
    }
  };
  drawEye(4, -36);
  drawEye(20, -36);

  // Expressive eyebrows
  ctx.lineWidth = 3;
  ctx.strokeStyle = TALEORBIT_INK;
  const browWorried = isInspecting || isShivering || isCatchingSnow;
  ctx.beginPath();
  ctx.moveTo(-2, browWorried ? -45 : -46);
  ctx.lineTo(9, browWorried ? -48 : -46);
  ctx.moveTo(15, browWorried ? -48 : -46);
  ctx.lineTo(26, browWorried ? -45 : -46);
  ctx.stroke();

  // Simple cartoon mouth (LIP_SYNC: NONE)
  ctx.beginPath();
  if (isPlanting) {
    ctx.arc(12, -21, 5, 0.15, Math.PI - 0.15);
  } else if (isCatchingSnow) {
    ctx.ellipse(12, -20, 4, 3.5, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(7, -19);
    ctx.quadraticCurveTo(13, -22, 19, -19);
  }
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Cold breath puff in Scene 09
  if (isShivering) {
    const breathPhase = (t * 0.9) % 1;
    ctx.beginPath();
    ctx.arc(28 + breathPhase * 22, -20 - breathPhase * 12, 5 + breathPhase * 9, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(235, 244, 252, ${0.45 * (1 - breathPhase)})`;
    ctx.fill();
  }

  ctx.restore(); // end head

  // Front arm (animated gesture)
  ctx.beginPath();
  let handX = 24;
  let handY = -18;
  if (isPlanting) {
    const toss = Math.sin(t * 6.0);
    handX = 32 + toss * 14;
    handY = -16 + Math.cos(t * 6.0) * 10;
    ctx.moveTo(16, -54);
    ctx.lineTo(28, -34);
    ctx.lineTo(handX, handY);
  } else if (isCatchingSnow) {
    handX = 44;
    handY = -44;
    ctx.moveTo(16, -54);
    ctx.lineTo(30, -38);
    ctx.lineTo(handX, handY);
  } else if (isShivering) {
    handX = -10;
    handY = -26;
    ctx.moveTo(16, -54);
    ctx.lineTo(24, -32);
    ctx.lineTo(handX, handY);
  } else {
    handX = 34;
    handY = -28;
    ctx.moveTo(16, -54);
    ctx.lineTo(26, -36);
    ctx.lineTo(handX, handY);
  }
  ctx.lineWidth = 11;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.shirt;
  ctx.stroke();

  // Front hand circle
  ctx.beginPath();
  ctx.arc(handX, handY, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = TALEORBIT_INK;
  ctx.stroke();

  // Falling seed dots during Scene 01 planting
  if (isPlanting) {
    ctx.fillStyle = '#E4C26B';
    for (let s = 0; s < 5; s++) {
      const sp = ((t * 1.8 + s * 0.2) % 1);
      ctx.beginPath();
      ctx.arc(handX + 8 + s * 5, handY + sp * 70, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore(); // end upper body
  ctx.restore(); // end character
}
