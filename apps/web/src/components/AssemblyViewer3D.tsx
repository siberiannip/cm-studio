import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Eye,
  Play,
  RotateCcw,
  Ruler,
  Wrench,
} from "lucide-react";
import type {
  ChecklistStep,
  FurnitureAsset,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  SvgColorPalette,
  TierPlan,
} from "@cm-studio/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { resolveModelKind } from "../lib/joineryCraft";
import {
  buildBedsideNightstand3D,
  buildCoffeeTable3D,
  buildDesk3D,
  buildDoubleDoorCabinet3D,
  buildOpenCabinet3D,
  buildShoeStorageBench3D,
  buildWallShelf3D,
  buildWoodBench3D,
  resolveStepVisualStage,
  type AnimatedCallout3D,
  type AnimatedFastener3D,
  type AnimatedGlue3D,
  type AnimatedMeasure3D,
  type AnimatedPart3D,
} from "../lib/sceneBuilders3d";
import {
  createWoodTextures,
  resolveWoodVisualStyle,
} from "../lib/textures3d";

interface AssemblyViewer3DProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  checklist: ChecklistStep[];
  activeStep?: ChecklistStep;
  onSelectStep: (step: ChecklistStep) => void;
  palette?: SvgColorPalette;
  modelAsset?: FurnitureAsset;
  screwsPerEdge: number;
  materialCode?: string | null;
  loadDuty?: LoadDuty;
  joineryMode?: JoineryMode;
  hideStepControls?: boolean;
}

