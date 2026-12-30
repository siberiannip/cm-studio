import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ChecklistStep, FurnitureCategory, JoineryMode, LoadDuty } from "@cm-studio/shared";
import { createCalloutSprite, createPartBadgeSprite } from "./textures3d";

export interface AnimatedPart3D {
  group: THREE.Group;
  restPos: THREE.Vector3;
  entryOffset: THREE.Vector3;
  laminateOffset: THREE.Vector3;
  appearAtStage: number;
  hiddenInStages?: number[];
  enterAtStage?: number;
  /** Optional start delay (seconds) on enterAtStage. */
  animDelaySec?: number;
  /** Optional entry animation duration (seconds) on enterAtStage. */
  animDurationSec?: number;
  /** Optional closing duration (seconds) on closeAtStage. */
  closeDurationSec?: number;
  /** Optional pull-out offset (meters) held open before closeAtStage. */
  openOffset?: THREE.Vector3;
  /** Optional Y-axis angle (radians) held open before closeAtStage. */
  openAngleY?: number;
  /** Optional stage at which the part closes smoothly to restPos / angle 0. */
  closeAtStage?: number;
  /** Flat-pack manual part code (A, B, C...) for floating 3D badges. */
  partCode?: string;
  badgeSprite?: THREE.Sprite;
  badgeActiveSprite?: THREE.Sprite;
  /** 3D directional arrow shown during arrowStage in flat-pack manual mode. */
  arrowMesh?: THREE.Object3D;
  arrowBasePos?: THREE.Vector3;
  arrowDir?: THREE.Vector3;
  arrowStage?: number;
}

export interface AnimatedFastener3D {
  mesh: THREE.Object3D;
  spinTarget?: THREE.Object3D;
  restPos: THREE.Vector3;
  driveOffset: THREE.Vector3;
  stage: number;
  /** If set, visible ONLY during this stage (used for animated drill bit). */
  onlyInStage?: number;
  /** Phase 1 = bore in & retract (0..0.72s); Phase 2 (default) = drive in & stay (0.58..1.32s). */
  phase?: 1 | 2;
  /** Optional drive start delay (seconds) on stage. */
  animDelaySec?: number;
  /** Optional drive duration (seconds) on stage. */
  animDurationSec?: number;
}

export interface AnimatedGlue3D {
  mesh: THREE.Mesh;
  stage: number;
}

export interface AnimatedCallout3D {
  sprite: THREE.Sprite;
  minStage: number;
  maxStage?: number;
}

export interface AnimatedMeasure3D {
  group: THREE.Group;
  stage: number;
}

export interface BuilderMaterials {
  woodMainMat: THREE.MeshStandardMaterial;
  woodSideMat: THREE.MeshStandardMaterial;
  woodBackMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  screwMat: THREE.MeshStandardMaterial;
  slotMat: THREE.MeshStandardMaterial;
  holeMat: THREE.MeshStandardMaterial;
  glueMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  steelLightMat: THREE.MeshStandardMaterial;
  chromeBallMat: THREE.MeshStandardMaterial;
  plugMat: THREE.MeshStandardMaterial;
  measureLineMat: THREE.LineBasicMaterial;
}

export interface BuilderDimensions {
  W: number;
  D: number;
  H: number;
  sideThickMm: number;
  backThickMm: number;
  screwsPerEdge: number;
  loadDuty?: LoadDuty;
  joineryMode?: JoineryMode;
}

export interface ProceduralSceneBuild {
  parts: AnimatedPart3D[];
  fasteners: AnimatedFastener3D[];
  glue: AnimatedGlue3D[];
  callouts: AnimatedCallout3D[];
  measures: AnimatedMeasure3D[];
}

function fmtCmM(meters: number): string {
  return (meters * 100).toFixed(1).replace(/\.0$/, "");
}

/** Draw a 3D edge-distance dimension line with perpendicular end ticks and a crisp pill label. */
function addEdgeMeasure(
  measures: AnimatedMeasure3D[],
  parent: THREE.Object3D,
  start: THREE.Vector3,
  end: THREE.Vector3,
  tickDir: THREE.Vector3,
  label: string,
  stage: number,
  lineMat: THREE.LineBasicMaterial
) {
  const group = new THREE.Group();
  const td = tickDir.clone().normalize().multiplyScalar(0.014);
  const pts = [
    start.clone().addScaledVector(td, -0.5),
    start.clone().addScaledVector(td, 0.8),
    start.clone(),
    end.clone(),
    end.clone().addScaledVector(td, -0.5),
    end.clone().addScaledVector(td, 0.8),
  ];
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.LineSegments(lineGeo, lineMat);
  line.renderOrder = 22;
  group.add(line);

  const sprite = createCalloutSprite(label, "measure");
  const mid = start.clone().lerp(end, 0.5).addScaledVector(td, 1.9);
  sprite.position.copy(mid);
  group.add(sprite);

  parent.add(group);
  measures.push({ group, stage });
}

export function makeBoard(
  w: number,
  h: number,
  d: number,
  mat: THREE.MeshStandardMaterial,
  edgeMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const radius = Math.min(0.0018, w / 6, h / 6, d / 6);
  const geo = new RoundedBoxGeometry(w, h, d, 2, radius);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const boxRef = new THREE.BoxGeometry(w, h, d);
  const edges = new THREE.EdgesGeometry(boxRef);
  boxRef.dispose();
  const line = new THREE.LineSegments(edges, edgeMat);
  group.add(line);
  return group;
}

export function makeScrewPin(
  length: number,
  direction: THREE.Vector3,
  mat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial,
  headStyle: "countersunk" | "pan" = "countersunk"
): { mesh: THREE.Group; spinTarget: THREE.Group } {
  const outer = new THREE.Group();
  const spinTarget = new THREE.Group();

  const neckLen = length * 0.28;
  const threadLen = length * 0.54;
  const tipLen = length * 0.18;
  const headH = headStyle === "pan" ? 0.0042 : 0.0056;

  // Smooth upper unthreaded neck under head
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0029, 0.0027, neckLen, 14),
    mat
  );
  neck.position.y = length / 2 - headH * 0.5 - neckLen / 2;
  spinTarget.add(neck);

  // Narrower threaded core shank
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0024, 0.002, threadLen, 14),
    mat
  );
  core.position.y = -length / 2 + tipLen + threadLen / 2;
  spinTarget.add(core);

  // 9 pitched helical thread rings tapering toward the tip
  const threadCount = 9;
  for (let i = 0; i < threadCount; i++) {
    const t = i / (threadCount - 1);
    const radius = 0.0026 + t * 0.0009;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.00055, 6, 14),
      mat
    );
    ring.rotation.x = Math.PI / 2 + 0.16;
    ring.position.y = -length / 2 + tipLen + 0.001 + t * (threadLen - 0.002);
    spinTarget.add(ring);
  }

  // Sharp gimlet point tip
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.002, tipLen, 12), mat);
  tip.rotation.x = Math.PI;
  tip.position.y = -length / 2 + tipLen / 2;
  spinTarget.add(tip);

  if (headStyle === "pan") {
    // Flat washer flange collar + domed pan head
    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0074, 0.0074, 0.0014, 18),
      mat
    );
    flange.position.y = length / 2 - 0.0018;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.0058, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mat
    );
    dome.scale.y = 0.52;
    dome.position.y = length / 2 - 0.0012;
    spinTarget.add(flange, dome);

    const slotY = length / 2 + 0.0017;
    const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.0074, 0.0012, 0.0016), slotMat);
    slotA.position.y = slotY;
    const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0012, 0.0074), slotMat);
    slotB.position.y = slotY;
    spinTarget.add(slotA, slotB);
  } else {
    // Flared countersunk bugle head + chamfered top rim + Phillips cross & dimple
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0086, 0.0029, headH, 18),
      mat
    );
    head.position.y = length / 2 - headH * 0.35;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0086, 0.0086, 0.0011, 18),
      mat
    );
    rim.position.y = length / 2 + headH * 0.14;
    spinTarget.add(head, rim);

    const slotY = length / 2 + headH * 0.24;
    const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.0096, 0.0012, 0.0019), slotMat);
    slotA.position.y = slotY;
    const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.0019, 0.0012, 0.0096), slotMat);
    slotB.position.y = slotY;
    const dimple = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0012, 0.0014, 10), slotMat);
    dimple.position.y = slotY;
    spinTarget.add(slotA, slotB, dimple);
  }

  outer.add(spinTarget);
  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return { mesh: outer, spinTarget };
}

/** Ribbed nylon wall plug anchor with flange collar. */
function makeWallPlug(
  length: number,
  direction: THREE.Vector3,
  plugMat: THREE.MeshStandardMaterial
): THREE.Group {
  const outer = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0046, 0.0038, length, 12),
    plugMat
  );
  outer.add(body);

  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0072, 0.0072, 0.0032, 12),
    plugMat
  );
  flange.position.y = length / 2;
  outer.add(flange);

  const ribGeo = new THREE.TorusGeometry(0.0048, 0.0009, 6, 12);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(ribGeo, plugMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = -length * 0.25 + i * (length * 0.22);
    outer.add(rib);
  }

  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return outer;
}

/** Spinning fluted masonry drill bit with chuck collar. */
function makeDrillBit(
  length: number,
  direction: THREE.Vector3,
  metalMat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial
): { mesh: THREE.Group; spinTarget: THREE.Group } {
  const outer = new THREE.Group();
  const spinTarget = new THREE.Group();

  const bit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.0036, length, 10),
    metalMat
  );
  spinTarget.add(bit);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.012, 8), slotMat);
  tip.rotation.x = Math.PI;
  tip.position.y = -length / 2 - 0.005;
  spinTarget.add(tip);

  const fluteGeo = new THREE.TorusGeometry(0.0043, 0.0007, 5, 10);
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(fluteGeo, slotMat);
    ring.rotation.x = Math.PI / 2 + 0.35;
    ring.position.y = -length * 0.34 + i * (length * 0.14);
    spinTarget.add(ring);
  }

  const chuck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.013, 0.036, 14),
    slotMat
  );
  chuck.position.y = length / 2 + 0.018;
  spinTarget.add(chuck);

  outer.add(spinTarget);
  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return { mesh: outer, spinTarget };
}

function makeCountersinkHole(
  outNormal: THREE.Vector3,
  holeMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const bevel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0072, 0.0072, 0.0008, 16),
    holeMat
  );
  g.add(bevel);
  g.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      outNormal.clone().normalize()
    )
  );
  return g;
}

function makeGlueBead(
  length: number,
  axis: "z" | "x" | "y",
  mat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(0.0042, Math.max(0.02, length - 0.016), 6, 12);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  else if (axis === "x") mesh.rotation.z = Math.PI / 2;
  return mesh;
}

export function makeLBracket(
  armLen: number,
  width: number,
  thick: number,
  metalMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(width, armLen, thick), metalMat);
  vertical.position.set(0, -armLen / 2, -armLen / 2 + thick / 2);
  vertical.castShadow = true;
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(width, thick, armLen), metalMat);
  horizontal.position.set(0, -thick / 2, 0);
  horizontal.castShadow = true;
  g.add(vertical, horizontal);
  return g;
}

export function getEdgeZOffsets(depthM: number, count: number): number[] {
  const margin = Math.min(0.06, depthM * 0.2);
  if (count <= 2) return [-depthM / 2 + margin, depthM / 2 - margin];
  return [-depthM / 2 + margin, 0, depthM / 2 - margin];
}

export function resolveStepVisualStage(
  category: FurnitureCategory,
  isOpenCabinet: boolean,
  step: ChecklistStep | undefined,
  stepIndex: number,
  totalSteps: number,
  slug?: string
): number {
  const explicit = step?.assembly3d?.stage;
  if (explicit === "laminate") return 0;

  if (slug === "bedside-nightstand") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_back") return 3;
    if (explicit === "install_shelf") return 4;
    if (explicit === "install_legs") return 5;
    if (explicit === "install_slides") return 6;
    if (explicit === "assemble_drawers") return 7;
    if (explicit === "reinforce_heavy") return 8;
    if (explicit === "complete") return 9;
    return Math.min(9, stepIndex + 1);
  }

  if (slug === "shoe-storage-bench") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_back") return 3;
    if (explicit === "install_shelf") return 4;
    if (explicit === "install_top") return 5;
    if (explicit === "reinforce_heavy") return 6;
    if (explicit === "complete") return 7;
    return Math.min(7, stepIndex + 1);
  }

  if (slug === "coffee-table" || category === "table") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "install_top") return 4;
    if (explicit === "reinforce_heavy") return 5;
    if (explicit === "complete") return 6;
    return Math.min(6, stepIndex + 1);
  }

  if (isOpenCabinet) {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_back") return 3;
    if (explicit === "install_shelf") return 4;
    if (explicit === "reinforce_heavy") return 5;
    if (explicit === "complete") return 6;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    if (stepIndex === 2) return 3;
    if (stepIndex >= totalSteps - 1) return 6;
    return 4;
  }

  if (category === "storage") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "drill_wall") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "reinforce_heavy") return 4;
    if (explicit === "complete") return 5;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    return 3;
  }

  if (category === "seating") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "reinforce_heavy") return 4;
    if (explicit === "complete") return 5;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    if (stepIndex === 2) return 3;
    return 5;
  }

  if (category === "cabinet") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_back") return 3;
    if (explicit === "install_shelf") return 4;
    if (explicit === "install_doors") return 5;
    if (explicit === "reinforce_heavy") return 6;
    if (explicit === "complete") return 7;
    return Math.min(7, stepIndex + 1);
  }

  // desk (7-stage sequence with optional heavy reinforcement before complete)
  if (explicit === "glue_frame") return 1;
  if (explicit === "assemble_frame") return 2;
  if (explicit === "install_legs") return 3;
  if (explicit === "install_slides") return 4;
  if (explicit === "assemble_drawers") return 5;
  if (explicit === "reinforce_heavy") return 6;
  if (explicit === "complete") return 7;
  return Math.min(7, stepIndex + 1);
}

function addPart(
  parts: AnimatedPart3D[],
  group: THREE.Group,
  parent: THREE.Object3D,
  entryOffset: THREE.Vector3,
  laminateOffset: THREE.Vector3,
  appearAtStage: number,
  hiddenInStages?: number[],
  enterAtStage?: number,
  timing?: { animDelaySec?: number; animDurationSec?: number }
): AnimatedPart3D {
  parent.add(group);
  const entry: AnimatedPart3D = {
    group,
    restPos: group.position.clone(),
    entryOffset,
    laminateOffset,
    appearAtStage,
    hiddenInStages,
    enterAtStage,
    animDelaySec: timing?.animDelaySec,
    animDurationSec: timing?.animDurationSec,
  };
  parts.push(entry);
  return entry;
}

/** Bold terracotta 3D directional arrow indicating assembly insertion direction. */
function makeDirectionArrow3D(direction: THREE.Vector3, length = 0.088): THREE.Group {
  const outer = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe05a2b,
    emissive: 0xc2410c,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.08,
    depthTest: false,
  });

  const headLen = length * 0.4;
  const shaftLen = length - headLen;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0065, 0.0065, shaftLen, 12),
    mat
  );
  shaft.position.y = -headLen / 2;
  shaft.renderOrder = 26;

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.017, headLen, 14), mat);
  head.position.y = shaftLen / 2;
  head.renderOrder = 26;

  outer.add(shaft, head);
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().normalize()
    )
  );
  outer.visible = false;
  return outer;
}

