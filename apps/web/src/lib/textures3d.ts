import * as THREE from "three";

export type WoodStyle =
  | "finger_joint"
  | "pine"
  | "teak"
  | "plywood"
  | "laminate"
  | "hmr"
  | "plaswood";

export interface WoodVisualSpec {
  style: WoodStyle;
  baseHex: string;
  sideHex: string;
  roughness: number;
  bumpScale: number;
}

export interface WoodTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [223, 185, 138];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [223, 185, 138];
  return [r, g, b];
}

function shiftRgb(rgb: [number, number, number], delta: number): string {
  return `rgb(${clampByte(rgb[0] + delta)}, ${clampByte(rgb[1] + delta * 0.92)}, ${clampByte(rgb[2] + delta * 0.78)})`;
}

/** Deterministic PRNG so wood grain looks natural and consistent across renders. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function resolveWoodVisualStyle(
  materialCode?: string | null,
  fallbackFrontHex?: string,
  fallbackSideHex?: string
): WoodVisualSpec {
  const code = (materialCode ?? "").toLowerCase();
  if (code.includes("pine")) {
    return {
      style: "pine",
      baseHex: fallbackFrontHex ?? "#ead0a4",
      sideHex: fallbackSideHex ?? "#dcbe8f",
      roughness: 0.68,
      bumpScale: 0.0018,
    };
  }
  if (code.includes("teak")) {
    return {
      style: "teak",
      baseHex: fallbackFrontHex ?? "#a66d3b",
      sideHex: fallbackSideHex ?? "#915d31",
      roughness: 0.56,
      bumpScale: 0.0022,
    };
  }
  if (code.includes("plywood")) {
    return {
      style: "plywood",
      baseHex: fallbackFrontHex ?? "#d8bd95",
      sideHex: fallbackSideHex ?? "#c7ab82",
      roughness: 0.74,
      bumpScale: 0.0015,
    };
  }
  if (code.includes("hmr")) {
    return {
      style: "hmr",
      baseHex: fallbackFrontHex ?? "#a7bca7",
      sideHex: fallbackSideHex ?? "#8fa88f",
      roughness: 0.66,
      bumpScale: 0.0008,
    };
  }
  if (code.includes("plaswood")) {
    return {
      style: "plaswood",
      baseHex: fallbackFrontHex ?? "#f2f2ee",
      sideHex: fallbackSideHex ?? "#e6e6e0",
      roughness: 0.34,
      bumpScale: 0.0004,
    };
  }
  if (code.includes("laminate") || code.includes("melamine")) {
    return {
      style: "laminate",
      baseHex: fallbackFrontHex ?? "#e2cfb5",
      sideHex: fallbackSideHex ?? "#d4bfa2",
      roughness: 0.38,
      bumpScale: 0.0007,
    };
  }
  return {
    style: "finger_joint",
    baseHex: fallbackFrontHex ?? "#dfb98a",
    sideHex: fallbackSideHex ?? "#d0a777",
    roughness: 0.62,
    bumpScale: 0.0018,
  };
}

export function createWoodTextures(baseHex: string, style: WoodStyle): WoodTextureSet {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  const base = parseHex(baseHex);
  const rand = mulberry32(
    style === "teak"
      ? 41
      : style === "pine"
        ? 29
        : style === "plywood"
          ? 17
          : style === "laminate"
            ? 53
            : style === "hmr"
              ? 67
              : style === "plaswood"
                ? 79
                : 11
  );

  // Base fill
  ctx.fillStyle = shiftRgb(base, 0);
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, size, size);

  if (style === "hmr") {
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle = shiftRgb(base, delta);
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x, y, 2, 2);
      const bVal = clampByte(128 + delta * 1.4);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.globalAlpha = 0.2;
      bCtx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
  } else if (style === "plaswood") {
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const delta = (rand() - 0.5) * 6;
      ctx.fillStyle = shiftRgb(base, delta);
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x, y, 3, 3);
    }
    ctx.globalAlpha = 1;
  } else if (style === "finger_joint") {
    const staveCount = 8;
    const staveH = size / staveCount;
    for (let s = 0; s < staveCount; s++) {
      const y0 = s * staveH;
      const jointX = Math.floor(size * (0.28 + rand() * 0.44));
      const shiftA = (rand() - 0.5) * 20;
      const shiftB = (rand() - 0.5) * 20;

      ctx.fillStyle = shiftRgb(base, shiftA);
      ctx.fillRect(0, y0, jointX, staveH);
      ctx.fillStyle = shiftRgb(base, shiftB);
      ctx.fillRect(jointX, y0, size - jointX, staveH);

      // Stave seam
      ctx.fillStyle = shiftRgb(base, -26);
      ctx.fillRect(0, y0, size, 1.2);
      bCtx.fillStyle = "rgb(92,92,92)";
      bCtx.fillRect(0, y0, size, 1.5);

      // Zig-zag finger joint line
      ctx.strokeStyle = shiftRgb(base, -28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      const teeth = 5;
      const toothH = staveH / teeth;
      for (let t = 0; t < teeth; t++) {
        const ty = y0 + t * toothH;
        ctx.moveTo(jointX - 3, ty);
        ctx.lineTo(jointX + 3, ty + toothH / 2);
        ctx.lineTo(jointX - 3, ty + toothH);
      }
      ctx.stroke();

      // Fine horizontal fibers inside each stave
      for (let i = 0; i < 42; i++) {
        const gy = y0 + rand() * staveH;
        const delta = (rand() - 0.5) * 18;
        ctx.strokeStyle = shiftRgb(base, delta);
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        const wave = (rand() - 0.5) * 3.5;
        ctx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
        ctx.stroke();

        const bVal = clampByte(128 + delta * 1.8);
        bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
        bCtx.globalAlpha = 0.35;
        bCtx.beginPath();
        bCtx.moveTo(0, gy);
        bCtx.bezierCurveTo(size * 0.33, gy + wave, size * 0.66, gy - wave, size, gy);
        bCtx.stroke();
      }
      ctx.globalAlpha = 1;
      bCtx.globalAlpha = 1;
    }
  } else {
    const lineCount = style === "teak" ? 280 : style === "laminate" ? 160 : 220;
    const contrast = style === "teak" ? 30 : style === "laminate" ? 10 : style === "pine" ? 22 : 16;

    for (let i = 0; i < lineCount; i++) {
      const y = (i / lineCount) * size;
      const delta = (Math.sin(i * 0.14) * 0.45 + (rand() - 0.5)) * contrast;
      const amp = style === "plywood" ? 8 : style === "pine" ? 6 : style === "teak" ? 2.5 : 1.5;

      ctx.strokeStyle = shiftRgb(base, delta);
      ctx.globalAlpha = style === "laminate" ? 0.18 : 0.34;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const w1 = (rand() - 0.5) * amp * 2;
      const w2 = (rand() - 0.5) * amp * 2;
      ctx.bezierCurveTo(size * 0.33, y + w1, size * 0.66, y + w2, size, y);
      ctx.stroke();

      const bVal = clampByte(128 + delta * 1.6);
      bCtx.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.globalAlpha = style === "laminate" ? 0.15 : 0.32;
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.bezierCurveTo(size * 0.33, y + w1, size * 0.66, y + w2, size, y);
      bCtx.stroke();
    }
    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;

    // Subtle organic knots for pine
    if (style === "pine") {
      for (let k = 0; k < 3; k++) {
        const kx = 80 + rand() * (size - 160);
        const ky = 60 + rand() * (size - 120);
        const rx = 14 + rand() * 14;
        const ry = 6 + rand() * 6;
        const grad = ctx.createRadialGradient(kx, ky, 1, kx, ky, rx);
        grad.addColorStop(0, shiftRgb(base, -55));
        grad.addColorStop(0.55, shiftRgb(base, -28));
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.translate(kx, ky);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/** Alternating multi-ply veneer edge texture for 9mm plywood back panel. */
export function createPlywoodEdgeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const layers = 7;
  const layerH = size / layers;
  for (let i = 0; i < layers; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#cfa97e" : "#9c744c";
    ctx.fillRect(0, i * layerH, size, layerH);
    ctx.fillStyle = "#7a5837";
    ctx.fillRect(0, i * layerH, size, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Floating crisp pill label sprite for 3D dimension callouts. */
export function createCalloutSprite(
  text: string,
  variant: "default" | "measure" = "default"
): THREE.Sprite {
  const isMeasure = variant === "measure";
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const font = isMeasure
    ? "700 24px system-ui, -apple-system, 'Segoe UI', sans-serif"
    : "600 28px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const padX = isMeasure ? 16 : 22;
  const h = isMeasure ? 40 : 50;
  const w = Math.max(isMeasure ? 84 : 120, Math.ceil(metrics.width + padX * 2));

  canvas.width = w;
  canvas.height = h;
  ctx.font = font;

  // Rounded pill background
  const r = h / 2;
  ctx.fillStyle = isMeasure ? "rgba(3, 105, 161, 0.92)" : "rgba(43, 33, 24, 0.88)";
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isMeasure ? "rgba(224, 242, 254, 0.85)" : "rgba(255, 246, 232, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = isMeasure ? "#f0f9ff" : "#fff8ee";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  const scaleH = isMeasure ? 0.032 : 0.042;
  sprite.scale.set((w / h) * scaleH, scaleH, 1);
  sprite.renderOrder = isMeasure ? 25 : 20;
  return sprite;
}

/** Circular A/B/C part-code badge sprite for flat-pack visual assembly manuals. */
export function createPartBadgeSprite(code: string, active: boolean): THREE.Sprite {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2;
  const radius = active ? 52 : 48;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = active ? "#c25e00" : "rgba(43, 33, 24, 0.9)";
  ctx.fill();

  ctx.lineWidth = active ? 8 : 6;
  ctx.strokeStyle = active ? "#ffffff" : "#f7efe4";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 58px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, cx, cy + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  const scale = active ? 0.062 : 0.048;
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = active ? 32 : 28;
  sprite.visible = false;
  return sprite;
}
