import * as THREE from 'three';
import { TALEORBIT_INK } from '../../continuity';
import {
  drawMolassesHorse2d,
  drawPedestrianChar01,
  drawRescuerChar03,
  drawTeamsterChar02,
} from './character2d';
import {
  MOLASSES_VIDEO_HEIGHT,
  MOLASSES_VIDEO_WIDTH,
  smoothstep,
  type MolassesTimelineEvaluation,
} from './timeline';
import type { MolassesActorAnchor, MolassesWorldHandles } from './worldBuilder';

const _proj = new THREE.Vector3();

export interface MolassesCompositeOptions {
  showSubtitles: boolean;
  showLabels: boolean;
  skipVignette?: boolean;
}

export interface ActorScreenPlacement {
  screenX: number;
  screenY: number;
  scale: number;
  waterlineScreenY: number | null;
  clipBottomY: number | null;
}

export function computeActorScreenPlacement(
  actor: Pick<MolassesActorAnchor, 'worldPos' | 'submergedMeters' | 'anchorMode'>,
  camera: THREE.PerspectiveCamera,
  dist: number,
  width = MOLASSES_VIDEO_WIDTH,
  height = MOLASSES_VIDEO_HEIGHT,
): ActorScreenPlacement | null {
  _proj.copy(actor.worldPos).project(camera);
  if (_proj.z >= 1) return null;

  const screenX = (_proj.x * 0.5 + 0.5) * width;
  const baseScreenY = (-_proj.y * 0.5 + 0.5) * height;
  const scale = THREE.MathUtils.clamp(11.0 / Math.max(2.6, dist), 0.55, 2.2);

  const submerged = actor.submergedMeters ?? 0;
  let waterlineScreenY: number | null = null;
  if (submerged > 0.04) {
    _proj.set(actor.worldPos.x, actor.worldPos.y + submerged, actor.worldPos.z).project(camera);
    if (_proj.z < 1) {
      waterlineScreenY = (-_proj.y * 0.5 + 0.5) * height;
    }
  }

  const isWaistAtWaterline = actor.anchorMode === 'waist_at_waterline' && waterlineScreenY !== null;
  const screenY = isWaistAtWaterline ? waterlineScreenY! : baseScreenY;
  const clipBottomY =
    waterlineScreenY === null
      ? null
      : isWaistAtWaterline
        ? waterlineScreenY + 3 * scale
        : waterlineScreenY;

  return {
    screenX,
    screenY,
    scale,
    waterlineScreenY,
    clipBottomY,
  };
}