/** Attach A/B/C badge sprites (on the board) and optional 3D direction arrow (on rootGroup). */
function attachManualVisuals(
  part: AnimatedPart3D,
  rootGroup: THREE.Object3D,
  opts: {
    partCode: string;
    badgeOffset: THREE.Vector3;
    arrowStage?: number;
    arrowPos?: THREE.Vector3;
    arrowDir?: THREE.Vector3;
    arrowLength?: number;
  }
) {
  const badgeSprite = createPartBadgeSprite(opts.partCode, false);
  badgeSprite.position.copy(opts.badgeOffset);
  const badgeActiveSprite = createPartBadgeSprite(opts.partCode, true);
  badgeActiveSprite.position.copy(opts.badgeOffset);
  part.group.add(badgeSprite, badgeActiveSprite);
  part.partCode = opts.partCode;
  part.badgeSprite = badgeSprite;
  part.badgeActiveSprite = badgeActiveSprite;

  if (opts.arrowStage !== undefined && opts.arrowPos && opts.arrowDir) {
    const dir = opts.arrowDir.clone().normalize();
    const arrowMesh = makeDirectionArrow3D(dir, opts.arrowLength ?? 0.088);
    arrowMesh.position.copy(opts.arrowPos);
    rootGroup.add(arrowMesh);
    part.arrowMesh = arrowMesh;
    part.arrowBasePos = opts.arrowPos.clone();
    part.arrowDir = dir;
    part.arrowStage = opts.arrowStage;
  }
}

function addScrew(
  fasteners: AnimatedFastener3D[],
  parent: THREE.Object3D,
  length: number,
  pos: THREE.Vector3,
  driveDir: THREE.Vector3,
  driveDistance: number,
  stage: number,
  mat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial,
  timing?: { animDelaySec?: number; animDurationSec?: number },
  headStyle: "countersunk" | "pan" = "countersunk"
) {
  const { mesh, spinTarget } = makeScrewPin(length, driveDir, mat, slotMat, headStyle);
  mesh.position.copy(pos);
  parent.add(mesh);
  fasteners.push({
    mesh,
    spinTarget,
    restPos: pos.clone(),
    driveOffset: driveDir.clone().normalize().multiplyScalar(-driveDistance),
    stage,
    phase: 2,
    animDelaySec: timing?.animDelaySec,
    animDurationSec: timing?.animDurationSec,
  });
}

/** Detailed 3-section telescopic ball-bearing drawer slide rail (outer C-channel or inner runner). */
function makeDrawerSlideRail(
  length: number,
  isInner: boolean,
  openDirX: -1 | 1,
  mats: BuilderMaterials
): THREE.Group {
  const g = new THREE.Group();

  if (!isInner) {
    const h = 0.032;
    const thick = 0.004;
    // Brushed galvanized steel outer C-channel backplate
    const backPlate = new THREE.Mesh(
      new THREE.BoxGeometry(thick, h, length),
      mats.steelLightMat
    );
    backPlate.castShadow = true;
    backPlate.receiveShadow = true;
    g.add(backPlate);

    // Rolled top & bottom U-flange lips with cylindrical edge beads
    for (const sy of [-1, 1] as const) {
      const flange = new THREE.Mesh(
        new THREE.BoxGeometry(0.011, 0.0032, length),
        mats.steelLightMat
      );
      flange.position.set(openDirX * 0.0045, sy * (h / 2 - 0.0016), 0);
      const bead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0018, length, 8),
        mats.steelLightMat
      );
      bead.rotation.x = Math.PI / 2;
      bead.position.set(openDirX * 0.0095, sy * (h / 2 - 0.0018), 0);
      g.add(flange, bead);
    }

    // Nested intermediate telescopic steel rail
    const midRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.0038, 0.022, length * 0.96),
      mats.metalMat
    );
    midRail.position.set(openDirX * 0.0048, 0, 0);
    g.add(midRail);

    // Dark ball-bearing retainer cage + 12 shiny chrome steel ball bearings
    for (const sy of [-1, 1] as const) {
      const cage = new THREE.Mesh(
        new THREE.BoxGeometry(0.0032, 0.0034, length * 0.86),
        mats.slotMat
      );
      cage.position.set(openDirX * 0.007, sy * 0.0108, 0);
      g.add(cage);

      for (let i = 0; i < 6; i++) {
        const z = -length * 0.36 + (i / 5) * length * 0.72;
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.0016, 6, 5),
          mats.chromeBallMat
        );
        ball.position.set(openDirX * 0.0086, sy * 0.0108, z);
        g.add(ball);
      }
    }

    // 3 elongated oblong leveling screw slots
    for (const frac of [-0.36, 0, 0.36]) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.0055, 0.0045, 0.018),
        mats.slotMat
      );
      slot.position.set(openDirX * 0.0022, 0, length * frac);
      g.add(slot);
    }

    // Rear black rubber cushion stop bumper
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.018, 0.012),
      mats.slotMat
    );
    bumper.position.set(openDirX * 0.0045, 0, -length / 2 + 0.007);
    g.add(bumper);
  } else {
    const h = 0.017;
    const thick = 0.0042;
    // Brushed galvanized steel inner drawer runner bar
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(thick, h, length),
      mats.steelLightMat
    );
    runner.castShadow = true;
    runner.receiveShadow = true;
    g.add(runner);

    // Top & bottom raceway ribs
    for (const sy of [-1, 1] as const) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.0058, 0.0028, length),
        mats.metalMat
      );
      rib.position.set(openDirX * 0.0018, sy * (h / 2 - 0.0014), 0);
      g.add(rib);
    }

    // 3 elongated screw mounting slots
    for (const frac of [-0.34, 0, 0.34]) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.0052, 0.004, 0.015),
        mats.slotMat
      );
      slot.position.set(0, 0, length * frac);
      g.add(slot);
    }

    // Front quick-disconnect release lever tab
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.0032, 0.0095, 0.026),
      mats.slotMat
    );
    lever.rotation.x = 0.2;
    lever.position.set(openDirX * 0.0038, 0, length * 0.26);
    g.add(lever);
  }

  return g;
}

/** Fluted wooden dowel pin (Ø8mm) with chamfered ends. */
function makeWoodDowel(
  length: number,
  axis: "x" | "y" | "z",
  mat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, Math.max(0.01, length - 0.004), 12),
    mat
  );
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.004, 0.002, 12), mat);
  capTop.position.y = length / 2 - 0.001;
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0026, 0.002, 12), mat);
  capBot.position.y = -length / 2 + 0.001;
  g.add(body, capTop, capBot);
  if (axis === "z") g.rotation.x = Math.PI / 2;
  else if (axis === "x") g.rotation.z = Math.PI / 2;
  return g;
}

/** Recessed dark wood groove indicator for Dado / Rabbet joinery in Craft mode. */
function makeGrooveChannel(
  w: number,
  h: number,
  d: number,
  mat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.receiveShadow = true;
  return m;
}

/** Concealed steel floating shelf rod (Ø10mm) for Craft mode wall shelves. */
function makeFloatingRod(
  length: number,
  steelMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, length, 14),
    steelMat
  );
  shaft.rotation.x = Math.PI / 2;
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.008, 14),
    steelMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -length * 0.12;
  g.add(shaft, collar);
  return g;
}

/** Stepped steel Z-Clip tabletop fastener for solid wood expansion in Craft mode. */
function makeZClip(metalMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.014), metalMat);
  tongue.position.set(0, 0, -0.007);
  const web = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.003), metalMat);
  web.position.set(0, 0.005, 0);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.018), metalMat);
  pad.position.set(0, 0.011, 0.009);
  g.add(tongue, web, pad);
  return g;
}

