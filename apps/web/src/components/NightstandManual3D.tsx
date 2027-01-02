import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DoorOpen, Layers, Pause, Play, RotateCcw } from "lucide-react";

interface NightstandManual3DProps {
  /** 0..9 matching the 10 sub-assembly steps of bedside-nightstand. */
  stepIndex: number;
  /** Short HUD badge for active sub-assembly (e.g. "กล่องลิ้นชัก"). */
  scopeLabel?: string;
}

const STEP_CAMERAS: Array<{
  yaw: number;
  pitch: number;
  dist: number;
  target: [number, number, number];
}> = [
  { yaw: 0.62, pitch: 0.42, dist: 1.48, target: [0, 0.26, 0] }, // 0: Exploded inventory
  { yaw: 0.55, pitch: 0.34, dist: 0.92, target: [0, 0.35, 0] }, // 1: B1 & B2 dowels
  { yaw: 0.72, pitch: 0.32, dist: 1.15, target: [0, 0.35, 0] }, // 2: Carcass + back
  { yaw: 0.68, pitch: 0.45, dist: 0.8, target: [0, 0.1, 0] }, // 3: Isolated base frame
  { yaw: 0.64, pitch: 0.22, dist: 1.12, target: [0, 0.25, 0] }, // 4: Base + carcass
  { yaw: 0.5, pitch: 0.2, dist: 0.92, target: [0, 0.42, 0.04] }, // 5: Outer slides
  { yaw: 0.68, pitch: 0.46, dist: 0.78, target: [0, 0.16, 0] }, // 6: Isolated drawer box
  { yaw: 0.55, pitch: 0.3, dist: 0.78, target: [0, 0.16, 0.02] }, // 7: Isolated drawer slides + front
  { yaw: 0.64, pitch: 0.28, dist: 1.16, target: [0, 0.32, 0.06] }, // 8: Insert drawer
  { yaw: 0.66, pitch: 0.3, dist: 1.12, target: [0, 0.28, 0.02] }, // 9: Complete
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const subT = (t: number, a: number, b: number) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/**
 * 1:1 Three.js Sub-Assembly Animation Engine ported directly from the
 * bedside-nightstand interactive manual (isolated B1/B2, carcass, base frame,
 * outer slides, isolated drawer box with Rabbet + Rear Vertical Dado, inner
 * slides + notched front H, insertion, and interactive open/close drawer).
 */
export default function NightstandManual3D({
  stepIndex,
  scopeLabel,
}: NightstandManual3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isExploded, setIsExploded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrubPct, setScrubPct] = useState(0);

  const stepRef = useRef(stepIndex);
  const playingRef = useRef(isPlaying);
  const explodedRef = useRef(isExploded);
  const drawerOpenRef = useRef(drawerOpen);
  const animProgressRef = useRef(0);
  const setCameraPresetRef = useRef<
    (preset: "iso" | "front" | "back" | "top") => void
  >(() => {});
  const syncStepCameraRef = useRef<(idx: number) => void>(() => {});

  useEffect(() => {
    const safe = Math.max(0, Math.min(STEP_CAMERAS.length - 1, stepIndex));
    stepRef.current = safe;
    animProgressRef.current = 0;
    playingRef.current = true;
    explodedRef.current = false;
    drawerOpenRef.current = false;
    setIsPlaying(true);
    setIsExploded(false);
    setDrawerOpen(false);
    setScrubPct(0);
    syncStepCameraRef.current(safe);
  }, [stepIndex]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    explodedRef.current = isExploded;
  }, [isExploded]);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 16 / 10, 0.01, 20);

    // Studio Lighting
    scene.add(new THREE.HemisphereLight(0xfff9f0, 0xd8c8b4, 0.95));
    const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.15);
    keyLight.position.set(1.6, 2.4, 2.0);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xeef6ff, 0.55);
    fillLight.position.set(-1.8, 1.2, -1.6);
    scene.add(fillLight);

    // Subtle floor plane
    const floorGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const floorMat = new THREE.MeshBasicMaterial({
      color: 0xe7dfd4,
      transparent: true,
      opacity: 0.45,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.001;
    scene.add(floorMesh);

    const textures: THREE.Texture[] = [];

    function makeWoodTexture(baseHex: string, grainHex: string) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = grainHex;
        // Deterministic grain so visuals stay crisp across remounts
        let seed = 42;
        const rnd = () => {
          seed = (seed * 1664525 + 1013904223) % 4294967296;
          return seed / 4294967296;
        };
        for (let i = 0; i < 65; i++) {
          ctx.globalAlpha = 0.08 + rnd() * 0.12;
          ctx.lineWidth = 1 + rnd() * 2.2;
          const y = rnd() * 256;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(
            85,
            y + (rnd() - 0.5) * 14,
            170,
            y + (rnd() - 0.5) * 14,
            256,
            y
          );
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      textures.push(tex);
      return tex;
    }

    const mats = {
      rubber: new THREE.MeshStandardMaterial({
        map: makeWoodTexture("#d9b484", "#9e703c"),
        roughness: 0.58,
        metalness: 0.02,
      }),
      ply: new THREE.MeshStandardMaterial({
        map: makeWoodTexture("#e9cf9f", "#b68c56"),
        roughness: 0.65,
        metalness: 0.01,
      }),
      back: new THREE.MeshStandardMaterial({
        map: makeWoodTexture("#cfa878", "#8f6538"),
        roughness: 0.68,
        metalness: 0.01,
      }),
      groove: new THREE.MeshStandardMaterial({
        color: 0x9c5c26,
        roughness: 0.78,
      }),
      hole: new THREE.MeshStandardMaterial({ color: 0x4a2912, roughness: 0.85 }),
      dowel: new THREE.MeshStandardMaterial({ color: 0x8c5428, roughness: 0.62 }),
      glue: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        transparent: true,
        opacity: 0.94,
      }),
      steelD: new THREE.MeshStandardMaterial({
        color: 0x5c6670,
        roughness: 0.35,
        metalness: 0.78,
      }),
      steelL: new THREE.MeshStandardMaterial({
        color: 0xadb6c0,
        roughness: 0.3,
        metalness: 0.82,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.18,
        metalness: 0.92,
      }),
      black: new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.55 }),
      screw: new THREE.MeshStandardMaterial({
        color: 0xd4d9df,
        roughness: 0.25,
        metalness: 0.88,
      }),
      edge: new THREE.LineBasicMaterial({
        color: 0x4b3624,
        transparent: true,
        opacity: 0.32,
      }),
    };

    function makeBadge(text: string) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "rgba(36,27,20,0.9)";
        ctx.beginPath();
        ctx.roundRect(10, 10, 108, 44, 14);
        ctx.fill();
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 28px 'Noto Sans Thai', 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 64, 33);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      textures.push(tex);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, depthTest: false })
      );
      sp.scale.set(0.056, 0.028, 1);
      return sp;
    }

    function makeBoard(
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      badgeText = ""
    ) {
      const grp = new THREE.Group();
      const geo = new THREE.BoxGeometry(w, h, d);
      grp.add(new THREE.Mesh(geo, mat));
      grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), mats.edge));
      if (badgeText) {
        const sp = makeBadge(badgeText);
        sp.position.set(0, h / 2 + 0.022, 0);
        grp.add(sp);
      }
      return grp;
    }

    function makeDowelMesh(axis: "x" | "y" | "z" = "x") {
      const geo = new THREE.CylinderGeometry(0.004, 0.004, 0.03, 14);
      const m = new THREE.Mesh(geo, mats.dowel);
      if (axis === "x") m.rotation.z = Math.PI / 2;
      else if (axis === "z") m.rotation.x = Math.PI / 2;
      return m;
    }

    function makeGlueDrop(radius = 0.0055) {
      return new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mats.glue);
    }

    function makeGlueStrip(len: number, axis: "x" | "y" | "z" = "z") {
      const geo = new THREE.CylinderGeometry(0.0032, 0.0032, len, 10);
      const m = new THREE.Mesh(geo, mats.glue);
      if (axis === "x") m.rotation.z = Math.PI / 2;
      else if (axis === "z") m.rotation.x = Math.PI / 2;
      return m;
    }

    function makeScrewMesh(len = 0.018, axis: "+x" | "-x" | "+z" | "-z" = "+x") {
      const grp = new THREE.Group();
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0042, 0.0042, 0.0024, 12),
        mats.screw
      );
      const shank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0014, len, 10),
        mats.screw
      );
      shank.position.y = -len / 2;
      grp.add(head, shank);
      if (axis === "+x") grp.rotation.z = Math.PI / 2;
      else if (axis === "-x") grp.rotation.z = -Math.PI / 2;
      else if (axis === "+z") grp.rotation.x = -Math.PI / 2;
      else if (axis === "-z") grp.rotation.x = Math.PI / 2;
      return grp;
    }

    function makeNotchedDrawerFront3D() {
      const fw = 0.41;
      const fh = 0.136;
      const ft = 0.018;
      const nW = 0.11;
      const nH = 0.022;
      const s = new THREE.Shape();
      s.moveTo(-fw / 2, -fh / 2);
      s.lineTo(fw / 2, -fh / 2);
      s.lineTo(fw / 2, fh / 2);
      s.lineTo(nW / 2, fh / 2);
      s.lineTo(nW / 2, fh / 2 - nH);
      s.lineTo(-nW / 2, fh / 2 - nH);
      s.lineTo(-nW / 2, fh / 2);
      s.lineTo(-fw / 2, fh / 2);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: ft, bevelEnabled: false });
      geo.translate(0, 0, -ft / 2);
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(geo, mats.rubber));
      grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), mats.edge));
      const sp = makeBadge("H");
      sp.position.set(0, fh / 2 + 0.022, 0);
      grp.add(sp);
      return grp;
    }

    function makeSlideRail3D(isOuter: boolean, sideSign: -1 | 1) {
      const grp = new THREE.Group();
      const L = 0.35;
      if (isOuter) {
        const web = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.035, L), mats.steelD);
        const topF = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.003, L), mats.steelD);
        topF.position.set(-sideSign * 0.0025, 0.016, 0);
        const botF = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.003, L), mats.steelD);
        botF.position.set(-sideSign * 0.0025, -0.016, 0);
        const cage = new THREE.Mesh(
          new THREE.BoxGeometry(0.002, 0.024, L * 0.85),
          mats.steelL
        );
        cage.position.set(-sideSign * 0.0035, 0, 0);
        grp.add(web, topF, botF, cage);
        for (let i = -2; i <= 2; i++) {
          const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), mats.chrome);
          b1.position.set(-sideSign * 0.0045, 0.012, i * 0.058);
          const b2 = b1.clone();
          b2.position.y = -0.012;
          grp.add(b1, b2);
        }
        const bumper = new THREE.Mesh(
          new THREE.BoxGeometry(0.006, 0.022, 0.008),
          mats.black
        );
        bumper.position.set(-sideSign * 0.003, 0, -L / 2 + 0.004);
        grp.add(bumper);
      } else {
        const inner = new THREE.Mesh(
          new THREE.BoxGeometry(0.004, 0.018, L - 0.008),
          mats.steelL
        );
        const clip = new THREE.Mesh(
          new THREE.BoxGeometry(0.005, 0.008, 0.036),
          mats.black
        );
        clip.position.set(sideSign * 0.001, 0, L / 2 - 0.045);
        grp.add(inner, clip);
      }
      return grp;
    }

    function addGrooveStrip(
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number
    ) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.groove);
      m.position.set(x, y, z);
      parent.add(m);
    }

    function addHoleDisc(
      parent: THREE.Object3D,
      r: number,
      x: number,
      y: number,
      z: number,
      axis: "x" | "y" | "z" = "x"
    ) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0018, 14), mats.hole);
      if (axis === "x") m.rotation.z = Math.PI / 2;
      else if (axis === "z") m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      parent.add(m);
    }

    // ---------------- Build Persistent Sub-Assemblies & Parts ----------------
    const world = new THREE.Group();
    scene.add(world);

    const W = 0.45;
    const D = 0.4;
    const T = 0.018;
    const legH = 0.15;
    const boxH = 0.4;
    const innerW = 0.414;
    const boxY = legH + boxH / 2; // 0.350
    const dividerY = 0.383;
    const backZ = -0.1855;
    const slideCenterZ = 0.2 - 0.02 - 0.175; // +0.005
    const slideY = 0.427;

    // 1. CARCASS PARTS
    const sideL = makeBoard(T, boxH, D, mats.rubber, "A1");
    addGrooveStrip(sideL, 0.003, 0.018, 0.381, T / 2 - 0.0005, dividerY - boxY, 0.0095);
    addGrooveStrip(sideL, 0.003, 0.376, 0.009, T / 2 - 0.0005, 0, backZ);
    for (const hy of [-boxH / 2 + 0.009, boxH / 2 - 0.009]) {
      for (const hz of [0.14, -0.14]) {
        addHoleDisc(sideL, 0.0042, T / 2 + 0.0003, hy, hz, "x");
      }
    }
    for (const dz of [0.145, 0, -0.145]) {
      addHoleDisc(sideL, 0.0022, T / 2 + 0.0004, slideY - boxY, slideCenterZ + dz, "x");
    }

    const sideR = makeBoard(T, boxH, D, mats.rubber, "A2");
    addGrooveStrip(sideR, 0.003, 0.018, 0.381, -T / 2 + 0.0005, dividerY - boxY, 0.0095);
    addGrooveStrip(sideR, 0.003, 0.376, 0.009, -T / 2 + 0.0005, 0, backZ);
    for (const hy of [-boxH / 2 + 0.009, boxH / 2 - 0.009]) {
      for (const hz of [0.14, -0.14]) {
        addHoleDisc(sideR, 0.0042, -T / 2 - 0.0003, hy, hz, "x");
      }
    }
    for (const dz of [0.145, 0, -0.145]) {
      addHoleDisc(sideR, 0.0022, -T / 2 - 0.0004, slideY - boxY, slideCenterZ + dz, "x");
    }

    const topBoard = makeBoard(innerW, T, D, mats.rubber, "B1");
    addGrooveStrip(topBoard, innerW, 0.003, 0.009, 0, -T / 2 + 0.0005, backZ);
    for (const sx of [-1, 1]) {
      for (const hz of [0.14, -0.14]) {
        addHoleDisc(topBoard, 0.0042, sx * (innerW / 2 + 0.0003), 0, hz, "x");
      }
    }

    const botBoard = makeBoard(innerW, T, D, mats.rubber, "B2");
    addGrooveStrip(botBoard, innerW, 0.003, 0.009, 0, T / 2 - 0.0005, backZ);
    for (const sx of [-1, 1]) {
      for (const hz of [0.14, -0.14]) {
        addHoleDisc(botBoard, 0.0042, sx * (innerW / 2 + 0.0003), 0, hz, "x");
      }
    }
    for (const lx of [-0.187, 0.187]) {
      for (const lz of [0.161, -0.161]) {
        addHoleDisc(botBoard, 0.0042, lx, -T / 2 - 0.0003, lz, "y");
      }
    }

    const divider = makeBoard(0.426, T, 0.381, mats.rubber, "C");
    const backPanel = makeBoard(0.426, 0.376, 0.009, mats.back, "D");

    const carcassDowels: Array<{
      mesh: THREE.Mesh;
      boardIdx: number;
      sx: number;
      restPos: THREE.Vector3;
    }> = [];
    for (const boardIdx of [0, 1]) {
      const y = boardIdx === 0 ? 0.541 : 0.159;
      for (const sx of [-1, 1]) {
        for (const z of [0.14, -0.14]) {
          const dw = makeDowelMesh("x");
          world.add(dw);
          carcassDowels.push({
            mesh: dw,
            boardIdx,
            sx,
            restPos: new THREE.Vector3(sx * (innerW / 2 - 0.003), y, z),
          });
        }
      }
    }

    // 2. BASE FRAME PARTS
    const legPos = [
      { id: "E1", x: -0.187, z: 0.161 },
      { id: "E2", x: 0.187, z: 0.161 },
      { id: "E3", x: -0.187, z: -0.161 },
      { id: "E4", x: 0.187, z: -0.161 },
    ];
    const legs = legPos.map((lp) => {
      const g = makeBoard(0.04, legH, 0.04, mats.rubber, lp.id);
      addHoleDisc(g, 0.0042, 0, legH / 2 + 0.0003, 0, "y");
      world.add(g);
      return {
        obj: g,
        restPos: new THREE.Vector3(lp.x, legH / 2, lp.z),
        sx: Math.sign(lp.x),
        sz: Math.sign(lp.z),
      };
    });

    const railF = makeBoard(0.334, 0.04, 0.02, mats.rubber, "F1");
    const railB = makeBoard(0.334, 0.04, 0.02, mats.rubber, "F2");
    const railL = makeBoard(0.02, 0.04, 0.282, mats.rubber, "G1");
    const railR = makeBoard(0.02, 0.04, 0.282, mats.rubber, "G2");
    const rails = [
      { obj: railF, rest: new THREE.Vector3(0, 0.13, 0.161) },
      { obj: railB, rest: new THREE.Vector3(0, 0.13, -0.161) },
      { obj: railL, rest: new THREE.Vector3(-0.187, 0.13, 0) },
      { obj: railR, rest: new THREE.Vector3(0.187, 0.13, 0) },
    ];
    rails.forEach((r) => world.add(r.obj));

    const baseRailDowels: Array<{
      mesh: THREE.Mesh;
      axis: "x" | "z";
      sx: number;
      sz: number;
      restPos: THREE.Vector3;
    }> = [];
    for (const sz of [1, -1]) {
      for (const sx of [-1, 1]) {
        const d = makeDowelMesh("x");
        world.add(d);
        baseRailDowels.push({
          mesh: d,
          axis: "x",
          sx,
          sz,
          restPos: new THREE.Vector3(sx * 0.164, 0.12, sz * 0.161),
        });
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [1, -1]) {
        const d = makeDowelMesh("z");
        world.add(d);
        baseRailDowels.push({
          mesh: d,
          axis: "z",
          sx,
          sz,
          restPos: new THREE.Vector3(sx * 0.187, 0.12, sz * 0.138),
        });
      }
    }

    const legTopDowels = legPos.map((lp) => {
      const d = makeDowelMesh("y");
      world.add(d);
      return { mesh: d, restPos: new THREE.Vector3(lp.x, 0.147, lp.z) };
    });

    const feltGlides = legPos.map((lp) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.004, 16),
        mats.black
      );
      world.add(m);
      return { mesh: m, restPos: new THREE.Vector3(lp.x, 0.002, lp.z) };
    });

    // 3. OUTER DRAWER SLIDES + 6 SCREWS
    const outerSlideL = makeSlideRail3D(true, -1);
    const outerSlideR = makeSlideRail3D(true, 1);
    world.add(outerSlideL, outerSlideR);
    const outerSlideScrews: Array<{
      obj: THREE.Group;
      sx: number;
      restPos: THREE.Vector3;
    }> = [];
    for (const sx of [-1, 1] as const) {
      for (const dz of [0.145, 0, -0.145]) {
        const sc = makeScrewMesh(0.016, sx === -1 ? "-x" : "+x");
        world.add(sc);
        outerSlideScrews.push({
          obj: sc,
          sx,
          restPos: new THREE.Vector3(
            sx * (innerW / 2 - 0.004),
            slideY,
            slideCenterZ + dz
          ),
        });
      }
    }

    // 4. ISOLATED DRAWER SUB-ASSEMBLY GROUP
    const drawerRoot = new THREE.Group();
    world.add(drawerRoot);
    const drCenterY = 0.4575;
    const drCenterZ = 0.007;

    const drSideL = makeBoard(0.015, 0.105, 0.35, mats.ply, "I1");
    addGrooveStrip(drSideL, 0.005, 0.006, 0.35, 0.0058, -0.0415, 0);
    addGrooveStrip(drSideL, 0.005, 0.105, 0.015, 0.0058, 0, 0.1675);
    addGrooveStrip(drSideL, 0.005, 0.091, 0.015, 0.0058, 0.007, -0.1575);
    for (const dz of [0.14, 0, -0.14]) {
      addHoleDisc(drSideL, 0.0022, -0.0078, -0.0305, dz, "x");
    }

    const drSideR = makeBoard(0.015, 0.105, 0.35, mats.ply, "I2");
    addGrooveStrip(drSideR, 0.005, 0.006, 0.35, -0.0058, -0.0415, 0);
    addGrooveStrip(drSideR, 0.005, 0.105, 0.015, -0.0058, 0, 0.1675);
    addGrooveStrip(drSideR, 0.005, 0.091, 0.015, -0.0058, 0.007, -0.1575);
    for (const dz of [0.14, 0, -0.14]) {
      addHoleDisc(drSideR, 0.0022, 0.0078, -0.0305, dz, "x");
    }

    const drInnerF = makeBoard(0.367, 0.105, 0.015, mats.ply, "J1");
    addGrooveStrip(drInnerF, 0.367, 0.006, 0.004, 0, -0.0415, -0.0065);
    const drBack = makeBoard(0.367, 0.091, 0.015, mats.ply, "J2");
    const drBot = makeBoard(0.369, 0.006, 0.341, mats.ply, "K");
    const drFront = makeNotchedDrawerFront3D();
    const innerSlideL = makeSlideRail3D(false, -1);
    const innerSlideR = makeSlideRail3D(false, 1);

    drawerRoot.add(
      drSideL,
      drSideR,
      drInnerF,
      drBack,
      drBot,
      drFront,
      innerSlideL,
      innerSlideR
    );

    const innerSlideScrews: Array<{
      obj: THREE.Group;
      sx: number;
      restPos: THREE.Vector3;
    }> = [];
    for (const sx of [-1, 1] as const) {
      for (const dz of [0.14, 0, -0.14]) {
        const sc = makeScrewMesh(0.016, sx === -1 ? "+x" : "-x");
        drawerRoot.add(sc);
        innerSlideScrews.push({
          obj: sc,
          sx,
          restPos: new THREE.Vector3(sx * 0.197, -0.0305, dz),
        });
      }
    }

    const frontScrews: Array<{ obj: THREE.Group; restPos: THREE.Vector3 }> = [];
    for (const fx of [-0.135, 0.135]) {
      for (const fy of [0.025, -0.02]) {
        const sc = makeScrewMesh(0.028, "+z");
        drawerRoot.add(sc);
        frontScrews.push({
          obj: sc,
          restPos: new THREE.Vector3(fx, fy, 0.167),
        });
      }
    }

    [sideL, sideR, topBoard, botBoard, divider, backPanel].forEach((o) =>
      world.add(o)
    );

    // 5. ANIMATED GLUE BEADS POOL
    const glueGroupStep1 = new THREE.Group();
    for (const y of [0.541, 0.159]) {
      for (const sx of [-1, 1]) {
        for (const z of [0.14, -0.14]) {
          const g = makeGlueDrop(0.006);
          g.position.set(sx * (innerW / 2 + 0.003), y, z);
          glueGroupStep1.add(g);
        }
      }
    }
    world.add(glueGroupStep1);

    const glueGroupStep2L = new THREE.Group();
    const gDadoL = makeGlueStrip(0.36, "z");
    gDadoL.position.set(-W / 2 + T + 0.002, dividerY, 0.008);
    glueGroupStep2L.add(gDadoL);
    for (const y of [0.541, 0.159]) {
      for (const z of [0.14, -0.14]) {
        const d = makeGlueDrop(0.0065);
        d.position.set(-W / 2 + T + 0.002, y, z);
        glueGroupStep2L.add(d);
      }
    }
    world.add(glueGroupStep2L);

    const glueGroupStep2R = new THREE.Group();
    const gDadoR = makeGlueStrip(0.36, "z");
    gDadoR.position.set(W / 2 - T - 0.002, dividerY, 0.008);
    glueGroupStep2R.add(gDadoR);
    for (const y of [0.541, 0.159]) {
      for (const z of [0.14, -0.14]) {
        const d = makeGlueDrop(0.0065);
        d.position.set(W / 2 - T - 0.002, y, z);
        glueGroupStep2R.add(d);
      }
    }
    world.add(glueGroupStep2R);

    const glueGroupStep3 = new THREE.Group();
    for (const d of baseRailDowels) {
      const g = makeGlueDrop(0.0055);
      g.position.copy(d.restPos);
      glueGroupStep3.add(g);
    }
    world.add(glueGroupStep3);

    const glueGroupStep4 = new THREE.Group();
    for (const lp of legPos) {
      const g = makeGlueDrop(0.0075);
      g.position.set(lp.x, 0.148, lp.z);
      glueGroupStep4.add(g);
    }
    world.add(glueGroupStep4);

    const glueDrawerU = new THREE.Group();
    for (const sx of [-1, 1]) {
      const gs = makeGlueStrip(0.096, "y");
      gs.position.set(sx * 0.181, 0, 0.1675);
      glueDrawerU.add(gs);
    }
    drawerRoot.add(glueDrawerU);

    const glueDrawerBack = new THREE.Group();
    for (const sx of [-1, 1]) {
      const gs = makeGlueStrip(0.084, "y");
      gs.position.set(sx * 0.181, 0.007, -0.1575);
      glueDrawerBack.add(gs);
    }
    drawerRoot.add(glueDrawerBack);

    const glueDrawerFront = new THREE.Group();
    const gf = makeGlueStrip(0.32, "x");
    gf.position.set(0, 0, 0.176);
    glueDrawerFront.add(gf);
    drawerRoot.add(glueDrawerFront);

    // Orbit Camera State
    const initCam = STEP_CAMERAS[Math.max(0, Math.min(9, stepRef.current))];
    const camState = {
      yaw: initCam.yaw,
      pitch: initCam.pitch,
      dist: initCam.dist,
      target: new THREE.Vector3(...initCam.target),
    };
    const camGoal = {
      yaw: initCam.yaw,
      pitch: initCam.pitch,
      dist: initCam.dist,
      target: new THREE.Vector3(...initCam.target),
    };

    syncStepCameraRef.current = (idx: number) => {
      const c = STEP_CAMERAS[Math.max(0, Math.min(STEP_CAMERAS.length - 1, idx))];
      camGoal.yaw = c.yaw;
      camGoal.pitch = c.pitch;
      camGoal.dist = c.dist;
      camGoal.target.set(c.target[0], c.target[1], c.target[2]);
    };

    setCameraPresetRef.current = (preset) => {
      if (preset === "iso") {
        camGoal.yaw = 0.68;
        camGoal.pitch = 0.32;
      } else if (preset === "front") {
        camGoal.yaw = 0.0;
        camGoal.pitch = 0.12;
      } else if (preset === "back") {
        camGoal.yaw = Math.PI;
        camGoal.pitch = 0.22;
      } else if (preset === "top") {
        camGoal.yaw = 0.02;
        camGoal.pitch = 1.32;
      }
    };

    function resetAllHidden() {
      [
        sideL,
        sideR,
        topBoard,
        botBoard,
        divider,
        backPanel,
        outerSlideL,
        outerSlideR,
        drawerRoot,
        glueGroupStep1,
        glueGroupStep2L,
        glueGroupStep2R,
        glueGroupStep3,
        glueGroupStep4,
        glueDrawerU,
        glueDrawerBack,
        glueDrawerFront,
      ].forEach((o) => {
        o.visible = false;
      });
      carcassDowels.forEach((d) => (d.mesh.visible = false));
      legs.forEach((l) => (l.obj.visible = false));
      rails.forEach((r) => (r.obj.visible = false));
      baseRailDowels.forEach((d) => (d.mesh.visible = false));
      legTopDowels.forEach((d) => (d.mesh.visible = false));
      feltGlides.forEach((f) => (f.mesh.visible = false));
      outerSlideScrews.forEach((s) => (s.obj.visible = false));
      innerSlideScrews.forEach((s) => (s.obj.visible = false));
      frontScrews.forEach((s) => (s.obj.visible = false));
    }

    function placeRestPositions() {
      const ex = explodedRef.current ? 1 : 0;
      sideL.position.set(-W / 2 + T / 2 - ex * 0.14, boxY, 0);
      sideR.position.set(W / 2 - T / 2 + ex * 0.14, boxY, 0);
      topBoard.position.set(0, legH + boxH - T / 2 + ex * 0.1, 0);
      botBoard.position.set(0, legH + T / 2 - ex * 0.04, 0);
      divider.position.set(0, dividerY, 0.0095 + ex * 0.08);
      backPanel.position.set(0, boxY, backZ - ex * 0.14);
      carcassDowels.forEach((d) => d.mesh.position.copy(d.restPos));

      legs.forEach((l) =>
        l.obj.position.set(
          l.restPos.x + l.sx * ex * 0.06,
          l.restPos.y - ex * 0.06,
          l.restPos.z + l.sz * ex * 0.06
        )
      );
      rails.forEach((r) =>
        r.obj.position.set(r.rest.x, r.rest.y - ex * 0.06, r.rest.z)
      );
      baseRailDowels.forEach((d) => d.mesh.position.copy(d.restPos));
      legTopDowels.forEach((d) => d.mesh.position.copy(d.restPos));
      feltGlides.forEach((f) => f.mesh.position.copy(f.restPos));

      outerSlideL.position.set(-innerW / 2 + 0.003, slideY, slideCenterZ);
      outerSlideR.position.set(innerW / 2 - 0.003, slideY, slideCenterZ);
      outerSlideScrews.forEach((s) => s.obj.position.copy(s.restPos));

      drawerRoot.position.set(0, drCenterY, drCenterZ + ex * 0.22);
      drSideL.position.set(-0.186, 0, 0);
      drSideR.position.set(0.186, 0, 0);
      drInnerF.position.set(0, 0, 0.1675);
      drBack.position.set(0, 0.007, -0.1575);
      drBot.position.set(0, -0.0415, -0.0045);
      drFront.position.set(0, 0.0045, 0.184);
      innerSlideL.position.set(-0.195, -0.0305, 0);
      innerSlideR.position.set(0.195, -0.0305, 0);
      innerSlideScrews.forEach((s) => s.obj.position.copy(s.restPos));
      frontScrews.forEach((s) => s.obj.position.copy(s.restPos));
    }

    let drawerOpenVal = 0;

    function applyStepFrame(step: number, t: number) {
      resetAllHidden();
      placeRestPositions();

      const pulse = 0.85 + 0.25 * Math.sin(performance.now() * 0.008);

      if (step === 0) {
        [
          sideL,
          sideR,
          topBoard,
          botBoard,
          divider,
          backPanel,
          outerSlideL,
          outerSlideR,
          drawerRoot,
        ].forEach((o) => (o.visible = true));
        [
          drSideL,
          drSideR,
          drInnerF,
          drBack,
          drBot,
          drFront,
          innerSlideL,
          innerSlideR,
        ].forEach((o) => (o.visible = true));
        carcassDowels.forEach((d) => (d.mesh.visible = true));
        legs.forEach((l) => (l.obj.visible = true));
        rails.forEach((r) => (r.obj.visible = true));
        baseRailDowels.forEach((d) => (d.mesh.visible = true));
        legTopDowels.forEach((d) => (d.mesh.visible = true));

        const k = 0.55 + 0.45 * subT(t, 0, 1);
        sideL.position.x -= 0.18 * k;
        sideR.position.x += 0.18 * k;
        topBoard.position.y += 0.12 * k;
        botBoard.position.y -= 0.04 * k;
        divider.position.z += 0.14 * k;
        backPanel.position.z -= 0.18 * k;
        legs.forEach((l) => {
          l.obj.position.y -= 0.06 * k;
          l.obj.position.x += l.sx * 0.06 * k;
          l.obj.position.z += l.sz * 0.06 * k;
        });
        rails.forEach((r) => (r.obj.position.y -= 0.08 * k));
        drawerRoot.position.z += 0.3 * k;
        drFront.position.z += 0.08 * k;
        drBot.position.z -= 0.09 * k;
        return;
      }

      if (step === 1) {
        topBoard.visible = true;
        botBoard.visible = true;
        topBoard.position.set(0, 0.46, 0);
        botBoard.position.set(0, 0.24, 0);

        const tGlue = subT(t, 0.0, 0.3);
        const tDowel = subT(t, 0.28, 0.95);
        glueGroupStep1.visible = tGlue > 0.02;
        glueGroupStep1.children.forEach((g, idx) => {
          g.position.y = idx < 4 ? 0.46 : 0.24;
          g.scale.setScalar(tGlue * pulse * (1 - 0.5 * tDowel));
        });
        carcassDowels.forEach((d) => {
          d.mesh.visible = true;
          const y = d.boardIdx === 0 ? 0.46 : 0.24;
          const slideOut = (1 - tDowel) * 0.095;
          d.mesh.position.set(
            d.restPos.x + d.sx * slideOut,
            y,
            d.restPos.z
          );
        });
        return;
      }

      if (step === 2) {
        [sideL, sideR, topBoard, botBoard, divider, backPanel].forEach(
          (o) => (o.visible = true)
        );
        carcassDowels.forEach((d) => (d.mesh.visible = true));

        const p1 = subT(t, 0.05, 0.32);
        const p2 = subT(t, 0.32, 0.62);
        const p3 = subT(t, 0.6, 0.78);
        const p4 = subT(t, 0.72, 1.0);

        sideL.position.x = -W / 2 + T / 2 - (1 - p1) * 0.16;
        divider.position.z = 0.0095 + (1 - p1) * 0.18;
        backPanel.visible = t > 0.28;
        backPanel.position.x = (1 - p2) * 0.36;
        backPanel.position.z = backZ;
        sideR.position.x = W / 2 - T / 2 + (1 - p4) * 0.24;

        glueGroupStep2L.visible = t < 0.34;
        glueGroupStep2L.position.x = -(1 - p1) * 0.16;
        glueGroupStep2L.scale.setScalar(1);

        glueGroupStep2R.visible = t > 0.56 && t < 0.96;
        glueGroupStep2R.position.x = (1 - p4) * 0.24;
        glueGroupStep2R.children.forEach((c) =>
          c.scale.setScalar(Math.max(0.01, p3 * pulse))
        );
        return;
      }

      if (step === 3) {
        legs.forEach((l) => (l.obj.visible = true));
        rails.forEach((r) => (r.obj.visible = true));
        baseRailDowels.forEach((d) => (d.mesh.visible = true));
        legTopDowels.forEach((d) => (d.mesh.visible = true));

        const pDowels = subT(t, 0.05, 0.35);
        const pLegs = subT(t, 0.35, 0.72);
        const pTopDw = subT(t, 0.72, 1.0);

        glueGroupStep3.visible = t < 0.45;
        glueGroupStep3.children.forEach((c) => c.scale.setScalar(pulse));

        baseRailDowels.forEach((d) => {
          const off = (1 - pDowels) * 0.055;
          d.mesh.position.copy(d.restPos);
          if (d.axis === "x") d.mesh.position.x += d.sx * off;
          else d.mesh.position.z += d.sz * off;
        });
        legs.forEach((l) => {
          const off = (1 - pLegs) * 0.11;
          l.obj.position.set(
            l.restPos.x + l.sx * off,
            l.restPos.y,
            l.restPos.z + l.sz * off
          );
        });
        legTopDowels.forEach((d) => {
          d.mesh.visible = t > 0.65;
          d.mesh.position.set(
            d.restPos.x,
            d.restPos.y + (1 - pTopDw) * 0.08,
            d.restPos.z
          );
        });
        return;
      }

      if (step === 4) {
        [sideL, sideR, topBoard, botBoard, divider, backPanel].forEach(
          (o) => (o.visible = true)
        );
        legs.forEach((l) => (l.obj.visible = true));
        rails.forEach((r) => (r.obj.visible = true));
        legTopDowels.forEach((d) => (d.mesh.visible = true));

        const pJoin = subT(t, 0.2, 0.95);
        const dropY = (1 - pJoin) * 0.14;
        [sideL, sideR, topBoard, botBoard, divider, backPanel].forEach(
          (o) => (o.position.y += dropY)
        );
        glueGroupStep4.visible = t < 0.85;
        glueGroupStep4.position.y = dropY;
        glueGroupStep4.children.forEach((c) => c.scale.setScalar(pulse));
        return;
      }

      if (step === 5) {
        [
          sideL,
          sideR,
          topBoard,
          botBoard,
          divider,
          backPanel,
          outerSlideL,
          outerSlideR,
        ].forEach((o) => (o.visible = true));
        legs.forEach((l) => (l.obj.visible = true));
        rails.forEach((r) => (r.obj.visible = true));

        const pSlide = subT(t, 0.05, 0.48);
        const pScrew = subT(t, 0.48, 0.98);
        outerSlideL.position.z = slideCenterZ + (1 - pSlide) * 0.24;
        outerSlideR.position.z = slideCenterZ + (1 - pSlide) * 0.24;

        outerSlideScrews.forEach((s) => {
          s.obj.visible = t > 0.42;
          const off = (1 - pScrew) * 0.075;
          s.obj.position.set(
            s.restPos.x - s.sx * off,
            s.restPos.y,
            s.restPos.z
          );
          s.obj.rotation.x = pScrew * Math.PI * 8;
        });
        return;
      }

      if (step === 6) {
        // ISOLATED DRAWER BOX ONLY
        drawerRoot.visible = true;
        drawerRoot.position.set(0, 0.16, 0);
        drSideL.visible = true;
        drSideR.visible = true;
        drInnerF.visible = true;
        drBot.visible = true;
        drBack.visible = true;
        drFront.visible = false;
        innerSlideL.visible = false;
        innerSlideR.visible = false;

        const pU = subT(t, 0.08, 0.36);
        const pBot = subT(t, 0.36, 0.66);
        const pGlue = subT(t, 0.64, 0.76);
        const pBack = subT(t, 0.74, 1.0);

        drSideL.position.x = -0.186 - (1 - pU) * 0.13;
        drSideR.position.x = 0.186 + (1 - pU) * 0.13;
        glueDrawerU.visible = t < 0.38;
        glueDrawerU.children.forEach((c, idx) => {
          const sx = idx === 0 ? -1 : 1;
          c.position.x = sx * (0.181 + (1 - pU) * 0.13);
          c.scale.setScalar(pulse);
        });

        drBot.visible = t > 0.32;
        drBot.position.z = -0.0045 - (1 - pBot) * 0.34;

        glueDrawerBack.visible = t > 0.62 && t < 0.98;
        glueDrawerBack.children.forEach((c) =>
          c.scale.setScalar(Math.max(0.05, pGlue) * pulse)
        );

        drBack.visible = t > 0.7;
        drBack.position.y = 0.007 + (1 - pBack) * 0.15;
        return;
      }

      if (step === 7) {
        // ISOLATED DRAWER SLIDES + NOTCHED FRONT H
        drawerRoot.visible = true;
        drawerRoot.position.set(0, 0.16, 0);
        [
          drSideL,
          drSideR,
          drInnerF,
          drBack,
          drBot,
          drFront,
          innerSlideL,
          innerSlideR,
        ].forEach((o) => (o.visible = true));

        const pRail = subT(t, 0.04, 0.32);
        const pRScrw = subT(t, 0.25, 0.52);
        const pFront = subT(t, 0.5, 0.78);
        const pFScrw = subT(t, 0.74, 1.0);

        innerSlideL.position.x = -0.195 - (1 - pRail) * 0.09;
        innerSlideR.position.x = 0.195 + (1 - pRail) * 0.09;
        innerSlideScrews.forEach((s) => {
          s.obj.visible = t > 0.22;
          s.obj.position.set(
            s.restPos.x + s.sx * (1 - pRScrw) * 0.06,
            s.restPos.y,
            s.restPos.z
          );
          s.obj.rotation.x = pRScrw * Math.PI * 8;
        });

        drFront.visible = t > 0.45;
        drFront.position.z = 0.184 + (1 - pFront) * 0.16;
        glueDrawerFront.visible = t > 0.46 && t < 0.8;
        glueDrawerFront.scale.setScalar(pulse);

        frontScrews.forEach((s) => {
          s.obj.visible = t > 0.72;
          s.obj.position.set(
            s.restPos.x,
            s.restPos.y,
            s.restPos.z - (1 - pFScrw) * 0.075
          );
          s.obj.rotation.z = pFScrw * Math.PI * 8;
        });
        return;
      }

      if (step === 8) {
        [
          sideL,
          sideR,
          topBoard,
          botBoard,
          divider,
          backPanel,
          outerSlideL,
          outerSlideR,
          drawerRoot,
        ].forEach((o) => (o.visible = true));
        [
          drSideL,
          drSideR,
          drInnerF,
          drBack,
          drBot,
          drFront,
          innerSlideL,
          innerSlideR,
        ].forEach((o) => (o.visible = true));
        legs.forEach((l) => (l.obj.visible = true));
        rails.forEach((r) => (r.obj.visible = true));

        const pIn = subT(t, 0.08, 0.92);
        drawerRoot.position.z = drCenterZ + (1 - pIn) * 0.36;
        return;
      }

      // Step 9: Complete + Felt Glides + Interactive Open/Close Drawer
      [
        sideL,
        sideR,
        topBoard,
        botBoard,
        divider,
        backPanel,
        outerSlideL,
        outerSlideR,
        drawerRoot,
      ].forEach((o) => (o.visible = true));
      [
        drSideL,
        drSideR,
        drInnerF,
        drBack,
        drBot,
        drFront,
        innerSlideL,
        innerSlideR,
      ].forEach((o) => (o.visible = true));
      legs.forEach((l) => (l.obj.visible = true));
      rails.forEach((r) => (r.obj.visible = true));
      feltGlides.forEach((f) => {
        f.mesh.visible = true;
        f.mesh.position.y = 0.002 - (1 - subT(t, 0, 0.5)) * 0.04;
      });
      drawerRoot.position.z = drCenterZ + drawerOpenVal * 0.32;
    }

    // Pointer Orbit & Wheel Zoom
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      camGoal.yaw -= (e.clientX - lastX) * 0.007;
      camGoal.pitch = Math.max(
        -0.4,
        Math.min(1.42, camGoal.pitch + (e.clientY - lastY) * 0.007)
      );
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camGoal.dist = Math.max(
        0.45,
        Math.min(2.4, camGoal.dist + e.deltaY * 0.0009)
      );
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const resizeRenderer = () => {
      const wrap = canvas.parentElement;
      if (!wrap || wrap.clientWidth === 0 || wrap.clientHeight === 0) return;
      renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
      camera.aspect = wrap.clientWidth / wrap.clientHeight;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resizeRenderer);
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
    resizeRenderer();

    let rafId = 0;
    let lastTs = performance.now();
    let lastPct = -1;

    const tick = (ts: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const curStep = stepRef.current;
      if (playingRef.current) {
        const speed = curStep === 2 || curStep === 6 || curStep === 7 ? 0.16 : 0.22;
        animProgressRef.current = Math.min(1, animProgressRef.current + dt * speed);
        const pct = Math.round(animProgressRef.current * 100);
        if (pct !== lastPct) {
          lastPct = pct;
          setScrubPct(pct);
        }
      }

      drawerOpenVal +=
        ((drawerOpenRef.current ? 1 : 0) - drawerOpenVal) * Math.min(1, dt * 6);

      const k = Math.min(1, dt * 7);
      camState.yaw += (camGoal.yaw - camState.yaw) * k;
      camState.pitch += (camGoal.pitch - camState.pitch) * k;
      camState.dist += (camGoal.dist - camState.dist) * k;
      camState.target.lerp(camGoal.target, k);

      const cp = Math.cos(camState.pitch);
      camera.position.set(
        camState.target.x + camState.dist * cp * Math.sin(camState.yaw),
        camState.target.y + camState.dist * Math.sin(camState.pitch),
        camState.target.z + camState.dist * cp * Math.cos(camState.yaw)
      );
      camera.lookAt(camState.target);

      applyStepFrame(curStep, animProgressRef.current);
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      textures.forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      floorGeo.dispose();
      floorMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="overflow-hidden rounded-2xl border border-wood-border bg-wood-surface">
      {/* 3D Sub-Assembly Viewport */}
      <div className="relative h-[280px] w-full select-none bg-gradient-to-b from-[#faf8f5] to-[#ede6dc] touch-none sm:h-[420px]">
        <canvas
          ref={canvasRef}
          className="block h-full w-full cursor-grab active:cursor-grabbing"
        />

        {/* Top HUD: Scope Badge + Camera Quick Presets */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 flex items-start justify-between gap-2">
          {scopeLabel ? (
            <span className="pointer-events-auto rounded-lg bg-wood-ink/90 px-2.5 py-1 text-[10.5px] font-bold text-white backdrop-blur-xs">
              {scopeLabel}
            </span>
          ) : (
            <span />
          )}

          <div className="pointer-events-auto flex items-center gap-1">
            {(
              [
                { id: "iso", label: "3/4" },
                { id: "front", label: "หน้า" },
                { id: "back", label: "หลัง" },
                { id: "top", label: "บน" },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPresetRef.current(cam.id)}
                className="rounded-lg border border-wood-border bg-wood-surface/92 px-2 py-1 text-[10px] font-semibold text-wood-text shadow-2xs transition hover:border-wood-accent hover:text-wood-accent-dark"
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom-left Legend Strip */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-wood-border bg-wood-surface/90 px-2.5 py-1 text-[10px] font-medium text-wood-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full border border-sky-600 bg-white" />
            กาว
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#8c5428]" />
            เดือยไม้
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#b45309]" />
            ร่อง Dado
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#64748b]" />
            รางลูกปืน
          </span>
        </div>
      </div>

      {/* Playback & Scrubber Bar */}
      <div className="space-y-2 border-t border-wood-border bg-wood-surface px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!isPlaying && animProgressRef.current >= 0.99) {
                  animProgressRef.current = 0;
                  setScrubPct(0);
                }
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-wood-ink px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-wood-ink-hover"
            >
              {isPlaying && scrubPct < 100 ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  หยุด
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  เล่น
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                animProgressRef.current = 0;
                setScrubPct(0);
                setIsPlaying(true);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-soft px-3 py-1.5 text-[11px] font-semibold text-wood-text transition hover:bg-wood-sand/70"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              เล่นซ้ำ
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex === 9 && (
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-pressed={drawerOpen}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                  drawerOpen
                    ? "border-wood-ink bg-wood-ink text-white"
                    : "border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
                }`}
              >
                <DoorOpen className="h-3 w-3" aria-hidden="true" />
                {drawerOpen ? "ปิดลิ้นชัก" : "เปิดลิ้นชัก"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsExploded((prev) => !prev)}
              aria-pressed={isExploded}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                isExploded
                  ? "border-wood-accent bg-wood-accent text-white"
                  : "border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              แยกชิ้น
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="range"
            aria-label="ความคืบหน้าอนิเมชั่น"
            min={0}
            max={100}
            value={scrubPct}
            onChange={(e) => {
              const nextPct = Number(e.target.value);
              setIsPlaying(false);
              setScrubPct(nextPct);
              animProgressRef.current = nextPct / 100;
            }}
            className="h-1.5 flex-1 cursor-pointer accent-wood-accent"
          />
          <span className="tabular-nums w-8 text-right text-[11px] font-bold text-wood-text">
            {scrubPct}%
          </span>
        </div>
      </div>
    </div>
  );
}