export function renderMolassesOverlay2dLayer(
  targetCtx: CanvasRenderingContext2D,
  world: MolassesWorldHandles,
  ev: MolassesTimelineEvaluation,
  opts: MolassesCompositeOptions,
): void {
  const w = MOLASSES_VIDEO_WIDTH;
  const h = MOLASSES_VIDEO_HEIGHT;

  targetCtx.clearRect(0, 0, w, h);

  // 1. Atmospheric vignette (skipped when 3D postprocessing VignetteEffect runs)
  if (!opts.skipVignette) {
    const vig = targetCtx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      w * 0.28,
      w * 0.5,
      h * 0.5,
      h * 0.66,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,12,18,0.38)');
    targetCtx.fillStyle = vig;
    targetCtx.fillRect(0, 0, w, h);
  }

  // 2. Depth-sorted projected flat-2D characters & freight horse inside 3D world
  const projected = world.actorAnchors
    .filter((a) => a.visible)
    .map((a) => ({
      actor: a,
      dist: world.camera.position.distanceTo(a.worldPos),
    }))
    .sort((a, b) => b.dist - a.dist); // back-to-front painter's order

  for (const item of projected) {
    const { actor, dist } = item;
    const placement = computeActorScreenPlacement(actor, world.camera, dist, w, h);
    if (!placement) continue;
    const { screenX: sx, screenY: sy, scale, waterlineScreenY, clipBottomY } = placement;

    if (waterlineScreenY !== null) {
      // Rear half of viscous molasses meniscus collar behind the wading figure
      targetCtx.save();
      targetCtx.fillStyle = 'rgba(26, 11, 4, 0.94)';
      targetCtx.strokeStyle = '#5B2D17';
      targetCtx.lineWidth = 3.2;
      targetCtx.beginPath();
      targetCtx.ellipse(sx, waterlineScreenY + 3 * scale, 48 * scale, 13 * scale, 0, Math.PI, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.restore();
    }

    targetCtx.save();
    if (clipBottomY !== null) {
      // Clip lower body strictly beneath the 3D fluid surface so actors never float on top
      targetCtx.beginPath();
      targetCtx.rect(0, 0, w, clipBottomY);
      targetCtx.clip();
    }

    if (actor.id === 'HORSE-01') {
      drawMolassesHorse2d(targetCtx, { screenX: sx, screenY: sy, scale: scale * 1.34 }, ev);
    } else if (actor.id === 'CHAR-01') {
      drawPedestrianChar01(targetCtx, { screenX: sx, screenY: sy, scale }, ev);
    } else if (actor.id === 'CHAR-02') {
      drawTeamsterChar02(targetCtx, { screenX: sx, screenY: sy, scale }, ev);
    } else if (actor.id === 'CHAR-03') {
      drawRescuerChar03(targetCtx, { screenX: sx, screenY: sy, scale }, ev);
    }
    targetCtx.restore();

    if (waterlineScreenY !== null) {
      // Front half of viscous molasses meniscus collar hugging the submerged torso
      targetCtx.save();
      targetCtx.fillStyle = 'rgba(26, 11, 4, 0.94)';
      targetCtx.strokeStyle = '#5B2D17';
      targetCtx.lineWidth = 3.2;
      targetCtx.beginPath();
      targetCtx.ellipse(sx, waterlineScreenY + 3 * scale, 48 * scale, 13 * scale, 0, 0, Math.PI);
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.restore();
    }
  }

  // 3. Historical & forensic callout tags
  if (opts.showLabels) {
    for (const c of world.callouts) {
      if (!c.visible) continue;
      _proj.copy(c.worldPos).project(world.camera);
      if (_proj.z >= 1) continue;
      const lx = THREE.MathUtils.clamp((_proj.x * 0.5 + 0.5) * w, 230, w - 230);
      const ly = THREE.MathUtils.clamp((-_proj.y * 0.5 + 0.5) * h, 180, h - 460);
      drawCalloutTag(targetCtx, lx, ly, c.label, c.sublabel);
    }

    if (ev.scene.id === '01') {
      drawCalloutTag(targetCtx, w * 0.5, 290, 'BOSTON NORTH END', 'JANUARY 15, 1919');
    }
  }

  // 4. Scene 09 Dignified Memorial Overlay ("21 KILLED · 150 INJURED")
  if (ev.scene.id === '09') {
    const fadeIn = smoothstep(0.06, 0.24, ev.sceneProgress);
    const alpha = fadeIn;
    if (alpha > 0.01) {
      targetCtx.save();
      targetCtx.globalAlpha = alpha;
      const band = targetCtx.createLinearGradient(0, h * 0.24, 0, h * 0.44);
      band.addColorStop(0, 'rgba(12, 14, 20, 0)');
      band.addColorStop(0.5, 'rgba(12, 14, 20, 0.72)');
      band.addColorStop(1, 'rgba(12, 14, 20, 0)');
      targetCtx.fillStyle = band;
      targetCtx.fillRect(0, h * 0.24, w, h * 0.2);

      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.font = '700 62px "Fraunces", Georgia, serif';
      targetCtx.lineWidth = 10;
      targetCtx.strokeStyle = TALEORBIT_INK;
      targetCtx.strokeText('21 KILLED · 150 INJURED', w * 0.5, h * 0.325);
      targetCtx.fillStyle = '#FAF4EC';
      targetCtx.fillText('21 KILLED · 150 INJURED', w * 0.5, h * 0.325);

      targetCtx.font = '600 24px "JetBrains Mono", monospace';
      targetCtx.fillStyle = '#E9BE72';
      targetCtx.fillText('JANUARY 15, 1919 · COMMERCIAL STREET', w * 0.5, h * 0.37);
      targetCtx.restore();
    }
  }

  // 5. Scene 10 Forensic Verdict Stamp ("NEGLIGENCE CONFIRMED")
  if (ev.scene.id === '10') {
    const fadeIn = smoothstep(0.15, 0.36, ev.sceneProgress);
    if (fadeIn > 0.01) {
      targetCtx.save();
      targetCtx.globalAlpha = fadeIn;
      const boxW = 680;
      const boxH = 112;
      const boxY = h * 0.715 - boxH / 2;
      targetCtx.fillStyle = 'rgba(12, 17, 26, 0.86)';
      targetCtx.strokeStyle = 'rgba(246, 192, 120, 0.65)';
      targetCtx.lineWidth = 2.5;
      targetCtx.beginPath();
      targetCtx.roundRect(w * 0.5 - boxW / 2, boxY, boxW, boxH, 12);
      targetCtx.fill();
      targetCtx.stroke();

      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.font = '700 42px "JetBrains Mono", monospace';
      targetCtx.lineWidth = 7;
      targetCtx.strokeStyle = TALEORBIT_INK;
      targetCtx.strokeText('NEGLIGENCE CONFIRMED', w * 0.5, h * 0.697);
      targetCtx.fillStyle = '#F6C078';
      targetCtx.fillText('NEGLIGENCE CONFIRMED', w * 0.5, h * 0.697);

      targetCtx.font = '600 22px "JetBrains Mono", monospace';
      targetCtx.fillStyle = '#DCE8F5';
      targetCtx.fillText('AUDITOR HUGH W. OGDEN · 1925 RULING', w * 0.5, h * 0.733);
      targetCtx.restore();
    }
  }

  // 6. Synchronized Lower-Third Captions (Safe Area: y = 85.5% of frame)
  if (opts.showSubtitles && ev.subtitle) {
    drawCaption(targetCtx, ev.subtitle.text, w, h);
  }
}

function drawCalloutTag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  title: string,
  subtitle?: string,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  const titleWidth = ctx.measureText(title).width;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  const subWidth = subtitle ? ctx.measureText(subtitle).width : 0;

  const boxW = Math.max(titleWidth, subWidth) + 44;
  const boxH = subtitle ? 80 : 50;

  ctx.fillStyle = 'rgba(18, 22, 30, 0.86)';
  ctx.strokeStyle = '#E8D8BE';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FAF4EC';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, x, subtitle ? y - 13 : y);

  if (subtitle) {
    ctx.fillStyle = '#E9BE72';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, x, y + 17);
  }
  ctx.restore();
}

function drawCaption(ctx: CanvasRenderingContext2D, text: string, w: number, h: number): void {
  ctx.save();
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  const maxWidth = 860;
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineH = 54;
  const baseY = h * 0.855 - ((lines.length - 1) * lineH) / 2;

  for (let i = 0; i < lines.length; i++) {
    const ly = baseY + i * lineH;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = TALEORBIT_INK;
    ctx.strokeText(lines[i], w * 0.5, ly);
    ctx.restore();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(lines[i], w * 0.5, ly);
  }
  ctx.restore();
}