/** 1. Open Storage Cabinet (5-sided open box). Standard or Craft (dowels + Dado + grooved back). */
export function buildOpenCabinet3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, sideThickMm, backThickMm, screwsPerEdge } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const t = sideThickMm / 1000;
  const tBack = backThickMm / 1000;
  const recess = 0.01;
  const seam = 0.0005;
  const grooveD = sideThickMm >= 20 ? 0.008 : 0.006;
  const innerW = Math.max(0.05, W - 2 * t - seam * 2);
  const innerH = Math.max(0.05, H - 2 * t - seam * 2);
  const shelfD = Math.max(0.05, D - tBack - recess);
  const shelfZ = (tBack + recess) / 2;
  const backZ = -D / 2 + recess + tBack / 2;

  const leftSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, 0);
  const rightSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, 0);

  const frameZOffsets = getEdgeZOffsets(D, screwsPerEdge);
  const shelfZOffsets = getEdgeZOffsets(shelfD, screwsPerEdge);

  if (isCraft) {
    // Inner Dado groove strips for middle shelf and back panel (no outer screw holes!)
    for (const [sideObj, xSign] of [[leftSide, 1], [rightSide, -1]] as Array<[THREE.Group, number]>) {
      const shelfGroove = makeGrooveChannel(0.0022, t, shelfD, mats.holeMat);
      shelfGroove.position.set(xSign * (t / 2 - 0.0006), 0, shelfZ);
      sideObj.add(shelfGroove);

      const backGroove = makeGrooveChannel(0.0022, innerH, tBack, mats.holeMat);
      backGroove.position.set(xSign * (t / 2 - 0.0006), 0, backZ);
      sideObj.add(backGroove);
    }
  } else {
    for (const fy of [-H / 2 + t / 2, H / 2 - t / 2]) {
      for (const fz of frameZOffsets) {
        const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
        hL.position.set(-t / 2 - 0.0004, fy, fz);
        leftSide.add(hL);
        const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
        hR.position.set(t / 2 + 0.0004, fy, fz);
        rightSide.add(hR);
      }
    }
    for (const sz of shelfZOffsets) {
      const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      hL.position.set(-t / 2 - 0.0004, 0, shelfZ + sz);
      leftSide.add(hL);
      const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      hR.position.set(t / 2 + 0.0004, 0, shelfZ + sz);
      rightSide.add(hR);
    }
    for (const by of [-H * 0.25, H * 0.25]) {
      const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      hL.position.set(-t / 2 - 0.0004, by, backZ);
      leftSide.add(hL);
      const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      hR.position.set(t / 2 + 0.0004, by, backZ);
      rightSide.add(hR);
    }
  }

  const pLeftSide = addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1], 2);
  attachManualVisuals(pLeftSide, rootGroup, {
    partCode: "A",
    badgeOffset: new THREE.Vector3(-t / 2 - 0.032, H * 0.18, D * 0.22),
    arrowStage: 2,
    arrowPos: new THREE.Vector3(-W / 2 - 0.095, H * 0.5, 0),
    arrowDir: new THREE.Vector3(1, 0, 0),
  });

  const pRightSide = addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.3, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1], 2);
  attachManualVisuals(pRightSide, rootGroup, {
    partCode: "A",
    badgeOffset: new THREE.Vector3(t / 2 + 0.032, H * 0.18, D * 0.22),
    arrowStage: 2,
    arrowPos: new THREE.Vector3(W / 2 + 0.095, H * 0.5, 0),
    arrowDir: new THREE.Vector3(-1, 0, 0),
  });

  const topBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, 0);
  const pTopBoard = addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);
  attachManualVisuals(pTopBoard, rootGroup, {
    partCode: "B",
    badgeOffset: new THREE.Vector3(0, t / 2 + 0.03, D * 0.25),
  });

  const bottomBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, 0);
  const pBottomBoard = addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.12, 0), 0);
  attachManualVisuals(pBottomBoard, rootGroup, {
    partCode: "B",
    badgeOffset: new THREE.Vector3(0, -t / 2 - 0.028, D * 0.28),
  });

  // Back panel installs on Stage 3 (BEFORE middle shelf on Stage 4 per changmaiindy #002!)
  const backPanelW = isCraft ? innerW + grooveD * 2 : innerW;
  const backPanelH = isCraft ? innerH + grooveD * 2 : innerH;
  const backPanel = makeBoard(backPanelW, backPanelH, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);
  const pBackPanel = addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, isCraft ? 0.28 : 0, isCraft ? 0 : -0.35), new THREE.Vector3(0, 0, -0.22), 3, [1, 2], 3);
  attachManualVisuals(pBackPanel, rootGroup, {
    partCode: "D",
    badgeOffset: new THREE.Vector3(0, H * 0.12, -tBack / 2 - 0.032),
    arrowStage: 3,
    arrowPos: new THREE.Vector3(0, H * 0.5, -D / 2 - 0.1),
    arrowDir: new THREE.Vector3(0, 0, 1),
  });

  const midShelfW = isCraft ? innerW + grooveD * 2 : innerW;
  const midShelf = makeBoard(midShelfW, t, shelfD, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, shelfZ);
  const pMidShelf = addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.34), new THREE.Vector3(0, 0, 0.2), 4, [1, 2, 3], 4);
  attachManualVisuals(pMidShelf, rootGroup, {
    partCode: "C",
    badgeOffset: new THREE.Vector3(0, t / 2 + 0.028, shelfD / 2 + 0.02),
    arrowStage: 4,
    arrowPos: new THREE.Vector3(0, H * 0.5, D / 2 + 0.1),
    arrowDir: new THREE.Vector3(0, 0, -1),
  });

  for (const [gx, gy] of [
    [-innerW / 2 - 0.002, H - t / 2],
    [innerW / 2 + 0.002, H - t / 2],
    [-innerW / 2 - 0.002, t / 2],
    [innerW / 2 + 0.002, t / 2],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(D * 0.9, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }
  for (const gx of [-innerW / 2 - 0.002, innerW / 2 + 0.002]) {
    const bead = makeGlueBead(shelfD * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, H / 2, shelfZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 4 });
  }

  if (isCraft) {
    // Wooden dowels driven horizontally into top & bottom carcass edges (hidden inside joints)
    for (const fy of [t / 2, H - t / 2]) {
      for (const fz of frameZOffsets) {
        const dL = makeWoodDowel(0.032, "x", mats.woodBackMat);
        dL.position.set(-innerW / 2, fy, fz);
        rootGroup.add(dL);
        fasteners.push({ mesh: dL, restPos: dL.position.clone(), driveOffset: new THREE.Vector3(-0.08, 0, 0), stage: 2, phase: 2 });

        const dR = makeWoodDowel(0.032, "x", mats.woodBackMat);
        dR.position.set(innerW / 2, fy, fz);
        rootGroup.add(dR);
        fasteners.push({ mesh: dR, restPos: dR.position.clone(), driveOffset: new THREE.Vector3(0.08, 0, 0), stage: 2, phase: 2 });
      }
    }
  } else {
    for (const fy of [t / 2, H - t / 2]) {
      for (const fz of frameZOffsets) {
        addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, fy, fz), new THREE.Vector3(1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
        addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, fy, fz), new THREE.Vector3(-1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
      }
    }
    for (const by of [H * 0.25, H * 0.75]) {
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(-W / 2 + 0.016, by, backZ), new THREE.Vector3(1, 0, 0), 0.075, 3, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(W / 2 - 0.016, by, backZ), new THREE.Vector3(-1, 0, 0), 0.075, 3, mats.screwMat, mats.slotMat);
    }
    for (const sz of shelfZOffsets) {
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, H / 2, shelfZ + sz), new THREE.Vector3(1, 0, 0), 0.09, 4, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, H / 2, shelfZ + sz), new THREE.Vector3(-1, 0, 0), 0.09, 4, mats.screwMat, mats.slotMat);
    }
    for (const rx of [-innerW * 0.3, innerW * 0.3]) {
      addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(rx, H / 2, backZ + 0.016), new THREE.Vector3(0, 0, 1), 0.095, 4, mats.screwMat, mats.slotMat);
    }
  }

  const midCm = ((H * 100) / 2).toFixed(1).replace(/\.0$/, "");
  const recessCallout = createCalloutSprite(
    isCraft ? `ร่องแผ่นหลัง ${backThickMm}×${Math.round(grooveD * 1000)} mm` : "ล็อกฉากแผ่นหลัง (เว้นถอย 1 cm)"
  );
  recessCallout.position.set(0, H * 0.8, -D / 2 - 0.06);
  rootGroup.add(recessCallout);
  callouts.push({ sprite: recessCallout, minStage: 3, maxStage: 3 });

  const shelfCallout = createCalloutSprite(
    isCraft ? `สไลด์เข้าร่อง Dado · H/2 = ${midCm} cm` : `H/2 = ${midCm} cm`
  );
  shelfCallout.position.set(W / 2 + 0.11, H / 2, shelfZ);
  rootGroup.add(shelfCallout);
  callouts.push({ sprite: shelfCallout, minStage: 4, maxStage: 4 });

  // Edge-based drilling dimension guides
  const frontEdgeZ = D / 2;
  const firstFrameZ = frameZOffsets[frameZOffsets.length - 1];
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-W / 2 - 0.018, H - t / 2, frontEdgeZ),
    new THREE.Vector3(-W / 2 - 0.018, H - t / 2, firstFrameZ),
    new THREE.Vector3(0, 1, 0),
    `${fmtCmM(frontEdgeZ - firstFrameZ)} cm จากขอบหน้า`,
    2,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2 + 0.018, H, frameZOffsets[0]),
    new THREE.Vector3(W / 2 + 0.018, H - t / 2, frameZOffsets[0]),
    new THREE.Vector3(1, 0, 0),
    `${(t * 50).toFixed(2).replace(/\.?0+$/, "")} cm จากขอบบน`,
    2,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2 + 0.018, H * 0.25, -D / 2),
    new THREE.Vector3(W / 2 + 0.018, H * 0.25, backZ),
    new THREE.Vector3(0, -1, 0),
    `${fmtCmM(recess + tBack / 2)} cm จากขอบหลัง`,
    3,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-W / 2 - 0.018, 0, shelfZ + shelfZOffsets[shelfZOffsets.length - 1]),
    new THREE.Vector3(-W / 2 - 0.018, H / 2, shelfZ + shelfZOffsets[shelfZOffsets.length - 1]),
    new THREE.Vector3(-1, 0, 0),
    `${midCm} cm จากขอบล่าง`,
    4,
    mats.measureLineMat
  );

  // Stage 5: Heavy-duty reinforcement (2 stiffening cleats + 4 corner steel L-brackets)
  if (dims.loadDuty === "heavy") {
    for (const [idx, cy] of [H - t - 0.02, H / 2 - t / 2 - 0.02].entries()) {
      const cleat = makeBoard(innerW, 0.04, 0.02, mats.woodBackMat, mats.edgeMat);
      cleat.position.set(0, cy, D / 2 - 0.04);
      const pCleat = addPart(parts, cleat, rootGroup, new THREE.Vector3(0, -0.1, 0.22), new THREE.Vector3(0, -0.06, 0.12), 5, [1, 2, 3, 4], 5);
      attachManualVisuals(pCleat, rootGroup, {
        partCode: "E",
        badgeOffset: new THREE.Vector3(0, -0.035, 0.025),
        arrowStage: idx === 0 ? 5 : undefined,
        arrowPos: idx === 0 ? new THREE.Vector3(0, cy - 0.06, D / 2 + 0.08) : undefined,
        arrowDir: idx === 0 ? new THREE.Vector3(0, 0.4, -1) : undefined,
        arrowLength: 0.075,
      });
    }
    for (const by of [H - t, H / 2 - t / 2]) {
      for (const side of [-1, 1] as const) {
        const br = makeLBracket(0.04, 0.02, 0.005, mats.metalMat);
        br.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        br.position.set(side * (innerW / 2 - 0.02), by, D / 2 - 0.06);
        addPart(parts, br, rootGroup, new THREE.Vector3(side * 0.06, -0.06, 0.12), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);
        addScrew(fasteners, rootGroup, 0.02, new THREE.Vector3(side * (innerW / 2 - 0.02), by - 0.008, D / 2 - 0.06), new THREE.Vector3(0, 1, 0), 0.055, 5, mats.screwMat, mats.slotMat, undefined, "pan");
      }
    }
    const hvCallout = createCalloutSprite("เสริมคาน 2×4 cm + ฉากเหล็ก 4 มุม (Heavy)");
    hvCallout.position.set(0, H + 0.09, D / 2);
    rootGroup.add(hvCallout);
    callouts.push({ sprite: hvCallout, minStage: 5, maxStage: 5 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 2. Single Wall Shelf (Standard: L-brackets + plugs | Craft: concealed floating steel rods). */
export function buildWallShelf3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const t = 0.02;
  const shelfY = Math.max(0.16, H * 0.78);
  const arm = Math.min(0.15, D * 0.72);
  const wallZ = -D / 2 - 0.008;
  const bracketXs = isCraft && W > 1.0 ? [-W * 0.34, 0, W * 0.34] : [-W * 0.34, W * 0.34];
  const plugYs = [shelfY - t / 2 - arm * 0.32, shelfY - t / 2 - arm * 0.78];

  // Single wooden shelf (hidden during Stage 2 drill_wall so wall & anchors are clear)
  const shelf = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  shelf.position.set(0, shelfY, 0);
  addPart(parts, shelf, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0.12, 0), 0, [2], 3);

  // Back wall section (visible from Stage 2 onward)
  const wallMat = mats.woodBackMat.clone();
  wallMat.transparent = true;
  wallMat.opacity = 0.26;
  const wallGroup = new THREE.Group();
  wallGroup.add(new THREE.Mesh(new THREE.BoxGeometry(W * 1.15, Math.max(0.32, H * 1.55), 0.018), wallMat));
  wallGroup.position.set(0, shelfY - arm * 0.45, wallZ - 0.009);
  addPart(parts, wallGroup, rootGroup, new THREE.Vector3(0, 0, -0.14), new THREE.Vector3(0, 0, -0.14), 2);

  if (isCraft) {
    for (const bx of bracketXs) {
      const rod = makeFloatingRod(0.14, mats.steelLightMat);
      rod.position.set(bx, shelfY, wallZ + 0.055);
      rootGroup.add(rod);
      fasteners.push({
        mesh: rod,
        restPos: rod.position.clone(),
        driveOffset: new THREE.Vector3(0, 0, 0.14),
        stage: 2,
        phase: 2,
      });
    }
    const rodCallout = createCalloutSprite("แกนเหล็กแขวนลอย Ø10mm · ลึกเข้าไม้ 10 cm");
    rodCallout.position.set(0, shelfY + 0.09, wallZ + 0.04);
    rootGroup.add(rodCallout);
    callouts.push({ sprite: rodCallout, minStage: 2, maxStage: 3 });

    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(-W / 2, shelfY, wallZ + 0.02),
      new THREE.Vector3(bracketXs[0], shelfY, wallZ + 0.02),
      new THREE.Vector3(0, 1, 0),
      `${fmtCmM(W / 2 + bracketXs[0])} cm จากขอบซ้าย`,
      2,
      mats.measureLineMat
    );
  } else {
    for (const bx of bracketXs) {
      for (const py of plugYs) {
        const hole = makeCountersinkHole(new THREE.Vector3(0, 0, 1), mats.holeMat);
        hole.position.set(bx, py, wallZ + 0.001);
        const holeWrap = new THREE.Group();
        holeWrap.add(hole);
        addPart(parts, holeWrap, rootGroup, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 2);

        const { mesh: drillMesh, spinTarget: drillSpin } = makeDrillBit(
          0.075,
          new THREE.Vector3(0, 0, -1),
          mats.metalMat,
          mats.slotMat
        );
        drillMesh.position.set(bx, py, wallZ + 0.025);
        rootGroup.add(drillMesh);
        fasteners.push({
          mesh: drillMesh,
          spinTarget: drillSpin,
          restPos: drillMesh.position.clone(),
          driveOffset: new THREE.Vector3(0, 0, 0.14),
          stage: 2,
          onlyInStage: 2,
          phase: 1,
        });

        const plug = makeWallPlug(0.036, new THREE.Vector3(0, 0, -1), mats.plugMat);
        plug.position.set(bx, py, wallZ - 0.014);
        rootGroup.add(plug);
        fasteners.push({
          mesh: plug,
          restPos: plug.position.clone(),
          driveOffset: new THREE.Vector3(0, 0, 0.1),
          stage: 2,
          phase: 2,
        });

        addScrew(fasteners, rootGroup, 0.038, new THREE.Vector3(bx, py, wallZ - 0.006), new THREE.Vector3(0, 0, -1), 0.09, 3, mats.screwMat, mats.slotMat);
      }

      const br = makeLBracket(arm, 0.024, 0.006, mats.metalMat);
      br.position.set(bx, shelfY - t / 2, -D / 2 + arm / 2);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, 0, 0.2), new THREE.Vector3(0, -0.1, 0), 3);

      addScrew(fasteners, rootGroup, 0.026, new THREE.Vector3(bx, shelfY - t / 2 - 0.006, -D / 2 + arm * 0.65), new THREE.Vector3(0, 1, 0), 0.07, 3, mats.screwMat, mats.slotMat);
    }

    const drillCallout = createCalloutSprite("เจาะ Ø6mm ลึก 4 cm · ตอกพุก");
    drillCallout.position.set(0, shelfY + 0.08, wallZ + 0.02);
    rootGroup.add(drillCallout);
    callouts.push({ sprite: drillCallout, minStage: 2, maxStage: 2 });

    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(-W / 2, plugYs[0], wallZ + 0.015),
      new THREE.Vector3(bracketXs[0], plugYs[0], wallZ + 0.015),
      new THREE.Vector3(0, 1, 0),
      `${fmtCmM(W / 2 + bracketXs[0])} cm จากขอบซ้าย`,
      2,
      mats.measureLineMat
    );
    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(bracketXs[1] + 0.03, shelfY - t / 2, wallZ + 0.015),
      new THREE.Vector3(bracketXs[1] + 0.03, plugYs[1], wallZ + 0.015),
      new THREE.Vector3(1, 0, 0),
      `${fmtCmM(shelfY - t / 2 - plugYs[1])} cm ใต้ชั้น`,
      2,
      mats.measureLineMat
    );
  }

  // Stage 4: Heavy-duty center 3rd L-bracket + Ø8mm expansion anchors
  if (dims.loadDuty === "heavy") {
    const centerBr = makeLBracket(arm, 0.028, 0.007, mats.steelLightMat);
    centerBr.position.set(0, shelfY - t / 2, -D / 2 + arm / 2);
    addPart(parts, centerBr, rootGroup, new THREE.Vector3(0, -0.08, 0.22), new THREE.Vector3(0, -0.08, 0.14), 4, [1, 2, 3], 4);
    for (const py of plugYs) {
      const anchor = makeWallPlug(0.044, new THREE.Vector3(0, 0, -1), mats.steelLightMat);
      anchor.position.set(0, py, wallZ - 0.014);
      rootGroup.add(anchor);
      fasteners.push({
        mesh: anchor,
        restPos: anchor.position.clone(),
        driveOffset: new THREE.Vector3(0, 0, 0.1),
        stage: 4,
        phase: 2,
      });
    }
    addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(0, shelfY - t / 2 - 0.006, -D / 2 + arm * 0.65), new THREE.Vector3(0, 1, 0), 0.06, 4, mats.screwMat, mats.slotMat, undefined, "pan");
    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(-W / 2, shelfY - t / 2 - arm, wallZ + 0.02),
      new THREE.Vector3(0, shelfY - t / 2 - arm, wallZ + 0.02),
      new THREE.Vector3(0, -1, 0),
      `${fmtCmM(W / 2)} cm (กึ่งกลาง)`,
      4,
      mats.measureLineMat
    );
    const hvCallout = createCalloutSprite("เสริมฉากเหล็กตัวกลาง + พุกเหล็ก Ø8mm (Heavy)");
    hvCallout.position.set(0, shelfY + 0.1, 0);
    rootGroup.add(hvCallout);
    callouts.push({ sprite: hvCallout, minStage: 4, maxStage: 4 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 3. Sturdy Solid Wood Bench (Standard: screws + L-brackets | Craft: Housing Dado + dowels + Z-Clips). */
export function buildWoodBench3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const t = 0.025;
  const legH = Math.max(0.18, H - t);
  const legD = D * 0.88;
  const legInsetX = W * 0.12;
  const legX = W / 2 - legInsetX;
  const spanW = Math.max(0.15, 2 * legX - t) + (isCraft ? 0.012 : 0);
  const railH = Math.min(0.08, legH * 0.2);
  const apronY = legH - railH / 2;
  const apronZ = legD / 2 - t / 2 - 0.015;
  const stretcherY = Math.min(0.12 + railH / 2, legH * 0.36);

  const leftLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  leftLeg.position.set(-legX, legH / 2, 0);
  const rightLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  rightLeg.position.set(legX, legH / 2, 0);

  if (isCraft) {
    // Housing Dado grooves on inner faces of leg panels
    for (const [legObj, xSign] of [[leftLeg, 1], [rightLeg, -1]] as Array<[THREE.Group, number]>) {
      for (const az of [-apronZ, apronZ]) {
        const gd = makeGrooveChannel(0.0022, railH, t, mats.holeMat);
        gd.position.set(xSign * (t / 2 - 0.0005), apronY - legH / 2, az);
        legObj.add(gd);
      }
      const gs = makeGrooveChannel(0.0022, railH, t, mats.holeMat);
      gs.position.set(xSign * (t / 2 - 0.0005), stretcherY - legH / 2, 0);
      legObj.add(gs);
    }
  } else {
    for (const hy of [apronY - legH / 2]) {
      for (const hz of [-apronZ, apronZ]) {
        const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
        hL.position.set(-t / 2 - 0.0004, hy, hz);
        leftLeg.add(hL);
        const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
        hR.position.set(t / 2 + 0.0004, hy, hz);
        rightLeg.add(hR);
      }
    }
    const hlLowL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
    hlLowL.position.set(-t / 2 - 0.0004, stretcherY - legH / 2, 0);
    leftLeg.add(hlLowL);
    const hlLowR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
    hlLowR.position.set(t / 2 + 0.0004, stretcherY - legH / 2, 0);
    rightLeg.add(hlLowR);
  }

  addPart(parts, leftLeg, rootGroup, new THREE.Vector3(-0.24, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0);
  addPart(parts, rightLeg, rootGroup, new THREE.Vector3(0.24, 0, 0), new THREE.Vector3(0.18, 0, 0), 0);

  // Stage 1: Front & rear upper apron rails
  const frontApron = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  frontApron.position.set(0, apronY, apronZ);
  addPart(parts, frontApron, rootGroup, new THREE.Vector3(0, 0.14, 0.2), new THREE.Vector3(0, 0.08, 0.16), 1);

  const rearApron = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  rearApron.position.set(0, apronY, -apronZ);
  addPart(parts, rearApron, rootGroup, new THREE.Vector3(0, 0.14, -0.2), new THREE.Vector3(0, 0.08, -0.16), 1);

  for (const az of [-apronZ, apronZ]) {
    for (const gx of [-spanW / 2 - 0.002, spanW / 2 + 0.002]) {
      const bead = makeGlueBead(railH * 0.82, "y", mats.glueMat.clone());
      bead.position.set(gx, apronY, az);
      rootGroup.add(bead);
      glue.push({ mesh: bead, stage: 1 });
    }
    for (const sy of [apronY - railH * 0.22, apronY + railH * 0.22]) {
      if (isCraft) {
        const dL = makeWoodDowel(0.04, "x", mats.woodBackMat);
        dL.position.set(-legX + t / 2, sy, az);
        rootGroup.add(dL);
        fasteners.push({ mesh: dL, restPos: dL.position.clone(), driveOffset: new THREE.Vector3(-0.07, 0, 0), stage: 1, phase: 2 });
        const dR = makeWoodDowel(0.04, "x", mats.woodBackMat);
        dR.position.set(legX - t / 2, sy, az);
        rootGroup.add(dR);
        fasteners.push({ mesh: dR, restPos: dR.position.clone(), driveOffset: new THREE.Vector3(0.07, 0, 0), stage: 1, phase: 2 });
      } else {
        addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX + 0.012, sy, az), new THREE.Vector3(1, 0, 0), 0.09, 1, mats.screwMat, mats.slotMat);
        addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX - 0.012, sy, az), new THREE.Vector3(-1, 0, 0), 0.09, 1, mats.screwMat, mats.slotMat);
      }
    }
  }

  // Stage 2: Lower cross stretcher
  const stretcher = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  stretcher.position.set(0, stretcherY, 0);
  addPart(parts, stretcher, rootGroup, new THREE.Vector3(0, -0.16, 0.24), new THREE.Vector3(0, -0.12, 0), 2);

  for (const gx of [-spanW / 2 - 0.002, spanW / 2 + 0.002]) {
    const bead = makeGlueBead(railH * 0.82, "y", mats.glueMat.clone());
    bead.position.set(gx, stretcherY, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 2 });
  }
  for (const sy of [stretcherY - railH * 0.22, stretcherY + railH * 0.22]) {
    if (isCraft) {
      const dL = makeWoodDowel(0.04, "x", mats.woodBackMat);
      dL.position.set(-legX + t / 2, sy, 0);
      rootGroup.add(dL);
      fasteners.push({ mesh: dL, restPos: dL.position.clone(), driveOffset: new THREE.Vector3(-0.07, 0, 0), stage: 2, phase: 2 });
      const dR = makeWoodDowel(0.04, "x", mats.woodBackMat);
      dR.position.set(legX - t / 2, sy, 0);
      rootGroup.add(dR);
      fasteners.push({ mesh: dR, restPos: dR.position.clone(), driveOffset: new THREE.Vector3(0.07, 0, 0), stage: 2, phase: 2 });
    } else {
      addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX + 0.012, sy, 0), new THREE.Vector3(1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX - 0.012, sy, 0), new THREE.Vector3(-1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
    }
  }

  // Stage 3: Thick 25mm seat + L-brackets OR Z-Clips (craft)
  const seat = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  seat.position.set(0, H - t / 2, 0);
  addPart(parts, seat, rootGroup, new THREE.Vector3(0, 0.26, 0), new THREE.Vector3(0, 0.18, 0), 3);

  if (isCraft) {
    for (const cx of [-spanW * 0.34, 0, spanW * 0.34]) {
      for (const side of [-1, 1] as const) {
        const zc = makeZClip(mats.steelLightMat);
        zc.rotation.y = side > 0 ? Math.PI : 0;
        zc.position.set(cx, legH - 0.011, side * (apronZ - t / 2));
        addPart(parts, zc, rootGroup, new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(0, 0, 0), 3);
      }
    }
  } else {
    for (const sx of [-legX + t / 2 + 0.025, legX - t / 2 - 0.025]) {
      for (const sz of [-legD * 0.28, legD * 0.28]) {
        const br = makeLBracket(0.05, 0.024, 0.005, mats.metalMat);
        br.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        br.position.set(sx, legH, sz);
        addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, -0.08, 0), 3);
        addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(sx, legH - 0.01, sz), new THREE.Vector3(0, 1, 0), 0.065, 3, mats.screwMat, mats.slotMat);
      }
    }
  }

  const braceCallout = createCalloutSprite("คานคู่หน้า–หลัง + คานล่างกันโยก");
  braceCallout.position.set(0, legH + 0.12, -D / 2 - 0.04);
  rootGroup.add(braceCallout);
  callouts.push({ sprite: braceCallout, minStage: 2, maxStage: 3 });

  // Edge-based drilling dimension guides
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-legX - 0.02, apronY - railH * 0.22, legD / 2),
    new THREE.Vector3(-legX - 0.02, apronY - railH * 0.22, apronZ),
    new THREE.Vector3(0, -1, 0),
    `${fmtCmM(legD / 2 - apronZ)} cm จากขอบหน้า`,
    1,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(legX + 0.02, 0, 0),
    new THREE.Vector3(legX + 0.02, stretcherY, 0),
    new THREE.Vector3(0, 0, 1),
    `${fmtCmM(stretcherY)} cm จากพื้น`,
    2,
    mats.measureLineMat
  );

  // Stage 4: Heavy-duty center support leg + 4 extra L-brackets
  if (dims.loadDuty === "heavy") {
    const centerLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
    centerLeg.position.set(0, legH / 2, 0);
    addPart(parts, centerLeg, rootGroup, new THREE.Vector3(0, -0.18, 0.26), new THREE.Vector3(0, -0.12, 0.16), 4, [1, 2, 3], 4);
    for (const side of [-1, 1] as const) {
      for (const sz of [-legD * 0.26, legD * 0.26]) {
        const br = makeLBracket(0.05, 0.026, 0.005, mats.steelLightMat);
        br.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        br.position.set(side * (t / 2 + 0.025), legH, sz);
        addPart(parts, br, rootGroup, new THREE.Vector3(side * 0.06, -0.08, 0), new THREE.Vector3(0, 0, 0), 4, [1, 2, 3], 4);
        addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(side * (t / 2 + 0.025), legH - 0.01, sz), new THREE.Vector3(0, 1, 0), 0.06, 4, mats.screwMat, mats.slotMat, undefined, "pan");
      }
    }
    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(-W / 2, H + 0.02, D / 2),
      new THREE.Vector3(0, H + 0.02, D / 2),
      new THREE.Vector3(0, 1, 0),
      `${fmtCmM(W / 2)} cm จากปลายซ้าย`,
      4,
      mats.measureLineMat
    );
    const hvCallout = createCalloutSprite("เสริมแผงขาค้ำกลาง 25 mm + ฉากเหล็ก 4 ตัว (Heavy)");
    hvCallout.position.set(0, H + 0.11, 0);
    rootGroup.add(hvCallout);
    callouts.push({ sprite: hvCallout, minStage: 4, maxStage: 4 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 4. Minimal Full-Width Two-Drawer Work Desk (6-stage assembly: tabletop -> 2-bay apron -> leg frames -> lower-side slides -> 2 drawers + lower inner slides -> slide closed). */
export function buildDesk3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const tTop = 0.02;
  const t = 0.018;
  const tDr = 0.015;
  const tBot = 0.006;
  const apronInnerH = Math.min(0.11, Math.max(0.085, H * 0.147));
  const apronD = Math.max(0.32, D - 0.02); // 580 mm on 600 mm desk (20 mm rear overhang)
  const apronZ = D / 2 - apronD / 2;
  const apronTopY = H - tTop;
  const apronMidY = apronTopY - apronInnerH / 2;
  const apronBotY = apronTopY - apronInnerH - t / 2;
  const legH = Math.max(0.3, H - tTop - apronInnerH - t);
  const legThick = 0.04;
  const legInsetX = 0.03;
  const legFrameX = W / 2 - legInsetX - legThick / 2;
  const legFrameD = Math.max(0.28, apronD - 0.04);
  const legZFront = apronZ + legFrameD / 2 - legThick / 2;
  const legZBack = apronZ - legFrameD / 2 + legThick / 2;
  const stretcherY = Math.min(0.18, legH * 0.3);

  const bayW = Math.max(0.2, (W - 3 * t) / 2);
  const bayLeftX = -(bayW / 2 + t / 2);
  const bayRightX = bayW / 2 + t / 2;
  const slideLen = Math.min(0.45, Math.max(0.28, apronD - t - 0.09));
  const slideGap = 0.0127; // 12.7 mm standard side clearance
  const slideSetback = 0.02; // 20 mm setback for inset drawer fronts
  const slideCenterZ = D / 2 - slideSetback - slideLen / 2;

  // === STAGE 1: Tabletop + glue beads + Ø8mm fluted wooden dowels ===
  const tabletop = makeBoard(W, tTop, D, mats.woodMainMat, mats.edgeMat);
  tabletop.position.set(0, H - tTop / 2, 0);
  addPart(parts, tabletop, rootGroup, new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(0, 0.18, 0), 0, undefined, 1);

  for (const gx of [-W / 2 + t / 2, 0, W / 2 - t / 2]) {
    const bead = makeGlueBead(apronD * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, apronTopY - 0.002, apronZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });

    for (const dz of [-apronD * 0.32, apronD * 0.32]) {
      const dowel = makeWoodDowel(0.032, "y", mats.woodBackMat);
      dowel.position.set(gx, apronTopY - 0.012, apronZ + dz);
      rootGroup.add(dowel);
      fasteners.push({
        mesh: dowel,
        restPos: dowel.position.clone(),
        driveOffset: new THREE.Vector3(0, -0.09, 0),
        stage: 1,
        phase: 2,
      });
    }
  }
  const rearGlue = makeGlueBead((W - 2 * t) * 0.92, "x", mats.glueMat.clone());
  rearGlue.position.set(0, apronTopY - 0.002, apronZ - apronD / 2 + t / 2);
  rootGroup.add(rearGlue);
  glue.push({ mesh: rearGlue, stage: 1 });
  for (const dx of [-W * 0.25, W * 0.25]) {
    const dowel = makeWoodDowel(0.032, "y", mats.woodBackMat);
    dowel.position.set(dx, apronTopY - 0.012, apronZ - apronD / 2 + t / 2);
    rootGroup.add(dowel);
    fasteners.push({
      mesh: dowel,
      restPos: dowel.position.clone(),
      driveOffset: new THREE.Vector3(0, -0.09, 0),
      stage: 1,
      phase: 2,
    });
  }

  // === STAGE 2: Full-width 2-bay apron carcass ===
  const leftApron = makeBoard(t, apronInnerH, apronD, mats.woodSideMat, mats.edgeMat);
  leftApron.position.set(-W / 2 + t / 2, apronMidY, apronZ);
  const rightApron = makeBoard(t, apronInnerH, apronD, mats.woodSideMat, mats.edgeMat);
  rightApron.position.set(W / 2 - t / 2, apronMidY, apronZ);
  const centerDivider = makeBoard(t, apronInnerH, apronD - t, mats.woodSideMat, mats.edgeMat);
  centerDivider.position.set(0, apronMidY, apronZ + t / 2);
  const rearApron = makeBoard(W - 2 * t, apronInnerH, t, mats.woodBackMat, mats.edgeMat);
  rearApron.position.set(0, apronMidY, apronZ - apronD / 2 + t / 2);
  const bottomApron = makeBoard(W, t, apronD, mats.woodSideMat, mats.edgeMat);
  bottomApron.position.set(0, apronBotY, apronZ);

  // Countersunk pilot holes on left/right apron rear corners
  for (const hy of [-apronInnerH * 0.26, apronInnerH * 0.26]) {
    const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
    hL.position.set(-t / 2 - 0.0004, hy, -apronD / 2 + t / 2);
    leftApron.add(hL);
    const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
    hR.position.set(t / 2 + 0.0004, hy, -apronD / 2 + t / 2);
    rightApron.add(hR);
  }

  addPart(parts, leftApron, rootGroup, new THREE.Vector3(-0.28, 0, 0), new THREE.Vector3(-0.18, 0, 0), 2, [1], 2);
  addPart(parts, rightApron, rootGroup, new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0.18, 0, 0), 2, [1], 2);
  addPart(parts, centerDivider, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, -0.06, 0.16), 2, [1], 2);
  addPart(parts, rearApron, rootGroup, new THREE.Vector3(0, 0, -0.26), new THREE.Vector3(0, 0, -0.18), 2, [1], 2);
  addPart(parts, bottomApron, rootGroup, new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0, -0.14, 0), 2, [1], 2);

  // Rear corner screws (standard) OR hidden wooden dowels (craft) + bottom apron upward screws
  for (const sy of [apronMidY - apronInnerH * 0.26, apronMidY + apronInnerH * 0.26]) {
    if (isCraft) {
      const dL = makeWoodDowel(0.032, "x", mats.woodBackMat);
      dL.position.set(-W / 2 + t, sy, apronZ - apronD / 2 + t / 2);
      rootGroup.add(dL);
      fasteners.push({ mesh: dL, restPos: dL.position.clone(), driveOffset: new THREE.Vector3(-0.07, 0, 0), stage: 2, phase: 2 });
      const dR = makeWoodDowel(0.032, "x", mats.woodBackMat);
      dR.position.set(W / 2 - t, sy, apronZ - apronD / 2 + t / 2);
      rootGroup.add(dR);
      fasteners.push({ mesh: dR, restPos: dR.position.clone(), driveOffset: new THREE.Vector3(0.07, 0, 0), stage: 2, phase: 2 });
    } else {
      addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(-W / 2 + 0.018, sy, apronZ - apronD / 2 + t / 2), new THREE.Vector3(1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(W / 2 - 0.018, sy, apronZ - apronD / 2 + t / 2), new THREE.Vector3(-1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
    }
  }
  for (const bx of [-W / 2 + t / 2, 0, W / 2 - t / 2]) {
    for (const bz of [apronZ - apronD * 0.28, apronZ + apronD * 0.28]) {
      addScrew(fasteners, rootGroup, 0.038, new THREE.Vector3(bx, apronBotY + 0.008, bz), new THREE.Vector3(0, 1, 0), 0.075, 2, mats.screwMat, mats.slotMat);
    }
  }

  // === STAGE 3: Left & Right Rectangular Leg Frames + Rear Stretcher ===
  for (const side of [-1, 1] as const) {
    const legFrame = new THREE.Group();
    const postGeo = [legThick, legH, legThick] as const;
    const frontPost = makeBoard(postGeo[0], postGeo[1], postGeo[2], mats.woodMainMat, mats.edgeMat);
    frontPost.position.set(0, legH / 2, legFrameD / 2 - legThick / 2);
    const rearPost = makeBoard(postGeo[0], postGeo[1], postGeo[2], mats.woodMainMat, mats.edgeMat);
    rearPost.position.set(0, legH / 2, -legFrameD / 2 + legThick / 2);

    const railLen = Math.max(0.14, legFrameD - 2 * legThick);
    const upperRail = makeBoard(legThick, legThick, railLen, mats.woodMainMat, mats.edgeMat);
    upperRail.position.set(0, legH - legThick / 2, 0);
    const lowerRail = makeBoard(legThick, legThick, railLen, mats.woodMainMat, mats.edgeMat);
    lowerRail.position.set(0, stretcherY, 0);

    // Dark leveling glides under feet
    for (const fz of [legFrameD / 2 - legThick / 2, -legFrameD / 2 + legThick / 2]) {
      const footPad = new THREE.Mesh(
        new THREE.CylinderGeometry(legThick * 0.36, legThick * 0.38, 0.006, 12),
        mats.slotMat
      );
      footPad.position.set(0, 0.003, fz);
      legFrame.add(footPad);
    }

    legFrame.add(frontPost, rearPost, upperRail, lowerRail);
    legFrame.position.set(side * legFrameX, 0, apronZ);
    addPart(
      parts,
      legFrame,
      rootGroup,
      new THREE.Vector3(side * 0.22, -0.18, 0),
      new THREE.Vector3(side * 0.16, -0.12, 0),
      3,
      [1, 2],
      3
    );

    // Upward screws anchoring upper rail to bottom apron
    for (const sz of [legZFront - 0.05, legZBack + 0.05]) {
      addScrew(fasteners, rootGroup, 0.044, new THREE.Vector3(side * legFrameX, legH + 0.002, sz), new THREE.Vector3(0, 1, 0), 0.08, 3, mats.screwMat, mats.slotMat);
    }
  }

  const tieLen = Math.max(0.2, 2 * legFrameX - legThick);
  const rearStretcher = makeBoard(tieLen, 0.06, t, mats.woodBackMat, mats.edgeMat);
  rearStretcher.position.set(0, stretcherY, legZBack);
  addPart(parts, rearStretcher, rootGroup, new THREE.Vector3(0, 0, -0.22), new THREE.Vector3(0, -0.1, -0.14), 3, [1, 2], 3);
  for (const side of [-1, 1] as const) {
    for (const sy of [stretcherY - 0.016, stretcherY + 0.016]) {
      addScrew(fasteners, rootGroup, 0.045, new THREE.Vector3(side * (legFrameX - 0.012), sy, legZBack), new THREE.Vector3(-side, 0, 0), 0.085, 3, mats.screwMat, mats.slotMat);
    }
  }

  // Lower-side rail height coordinates (relative to apronMidY) for proper vertical load bearing
  const bayBottomLocalY = -apronInnerH / 2;
  const drBotClearance = 0.01; // 10 mm clearance above bay floor
  const drBoxH = Math.max(0.048, apronInnerH - 0.028);
  const drBotLocalY = bayBottomLocalY + drBotClearance + tBot / 2;
  const drBoxY = bayBottomLocalY + drBotClearance + tBot + drBoxH / 2;
  const slideLocalY = bayBottomLocalY + 0.028; // 2.8 cm above bay floor (lower side)
  const slideWorldY = apronMidY + slideLocalY;

  // === STAGE 4: 4 Outer 3-Section Ball-Bearing Drawer Slides (2 Pairs, Lower Side) ===
  const outerSlideConfigs: Array<{ x: number; screwDir: -1 | 1 }> = [
    { x: -W / 2 + t + 0.002, screwDir: -1 },
    { x: -t / 2 - 0.002, screwDir: 1 },
    { x: t / 2 + 0.002, screwDir: -1 },
    { x: W / 2 - t - 0.002, screwDir: 1 },
  ];
  for (const cfg of outerSlideConfigs) {
    const openDirX: -1 | 1 = cfg.screwDir === -1 ? 1 : -1;
    const rail = makeDrawerSlideRail(slideLen, false, openDirX, mats);
    rail.position.set(cfg.x, slideWorldY, slideCenterZ);
    addPart(parts, rail, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0, 0.16), 4, [1, 2, 3], 4);
    for (const sz of [-slideLen * 0.36, 0, slideLen * 0.36]) {
      addScrew(
        fasteners,
        rootGroup,
        0.02,
        new THREE.Vector3(cfg.x + openDirX * 0.004, slideWorldY, slideCenterZ + sz),
        new THREE.Vector3(cfg.screwDir, 0, 0),
        0.055,
        4,
        mats.screwMat,
        mats.slotMat,
        undefined,
        "pan"
      );
    }
  }

  // === STAGE 5: 2 Complete Drawer Boxes + Finger-Pull Fronts + Lower-Side Inner Slide Rails (6-beat sequential assembly) ===
  const drFrontW = Math.max(0.14, bayW - 0.004); // 2 mm inset reveal around all edges
  const drFrontH = Math.max(0.06, apronInnerH - 0.004);
  const drBoxW = Math.max(0.12, bayW - 2 * slideGap);
  const drBoxD = slideLen;
  const drCenterZ = D / 2 - t - drBoxD / 2;
  const openPullDist = drBoxD + 0.09; // Pull drawers completely clear in front of the tabletop on Stage 5

  for (const bayX of [bayLeftX, bayRightX]) {
    const drawerGroup = new THREE.Group();
    drawerGroup.position.set(bayX, apronMidY, 0);
    rootGroup.add(drawerGroup);
    parts.push({
      group: drawerGroup,
      restPos: drawerGroup.position.clone(),
      entryOffset: new THREE.Vector3(0, 0, 0),
      laminateOffset: new THREE.Vector3(bayX < 0 ? -0.14 : 0.14, -0.1, 0.24),
      appearAtStage: 5,
      hiddenInStages: [1, 2, 3, 4],
      enterAtStage: 5,
      openOffset: new THREE.Vector3(0, 0, openPullDist),
      closeAtStage: 7,
      closeDurationSec: 1.15,
    });

    const drSideL = makeBoard(tDr, drBoxH, drBoxD, mats.woodBackMat, mats.edgeMat);
    drSideL.position.set(-drBoxW / 2 + tDr / 2, drBoxY, drCenterZ);
    const drSideR = makeBoard(tDr, drBoxH, drBoxD, mats.woodBackMat, mats.edgeMat);
    drSideR.position.set(drBoxW / 2 - tDr / 2, drBoxY, drCenterZ);
    if (isCraft) {
      const gl = makeGrooveChannel(0.0022, tBot, drBoxD - 0.004, mats.holeMat);
      gl.position.set(tDr / 2 - 0.0005, -drBoxH / 2 + 0.013, 0);
      drSideL.add(gl);
      const gr = makeGrooveChannel(0.0022, tBot, drBoxD - 0.004, mats.holeMat);
      gr.position.set(-tDr / 2 + 0.0005, -drBoxH / 2 + 0.013, 0);
      drSideR.add(gr);
    }
    const drBack = makeBoard(drBoxW - 2 * tDr, drBoxH, tDr, mats.woodBackMat, mats.edgeMat);
    drBack.position.set(0, drBoxY, drCenterZ - drBoxD / 2 + tDr / 2);
    const drInnerFront = makeBoard(drBoxW - 2 * tDr, drBoxH, tDr, mats.woodBackMat, mats.edgeMat);
    drInnerFront.position.set(0, drBoxY, drCenterZ + drBoxD / 2 - tDr / 2);
    const drBot = makeBoard(drBoxW - 0.004, tBot, drBoxD - 0.004, mats.woodBackMat, mats.edgeMat);
    drBot.position.set(0, drBotLocalY, drCenterZ);

    // Drawer front with recessed top-center finger-pull cutout
    const drFront = new THREE.Group();
    const cutoutW = Math.min(0.14, drFrontW * 0.26);
    const cutoutH = Math.min(0.024, drFrontH * 0.24);
    const sidePieceW = (drFrontW - cutoutW) / 2;
    const lowerPieceH = drFrontH - cutoutH;
    const lowerFace = makeBoard(drFrontW, lowerPieceH, t, mats.woodMainMat, mats.edgeMat);
    lowerFace.position.set(0, -cutoutH / 2, 0);
    const topLeftFace = makeBoard(sidePieceW, cutoutH, t, mats.woodMainMat, mats.edgeMat);
    topLeftFace.position.set(-cutoutW / 2 - sidePieceW / 2, lowerPieceH / 2, 0);
    const topRightFace = makeBoard(sidePieceW, cutoutH, t, mats.woodMainMat, mats.edgeMat);
    topRightFace.position.set(cutoutW / 2 + sidePieceW / 2, lowerPieceH / 2, 0);
    drFront.add(lowerFace, topLeftFace, topRightFace);
    drFront.position.set(0, 0, D / 2 - t / 2);

    // Inner slide rails mounted on lower outer sides of drawer box
    const innerRailL = makeDrawerSlideRail(slideLen, true, -1, mats);
    innerRailL.position.set(-drBoxW / 2 - 0.0022, slideLocalY, drCenterZ);
    const innerRailR = makeDrawerSlideRail(slideLen, true, 1, mats);
    innerRailR.position.set(drBoxW / 2 + 0.0022, slideLocalY, drCenterZ);

    // Beat 1 (0.00s): Back + Left/Right sides + 4 corner glue beads
    addPart(parts, drBack, drawerGroup, new THREE.Vector3(0, 0, -0.14), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 0, animDurationSec: 0.55 });
    addPart(parts, drSideL, drawerGroup, new THREE.Vector3(-0.18, 0, 0), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 0, animDurationSec: 0.55 });
    addPart(parts, drSideR, drawerGroup, new THREE.Vector3(0.18, 0, 0), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 0, animDurationSec: 0.55 });

    for (const gx of [-drBoxW / 2 + tDr + 0.001, drBoxW / 2 - tDr - 0.001]) {
      for (const gz of [drCenterZ - drBoxD / 2 + tDr + 0.001, drCenterZ + drBoxD / 2 - tDr - 0.001]) {
        const bead = makeGlueBead(drBoxH * 0.82, "y", mats.glueMat.clone());
        bead.position.set(gx, drBoxY, gz);
        drawerGroup.add(bead);
        glue.push({ mesh: bead, stage: 5 });
      }
    }

    // Beat 2 (0.55s): 6 mm drawer bottom panel
    addPart(parts, drBot, drawerGroup, new THREE.Vector3(0, -0.15, 0.22), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 0.55, animDurationSec: 0.55 });

    // Beat 3 (1.05s / 1.20s): Inner front + top-recessed finger-pull drawer front
    addPart(parts, drInnerFront, drawerGroup, new THREE.Vector3(0, 0, 0.14), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 1.05, animDurationSec: 0.48 });
    addPart(parts, drFront, drawerGroup, new THREE.Vector3(0, 0, 0.26), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 1.2, animDurationSec: 0.52 });

    // Beat 4 (1.65s..1.85s): Box corner screws (2/corner), bottom screws (4), and inner-to-front hidden screws (4)
    for (const side of [-1, 1] as const) {
      for (const sy of [drBoxY - drBoxH * 0.24, drBoxY + drBoxH * 0.24]) {
        addScrew(fasteners, drawerGroup, 0.032, new THREE.Vector3(side * (drBoxW / 2 - 0.004), sy, drCenterZ - drBoxD / 2 + tDr / 2), new THREE.Vector3(-side, 0, 0), 0.055, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.65, animDurationSec: 0.55 }, "countersunk");
        addScrew(fasteners, drawerGroup, 0.032, new THREE.Vector3(side * (drBoxW / 2 - 0.004), sy, drCenterZ + drBoxD / 2 - tDr / 2), new THREE.Vector3(-side, 0, 0), 0.055, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.65, animDurationSec: 0.55 }, "countersunk");
      }
      addScrew(fasteners, drawerGroup, 0.022, new THREE.Vector3(side * (drBoxW / 2 - tDr / 2), drBotLocalY + 0.004, drCenterZ), new THREE.Vector3(0, 1, 0), 0.055, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.75, animDurationSec: 0.55 }, "countersunk");
      addScrew(fasteners, drawerGroup, 0.028, new THREE.Vector3(side * drBoxW * 0.28, drBoxY, drCenterZ + drBoxD / 2 - 0.002), new THREE.Vector3(0, 0, 1), 0.06, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.82, animDurationSec: 0.55 }, "countersunk");
      addScrew(fasteners, drawerGroup, 0.028, new THREE.Vector3(side * drBoxW * 0.14, drBoxY, drCenterZ + drBoxD / 2 - 0.002), new THREE.Vector3(0, 0, 1), 0.06, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.82, animDurationSec: 0.55 }, "countersunk");
    }
    for (const bz of [drCenterZ - drBoxD / 2 + tDr / 2, drCenterZ + drBoxD / 2 - tDr / 2]) {
      addScrew(fasteners, drawerGroup, 0.022, new THREE.Vector3(0, drBotLocalY + 0.004, bz), new THREE.Vector3(0, 1, 0), 0.055, 5, mats.screwMat, mats.slotMat, { animDelaySec: 1.75, animDurationSec: 0.55 }, "countersunk");
    }

    // Beat 5 (2.15s): Inner ball-bearing slide rails on lower outer sides
    addPart(parts, innerRailL, drawerGroup, new THREE.Vector3(-0.14, 0, 0), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 2.15, animDurationSec: 0.5 });
    addPart(parts, innerRailR, drawerGroup, new THREE.Vector3(0.14, 0, 0), new THREE.Vector3(0, 0, 0), 5, undefined, 5, { animDelaySec: 2.15, animDurationSec: 0.5 });

    // Beat 6 (2.60s): 3 pan-head M3.5×16mm screws per lower-side inner rail
    for (const sz of [drCenterZ - drBoxD * 0.34, drCenterZ, drCenterZ + drBoxD * 0.34]) {
      addScrew(fasteners, drawerGroup, 0.018, new THREE.Vector3(-drBoxW / 2 - 0.004, slideLocalY, sz), new THREE.Vector3(1, 0, 0), 0.05, 5, mats.screwMat, mats.slotMat, { animDelaySec: 2.6, animDurationSec: 0.55 }, "pan");
      addScrew(fasteners, drawerGroup, 0.018, new THREE.Vector3(drBoxW / 2 + 0.004, slideLocalY, sz), new THREE.Vector3(-1, 0, 0), 0.05, 5, mats.screwMat, mats.slotMat, { animDelaySec: 2.6, animDurationSec: 0.55 }, "pan");
    }
  }

  // Callout sprites tuned to each assembly stage
  const bayWCm = (bayW * 100).toFixed(1).replace(/\.0$/, "");
  const c1 = createCalloutSprite("ท็อปโต๊ะ · แนวเดือยไม้ Ø8mm ใต้ท็อป");
  c1.position.set(0, H + 0.1, 0);
  rootGroup.add(c1);
  callouts.push({ sprite: c1, minStage: 1, maxStage: 1 });

  const c2 = createCalloutSprite(`2 ช่องลิ้นชักยาวสุดท็อป · ช่องละ ${bayWCm} cm`);
  c2.position.set(0, H + 0.1, apronZ);
  rootGroup.add(c2);
  callouts.push({ sprite: c2, minStage: 2, maxStage: 2 });

  const c3 = createCalloutSprite("โครงขาคู่ซ้าย–ขวา + คานขวางหลังกันโยก");
  c3.position.set(0, stretcherY + 0.12, legZBack - 0.04);
  rootGroup.add(c3);
  callouts.push({ sprite: c3, minStage: 3, maxStage: 3 });

  const c4 = createCalloutSprite("รางลูกปืน 3 ตอน (ส่วนล่าง สูง 2.8 cm) · เว้นข้างละ 1.27 cm");
  c4.position.set(0, apronMidY + 0.15, D / 2 + 0.04);
  rootGroup.add(c4);
  callouts.push({ sprite: c4, minStage: 4, maxStage: 4 });

  const c5 = createCalloutSprite("ประกอบกล่องลิ้นชัก 2 ใบ + รางตัวในด้านข้างส่วนล่าง");
  c5.position.set(0, apronMidY + 0.18, D / 2 + openPullDist * 0.55);
  rootGroup.add(c5);
  callouts.push({ sprite: c5, minStage: 5, maxStage: 5 });

  const c6 = createCalloutSprite("สวมเข้าราง · ช่องไฟรอบบาน 2 mm");
  c6.position.set(0, H + 0.1, D / 2 + 0.02);
  rootGroup.add(c6);
  callouts.push({ sprite: c6, minStage: 7, maxStage: 7 });

  // Edge-based drilling dimension guides
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2 + 0.02, apronMidY, D / 2),
    new THREE.Vector3(W / 2 + 0.02, apronMidY, D / 2 - slideSetback),
    new THREE.Vector3(0, 1, 0),
    `${fmtCmM(slideSetback)} cm จากขอบหน้า`,
    4,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-W / 2 - 0.02, apronMidY + bayBottomLocalY, D / 2 - slideSetback),
    new THREE.Vector3(-W / 2 - 0.02, slideWorldY, D / 2 - slideSetback),
    new THREE.Vector3(-1, 0, 0),
    `${fmtCmM(slideLocalY - bayBottomLocalY)} cm จากพื้นช่อง`,
    4,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-W / 2, apronMidY + 0.01, -D / 2 - 0.015),
    new THREE.Vector3(-W / 2 + t / 2, apronMidY + 0.01, -D / 2 - 0.015),
    new THREE.Vector3(0, 1, 0),
    `${fmtCmM(t / 2)} cm จากขอบข้าง`,
    2,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(legFrameX + 0.03, 0, legZBack),
    new THREE.Vector3(legFrameX + 0.03, stretcherY, legZBack),
    new THREE.Vector3(1, 0, 0),
    `${fmtCmM(stretcherY)} cm จากพื้น`,
    3,
    mats.measureLineMat
  );

  // Stage 6: Heavy-duty under-apron stiffening beam (3×3 cm) + 4 leg-frame corner brackets
  if (dims.loadDuty === "heavy") {
    const beamLen = Math.max(0.2, W - 0.1);
    const beam = makeBoard(beamLen, 0.03, 0.03, mats.steelLightMat, mats.edgeMat);
    beam.position.set(0, apronBotY - t / 2 - 0.015, D / 2 - 0.2);
    addPart(parts, beam, rootGroup, new THREE.Vector3(0, -0.16, 0.18), new THREE.Vector3(0, -0.1, 0.1), 6, [1, 2, 3, 4, 5], 6);

    for (const side of [-1, 1] as const) {
      for (const bz of [legZFront - 0.06, legZBack + 0.06]) {
        const br = makeLBracket(0.04, 0.022, 0.005, mats.steelLightMat);
        br.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        br.position.set(side * (legFrameX - legThick / 2 - 0.02), legH, bz);
        addPart(parts, br, rootGroup, new THREE.Vector3(side * 0.08, -0.06, 0), new THREE.Vector3(0, 0, 0), 6, [1, 2, 3, 4, 5], 6);
        addScrew(fasteners, rootGroup, 0.025, new THREE.Vector3(side * (legFrameX - legThick / 2 - 0.02), legH - 0.008, bz), new THREE.Vector3(0, 1, 0), 0.055, 6, mats.screwMat, mats.slotMat, undefined, "pan");
      }
    }
    addEdgeMeasure(
      measures,
      rootGroup,
      new THREE.Vector3(0, apronBotY - t / 2 - 0.02, D / 2),
      new THREE.Vector3(0, apronBotY - t / 2 - 0.02, D / 2 - 0.2),
      new THREE.Vector3(0, -1, 0),
      "20 cm จากขอบหน้า",
      6,
      mats.measureLineMat
    );
    const hvCallout = createCalloutSprite("เสริมคาน 3×3 cm ใต้โครง + ฉากเหล็ก 4 ตัว (Heavy)");
    hvCallout.position.set(0, apronBotY - 0.11, D / 2 - 0.12);
    rootGroup.add(hvCallout);
    callouts.push({ sprite: hvCallout, minStage: 6, maxStage: 6 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 5. Detailed Two-Door Storage Cabinet (6-stage cabinetmaker sequence: glue -> carcass -> back -> shelf pins -> doors + reveals -> complete). */
export function buildDoubleDoorCabinet3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, screwsPerEdge } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const t = 0.015;
  const tBack = 0.006;
  const outerGap = 0.002; // 2 mm outer reveal
  const centerGap = 0.004; // 4 mm center gap
  const seam = 0.0004;
  const carcassD = Math.max(0.12, D - t - 0.002); // 383 mm on 400 mm deep cabinet
  const carcassZ = -t / 2;
  const backZ = isCraft ? carcassZ - carcassD / 2 + tBack / 2 : carcassZ - carcassD / 2 - tBack / 2;
  const innerW = Math.max(0.08, W - 2 * t - seam * 2);
  const doorW = Math.max(0.06, (W - outerGap * 2 - centerGap) / 2);
  const doorH = Math.max(0.12, H - outerGap * 2);
  const doorZ = D / 2 - t / 2;
  const hingeYs = [H * 0.12, H * 0.88]; // ~100 mm from top/bottom
  const hingePlateZ = carcassZ + carcassD / 2 - 0.037; // 37 mm setback inside side panels

  // Side panels (hidden on Stage 1 glue_frame, slide inward on Stage 2 assemble_frame)
  const leftSide = makeBoard(t, H, carcassD, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, carcassZ);
  const rightSide = makeBoard(t, H, carcassD, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, carcassZ);

  const frameZOffsets = getEdgeZOffsets(carcassD, Math.max(3, screwsPerEdge));
  if (isCraft) {
    for (const [sideObj, xSign] of [[leftSide, 1], [rightSide, -1]] as Array<[THREE.Group, number]>) {
      const rabbet = makeGrooveChannel(0.0022, H, tBack, mats.holeMat);
      rabbet.position.set(xSign * (t / 2 - 0.0005), 0, -carcassD / 2 + tBack / 2);
      sideObj.add(rabbet);
    }
  } else {
    for (const fy of [-H / 2 + t / 2, H / 2 - t / 2]) {
      for (const fz of frameZOffsets) {
        const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
        hL.position.set(-t / 2 - 0.0004, fy, fz);
        leftSide.add(hL);
        const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
        hR.position.set(t / 2 + 0.0004, fy, fz);
        rightSide.add(hR);
      }
    }
  }

  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.32, 0, 0), new THREE.Vector3(-0.2, 0, 0), 0, [1], 2);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.32, 0, 0), new THREE.Vector3(0.2, 0, 0), 0, [1], 2);

  // Top & Bottom boards (visible during Stage 1 with glowing glue beads)
  const topBoard = makeBoard(innerW, t, carcassD, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, carcassZ);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);

  const bottomBoard = makeBoard(innerW, t, carcassD, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, carcassZ);
  addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.14, 0), 0);

  // Stage 1: Glue beads on top/bottom edges
  for (const [gx, gy] of [
    [-innerW / 2 - 0.002, H - t / 2],
    [innerW / 2 + 0.002, H - t / 2],
    [-innerW / 2 - 0.002, t / 2],
    [innerW / 2 + 0.002, t / 2],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(carcassD * 0.9, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, carcassZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }

  // Stage 2: 12 carcass screws (standard) OR wooden dowels (craft)
  for (const fy of [t / 2, H - t / 2]) {
    for (const fz of frameZOffsets) {
      if (isCraft) {
        const dL = makeWoodDowel(0.03, "x", mats.woodBackMat);
        dL.position.set(-innerW / 2, fy, carcassZ + fz);
        rootGroup.add(dL);
        fasteners.push({ mesh: dL, restPos: dL.position.clone(), driveOffset: new THREE.Vector3(-0.07, 0, 0), stage: 2, phase: 2 });

        const dR = makeWoodDowel(0.03, "x", mats.woodBackMat);
        dR.position.set(innerW / 2, fy, carcassZ + fz);
        rootGroup.add(dR);
        fasteners.push({ mesh: dR, restPos: dR.position.clone(), driveOffset: new THREE.Vector3(0.07, 0, 0), stage: 2, phase: 2 });
      } else {
        addScrew(fasteners, rootGroup, 0.04, new THREE.Vector3(-W / 2 + 0.018, fy, carcassZ + fz), new THREE.Vector3(1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
        addScrew(fasteners, rootGroup, 0.04, new THREE.Vector3(W / 2 - 0.018, fy, carcassZ + fz), new THREE.Vector3(-1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
      }
    }
  }

  // Stage 3: 6mm back panel (inset 2 mm around outer edges) + 12 perimeter screws aligned with top/bottom/side boards
  const backPanel = makeBoard(W - 0.004, H - 0.004, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);

  const backScrewXs = [-W * 0.34, 0, W * 0.34];
  const backScrewYs = [H * 0.25, H * 0.5, H * 0.75];
  for (const bx of backScrewXs) {
    for (const ly of [-H / 2 + t / 2, H / 2 - t / 2]) {
      const hole = makeCountersinkHole(new THREE.Vector3(0, 0, -1), mats.holeMat);
      hole.position.set(bx, ly, -tBack / 2 - 0.0004);
      backPanel.add(hole);
    }
  }
  for (const by of backScrewYs) {
    for (const lx of [-W / 2 + t / 2, W / 2 - t / 2]) {
      const hole = makeCountersinkHole(new THREE.Vector3(0, 0, -1), mats.holeMat);
      hole.position.set(lx, by - H / 2, -tBack / 2 - 0.0004);
      backPanel.add(hole);
    }
  }
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.34), new THREE.Vector3(0, 0, -0.22), 3, [1, 2], 3);

  const backScrewLen = 0.022;
  const backScrewZ = backZ - tBack / 2 + backScrewLen / 2;
  for (const bx of backScrewXs) {
    addScrew(fasteners, rootGroup, backScrewLen, new THREE.Vector3(bx, t / 2, backScrewZ), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, backScrewLen, new THREE.Vector3(bx, H - t / 2, backScrewZ), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
  }
  for (const by of backScrewYs) {
    addScrew(fasteners, rootGroup, backScrewLen, new THREE.Vector3(-W / 2 + t / 2, by, backScrewZ), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, backScrewLen, new THREE.Vector3(W / 2 - t / 2, by, backScrewZ), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
  }

  // Stage 4: 4 metallic shelf pins at H/2 + internal middle shelf (hinge clearance)
  const shelfZ = carcassZ - 0.006;
  const shelfD = Math.max(0.08, carcassD - 0.018);
  for (const pz of [shelfZ - shelfD * 0.34, shelfZ + shelfD * 0.34]) {
    for (const side of [-1, 1] as const) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 10), mats.metalMat);
      pin.rotation.z = Math.PI / 2;
      const pinGroup = new THREE.Group();
      pinGroup.add(pin);
      pinGroup.position.set(side * (innerW / 2 - 0.005), H / 2 - t / 2 - 0.004, pz);
      addPart(parts, pinGroup, rootGroup, new THREE.Vector3(side * 0.04, 0, 0), new THREE.Vector3(0, 0, 0), 4, [1, 2, 3], 4);
    }
  }
  const midShelf = makeBoard(innerW - 0.002, t, shelfD, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, shelfZ);
  addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.34), new THREE.Vector3(0, 0, 0.18), 4, [1, 2, 3], 4);

  // Stage 5: Hinge mounting plates (37 mm setback) + Left & Right full-overlay doors (2 mm outer reveal, 4 mm center gap)
  for (const side of [-1, 1] as const) {
    for (const hy of hingeYs) {
      const plate = new THREE.Group();
      plate.add(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.016), mats.metalMat));
      plate.position.set(side * (innerW / 2 - 0.004), hy, hingePlateZ);
      addPart(parts, plate, rootGroup, new THREE.Vector3(side * 0.03, 0, 0), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);

      addScrew(fasteners, rootGroup, 0.022, new THREE.Vector3(side * (innerW / 2 - 0.01), hy, hingePlateZ), new THREE.Vector3(side, 0, 0), 0.06, 5, mats.screwMat, mats.slotMat);
    }

    // Door pivot placed at outer hinge edge so door swings outward cleanly
    const doorPivot = new THREE.Group();
    const panel = makeBoard(doorW, doorH, t, mats.woodMainMat, mats.edgeMat);
    panel.position.set(-side * (doorW / 2), 0, t / 2);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, Math.min(0.11, H * 0.14), 0.018),
      mats.metalMat
    );
    handle.position.set(-side * (doorW - 0.042), 0, t + 0.012);
    doorPivot.add(panel, handle);

    // 35 mm cup hinges + metallic arms on inside face of doors
    for (const hy of hingeYs) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0175, 0.0175, 0.011, 16),
        mats.metalMat
      );
      cup.rotation.x = Math.PI / 2;
      cup.position.set(-side * 0.0215, hy - H / 2, -0.002);
      doorPivot.add(cup);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.014, 0.018),
        mats.metalMat
      );
      arm.position.set(-side * 0.01, hy - H / 2, -0.011);
      doorPivot.add(arm);
    }

    doorPivot.position.set(side * (W / 2 - outerGap), H / 2, doorZ - t / 2);
    rootGroup.add(doorPivot);
    parts.push({
      group: doorPivot,
      restPos: doorPivot.position.clone(),
      entryOffset: new THREE.Vector3(side * 0.16, 0, 0.24),
      laminateOffset: new THREE.Vector3(side * 0.18, 0, 0.24),
      appearAtStage: 5,
      hiddenInStages: [1, 2, 3, 4],
      enterAtStage: 5,
      openAngleY: side * Math.PI * 0.42,
      closeAtStage: 7,
    });
  }

  const shelfCallout = createCalloutSprite("ชั้นกลาง H/2");
  shelfCallout.position.set(W / 2 + 0.12, H / 2, shelfZ);
  rootGroup.add(shelfCallout);
  callouts.push({ sprite: shelfCallout, minStage: 4, maxStage: 4 });

  const hingeCallout = createCalloutSprite("บานพับถ้วย Ø35mm · ฐานลึก 3.7 cm");
  hingeCallout.position.set(W / 2 + 0.08, H * 0.88, doorZ + 0.04);
  rootGroup.add(hingeCallout);
  callouts.push({ sprite: hingeCallout, minStage: 5, maxStage: 5 });

  const gapCallout = createCalloutSprite("ช่องไฟกลาง 4 mm · ขอบนอก 2 mm");
  gapCallout.position.set(0, H + 0.09, doorZ + 0.02);
  rootGroup.add(gapCallout);
  callouts.push({ sprite: gapCallout, minStage: 7, maxStage: 7 });

  // Edge-based drilling dimension guides
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(-W / 2 - 0.018, H - t / 2, carcassZ + carcassD / 2),
    new THREE.Vector3(-W / 2 - 0.018, H - t / 2, carcassZ + frameZOffsets[frameZOffsets.length - 1]),
    new THREE.Vector3(0, 1, 0),
    `${fmtCmM(carcassD / 2 - frameZOffsets[frameZOffsets.length - 1])} cm จากขอบหน้า`,
    2,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2 + 0.018, 0, carcassZ + frameZOffsets[0]),
    new THREE.Vector3(W / 2 + 0.018, t / 2, carcassZ + frameZOffsets[0]),
    new THREE.Vector3(1, 0, 0),
    `${(t * 50).toFixed(2).replace(/\.?0+$/, "")} cm จากขอบล่าง`,
    2,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2, t / 2, backZ - tBack / 2 - 0.012),
    new THREE.Vector3(W * 0.34, t / 2, backZ - tBack / 2 - 0.012),
    new THREE.Vector3(0, -1, 0),
    `${fmtCmM(W / 2 - W * 0.34)} cm จากขอบขวา`,
    3,
    mats.measureLineMat
  );
  addEdgeMeasure(
    measures,
    rootGroup,
    new THREE.Vector3(W / 2 + 0.02, hingeYs[1], carcassZ + carcassD / 2),
    new THREE.Vector3(W / 2 + 0.02, hingeYs[1], hingePlateZ),
    new THREE.Vector3(0, 1, 0),
    "3.7 cm จากขอบหน้า",
    5,
    mats.measureLineMat
  );

  // Stage 6: Heavy-duty under-shelf stiffening cleat + 4 internal corner brackets
  if (dims.loadDuty === "heavy") {
    const cleat = makeBoard(innerW, 0.035, 0.02, mats.woodBackMat, mats.edgeMat);
    cleat.position.set(0, H / 2 - t / 2 - 0.0175, carcassZ + carcassD / 2 - 0.04);
    addPart(parts, cleat, rootGroup, new THREE.Vector3(0, -0.1, 0.22), new THREE.Vector3(0, -0.06, 0.1), 6, [1, 2, 3, 4, 5], 6);

    for (const by of [H - t, t]) {
      for (const side of [-1, 1] as const) {
        const br = makeLBracket(0.04, 0.022, 0.005, mats.steelLightMat);
        br.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        br.rotation.z = by === t ? Math.PI : 0;
        br.position.set(side * (innerW / 2 - 0.02), by, carcassZ + carcassD / 2 - 0.07);
        addPart(parts, br, rootGroup, new THREE.Vector3(side * 0.06, 0, 0.12), new THREE.Vector3(0, 0, 0), 6, [1, 2, 3, 4, 5], 6);
      }
    }
    const hvCallout = createCalloutSprite("เสริมคานใต้ชั้น 2×3.5 cm + ฉากเหล็ก 4 มุม (Heavy)");
    hvCallout.position.set(0, H / 2 - 0.12, doorZ + 0.04);
    rootGroup.add(hvCallout);
    callouts.push({ sprite: hvCallout, minStage: 6, maxStage: 6 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 6. Bedside Nightstand with 1 drawer (3-section ball-bearing slides), open shelf bay & 4-leg base. */
export function buildBedsideNightstand3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, sideThickMm, backThickMm } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const t = sideThickMm / 1000;
  const tBack = backThickMm / 1000;
  const tDr = 0.015;
  const tBot = 0.006;
  const legH = Math.min(0.18, Math.max(0.12, H * 0.27));
  const boxH = Math.max(0.26, H - legH);
  const boxY = legH + boxH / 2;
  const innerW = Math.max(0.16, W - 2 * t);
  const innerH = Math.max(0.2, boxH - 2 * t);
  const recess = 0.01;
  const backZ = -D / 2 + recess + tBack / 2;
  const shelfD = Math.max(0.18, D - tBack - recess);
  const shelfZ = (tBack + recess) / 2;
  const dividerY = legH + boxH - t - 0.14 - t / 2;
  const drBayMidY = legH + boxH - t - 0.07;

  // Carcass side panels
  const leftSide = makeBoard(t, boxH, D, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, boxY, 0);
  const rightSide = makeBoard(t, boxH, D, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, boxY, 0);
  if (isCraft) {
    for (const [obj, sign] of [[leftSide, 1], [rightSide, -1]] as Array<[THREE.Group, number]>) {
      const dg = makeGrooveChannel(0.0022, t, shelfD, mats.holeMat);
      dg.position.set(sign * (t / 2 - 0.0005), dividerY - boxY, shelfZ);
      obj.add(dg);
      const bg = makeGrooveChannel(0.0022, innerH, tBack, mats.holeMat);
      bg.position.set(sign * (t / 2 - 0.0005), 0, backZ);
      obj.add(bg);
    }
  }
  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.28, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1], 2);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1], 2);

  // Top & Bottom panels
  const topBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, legH + boxH - t / 2, 0);
  const botBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  botBoard.position.set(0, legH + t / 2, 0);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 0.14, 0), 0);
  addPart(parts, botBoard, rootGroup, new THREE.Vector3(0, -0.16, 0), new THREE.Vector3(0, -0.1, 0), 0);

  // Stage 1: Glue beads
  for (const [gx, gy] of [
    [-innerW / 2 - 0.002, legH + boxH - t / 2],
    [innerW / 2 + 0.002, legH + boxH - t / 2],
    [-innerW / 2 - 0.002, legH + t / 2],
    [innerW / 2 + 0.002, legH + t / 2],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(D * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }

  // Stage 2: Frame screws or dowels
  for (const fy of [legH + t / 2, legH + boxH - t / 2]) {
    for (const fz of [-D * 0.34, D * 0.34]) {
      if (isCraft) {
        for (const s of [-1, 1] as const) {
          const dw = makeWoodDowel(0.032, "x", mats.woodBackMat);
          dw.position.set(s * innerW / 2, fy, fz);
          rootGroup.add(dw);
          fasteners.push({ mesh: dw, restPos: dw.position.clone(), driveOffset: new THREE.Vector3(s * 0.07, 0, 0), stage: 2, phase: 2 });
        }
      } else {
        addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(-W / 2 + 0.02, fy, fz), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
        addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(W / 2 - 0.02, fy, fz), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
      }
    }
  }

  // Stage 3: Back panel (locks square BEFORE shelf divider!)
  const backPanel = makeBoard(innerW + (isCraft ? 0.012 : 0), innerH + (isCraft ? 0.012 : 0), tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, boxY, backZ);
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.3), new THREE.Vector3(0, 0, -0.2), 3, [1, 2], 3);

  // Stage 4: Drawer bay divider shelf
  const divider = makeBoard(innerW + (isCraft ? 0.012 : 0), t, shelfD, mats.woodMainMat, mats.edgeMat);
  divider.position.set(0, dividerY, shelfZ);
  addPart(parts, divider, rootGroup, new THREE.Vector3(0, 0, 0.3), new THREE.Vector3(0, 0, 0.16), 4, [1, 2, 3], 4);

  // Stage 5: 4-leg base frame with floor glides
  const legFrame = new THREE.Group();
  const legThick = 0.04;
  const lx = W / 2 - 0.04;
  const lz = D / 2 - 0.04;
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const leg = makeBoard(legThick, legH, legThick, mats.woodMainMat, mats.edgeMat);
      leg.position.set(sx * lx, legH / 2, sz * lz);
      const glide = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.005, 12), mats.slotMat);
      glide.position.set(sx * lx, 0.0025, sz * lz);
      legFrame.add(leg, glide);
    }
    const sideRail = makeBoard(0.02, 0.04, Math.max(0.12, lz * 2 - legThick), mats.woodBackMat, mats.edgeMat);
    sideRail.position.set(sx * lx, legH - 0.02, 0);
    legFrame.add(sideRail);
  }
  for (const sz of [-1, 1] as const) {
    const fbRail = makeBoard(Math.max(0.14, lx * 2 - legThick), 0.04, 0.02, mats.woodBackMat, mats.edgeMat);
    fbRail.position.set(0, legH - 0.02, sz * lz);
    legFrame.add(fbRail);
  }
  addPart(parts, legFrame, rootGroup, new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0, -0.14, 0), 5, [1, 2, 3, 4], 5);

  // Stage 6: 1 pair outer ball-bearing drawer slides
  const slideLen = Math.min(0.4, Math.max(0.24, Math.floor(((D - 0.05) / 0.05)) * 0.05));
  const slideSetback = 0.02;
  const slideCenterZ = D / 2 - slideSetback - slideLen / 2;
  const slideY = dividerY + t / 2 + 0.035;
  for (const [x, openDir] of [[-innerW / 2 + 0.002, 1], [innerW / 2 - 0.002, -1]] as Array<[number, 1 | -1]>) {
    const rail = makeDrawerSlideRail(slideLen, false, openDir, mats);
    rail.position.set(x, slideY, slideCenterZ);
    addPart(parts, rail, rootGroup, new THREE.Vector3(0, 0, 0.24), new THREE.Vector3(0, 0, 0.14), 6, [1, 2, 3, 4, 5], 6);
  }

  // Stage 7: Complete drawer box (parented under drawerGroup so closeAtStage slides cleanly!)
  const drBoxW = Math.max(0.12, innerW - 0.027);
  const drBoxH = 0.105;
  const drFrontW = Math.max(0.12, innerW - 0.004);
  const drFrontH = 0.136;
  const drCenterZ = D / 2 - t - slideLen / 2;
  const openPullDist = slideLen + 0.06;

  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(0, drBayMidY, 0);
  rootGroup.add(drawerGroup);
  parts.push({
    group: drawerGroup,
    restPos: drawerGroup.position.clone(),
    entryOffset: new THREE.Vector3(0, 0, 0),
    laminateOffset: new THREE.Vector3(0, -0.08, 0.24),
    appearAtStage: 7,
    hiddenInStages: [1, 2, 3, 4, 5, 6],
    enterAtStage: 7,
    openOffset: new THREE.Vector3(0, 0, openPullDist),
    closeAtStage: 9,
    closeDurationSec: 1.0,
  });

  const drSideL = makeBoard(tDr, drBoxH, slideLen, mats.woodBackMat, mats.edgeMat);
  drSideL.position.set(-drBoxW / 2 + tDr / 2, 0, drCenterZ);
  const drSideR = makeBoard(tDr, drBoxH, slideLen, mats.woodBackMat, mats.edgeMat);
  drSideR.position.set(drBoxW / 2 - tDr / 2, 0, drCenterZ);
  const drBack = makeBoard(drBoxW - 2 * tDr, isCraft ? drBoxH - 0.012 : drBoxH, tDr, mats.woodBackMat, mats.edgeMat);
  drBack.position.set(0, isCraft ? 0.006 : 0, drCenterZ - slideLen / 2 + tDr / 2);
  const drInnerF = makeBoard(drBoxW - 2 * tDr, drBoxH, tDr, mats.woodBackMat, mats.edgeMat);
  drInnerF.position.set(0, 0, drCenterZ + slideLen / 2 - tDr / 2);
  const drBot = makeBoard(drBoxW - 0.004, tBot, slideLen - 0.004, mats.woodBackMat, mats.edgeMat);
  drBot.position.set(0, -drBoxH / 2 + tBot / 2, drCenterZ);
  const drFront = new THREE.Group();
  const cutW = Math.min(0.11, drFrontW * 0.28);
  const cutH = 0.022;
  const lowF = makeBoard(drFrontW, drFrontH - cutH, t, mats.woodMainMat, mats.edgeMat);
  lowF.position.set(0, -cutH / 2, 0);
  const topLF = makeBoard((drFrontW - cutW) / 2, cutH, t, mats.woodMainMat, mats.edgeMat);
  topLF.position.set(-(cutW + (drFrontW - cutW) / 2) / 2, (drFrontH - cutH) / 2, 0);
  const topRF = makeBoard((drFrontW - cutW) / 2, cutH, t, mats.woodMainMat, mats.edgeMat);
  topRF.position.set((cutW + (drFrontW - cutW) / 2) / 2, (drFrontH - cutH) / 2, 0);
  drFront.add(lowF, topLF, topRF);
  drFront.position.set(0, 0, D / 2 - t / 2);

  const innerRailL = makeDrawerSlideRail(slideLen, true, -1, mats);
  innerRailL.position.set(-drBoxW / 2 - 0.0022, slideY - drBayMidY, drCenterZ);
  const innerRailR = makeDrawerSlideRail(slideLen, true, 1, mats);
  innerRailR.position.set(drBoxW / 2 + 0.0022, slideY - drBayMidY, drCenterZ);

  drawerGroup.add(drSideL, drSideR, drBack, drInnerF, drBot, drFront, innerRailL, innerRailR);

  // Edge-based cyan measures
  addEdgeMeasure(measures, rootGroup, new THREE.Vector3(-W / 2 - 0.018, legH + boxH, D / 2), new THREE.Vector3(-W / 2 - 0.018, legH + boxH, D * 0.34), new THREE.Vector3(0, 1, 0), `${fmtCmM(D / 2 - D * 0.34)} cm จากขอบหน้า`, 2, mats.measureLineMat);
  addEdgeMeasure(measures, rootGroup, new THREE.Vector3(W / 2 + 0.018, slideY, D / 2), new THREE.Vector3(W / 2 + 0.018, slideY, D / 2 - slideSetback), new THREE.Vector3(0, 1, 0), "ถอย 2 cm", 6, mats.measureLineMat);

  if (dims.loadDuty === "heavy") {
    const cleat = makeBoard(innerW, 0.04, 0.025, mats.woodBackMat, mats.edgeMat);
    cleat.position.set(0, legH + boxH - t - 0.02, -D / 2 + 0.08);
    addPart(parts, cleat, rootGroup, new THREE.Vector3(0, -0.08, 0.16), new THREE.Vector3(0, 0, 0), 8, [1, 2, 3, 4, 5, 6, 7], 8);
    const hvC = createCalloutSprite("เสริมคาน 2.5×4 cm + ฉากเหล็ก 4 มุม (Heavy)");
    hvC.position.set(0, H + 0.08, 0);
    rootGroup.add(hvC);
    callouts.push({ sprite: hvC, minStage: 8, maxStage: 8 });
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 7. Shoe Storage Bench (25mm seat + center load-bearing divider + dual shoe bays + recessed toe kick). */
export function buildShoeStorageBench3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, sideThickMm, backThickMm, screwsPerEdge } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const tSeat = 0.025;
  const t = sideThickMm / 1000;
  const tBack = backThickMm / 1000;
  const kickH = 0.06;
  const sideH = Math.max(0.28, H - tSeat);
  const carcassD = Math.max(0.22, D - 0.02);
  const carcassZ = -0.01;
  const innerW = Math.max(0.3, W - 2 * t - 0.02);
  const innerH = Math.max(0.2, sideH - kickH - t);
  const backZ = carcassZ - carcassD / 2 + 0.01 + tBack / 2;
  const shelfD = Math.max(0.16, carcassD - tBack - 0.01);
  const shelfZ = carcassZ + (tBack + 0.01) / 2;
  const bayW = (innerW - t) / 2;
  const shelfY = kickH + t + innerH / 2;
  const toeKickZ = carcassZ + carcassD / 2 - 0.02 - t / 2;
  const grooveD = sideThickMm >= 20 ? 0.008 : 0.006;

  const frameZOffsets = getEdgeZOffsets(carcassD, screwsPerEdge);
  const shelfZOffsets = getEdgeZOffsets(shelfD, screwsPerEdge);

  const leftSide = makeBoard(t, sideH, carcassD, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-innerW / 2 - t / 2, sideH / 2, carcassZ);
  const rightSide = makeBoard(t, sideH, carcassD, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(innerW / 2 + t / 2, sideH / 2, carcassZ);
  if (isCraft) {
    for (const [obj, s] of [[leftSide, 1], [rightSide, -1]] as Array<[THREE.Group, number]>) {
      const dg = makeGrooveChannel(0.0022, t, shelfD, mats.holeMat);
      dg.position.set(s * (t / 2 - 0.0005), shelfY - sideH / 2, shelfZ - carcassZ);
      obj.add(dg);
    }
  } else {
    // Countersink screw holes on outer left/right faces (bottom, toe-kick, back, shelves)
    for (const fz of frameZOffsets) {
      const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      hL.position.set(-t / 2 - 0.0004, kickH + t / 2 - sideH / 2, fz);
      leftSide.add(hL);
      const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      hR.position.set(t / 2 + 0.0004, kickH + t / 2 - sideH / 2, fz);
      rightSide.add(hR);
    }
    const tkL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
    tkL.position.set(-t / 2 - 0.0004, kickH / 2 - sideH / 2, toeKickZ - carcassZ);
    leftSide.add(tkL);
    const tkR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
    tkR.position.set(t / 2 + 0.0004, kickH / 2 - sideH / 2, toeKickZ - carcassZ);
    rightSide.add(tkR);

    for (const sz of shelfZOffsets) {
      const shL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      shL.position.set(-t / 2 - 0.0004, shelfY - sideH / 2, shelfZ - carcassZ + sz);
      leftSide.add(shL);
      const shR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      shR.position.set(t / 2 + 0.0004, shelfY - sideH / 2, shelfZ - carcassZ + sz);
      rightSide.add(shR);
    }
    for (const by of [kickH + t + innerH * 0.25, kickH + t + innerH * 0.75]) {
      const bL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      bL.position.set(-t / 2 - 0.0004, by - sideH / 2, backZ - carcassZ);
      leftSide.add(bL);
      const bR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      bR.position.set(t / 2 + 0.0004, by - sideH / 2, backZ - carcassZ);
      rightSide.add(bR);
    }
  }

  const pLeftSide = addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.28, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1], 2);
  attachManualVisuals(pLeftSide, rootGroup, {
    partCode: "B",
    badgeOffset: new THREE.Vector3(-t / 2 - 0.036, sideH * 0.16, carcassD * 0.24),
    arrowStage: 2,
    arrowPos: new THREE.Vector3(-innerW / 2 - t - 0.1, sideH * 0.5, carcassZ),
    arrowDir: new THREE.Vector3(1, 0, 0),
  });

  const pRightSide = addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1], 2);
  attachManualVisuals(pRightSide, rootGroup, {
    partCode: "B",
    badgeOffset: new THREE.Vector3(t / 2 + 0.036, sideH * 0.16, carcassD * 0.24),
    arrowStage: 2,
    arrowPos: new THREE.Vector3(innerW / 2 + t + 0.1, sideH * 0.5, carcassZ),
    arrowDir: new THREE.Vector3(-1, 0, 0),
  });

  const bottomBoard = makeBoard(innerW, t, carcassD, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, kickH + t / 2, carcassZ);
  const toeKick = makeBoard(innerW, kickH, t, mats.woodBackMat, mats.edgeMat);
  toeKick.position.set(0, kickH / 2, toeKickZ);
  const pBottomBoard = addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.15, 0), new THREE.Vector3(0, -0.1, 0), 0);
  attachManualVisuals(pBottomBoard, rootGroup, {
    partCode: "C",
    badgeOffset: new THREE.Vector3(-innerW * 0.22, t / 2 + 0.032, carcassD * 0.3),
  });

  const pToeKick = addPart(parts, toeKick, rootGroup, new THREE.Vector3(0, -0.15, 0.2), new THREE.Vector3(0, -0.1, 0.14), 0);
  attachManualVisuals(pToeKick, rootGroup, {
    partCode: "D",
    badgeOffset: new THREE.Vector3(innerW * 0.2, 0, t / 2 + 0.034),
  });

  // Stage 1: Glue beads
  for (const s of [-1, 1] as const) {
    const bead = makeGlueBead(carcassD * 0.85, "z", mats.glueMat.clone());
    bead.position.set(s * (innerW / 2 + 0.002), kickH + t / 2, carcassZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }

  // Stage 2: Frame screws (bottom board + toe kick) or dowels
  for (const fz of frameZOffsets) {
    if (isCraft) {
      for (const s of [-1, 1] as const) {
        const dw = makeWoodDowel(0.032, "x", mats.woodBackMat);
        dw.position.set(s * innerW / 2, kickH + t / 2, carcassZ + fz);
        rootGroup.add(dw);
        fasteners.push({ mesh: dw, restPos: dw.position.clone(), driveOffset: new THREE.Vector3(s * 0.07, 0, 0), stage: 2, phase: 2 });
      }
    } else {
      addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(-innerW / 2 - t + 0.02, kickH + t / 2, carcassZ + fz), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(innerW / 2 + t - 0.02, kickH + t / 2, carcassZ + fz), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
    }
  }
  if (!isCraft) {
    addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(-innerW / 2 - t + 0.02, kickH / 2, toeKickZ), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(innerW / 2 + t - 0.02, kickH / 2, toeKickZ), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
  }

  // Stage 3: Back panel + 4 side-to-back screws
  const backPanel = makeBoard(innerW + (isCraft ? grooveD * 2 : 0), innerH + (isCraft ? grooveD * 2 : 0), tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, kickH + t + innerH / 2, backZ);
  const pBackPanel = addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.3), new THREE.Vector3(0, 0, -0.2), 3, [1, 2], 3);
  attachManualVisuals(pBackPanel, rootGroup, {
    partCode: "G",
    badgeOffset: new THREE.Vector3(0, innerH * 0.14, -tBack / 2 - 0.036),
    arrowStage: 3,
    arrowPos: new THREE.Vector3(0, kickH + t + innerH * 0.5, carcassZ - carcassD / 2 - 0.1),
    arrowDir: new THREE.Vector3(0, 0, 1),
  });
  if (!isCraft) {
    for (const by of [kickH + t + innerH * 0.25, kickH + t + innerH * 0.75]) {
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(-innerW / 2 - t + 0.016, by, backZ), new THREE.Vector3(1, 0, 0), 0.075, 3, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(innerW / 2 + t - 0.016, by, backZ), new THREE.Vector3(-1, 0, 0), 0.075, 3, mats.screwMat, mats.slotMat);
    }
  }

  // Stage 4: Center load-bearing divider + dual shoe shelves + fasteners
  const divider = makeBoard(t, innerH, shelfD, mats.woodSideMat, mats.edgeMat);
  divider.position.set(0, kickH + t + innerH / 2, shelfZ);
  const pDivider = addPart(parts, divider, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0, 0.14), 4, [1, 2, 3], 4);
  attachManualVisuals(pDivider, rootGroup, {
    partCode: "E",
    badgeOffset: new THREE.Vector3(0, innerH * 0.22, shelfD / 2 + 0.028),
    arrowStage: 4,
    arrowPos: new THREE.Vector3(0, kickH + t + innerH * 0.5, carcassZ + carcassD / 2 + 0.1),
    arrowDir: new THREE.Vector3(0, 0, -1),
  });

  const shelfLen = isCraft ? bayW + grooveD * 2 : bayW;
  for (const s of [-1, 1] as const) {
    const sh = makeBoard(shelfLen, t, shelfD, mats.woodMainMat, mats.edgeMat);
    sh.position.set(s * (bayW / 2 + t / 2), shelfY, shelfZ);
    const pShelf = addPart(parts, sh, rootGroup, new THREE.Vector3(0, 0, 0.3), new THREE.Vector3(0, 0, 0.16), 4, [1, 2, 3], 4);
    attachManualVisuals(pShelf, rootGroup, {
      partCode: "F",
      badgeOffset: new THREE.Vector3(0, t / 2 + 0.028, shelfD / 2 + 0.022),
      arrowStage: 4,
      arrowPos: new THREE.Vector3(s * (bayW / 2 + t / 2), shelfY, carcassZ + carcassD / 2 + 0.1),
      arrowDir: new THREE.Vector3(0, 0, -1),
      arrowLength: 0.076,
    });
  }

  if (!isCraft) {
    for (const sz of shelfZOffsets) {
      addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(-innerW / 2 - t + 0.02, shelfY, shelfZ + sz), new THREE.Vector3(1, 0, 0), 0.08, 4, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.046, new THREE.Vector3(innerW / 2 + t - 0.02, shelfY, shelfZ + sz), new THREE.Vector3(-1, 0, 0), 0.08, 4, mats.screwMat, mats.slotMat);
    }
    for (const dy of [kickH + t + innerH * 0.28, kickH + t + innerH * 0.72]) {
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(0, dy, backZ + 0.015), new THREE.Vector3(0, 0, 1), 0.08, 4, mats.screwMat, mats.slotMat);
    }
  }

  // Stage 5: Thick 25mm seat top + 6 L-brackets (3 front + 3 rear) or Z-Clips
  const seat = makeBoard(W, tSeat, D, mats.woodMainMat, mats.edgeMat);
  seat.position.set(0, H - tSeat / 2, 0);
  const pSeat = addPart(parts, seat, rootGroup, new THREE.Vector3(0, 0.24, 0), new THREE.Vector3(0, 0.16, 0), 5, [1, 2, 3, 4], 5);
  attachManualVisuals(pSeat, rootGroup, {
    partCode: "A",
    badgeOffset: new THREE.Vector3(0, tSeat / 2 + 0.036, D * 0.2),
    arrowStage: 5,
    arrowPos: new THREE.Vector3(0, H + 0.11, 0),
    arrowDir: new THREE.Vector3(0, -1, 0),
  });
  if (isCraft) {
    for (const cx of [-innerW * 0.36, 0, innerW * 0.36]) {
      const zc = makeZClip(mats.steelLightMat);
      zc.position.set(cx, sideH - 0.011, carcassZ + carcassD / 2 - 0.04);
      addPart(parts, zc, rootGroup, new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);
    }
  } else {
    const bracketSpecs: Array<{ x: number; rotY: number; wallDirX: -1 | 1 }> = [
      { x: -innerW / 2 + 0.02, rotY: Math.PI / 2, wallDirX: -1 },
      { x: t / 2 + 0.02, rotY: Math.PI / 2, wallDirX: -1 },
      { x: innerW / 2 - 0.02, rotY: -Math.PI / 2, wallDirX: 1 },
    ];
    for (const bz of [carcassZ + carcassD * 0.25, carcassZ - carcassD * 0.22]) {
      for (const spec of bracketSpecs) {
        const br = makeLBracket(0.04, 0.022, 0.005, mats.metalMat);
        br.rotation.y = spec.rotY;
        br.position.set(spec.x, sideH, bz);
        addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);
        // Upward short screw into underside of 25mm seat
        addScrew(fasteners, rootGroup, 0.018, new THREE.Vector3(spec.x, sideH - 0.008, bz), new THREE.Vector3(0, 1, 0), 0.05, 5, mats.screwMat, mats.slotMat, undefined, "pan");
        // Horizontal short screw into side panel / center divider
        addScrew(fasteners, rootGroup, 0.018, new THREE.Vector3(spec.x + spec.wallDirX * 0.012, sideH - 0.024, bz), new THREE.Vector3(spec.wallDirX, 0, 0), 0.045, 5, mats.screwMat, mats.slotMat, undefined, "pan");
      }
    }
  }

  addEdgeMeasure(measures, rootGroup, new THREE.Vector3(-innerW / 2 - t - 0.02, 0, carcassZ + carcassD / 2), new THREE.Vector3(-innerW / 2 - t - 0.02, shelfY, carcassZ + carcassD / 2), new THREE.Vector3(-1, 0, 0), `${fmtCmM(shelfY)} cm จากพื้น`, 4, mats.measureLineMat);

  if (dims.loadDuty === "heavy") {
    // Two bay cleats (left & right of center divider) so they sit flush without intersecting divider
    const cleatW = Math.max(0.1, bayW - 0.002);
    for (const [idx, s] of ([-1, 1] as const).entries()) {
      const cleat = makeBoard(cleatW, 0.04, 0.025, mats.woodBackMat, mats.edgeMat);
      cleat.position.set(s * (bayW / 2 + t / 2), sideH - 0.02, carcassZ + carcassD / 2 - 0.05);
      const pCleat = addPart(parts, cleat, rootGroup, new THREE.Vector3(0, -0.1, 0.2), new THREE.Vector3(0, -0.06, 0.12), 6, [1, 2, 3, 4, 5], 6);
      attachManualVisuals(pCleat, rootGroup, {
        partCode: "H",
        badgeOffset: new THREE.Vector3(0, -0.038, 0.025),
        arrowStage: idx === 0 ? 6 : undefined,
        arrowPos: idx === 0 ? new THREE.Vector3(-bayW / 2 - t / 2, sideH - 0.09, carcassZ + carcassD / 2 + 0.07) : undefined,
        arrowDir: idx === 0 ? new THREE.Vector3(0, 0.45, -1) : undefined,
        arrowLength: 0.075,
      });
    }

    // 4 heavy-duty corner L-brackets (front-left, front-right, and both bays under middle shelf) + 8 short screws
    const heavyBrackets: Array<{ x: number; y: number; z: number; rotY: number; wallDirX: -1 | 1 }> = [
      { x: -innerW / 2 + 0.02, y: shelfY - t / 2, z: carcassZ + carcassD * 0.2, rotY: Math.PI / 2, wallDirX: -1 },
      { x: -t / 2 - 0.02, y: shelfY - t / 2, z: carcassZ + carcassD * 0.2, rotY: -Math.PI / 2, wallDirX: 1 },
      { x: t / 2 + 0.02, y: shelfY - t / 2, z: carcassZ + carcassD * 0.2, rotY: Math.PI / 2, wallDirX: -1 },
      { x: innerW / 2 - 0.02, y: shelfY - t / 2, z: carcassZ + carcassD * 0.2, rotY: -Math.PI / 2, wallDirX: 1 },
    ];
    for (const hb of heavyBrackets) {
      const br = makeLBracket(0.04, 0.022, 0.005, mats.steelLightMat);
      br.rotation.y = hb.rotY;
      br.position.set(hb.x, hb.y, hb.z);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.06, 0.1), new THREE.Vector3(0, 0, 0), 6, [1, 2, 3, 4, 5], 6);
      addScrew(fasteners, rootGroup, 0.018, new THREE.Vector3(hb.x, hb.y - 0.008, hb.z), new THREE.Vector3(0, 1, 0), 0.05, 6, mats.screwMat, mats.slotMat, undefined, "pan");
      addScrew(fasteners, rootGroup, 0.018, new THREE.Vector3(hb.x + hb.wallDirX * 0.012, hb.y - 0.024, hb.z), new THREE.Vector3(hb.wallDirX, 0, 0), 0.045, 6, mats.screwMat, mats.slotMat, undefined, "pan");
    }
  }

  return { parts, fasteners, glue, callouts, measures };
}

