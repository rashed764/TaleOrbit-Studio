import * as THREE from 'three';

/**
 * Procedural CanvasTextures for 1919 Boston North End (Commercial Street,
 * weathered brick facades, brown-painted riveted steel tank, harbor water,
 * and 1925 forensic cutaway grid). Zero external network textures or 404s.
 */

export function createCobbleStreetTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383C42';
  ctx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const cellH = size / rows;
  const cellW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 17 + c * 31) % 5) * 6;
      const base = 74 + shade;
      ctx.fillStyle = `rgb(${base}, ${base + 2}, ${base + 6})`;
      ctx.strokeStyle = '#25282D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(c * cellW + offset + 2, r * cellH + 2, cellW - 4, cellH - 4, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 14);
  return tex;
}

export function createBrickWallTexture(baseHex = '#8A4438', mortarHex = '#C2B6A6'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const alt = (r * 13 + c * 29) % 4;
      ctx.fillStyle = baseHex;
      ctx.fillRect(c * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      if (alt === 0) {
        ctx.fillStyle = 'rgba(38, 18, 16, 0.16)';
        ctx.fillRect(c * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      } else if (alt === 1) {
        ctx.fillStyle = 'rgba(235, 195, 165, 0.1)';
        ctx.fillRect(c * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Industrial riveted steel tank plates for PROP-01: wide horizontal boiler-plate
 * courses with vertical lap seams, double rivet rows, subtle metallic brushed
 * steel undertone showing through weathered brown paint, and molasses leaks at base.
 * Designed so plate fragments unmistakably read as sheet metal, never brick.
 */
export function createRivetedSteelTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base gunmetal steel with brown-oxide industrial paint finish
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0, '#3D312C');
  baseGrad.addColorStop(0.35, '#4A3B35');
  baseGrad.addColorStop(0.7, '#392E2A');
  baseGrad.addColorStop(1, '#443731');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal rolled-steel grain
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(220, 210, 200, 0.035)' : 'rgba(18, 16, 16, 0.05)';
    ctx.fillRect(0, y, w, 1.5);
  }

  // 5 tall cylindrical steel ring courses (wide curved boiler sheets, NOT small brick rectangles)
  const courses = 5;
  const courseH = h / courses;
  const sheetsPerCourse = 2;
  const sheetW = w / sheetsPerCourse;

  for (let r = 0; r < courses; r++) {
    const y = r * courseH;
    const seamOffset = (r % 2) * (sheetW * 0.48);

    // Subtle sheet metallic tone variation
    for (let c = -1; c <= sheetsPerCourse; c++) {
      const x = c * sheetW + seamOffset;
      const alt = (r + c) % 3;
      ctx.fillStyle =
        alt === 0
          ? 'rgba(195, 208, 222, 0.06)'
          : alt === 1
            ? 'rgba(24, 18, 16, 0.07)'
            : 'rgba(140, 110, 95, 0.04)';
      ctx.fillRect(x, y, sheetW, courseH);

      // Vertical lap-joint butt strap
      ctx.fillStyle = 'rgba(28, 24, 24, 0.55)';
      ctx.fillRect(x - 3, y, 6, courseH);
      ctx.fillStyle = 'rgba(165, 175, 185, 0.18)';
      ctx.fillRect(x + 3, y, 2, courseH);

      // Double vertical rivet row on lap strap
      for (let ry = y + 8; ry < y + courseH - 6; ry += 10) {
        ctx.fillStyle = '#241B18';
        ctx.beginPath();
        ctx.arc(x - 1.5, ry, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(210, 200, 192, 0.32)';
        ctx.beginPath();
        ctx.arc(x - 2.0, ry - 0.5, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Horizontal flanged ring seam + steel specular edge
    ctx.fillStyle = '#261D1A';
    ctx.fillRect(0, y, w, 4);
    ctx.fillStyle = 'rgba(185, 195, 208, 0.24)';
    ctx.fillRect(0, y + 4, w, 2);

    // Tightly spaced steel rivet heads along horizontal ring seam
    for (let rx = 6; rx < w; rx += 11) {
      ctx.fillStyle = '#211816';
      ctx.beginPath();
      ctx.arc(rx, y + 8, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(215, 220, 226, 0.35)';
      ctx.beginPath();
      ctx.arc(rx - 0.6, y + 7.4, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark sticky molasses leak stains along bottom course
  for (let i = 0; i < 14; i++) {
    const lx = ((i * 61) % (w - 24)) + 12;
    const streakH = 34 + ((i * 31) % 72);
    const grad = ctx.createLinearGradient(0, h - streakH, 0, h);
    grad.addColorStop(0, 'rgba(26, 11, 4, 0.0)');
    grad.addColorStop(0.35, 'rgba(24, 10, 4, 0.68)');
    grad.addColorStop(1, 'rgba(14, 5, 2, 0.94)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(lx - 4, h - streakH, 7 + (i % 4), streakH, 3);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createHarborWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1D3346';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(155, 192, 218, 0.2)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 44; i++) {
    const x = (i * 59) % size;
    const y = (i * 83) % size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 16, y - 3, x + 32, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

export function createBlueprintGridTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#162334';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(122, 178, 224, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(162, 208, 244, 0.34)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i <= size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createMolassesSurfaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich dark-amber mahogany base (never black/grey)
  ctx.fillStyle = '#38190A';
  ctx.fillRect(0, 0, size, size);

  // Heavy viscous dark-brown currents & caramel-amber shear streaks
  for (let i = 0; i < 72; i++) {
    const x = (i * 79) % size;
    const y = (i * 113) % size;
    const r = 24 + (i % 6) * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(116, 56, 22, 0.62)' : 'rgba(30, 11, 4, 0.7)');
    g.addColorStop(1, 'rgba(56, 25, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Directional churning syrup striations & froth ribbons along flow axis
  for (let i = 0; i < 56; i++) {
    const x = (i * 43) % size;
    const y = (i * 59) % size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(148, 80, 34, 0.45)' : 'rgba(24, 9, 3, 0.48)';
    ctx.lineWidth = 2.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 14, y + 26, x - 12, y + 58, x + 6, y + 92);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  return tex;
}

export function createWarehouseWoodTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5B4C42';
  ctx.fillRect(0, 0, size, size);

  const plankH = 16;
  for (let y = 0; y < size; y += plankH) {
    const shade = ((y / plankH) % 3) * 8;
    ctx.fillStyle = `rgb(${84 + shade}, ${72 + shade}, ${64 + shade})`;
    ctx.fillRect(0, y + 1, size, plankH - 2);
    ctx.fillStyle = '#332A24';
    ctx.fillRect(0, y + plankH - 1.5, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

