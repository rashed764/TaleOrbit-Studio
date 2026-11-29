import * as THREE from 'three';

/**
 * Procedural CanvasTextures for TALEORBIT's painted flat-color / stylized 3D world.
 * Zero external image URLs or 404s.
 */

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(30, 18, 22, 0.55)');
  grad.addColorStop(0.55, 'rgba(30, 18, 22, 0.22)');
  grad.addColorStop(1, 'rgba(30, 18, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleSpriteTexture(innerColor = '#ffffff'): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, innerColor);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlankedWallTexture(
  baseHex: string,
  seamHex: string,
  horizontal = true,
  planks = 12,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const step = size / planks;
  for (let i = 0; i < planks; i++) {
    // Subtle hand-painted plank tint variance
    const shade = (i % 3 === 0 ? 1 : i % 3 === 1 ? -1 : 0) * 6;
    ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.04)' : 'rgba(53,31,34,0.04)';
    if (horizontal) {
      ctx.fillRect(0, i * step, size, step);
      ctx.strokeStyle = seamHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    } else {
      ctx.fillRect(i * step, 0, step, size);
      ctx.strokeStyle = seamHex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
    }
  }

  // Subtle painted grain speckles
  ctx.fillStyle = 'rgba(53, 31, 34, 0.05)';
  for (let i = 0; i < 160; i++) {
    const rx = ((i * 73) % 251);
    const ry = ((i * 137) % 251);
    ctx.fillRect(rx, ry, horizontal ? 12 : 2, horizontal ? 2 : 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createFieldGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  // Subtle hand-painted meadow & furrow variation (grayscale so material.color tints cleanly)
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(232,232,232,0.55)' : 'rgba(255,255,255,0.85)';
    ctx.fillRect(0, y, size, 16);
  }

  ctx.fillStyle = 'rgba(180,180,180,0.22)';
  for (let i = 0; i < 500; i++) {
    const x = (i * 97) % size;
    const y = (i * 193) % size;
    ctx.beginPath();
    ctx.arc(x, y, (i % 4) + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Stylized painted cartographic equirectangular Earth texture.
 * Continents rendered with #351f22 ink coastlines, sage/ochre landmass,
 * deep slate-teal ocean — explicitly NOT globally snowed over.
 */
export function createEarthCartographyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#3D6278');
  oceanGrad.addColorStop(0.2, '#244A64');
  oceanGrad.addColorStop(0.5, '#1F4158');
  oceanGrad.addColorStop(0.8, '#244A64');
  oceanGrad.addColorStop(1, '#3D6278');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lon cartographic grid lines
  ctx.strokeStyle = 'rgba(240, 232, 214, 0.12)';
  ctx.lineWidth = 1;
  for (let lon = -150; lon <= 150; lon += 30) {
    const x = ((lon + 180) / 360) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const toXY = (lon: number, lat: number): [number, number] => [
    ((lon + 180) / 360) * w,
    ((90 - lat) / 180) * h,
  ];

  const drawLand = (coords: [number, number][], fill = '#8FA46E') => {
    ctx.beginPath();
    coords.forEach(([lon, lat], idx) => {
      const [x, y] = toXY(lon, lat);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#351f22';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  // North America
  drawLand([
    [-165, 66], [-140, 70], [-100, 72], [-78, 63], [-55, 52],
    [-66, 44], [-75, 38], [-81, 26], [-89, 29], [-97, 26],
    [-92, 16], [-83, 9], [-79, 8], [-90, 15], [-105, 20],
    [-117, 32], [-125, 48], [-138, 58], [-160, 56],
  ], '#8EA36D');

  // Greenland
  drawLand([
    [-55, 76], [-22, 81], [-18, 70], [-44, 60], [-53, 68],
  ], '#C9D2CE');

  // South America
  drawLand([
    [-78, 10], [-62, 10], [-50, 1], [-35, -6], [-39, -18],
    [-53, -33], [-66, -44], [-68, -54], [-74, -46], [-71, -18], [-80, -4],
  ], '#97A86C');

  // Europe
  drawLand([
    [-10, 37], [-9, 43], [-2, 48], [3, 52], [8, 56], [10, 62],
    [22, 70], [42, 68], [52, 55], [40, 46], [28, 41], [18, 40],
    [13, 45], [8, 44], [3, 43], [-5, 36],
  ], '#95A674');

  // UK / Ireland
  drawLand([
    [-6, 50], [1, 51], [-2, 58], [-6, 56],
  ], '#95A674');

  // Africa
  drawLand([
    [-16, 15], [-6, 35], [10, 36], [32, 31], [43, 12],
    [51, 11], [40, -10], [34, -26], [20, -35], [13, -18],
    [9, 4], [-8, 5], [-17, 14],
  ], '#C4AE76');

  // Asia
  drawLand([
    [38, 42], [52, 55], [60, 68], [105, 74], [160, 66],
    [172, 64], [150, 54], [140, 42], [122, 36], [120, 23],
    [108, 15], [103, 2], [97, 16], [88, 22], [77, 8],
    [68, 23], [56, 26], [44, 14], [35, 30],
  ], '#9EAA74');

  // Indonesia / Maritime Continent (Sumatra, Java, Kalimantan, Sulawesi, Sumbawa)
  drawLand([[95, 5], [105, -5], [103, -6], [96, 2]], '#7E9E60'); // Sumatra
  drawLand([[105, -6], [114, -7], [114, -8.5], [106, -7.5]], '#7E9E60'); // Java
  drawLand([[115, -8.2], [120, -8.3], [119.5, -9.2], [115, -8.8]], '#B37A4C'); // Bali/Lombok/Sumbawa!
  drawLand([[109, 2], [118, 4], [118, -3], [110, -3]], '#7E9E60'); // Borneo
  drawLand([[119, 1], [125, 1], [123, -5], [119, -4]], '#7E9E60'); // Sulawesi

  // Australia
  drawLand([
    [114, -22], [130, -12], [142, -11], [153, -27], [148, -38],
    [134, -34], [115, -34],
  ], '#C2A06B');

  // Polar caps (subtle, NOT expanding over mid-latitudes)
  ctx.fillStyle = '#DDE5E8';
  ctx.fillRect(0, 0, w, 24);
  ctx.fillRect(0, h - 28, w, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