/** 8. Coffee Table (4 solid 4.5x4.5 cm legs + inset apron frame + lower shelf + 25mm top + Z-Clips). */
export function buildCoffeeTable3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const isCraft = dims.joineryMode === "craft";
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];
  const measures: AnimatedMeasure3D[] = [];

  const tTop = 0.025;
  const legThick = 0.045;
  const legH = Math.max(0.28, H - tTop);
  const overhang = 0.03;
  const legX = W / 2 - overhang - legThick / 2;
  const legZ = D / 2 - overhang - legThick / 2;
  const apronH = 0.075;
  const apronT = 0.02;
  const apronLongL = Math.max(0.3, legX * 2 - legThick);
  const apronShortL = Math.max(0.2, legZ * 2 - legThick);
  const apronInset = 0.005;
  const apronY = legH - apronH / 2;
  const lowRailY = 0.12 + 0.02;

  // Stage 1: Left & Right leg pairs with short upper aprons & lower side rails
  for (const side of [-1, 1] as const) {
    const legPair = new THREE.Group();
    for (const sz of [-1, 1] as const) {
      const leg = makeBoard(legThick, legH, legThick, mats.woodMainMat, mats.edgeMat);
      leg.position.set(0, legH / 2, sz * legZ);
      const glide = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.006, 12), mats.slotMat);
      glide.position.set(0, 0.003, sz * legZ);
      legPair.add(leg, glide);
    }
    const shortApron = makeBoard(apronT, apronH, apronShortL, mats.woodSideMat, mats.edgeMat);
    shortApron.position.set(-side * (legThick / 2 - apronInset - apronT / 2), apronY, 0);
    const lowRail = makeBoard(apronT, 0.04, apronShortL, mats.woodBackMat, mats.edgeMat);
    lowRail.position.set(0, lowRailY, 0);
    legPair.add(shortApron, lowRail);
    legPair.position.set(side * legX, 0, 0);
    addPart(parts, legPair, rootGroup, new THREE.Vector3(side * 0.24, 0, 0), new THREE.Vector3(side * 0.16, 0, 0), 0);
  }

  // Stage 2: Long front & rear apron rails
  for (const sz of [-1, 1] as const) {
    const longApron = makeBoard(apronLongL, apronH, apronT, mats.woodSideMat, mats.edgeMat);
    longApron.position.set(0, apronY, sz * (legZ + legThick / 2 - apronInset - apronT / 2));
    addPart(parts, longApron, rootGroup, new THREE.Vector3(0, 0, sz * 0.22), new THREE.Vector3(0, 0, sz * 0.14), 2, [1], 2);

    const beadL = makeGlueBead(apronH * 0.8, "y", mats.glueMat.clone());
    beadL.position.set(-apronLongL / 2 - 0.002, apronY, sz * legZ);
    const beadR = makeGlueBead(apronH * 0.8, "y", mats.glueMat.clone());
    beadR.position.set(apronLongL / 2 + 0.002, apronY, sz * legZ);
    rootGroup.add(beadL, beadR);
    glue.push({ mesh: beadL, stage: 1 }, { mesh: beadR, stage: 1 });

    if (isCraft) {
      for (const sx of [-1, 1] as const) {
        for (const dy of [-0.018, 0.018]) {
          const dw = makeWoodDowel(0.04, "x", mats.woodBackMat);
          dw.position.set(sx * (apronLongL / 2), apronY + dy, sz * legZ);
          rootGroup.add(dw);
          fasteners.push({ mesh: dw, restPos: dw.position.clone(), driveOffset: new THREE.Vector3(sx * 0.06, 0, 0), stage: 2, phase: 2 });
        }
      }
    }
  }

  // Stage 3: Lower shelf
  const shelf = makeBoard(Math.max(0.3, W - 2 * overhang - 0.03), 0.018, Math.max(0.2, D - 2 * overhang - 0.04), mats.woodMainMat, mats.edgeMat);
  shelf.position.set(0, lowRailY + 0.02 + 0.009, 0);
  addPart(parts, shelf, rootGroup, new THREE.Vector3(0, 0.18, 0), new THREE.Vector3(0, 0.12, 0), 3, [1, 2], 3);

  // Stage 4: Thick 25mm beveled tabletop + stepped steel Z-Clips
  const tabletop = makeBoard(W, tTop, D, mats.woodMainMat, mats.edgeMat);
  tabletop.position.set(0, H - tTop / 2, 0);
  addPart(parts, tabletop, rootGroup, new THREE.Vector3(0, 0.24, 0), new THREE.Vector3(0, 0.16, 0), 4, [1, 2, 3], 4);

  for (const cx of [-apronLongL * 0.34, 0, apronLongL * 0.34]) {
    for (const sz of [-1, 1] as const) {
      const zc = makeZClip(mats.steelLightMat);
      zc.rotation.y = sz > 0 ? Math.PI : 0;
      zc.position.set(cx, legH - 0.011, sz * (legZ + legThick / 2 - apronInset - apronT));
      addPart(parts, zc, rootGroup, new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0, 0, 0), 4, [1, 2, 3], 4);
    }
  }

  addEdgeMeasure(measures, rootGroup, new THREE.Vector3(-W / 2, H + 0.015, D / 2), new THREE.Vector3(-W / 2 + overhang, H + 0.015, D / 2), new THREE.Vector3(0, 1, 0), "ชายยื่น 3 cm", 4, mats.measureLineMat);

  if (dims.loadDuty === "heavy") {
    const beam = makeBoard(apronLongL, 0.05, 0.03, mats.woodBackMat, mats.edgeMat);
    beam.position.set(0, legH - 0.025, 0);
    addPart(parts, beam, rootGroup, new THREE.Vector3(0, -0.1, 0.16), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);
    const hvC = createCalloutSprite("เสริมคานกลาง 3×5 cm + ฉากมุมขา 4 ตัว (Heavy)");
    hvC.position.set(0, H + 0.09, 0);
    rootGroup.add(hvC);
    callouts.push({ sprite: hvC, minStage: 5, maxStage: 5 });
  }

  return { parts, fasteners, glue, callouts, measures };
}