export default function AssemblyViewer3D({
  item,
  tierPlan,
  checklist,
  activeStep,
  onSelectStep,
  palette,
  modelAsset,
  screwsPerEdge,
  materialCode,
  loadDuty = "normal",
  joineryMode = "standard",
  hideStepControls = false,
}: AssemblyViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [xray, setXray] = useState(false);
  const [showMeasures, setShowMeasures] = useState(true);
  const [animTick, setAnimTick] = useState(0);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbLoaded, setGlbLoaded] = useState(false);

  const xrayRef = useRef(xray);
  const showMeasuresRef = useRef(showMeasures);
  const stepIndex = useMemo(() => {
    const idx = checklist.findIndex((s) => s.id === activeStep?.id);
    return idx >= 0 ? idx : 0;
  }, [checklist, activeStep]);

  const isOpenCabinet = useMemo(
    () => isParametricOpenCabinet(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const sideThicknessMm =
    tierPlan.cutList.find((c) => c.id === "part_side")?.thicknessMm ?? 18;
  const backThicknessMm =
    tierPlan.cutList.find((c) => c.id === "part_back")?.thicknessMm ?? 9;

  const visualStage = resolveStepVisualStage(
    item.category,
    isOpenCabinet,
    checklist[stepIndex],
    stepIndex,
    checklist.length,
    item.slug
  );
  const stageRef = useRef<number>(visualStage);
  const stepStartRef = useRef<number>(performance.now());
  const cameraResetRef = useRef<() => void>(() => {});

  useEffect(() => {
    xrayRef.current = xray;
  }, [xray]);

  useEffect(() => {
    showMeasuresRef.current = showMeasures;
  }, [showMeasures]);

  useEffect(() => {
    stageRef.current = visualStage;
    stepStartRef.current = performance.now();
  }, [visualStage, stepIndex, animTick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f3ede4");

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.01, 20);
    const W = item.overallSizeMm.widthMm / 1000;
    const D = item.overallSizeMm.depthMm / 1000;
    const H = item.overallSizeMm.heightMm / 1000;
    const maxDim = Math.max(W, D, H, 0.4);

    const defaultCamPos = new THREE.Vector3(maxDim * 1.48, maxDim * 1.12, maxDim * 1.68);
    const defaultTarget = new THREE.Vector3(0, H / 2, 0);
    camera.position.copy(defaultCamPos);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Studio environment lighting (PMREM RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.52;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(defaultTarget);
    controls.minDistance = 0.22;
    controls.maxDistance = maxDim * 5;
    controls.update();

    cameraResetRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Lights with fitted shadow frustum
    scene.add(new THREE.HemisphereLight(0xfffaf2, 0xb8a38d, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.2);
    keyLight.position.set(maxDim * 2.2, maxDim * 3.1, maxDim * 2.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    const shadowBound = maxDim * 1.45;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = maxDim * 9;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfff0d8, 0.5);
    rimLight.position.set(-maxDim * 2.0, maxDim * 1.4, -maxDim * 2.0);
    scene.add(rimLight);

    // Subtle floor grid + soft shadow catcher
    const grid = new THREE.GridHelper(Math.max(1.6, maxDim * 3), 16, 0xcabca9, 0xe2d6c6);
    grid.position.y = -0.002;
    scene.add(grid);

    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(3, maxDim * 5), Math.max(3, maxDim * 5)),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = -0.001;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    // Procedural wood textures tuned to selected material
    const woodSpec = resolveWoodVisualStyle(materialCode, palette?.front, palette?.side);
    const mainWoodTex = createWoodTextures(woodSpec.baseHex, woodSpec.style);
    const sideWoodTex = createWoodTextures(woodSpec.sideHex, woodSpec.style);
    const backWoodTex = createWoodTextures(palette?.accent ?? "#c9b08e", "plywood");

    const woodMainMat = new THREE.MeshStandardMaterial({
      map: mainWoodTex.map,
      bumpMap: mainWoodTex.bumpMap,
      bumpScale: woodSpec.bumpScale,
      roughness: woodSpec.roughness,
      metalness: 0.02,
    });
    const woodSideMat = new THREE.MeshStandardMaterial({
      map: sideWoodTex.map,
      bumpMap: sideWoodTex.bumpMap,
      bumpScale: woodSpec.bumpScale,
      roughness: woodSpec.roughness + 0.03,
      metalness: 0.02,
    });
    const woodBackMat = new THREE.MeshStandardMaterial({
      map: backWoodTex.map,
      bumpMap: backWoodTex.bumpMap,
      bumpScale: 0.0012,
      roughness: 0.78,
      metalness: 0.01,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: palette?.stroke ?? "#5c4226",
      transparent: true,
      opacity: 0.15,
    });
    const screwMat = new THREE.MeshStandardMaterial({
      color: 0xe0a958,
      roughness: 0.22,
      metalness: 0.88,
    });
    const slotMat = new THREE.MeshStandardMaterial({
      color: 0x261d14,
      roughness: 0.85,
      metalness: 0.2,
    });
    const holeMat = new THREE.MeshStandardMaterial({
      color: 0x433223,
      roughness: 0.92,
      metalness: 0.05,
    });
    const glueMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.82,
      roughness: 0.22,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.36,
      metalness: 0.78,
    });
    const steelLightMat = new THREE.MeshStandardMaterial({
      color: 0xb4bcc8,
      roughness: 0.24,
      metalness: 0.88,
    });
    const chromeBallMat = new THREE.MeshStandardMaterial({
      color: 0xeff3f8,
      roughness: 0.1,
      metalness: 0.96,
    });
    const plugMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.85,
      metalness: 0.04,
    });
    const measureLineMat = new THREE.LineBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });

    const animatedParts: AnimatedPart3D[] = [];
    const animatedFasteners: AnimatedFastener3D[] = [];
    const animatedGlue: AnimatedGlue3D[] = [];
    const animatedCallouts: AnimatedCallout3D[] = [];
    const animatedMeasures: AnimatedMeasure3D[] = [];
    const allWoodMats: THREE.MeshStandardMaterial[] = [woodMainMat, woodSideMat, woodBackMat];
    let disposed = false;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    let draco: DRACOLoader | null = null;

    const buildProcedural = () => {
      const dims = {
        W,
        D,
        H,
        sideThickMm: sideThicknessMm,
        backThickMm: backThicknessMm,
        screwsPerEdge,
        loadDuty,
        joineryMode,
      };
      const mats = {
        woodMainMat,
        woodSideMat,
        woodBackMat,
        edgeMat,
        screwMat,
        slotMat,
        holeMat,
        glueMat,
        metalMat,
        steelLightMat,
        chromeBallMat,
        plugMat,
        measureLineMat,
      };
      const modelKind = resolveModelKind(item);
      const built =
        modelKind === "open-cabinet" || isOpenCabinet
          ? buildOpenCabinet3D(rootGroup, dims, mats)
          : modelKind === "wall-shelf"
            ? buildWallShelf3D(rootGroup, dims, mats)
            : modelKind === "wood-bench"
              ? buildWoodBench3D(rootGroup, dims, mats)
              : modelKind === "bedside-nightstand"
                ? buildBedsideNightstand3D(rootGroup, dims, mats)
                : modelKind === "shoe-storage-bench"
                  ? buildShoeStorageBench3D(rootGroup, dims, mats)
                  : modelKind === "coffee-table"
                    ? buildCoffeeTable3D(rootGroup, dims, mats)
                    : modelKind === "desk-with-drawer"
                      ? buildDesk3D(rootGroup, dims, mats)
                      : buildDoubleDoorCabinet3D(rootGroup, dims, mats);
      animatedParts.push(...built.parts);
      animatedFasteners.push(...built.fasteners);
      animatedGlue.push(...built.glue);
      animatedCallouts.push(...built.callouts);
      animatedMeasures.push(...built.measures);
    };

    if (modelAsset?.url) {
      setGlbError(null);
      setGlbLoaded(false);
      const loader = new GLTFLoader();
      draco = new DRACOLoader();
      draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
      loader.setDRACOLoader(draco);

      loader.load(
        modelAsset.url,
        (gltf) => {
          if (disposed) return;
          const obj = gltf.scene;
          const box = new THREE.Box3().setFromObject(obj);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          obj.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));

          obj.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              const name = child.name.toLowerCase();
              if (name.startsWith("part_")) {
                const mat = woodMainMat.clone();
                allWoodMats.push(mat);
                child.material = mat;
              } else if (name.startsWith("screw_") || name.startsWith("nail_")) {
                child.material = screwMat;
              } else if (name.startsWith("glue_")) {
                child.material = glueMat.clone();
                animatedGlue.push({ mesh: child, stage: 1 });
              }
            }
          });

          rootGroup.add(obj);
          const m = Math.max(size.x, size.y, size.z, 0.4);
          camera.position.set(m * 1.48, m * 1.12, m * 1.68);
          controls.target.set(0, size.y / 2, 0);
          controls.update();
          setGlbLoaded(true);
        },
        undefined,
        () => {
          if (disposed) return;
          setGlbError("โหลดไฟล์ .glb ไม่สำเร็จ — แสดงโมเดล 3D จำลองจากขนาดจริงแทน");
          buildProcedural();
        }
      );
    } else {
      buildProcedural();
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const elapsed = (performance.now() - stepStartRef.current) / 1000;
      const curStage = stageRef.current;

      // Sequential easing helper (default: parts 0 -> 0.78s, fasteners 0.58 -> 1.32s)
      const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

      const isXray = xrayRef.current;
      edgeMat.opacity = isXray ? 0.55 : 0.15;
      for (const m of allWoodMats) {
        if (m.transparent !== isXray) {
          m.transparent = isXray;
          m.depthWrite = !isXray;
          m.needsUpdate = true;
        }
        m.opacity = isXray ? 0.34 : 1;
      }

      for (const p of animatedParts) {
        const hiddenNow = p.hiddenInStages?.includes(curStage) ?? false;
        const visible = curStage === 0 ? true : !hiddenNow && curStage >= p.appearAtStage;
        if (!visible) {
          p.group.visible = false;
          continue;
        }

        const entryStage = p.enterAtStage ?? p.appearAtStage;
        const pDelay = p.animDelaySec ?? 0;
        const pDur = p.animDurationSec ?? 0.78;
        if (curStage === entryStage && pDelay > 0 && elapsed < pDelay) {
          p.group.visible = false;
          continue;
        }
        p.group.visible = true;

        const pEased = easeOutCubic((elapsed - pDelay) / pDur);
        const closeEased = easeOutCubic(elapsed / (p.closeDurationSec ?? 0.78));

        const target = p.restPos.clone();
        if (curStage === 0) {
          target.addScaledVector(p.laminateOffset, 1);
        } else {
          if (p.openOffset) {
            if (p.closeAtStage !== undefined && curStage === p.closeAtStage) {
              target.addScaledVector(p.openOffset, 1 - closeEased);
            } else if (p.closeAtStage === undefined || curStage < p.closeAtStage) {
              target.addScaledVector(p.openOffset, 1);
            }
          }
          if (curStage === entryStage) {
            target.addScaledVector(p.entryOffset, 1 - pEased);
          }
        }
        p.group.position.copy(target);

        if (p.openAngleY !== undefined) {
          if (curStage === 0) {
            p.group.rotation.y = 0;
          } else if (p.closeAtStage !== undefined && curStage === p.closeAtStage) {
            p.group.rotation.y = p.openAngleY * (1 - closeEased);
          } else if (p.closeAtStage !== undefined && curStage > p.closeAtStage) {
            p.group.rotation.y = 0;
          } else {
            p.group.rotation.y = p.openAngleY;
          }
        }
      }

      for (const f of animatedFasteners) {
        if (f.onlyInStage !== undefined) {
          // Phase 1 animated drill bit: bore in (0..0.42s) then retract (0.42..0.72s) while spinning rapidly
          const active = curStage === f.onlyInStage && elapsed < 0.72;
          f.mesh.visible = active;
          if (!active) continue;
          const tBore = elapsed < 0.42 ? elapsed / 0.42 : 1 - (elapsed - 0.42) / 0.3;
          const easedBore = Math.max(0, Math.min(1, tBore));
          f.mesh.position.copy(f.restPos).addScaledVector(f.driveOffset, 1 - easedBore);
          if (f.spinTarget) {
            f.spinTarget.rotation.y = elapsed * 24;
          }
          continue;
        }

        const fDelay = f.animDelaySec ?? 0.58;
        const fDur = f.animDurationSec ?? 0.74;
        const fShowAt = f.animDelaySec !== undefined ? fDelay : 0.5;
        const fEased = easeOutCubic((elapsed - fDelay) / fDur);

        const isCurrent = curStage === f.stage;
        const shouldShow =
          curStage > 0 && (curStage > f.stage || (isCurrent && elapsed >= fShowAt));
        f.mesh.visible = shouldShow;
        if (!shouldShow) continue;

        const pos = f.restPos.clone();
        if (isCurrent) {
          pos.addScaledVector(f.driveOffset, 1 - fEased);
          if (f.spinTarget) {
            f.spinTarget.rotation.y = fEased * Math.PI * 4;
          }
        } else if (f.spinTarget) {
          f.spinTarget.rotation.y = 0;
        }
        f.mesh.position.copy(pos);
      }

      const pulse = 0.5 + 0.4 * Math.sin(performance.now() * 0.006);
      for (const g of animatedGlue) {
        const show = curStage === g.stage;
        g.mesh.visible = show;
        if (show && g.mesh.material instanceof THREE.MeshStandardMaterial) {
          g.mesh.material.opacity = pulse;
        }
      }

      for (const c of animatedCallouts) {
        const inRange =
          curStage > 0 &&
          curStage >= c.minStage &&
          (c.maxStage === undefined || curStage <= c.maxStage);
        c.sprite.visible = inRange;
      }

      const showM = showMeasuresRef.current;
      for (const m of animatedMeasures) {
        m.group.visible = showM && curStage === m.stage;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      draco?.dispose();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      mainWoodTex.dispose();
      sideWoodTex.dispose();
      backWoodTex.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      edgeMat.dispose();
      screwMat.dispose();
      slotMat.dispose();
      holeMat.dispose();
      glueMat.dispose();
      metalMat.dispose();
      steelLightMat.dispose();
      chromeBallMat.dispose();
      plugMat.dispose();
      measureLineMat.dispose();
      allWoodMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    item.slug,
    item.category,
    sideThicknessMm,
    backThicknessMm,
    materialCode,
    palette?.front,
    palette?.side,
    palette?.accent,
    palette?.stroke,
    modelAsset?.url,
    isOpenCabinet,
    screwsPerEdge,
    loadDuty,
    joineryMode,
  ]);

  const currentStep = checklist[stepIndex];
  const canPrev = stepIndex > 0;
  const canNext = stepIndex < checklist.length - 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Box className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
          <h3 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <span>มุมมอง 3D</span>
            {modelAsset && glbLoaded && (
              <span className="rounded-full bg-wood-soft px-2 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
                โมเดล .glb
              </span>
            )}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMeasures((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              showMeasures
                ? "border-sky-600 bg-sky-600 text-white"
                : "border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            ระยะเจาะ
          </button>
          <button
            type="button"
            onClick={() => setXray((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              xray
                ? "border-wood-accent bg-wood-accent text-white"
                : "border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            X-Ray
          </button>
          <button
            type="button"
            onClick={() => setAnimTick((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            เล่นซ้ำ
          </button>
          <button
            type="button"
            onClick={() => cameraResetRef.current()}
            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            รีเซ็ตมุมมอง
          </button>
        </div>
      </div>

      {glbError && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {glbError}
        </p>
      )}

      {/* 3D Canvas */}
      <div className="relative overflow-hidden rounded-xl border border-wood-border bg-[#f3ede4]">
        <div ref={containerRef} className="h-[340px] w-full sm:h-[420px]" />

        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-cyan-800">
            <span className="h-2 w-2 rounded-full bg-cyan-500" />
            แนวกาว
          </span>
          {joineryMode === "craft" ? (
            <>
              <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-amber-950">
                <span className="h-2 w-2 rounded-full bg-amber-800" />
                เดือยไม้กลม
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-emerald-900">
                <span className="h-2 w-2 rounded-full bg-emerald-700" />
                ร่องเซาะ Dado/Rabbet
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-amber-900">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              จุดยิงสกรู/ตะปู
            </span>
          )}
        </div>

        <span className="pointer-events-none absolute right-2.5 bottom-2 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] text-white">
          ลากเพื่อหมุน · เลื่อนลูกกลิ้งเพื่อซูม
        </span>
      </div>

      {/* Controls Bar & active step (hidden when hosted by Slide Panel) */}
      {!hideStepControls && (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-wood-border bg-wood-bg/60 p-3">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => onSelectStep(checklist[stepIndex - 1])}
              className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              ก่อนหน้า
            </button>
            <span className="px-2 text-xs font-bold text-wood-text">
              ขั้นที่ {stepIndex + 1} / {checklist.length}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => onSelectStep(checklist[stepIndex + 1])}
              className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
            >
              ถัดไป
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {currentStep && (
            <div className="rounded-xl border border-wood-accent/35 bg-wood-surface p-3.5 text-xs">
              <p className="font-bold text-wood-text">
                #{stepIndex + 1} {currentStep.title}
              </p>
              <p className="mt-1 leading-relaxed text-wood-muted">{currentStep.detail}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {currentStep.assembly3d?.glueInstruction && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-medium text-cyan-900">
                    <Droplets className="h-3 w-3 text-cyan-600" aria-hidden="true" />
                    {currentStep.assembly3d.glueInstruction}
                  </span>
                )}
                {currentStep.assembly3d?.fastenerSpec && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                    <Wrench className="h-3 w-3 text-amber-600" aria-hidden="true" />
                    {currentStep.assembly3d.fastenerSpec}
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
