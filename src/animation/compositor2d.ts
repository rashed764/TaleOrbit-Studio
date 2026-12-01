import * as THREE from 'three';
import { drawFarmerChar01 } from './character2d';
import { TALEORBIT_INK } from './continuity';
import {
  drawBoatCrewChar03,
  drawCoastalGulls2d,
  drawLighthouseKeeperChar01,
  drawTownspersonChar02,
} from './lighthouseCharacters2d';
import type { LighthouseWorldHandles } from './lighthouseWorld';
import { VIDEO_HEIGHT, VIDEO_WIDTH, smoothstep, type TimelineEvaluation } from './timeline';
import type { WorldHandles } from './worldBuilder';

const _proj = new THREE.Vector3();

export interface CompositeOptions {
  showSubtitles: boolean;
  showLabels: boolean;
  skipVignette?: boolean;
}

/**
 * Draws only the transparent 2D layer (vignette, projected 2D CHAR-01 character,
 * scientific callouts, Scene 10 title card, and lower-third captions) onto a
 * 1080x1920 2D canvas layered directly over the WebGL canvas.
 * Avoids expensive per-frame GPU->CPU readback during interactive playback.
 */
export function renderOverlay2dLayer(
  targetCtx: CanvasRenderingContext2D,
  world: WorldHandles,
  ev: TimelineEvaluation,
  opts: CompositeOptions,
): void {
  const w = VIDEO_WIDTH;
  const h = VIDEO_HEIGHT;

  targetCtx.clearRect(0, 0, w, h);

  // 1. Subtle atmospheric vignette (skipped when 3D postprocessing VignetteEffect is active)
  if (!opts.skipVignette) {
    const vig = targetCtx.createRadialGradient(w * 0.5, h * 0.45, w * 0.28, w * 0.5, h * 0.5, h * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,12,18,0.34)');
    targetCtx.fillStyle = vig;
    targetCtx.fillRect(0, 0, w, h);
  }

  // 2. Project & draw flat-2D CHAR-01 anchored to 3D ground point
  if (world.charVisible) {
    _proj.copy(world.charAnchorWorld).project(world.camera);
    if (_proj.z < 1) {
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const camDist = world.camera.position.distanceTo(world.charAnchorWorld);
      const scale = THREE.MathUtils.clamp(10.8 / Math.max(2.5, camDist), 0.72, 2.35);
      drawFarmerChar01(targetCtx, { screenX: sx, screenY: sy, scale }, ev);
    }
  }

  // 3. Scientific & geographical callout labels (concise, projected safely)
  if (opts.showLabels) {
    for (const c of world.callouts) {
      if (!c.visible) continue;
      _proj.copy(c.worldPos).project(world.camera);
      if (_proj.z >= 1) continue;
      const lx = THREE.MathUtils.clamp((_proj.x * 0.5 + 0.5) * w, 210, w - 210);
      const ly = THREE.MathUtils.clamp((-_proj.y * 0.5 + 0.5) * h, 180, h - 430);
      drawCalloutTag(targetCtx, lx, ly, c.label, c.sublabel);
    }

    if (ev.scene.id === '02') {
      drawCalloutTag(targetCtx, w * 0.5, 310, 'NORTH AMERICA & EUROPE · 1816', 'REGIONAL COLD & FROST');
    }
    if (ev.scene.id === '04') {
      drawCalloutTag(targetCtx, w * 0.5, 310, 'NEW ENGLAND → SUMBAWA ISLAND', '10,000+ MILES AWAY');
    }
  }

  // 4. Scene 10 Post-Production Title Card: "THE YEAR WITHOUT A SUMMER — 1816"
  if (ev.scene.id === '10') {
    const fadeIn = smoothstep(0.08, 0.32, ev.sceneProgress);
    const fadeOut = 1 - smoothstep(0.84, 1.0, ev.sceneProgress);
    const alpha = fadeIn * fadeOut;
    if (alpha > 0.01) {
      targetCtx.save();
      targetCtx.globalAlpha = alpha;

      const grad = targetCtx.createLinearGradient(0, h * 0.34, 0, h * 0.58);
      grad.addColorStop(0, 'rgba(12, 15, 22, 0)');
      grad.addColorStop(0.5, 'rgba(12, 15, 22, 0.72)');
      grad.addColorStop(1, 'rgba(12, 15, 22, 0)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, h * 0.34, w, h * 0.24);

      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.font = '700 66px "Fraunces", Georgia, serif';
      targetCtx.lineWidth = 10;
      targetCtx.strokeStyle = TALEORBIT_INK;
      targetCtx.strokeText('THE YEAR WITHOUT', w * 0.5, h * 0.425);
      targetCtx.strokeText('A SUMMER — 1816', w * 0.5, h * 0.478);

      targetCtx.fillStyle = '#FAF4EC';
      targetCtx.fillText('THE YEAR WITHOUT', w * 0.5, h * 0.425);
      targetCtx.fillText('A SUMMER — 1816', w * 0.5, h * 0.478);

      targetCtx.restore();
    }
  }

  // 5. Synchronized Lower-Third Captions (Safe Area: y = 85.5% of frame)
  if (opts.showSubtitles && ev.subtitle) {
    drawCaption(targetCtx, ev.subtitle.text, w, h);
  }
}

/**
 * Prepared-project overlay: locked flat-2D CHAR-01 in a neutral standing pose,
 * projected asset labels, vignette, and synchronized captions. It deliberately
 * does not apply the story-specific callouts or Scene 10 title card.
 */
export function renderPreparedOverlay2dLayer(
  targetCtx: CanvasRenderingContext2D,
  world: WorldHandles,
  ev: TimelineEvaluation,
  opts: CompositeOptions,
): void {
  const w = VIDEO_WIDTH;
  const h = VIDEO_HEIGHT;

  targetCtx.clearRect(0, 0, w, h);

  if (!opts.skipVignette) {
    const vig = targetCtx.createRadialGradient(w * 0.5, h * 0.45, w * 0.28, w * 0.5, h * 0.5, h * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,12,18,0.34)');
    targetCtx.fillStyle = vig;
    targetCtx.fillRect(0, 0, w, h);
  }

  if ('isLighthouseWorld' in world && (world as LighthouseWorldHandles).isLighthouseWorld) {
    const lhWorld = world as LighthouseWorldHandles;
    const subShot = lhWorld.subShotLabel;

    // 2D coastal seagulls strictly 2D per CHARACTER_REQUIREMENTS.md
    if (subShot === '02A_HARBOR_MOCKERY' || subShot === '02B_TOWER_STOIC') {
      drawCoastalGulls2d(targetCtx, ev.timeSec, 0.65, w);
    } else if (subShot === '08A_SUNRISE_HARBOR' || subShot === '08B_SUNRISE_KEEPER_PROMISE') {
      drawCoastalGulls2d(targetCtx, ev.timeSec, 0.85, w);
    }

    // Project and depth-sort visible 2D character slots (furthest first)
    const projected: Array<{
      slot: LighthouseWorldHandles['characterSlots'][number];
      sx: number;
      sy: number;
      camDist: number;
    }> = [];

    for (const slot of lhWorld.characterSlots) {
      if (!slot.visible) continue;
      _proj.set(slot.worldPos[0], slot.worldPos[1], slot.worldPos[2]);
      const camDist = world.camera.position.distanceTo(_proj);
      _proj.project(world.camera);
      if (_proj.z >= 1 || _proj.z < -1) continue;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      projected.push({ slot, sx, sy, camDist });
    }

    projected.sort((a, b) => b.camDist - a.camDist);

    for (const item of projected) {
      const { slot, sx, sy, camDist } = item;
      const scale = THREE.MathUtils.clamp(9.4 / Math.max(2.2, camDist), 0.25, 2.25) * slot.scaleMult;
      const placement = { screenX: sx, screenY: sy, scale };
      if (slot.role === 'CHAR-01') {
        drawLighthouseKeeperChar01(targetCtx, placement, ev.timeSec, slot);
      } else if (slot.role === 'CHAR-02') {
        drawTownspersonChar02(targetCtx, placement, ev.timeSec, slot);
      } else {
        drawBoatCrewChar03(targetCtx, placement, ev.timeSec, slot);
      }
    }

    // 2D atmospheric golden lantern & sweeping beam bloom when EffectComposer bloom is bypassed
    if (!opts.skipVignette && lhWorld.beamOverlayIntensity > 0.08 && subShot !== '05A_CABINET_OPEN' && subShot !== '05B_OIL_LAMP_AND_GEARS' && subShot !== '05C_LIGHTING_FLAME') {
      _proj.set(lhWorld.beaconWorldPos[0], lhWorld.beaconWorldPos[1], lhWorld.beaconWorldPos[2]).project(world.camera);
      if (_proj.z < 1 && _proj.z > -1) {
        const bx = (_proj.x * 0.5 + 0.5) * w;
        const by = (-_proj.y * 0.5 + 0.5) * h;
        const glowAmt = Math.min(1.0, lhWorld.beamOverlayIntensity);
        targetCtx.save();
        targetCtx.globalCompositeOperation = 'screen';
        const haloR = (subShot.startsWith('06') || subShot.startsWith('07') ? 420 : 210) * (0.7 + glowAmt * 0.35);
        const lanternGrad = targetCtx.createRadialGradient(bx, by, 14, bx, by, haloR);
        lanternGrad.addColorStop(0, `rgba(255, 244, 195, ${(0.55 * glowAmt).toFixed(3)})`);
        lanternGrad.addColorStop(0.28, `rgba(246, 178, 62, ${(0.32 * glowAmt).toFixed(3)})`);
        lanternGrad.addColorStop(0.68, `rgba(218, 122, 34, ${(0.12 * glowAmt).toFixed(3)})`);
        lanternGrad.addColorStop(1, 'rgba(218, 122, 34, 0)');
        targetCtx.fillStyle = lanternGrad;
        targetCtx.fillRect(bx - haloR, by - haloR, haloR * 2, haloR * 2);

        if (subShot.startsWith('06') || subShot.startsWith('07')) {
          _proj.set(lhWorld.beamTargetWorldPos[0], lhWorld.beamTargetWorldPos[1], lhWorld.beamTargetWorldPos[2]).project(world.camera);
          const tx = (_proj.x * 0.5 + 0.5) * w;
          const ty = (-_proj.y * 0.5 + 0.5) * h;
          const dx = tx - bx;
          const dy = ty - by;
          const len = Math.max(120, Math.hypot(dx, dy));
          const ux = dx / len;
          const uy = dy / len;
          const px = -uy;
          const py = ux;
          const reach = Math.max(len * 1.4, w * 0.95);
          const flareHalf = reach * 0.24;
          const beamGrad = targetCtx.createLinearGradient(bx, by, bx + ux * reach, by + uy * reach);
          beamGrad.addColorStop(0, `rgba(255, 236, 160, ${(0.34 * glowAmt).toFixed(3)})`);
          beamGrad.addColorStop(0.45, `rgba(245, 174, 58, ${(0.16 * glowAmt).toFixed(3)})`);
          beamGrad.addColorStop(1, 'rgba(245, 174, 58, 0)');
          targetCtx.fillStyle = beamGrad;
          targetCtx.beginPath();
          targetCtx.moveTo(bx + px * 16, by + py * 16);
          targetCtx.lineTo(bx + ux * reach + px * flareHalf, by + uy * reach + py * flareHalf);
          targetCtx.lineTo(bx + ux * reach - px * flareHalf, by + uy * reach - py * flareHalf);
          targetCtx.lineTo(bx - px * 16, by - py * 16);
          targetCtx.closePath();
          targetCtx.fill();
        }
        targetCtx.restore();
      }
    }

    // Subtle Beat 4 lightning screen flash veil
    if (lhWorld.lightningFlashAlpha > 0.01) {
      targetCtx.save();
      targetCtx.fillStyle = `rgba(225, 240, 255, ${Math.min(0.46, lhWorld.lightningFlashAlpha * 0.42)})`;
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.restore();
    }
  } else if (world.charVisible) {
    _proj.copy(world.charAnchorWorld).project(world.camera);
    if (_proj.z < 1) {
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const camDist = world.camera.position.distanceTo(world.charAnchorWorld);
      const scale = THREE.MathUtils.clamp(10.8 / Math.max(2.5, camDist), 0.72, 2.35);
      drawFarmerChar01(targetCtx, { screenX: sx, screenY: sy, scale }, ev, { neutral: true });
    }
  }

  if (opts.showLabels) {
    for (const c of world.callouts) {
      if (!c.visible) continue;
      _proj.copy(c.worldPos).project(world.camera);
      if (_proj.z >= 1) continue;
      const lx = THREE.MathUtils.clamp((_proj.x * 0.5 + 0.5) * w, 210, w - 210);
      const ly = THREE.MathUtils.clamp((-_proj.y * 0.5 + 0.5) * h, 180, h - 430);
      drawCalloutTag(targetCtx, lx, ly, c.label, c.sublabel);
    }
  }

  if (opts.showSubtitles && ev.subtitle) {
    drawCaption(targetCtx, ev.subtitle.text, w, h);
  }
}

/**
 * Full 1080x1920 composite into a single canvas for PNG snapshot & FFmpeg MP4 export.
 */
export function renderCompositeFrame(
  exportCtx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement,
  overlayCanvas: HTMLCanvasElement,
  targetWidth: number = VIDEO_WIDTH,
  targetHeight: number = VIDEO_HEIGHT,
): void {
  exportCtx.clearRect(0, 0, targetWidth, targetHeight);
  exportCtx.drawImage(webglCanvas, 0, 0, targetWidth, targetHeight);
  exportCtx.drawImage(overlayCanvas, 0, 0, targetWidth, targetHeight);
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

  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  const titleWidth = ctx.measureText(title).width;
  ctx.font = '600 21px "JetBrains Mono", monospace';
  const subWidth = subtitle ? ctx.measureText(subtitle).width : 0;

  const boxW = Math.max(titleWidth, subWidth) + 46;
  const boxH = subtitle ? 84 : 52;

  ctx.fillStyle = 'rgba(20, 24, 32, 0.84)';
  ctx.strokeStyle = '#E8D8BE';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FAF4EC';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, x, subtitle ? y - 14 : y);

  if (subtitle) {
    ctx.fillStyle = '#E9BE72';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, x, y + 18);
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
