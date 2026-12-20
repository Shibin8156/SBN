import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Sun, Sunset, Moon } from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import { getDayStats, getSortedCatheterisations, nowInKolkata } from '../lib/calculations';
import { computeFinanceSummary, formatMoney } from '../lib/finance';

type CameraPreset = 'overview' | 'lifecare' | 'finance' | 'family';
type LightingMood = 'studio' | 'dawn' | 'midnight';

interface Sanctuary3DViewProps {
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
  onExit: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  overview: { pos: [0, 5.4, 11.2], target: [0, 1.35, 0], label: 'Overview' },
  lifecare: { pos: [-5.6, 3.0, 5.1], target: [-3.4, 1.3, 1.2], label: 'LifeCare' },
  finance: { pos: [5.5, 3.1, 5.2], target: [3.4, 1.25, 1.2], label: 'Finance' },
  family: { pos: [0.6, 3.4, -7.2], target: [0, 1.5, -3.5], label: 'Family' },
};

const MOOD_CONFIG: Record<
  LightingMood,
  {
    label: string;
    bg: string;
    fogColor: string;
    fogDensity: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    exposure: number;
    floorBase: string;
    floorLine: string;
  }
> = {
  studio: {
    label: 'Studio',
    bg: '#e8edf2',
    fogColor: '#e8edf2',
    fogDensity: 0.026,
    keyColor: 0xfff1dd,
    keyIntensity: 2.35,
    hemiSky: 0xcbe0f7,
    hemiGround: 0x6f7378,
    hemiIntensity: 1.05,
    rimColor: 0xaad4ff,
    exposure: 1.04,
    floorBase: '#e4e8ed',
    floorLine: '#cfd6df',
  },
  dawn: {
    label: 'Dawn',
    bg: '#f2e4da',
    fogColor: '#f2e4da',
    fogDensity: 0.03,
    keyColor: 0xffd2a8,
    keyIntensity: 2.6,
    hemiSky: 0xfadcc8,
    hemiGround: 0x6c5851,
    hemiIntensity: 0.95,
    rimColor: 0xffb899,
    exposure: 1.02,
    floorBase: '#eadcd2',
    floorLine: '#d6c0b2',
  },
  midnight: {
    label: 'Midnight',
    bg: '#0f1724',
    fogColor: '#0f1724',
    fogDensity: 0.036,
    keyColor: 0xcfdfff,
    keyIntensity: 1.95,
    hemiSky: 0x3b5c8a,
    hemiGround: 0x161b26,
    hemiIntensity: 0.8,
    rimColor: 0x38bdf8,
    exposure: 1.15,
    floorBase: '#162030',
    floorLine: '#233248',
  },
};

function createFloorTexture(baseHex: string, lineHex: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle tonal grain
    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const a = Math.random() * 0.035;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle architectural stone tile seams
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    for (let step = 0; step <= size; step += 128) {
      ctx.beginPath();
      ctx.moveTo(step, 0);
      ctx.lineTo(step, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, step);
      ctx.lineTo(size, step);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#555555';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const shade = 65 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function Sanctuary3DView({ lifecare, lifehub, onExit }: Sanctuary3DViewProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [mood, setMood] = useState<LightingMood>('studio');
  const [exploded, setExploded] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Derive live LifeOS metrics for sculpture proportions & HUD readout
  const metrics = useMemo(() => {
    const now = nowInKolkata();
    const today = now.date;
    const caths = getSortedCatheterisations(lifecare);
    const todayStats = getDayStats(lifecare, today, caths);
    const waterGoal = Math.max(500, lifecare.settings.waterGoal || 2000);
    const hydrationRatio = Math.max(0.08, Math.min(1, todayStats.drinks.totalMl / waterGoal));
    const routineGoal = Math.max(1, lifecare.settings.routine.length || 5);
    const routineRatio = Math.max(0.1, Math.min(1, todayStats.count / routineGoal));

    const fin = computeFinanceSummary(lifehub.finance, today.slice(0, 7));
    const maxFin = Math.max(1, fin.monthlyIncome, fin.monthlyExpense, Math.abs(fin.netCashflow));
    const incomeRatio = Math.max(0.12, fin.monthlyIncome / maxFin);
    const expenseRatio = Math.max(0.12, fin.monthlyExpense / maxFin);
    const netRatio = Math.max(0.12, Math.max(0, fin.netCashflow) / maxFin);

    const totalHabits = Math.max(1, lifehub.planner.habits.length);
    const doneHabits = lifehub.planner.habits.filter((h) => h.completedDates.includes(today)).length;
    const habitRatio = Math.max(0.18, doneHabits / totalHabits);
    const memberCount = Math.max(1, lifehub.family.members.length);

    return {
      todayDrinksMl: todayStats.drinks.totalMl,
      waterGoal,
      hydrationRatio,
      cathCount: todayStats.count,
      routineGoal,
      routineRatio,
      monthlyIncome: fin.monthlyIncome,
      monthlyExpense: fin.monthlyExpense,
      netCashflow: fin.netCashflow,
      currency: lifehub.finance.currency,
      incomeRatio,
      expenseRatio,
      netRatio,
      doneHabits,
      totalHabits: lifehub.planner.habits.length,
      habitRatio,
      memberCount,
    };
  }, [lifecare, lifehub]);

  // Refs synced to animation loop without rebuilding WebGL scene on state changes
  const presetRef = useRef<CameraPreset>(preset);
  const transitionActiveRef = useRef(false);
  const moodRef = useRef<LightingMood>(mood);
  const explodedRef = useRef(exploded);
  const pausedRef = useRef(paused);
  const applyMoodRef = useRef<((m: LightingMood) => void) | null>(null);
  const metricsRef = useRef(metrics);

  useEffect(() => {
    presetRef.current = preset;
    transitionActiveRef.current = true;
  }, [preset]);

  useEffect(() => {
    moodRef.current = mood;
    applyMoodRef.current?.(mood);
  }, [mood]);

  useEffect(() => {
    explodedRef.current = exploded;
  }, [exploded]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  // Keyboard shortcut 'H' to toggle collapsible control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const testCanvas = document.createElement('canvas');
      const testGl =
        (testCanvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
        (testCanvas.getContext('webgl') as WebGLRenderingContext | null);
      if (!testGl) {
        setWebglError('WebGL is not available in this browser.');
        return;
      }
      const isSoftwareGlProbe = detectSoftwareGl(testGl);
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGlProbe,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('Unable to initialize the 3D scene renderer.');
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareGl(gl);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = MOOD_CONFIG[moodRef.current].exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialMood = MOOD_CONFIG[moodRef.current];
    scene.background = new THREE.Color(initialMood.bg);
    scene.fog = new THREE.FogExp2(initialMood.fogColor, initialMood.fogDensity);

    // Environment reflections on EVERY device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 19;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    const onControlStart = () => {
      transitionActiveRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // Lights
    const hemiLight = new THREE.HemisphereLight(
      initialMood.hemiSky,
      initialMood.hemiGround,
      initialMood.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialMood.keyColor, initialMood.keyIntensity);
    keyLight.position.set(7, 11, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialMood.rimColor, 0.7);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    let areaStrip: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      areaStrip = new THREE.RectAreaLight(0xffffff, 2.2, 6, 1.4);
      areaStrip.position.set(0, 6.5, -5);
      areaStrip.lookAt(0, 1.2, 0);
      scene.add(areaStrip);
    }

    // Textures
    let floorTex = trackTex(createFloorTexture(initialMood.floorBase, initialMood.floorLine));
    floorTex.anisotropy = maxAniso;
    const shadowTex = trackTex(createContactShadowTexture());
    const roughTex = trackTex(createBrushedRoughnessTexture());
    roughTex.anisotropy = maxAniso;

    // Grounded sanctuary floor
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    const floor = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(28, 64)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle concentric brass inlay ring on floor
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9a86a,
        metalness: 0.88,
        roughness: 0.28,
        roughnessMap: roughTex,
      })
    );
    const floorInlay = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.65, 4.76, 72)), brassMat);
    floorInlay.rotation.x = -Math.PI / 2;
    floorInlay.position.y = 0.008;
    scene.add(floorInlay);

    const floorInlayOuter = new THREE.Mesh(trackGeo(new THREE.RingGeometry(5.6, 5.65, 72)), brassMat);
    floorInlayOuter.rotation.x = -Math.PI / 2;
    floorInlayOuter.position.y = 0.007;
    scene.add(floorInlayOuter);

    // Helper for soft contact shadows beneath sculptures
    const addContactShadow = (parent: THREE.Group, radius: number) => {
      const m = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(radius * 2, radius * 2)),
        trackMat(
          new THREE.MeshBasicMaterial({
            map: shadowTex,
            transparent: true,
            depthWrite: false,
          })
        )
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.012;
      parent.add(m);
    };

    // Shared materials
    const stoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9dde2,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const slateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.56,
        metalness: 0.25,
      })
    );
    const titaniumMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b5,
        metalness: 0.82,
        roughness: 0.3,
        roughnessMap: roughTex,
      })
    );
    const tealMetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        metalness: 0.6,
        roughness: 0.3,
      })
    );
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6f6fa,
        metalness: 0,
        roughness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.42 : 1,
        ior: 1.48,
        thickness: 0.65,
      })
    );
    const coreCrystalMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        metalness: 0.05,
        roughness: 0.06,
        transmission: isSoftwareGl ? 0 : 0.9,
        transparent: true,
        opacity: isSoftwareGl ? 0.68 : 1,
        ior: 1.72,
        thickness: 1.1,
        emissive: 0x0369a1,
        emissiveIntensity: 0.28,
      })
    );

    const clickableGroups: Array<{ group: THREE.Object3D; preset: CameraPreset }> = [];

    // ---------------------------------------------------------
    // 1. Centerpiece Wellness Orrery / Astrolabe ('overview')
    // ---------------------------------------------------------
    const orreryGroup = new THREE.Group();
    addContactShadow(orreryGroup, 2.35);

    const daisPoints = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.9, 0),
      new THREE.Vector2(1.9, 0.14),
      new THREE.Vector2(1.62, 0.26),
      new THREE.Vector2(1.42, 0.28),
      new THREE.Vector2(1.38, 0.42),
      new THREE.Vector2(0, 0.42),
    ];
    const dais = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(daisPoints, 48)), stoneMat);
    dais.castShadow = true;
    dais.receiveShadow = true;
    orreryGroup.add(dais);

    const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.06, 0.12, 48)), brassMat);
    collar.position.y = 0.48;
    collar.castShadow = true;
    orreryGroup.add(collar);

    const pillarStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 0.62, 32)), slateMat);
    pillarStem.position.y = 0.8;
    pillarStem.castShadow = true;
    orreryGroup.add(pillarStem);

    // Compass tick marks on dais via InstancedMesh
    const tickCount = 48;
    const tickGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.02, 0.12));
    const ticks = new THREE.InstancedMesh(tickGeo, brassMat, tickCount);
    const _dummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 4 === 0;
      _dummy.position.set(Math.sin(a) * 1.54, 0.28, Math.cos(a) * 1.54);
      _dummy.rotation.set(0, a, 0);
      _dummy.scale.set(major ? 1.5 : 0.8, 1, major ? 1.45 : 0.8);
      _dummy.updateMatrix();
      ticks.setMatrixAt(i, _dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    orreryGroup.add(ticks);

    // Elevated gimbal assembly (separates on explode slider)
    const orreryHead = new THREE.Group();
    orreryHead.position.y = 1.9;
    orreryGroup.add(orreryHead);

    const outerArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.12, -0.78, 0),
      new THREE.Vector3(-1.26, 0.15, 0),
      new THREE.Vector3(0, 1.32, 0),
      new THREE.Vector3(1.26, 0.15, 0),
      new THREE.Vector3(1.12, -0.78, 0),
    ]);
    const outerArch = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(outerArchCurve, 40, 0.045, 16, false)), titaniumMat);
    outerArch.castShadow = true;
    orreryHead.add(outerArch);

    const ringTeal = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.06, 0.036, 16, 64)), tealMetalMat);
    ringTeal.rotation.x = Math.PI * 0.34;
    ringTeal.castShadow = true;
    orreryHead.add(ringTeal);

    const ringBrass = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.84, 0.028, 16, 64)), brassMat);
    ringBrass.rotation.y = Math.PI * 0.25;
    ringBrass.castShadow = true;
    orreryHead.add(ringBrass);

    const ringSlate = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.64, 0.024, 16, 56)), titaniumMat);
    ringSlate.rotation.x = Math.PI * 0.62;
    ringSlate.castShadow = true;
    orreryHead.add(ringSlate);

    const coreCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 1)), coreCrystalMat);
    coreCrystal.castShadow = true;
    orreryHead.add(coreCrystal);

    scene.add(orreryGroup);
    clickableGroups.push({ group: orreryGroup, preset: 'overview' });

    // ---------------------------------------------------------
    // 2. LifeCare Hydration Vessel ('lifecare')
    // ---------------------------------------------------------
    const lifecareGroup = new THREE.Group();
    lifecareGroup.position.set(-3.4, 0, 1.2);
    addContactShadow(lifecareGroup, 1.45);

    const lcBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.02, 1.14, 0.22, 40)), stoneMat);
    lcBase.position.y = 0.11;
    lcBase.castShadow = true;
    lcBase.receiveShadow = true;
    lifecareGroup.add(lcBase);

    const lcTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.96, 0.028, 14, 52)), tealMetalMat);
    lcTrim.rotation.x = Math.PI / 2;
    lcTrim.position.y = 0.22;
    lifecareGroup.add(lcTrim);

    // Lathe glass carafe silhouette
    const carafeProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.68, 0),
      new THREE.Vector2(0.74, 0.18),
      new THREE.Vector2(0.72, 1.48),
      new THREE.Vector2(0.46, 1.88),
      new THREE.Vector2(0.42, 2.15),
      new THREE.Vector2(0.49, 2.2),
    ];
    const carafe = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(carafeProfile, 40)), glassMat);
    carafe.position.y = 0.24;
    carafe.castShadow = !isSoftwareGl;
    lifecareGroup.add(carafe);

    const fluidMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        roughness: 0.14,
        metalness: 0.05,
        transparent: true,
        opacity: 0.78,
        emissive: 0x0284c7,
        emissiveIntensity: 0.18,
      })
    );
    const fluidMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.61, 1.38, 32)), fluidMat);
    fluidMesh.position.y = 0.94;
    lifecareGroup.add(fluidMesh);

    const meniscusRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.61, 0.018, 12, 48)), brassMat);
    meniscusRing.rotation.x = Math.PI / 2;
    meniscusRing.position.y = 1.62;
    lifecareGroup.add(meniscusRing);

    const carafeCapGroup = new THREE.Group();
    carafeCapGroup.position.y = 2.46;
    const capBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.43, 0.22, 32)), tealMetalMat);
    capBody.castShadow = true;
    const capKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 24, 16)), brassMat);
    capKnob.position.y = 0.16;
    carafeCapGroup.add(capBody, capKnob);
    lifecareGroup.add(carafeCapGroup);

    scene.add(lifecareGroup);
    clickableGroups.push({ group: lifecareGroup, preset: 'lifecare' });

    // ---------------------------------------------------------
    // 3. Finance Vault Columns ('finance')
    // ---------------------------------------------------------
    const financeGroup = new THREE.Group();
    financeGroup.position.set(3.4, 0, 1.2);
    addContactShadow(financeGroup, 1.5);

    const finPedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.24, 1.3)), slateMat);
    finPedestal.position.y = 0.12;
    finPedestal.castShadow = true;
    finPedestal.receiveShadow = true;
    financeGroup.add(finPedestal);

    const finLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.06, 1.1)), brassMat);
    finLip.position.y = 0.27;
    financeGroup.add(finLip);

    const incomeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.45, roughness: 0.28 }));
    const expenseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.32 }));
    const netMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.65, roughness: 0.24 }));

    const barGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 1, 24));
    const capGeo = trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 24));

    const incomeBar = new THREE.Mesh(barGeo, incomeMat);
    incomeBar.position.set(-0.62, 0.8, 0);
    incomeBar.castShadow = true;
    const incomeCap = new THREE.Mesh(capGeo, brassMat);
    financeGroup.add(incomeBar, incomeCap);

    const expenseBar = new THREE.Mesh(barGeo, expenseMat);
    expenseBar.position.set(0, 0.8, 0);
    expenseBar.castShadow = true;
    const expenseCap = new THREE.Mesh(capGeo, brassMat);
    financeGroup.add(expenseBar, expenseCap);

    const netBar = new THREE.Mesh(barGeo, netMat);
    netBar.position.set(0.62, 0.8, 0);
    netBar.castShadow = true;
    const netCap = new THREE.Mesh(capGeo, brassMat);
    financeGroup.add(netBar, netCap);

    const finHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.018, 12, 64)), titaniumMat);
    finHalo.rotation.x = Math.PI / 2;
    finHalo.position.y = 1.95;
    financeGroup.add(finHalo);

    scene.add(financeGroup);
    clickableGroups.push({ group: financeGroup, preset: 'finance' });

    // ---------------------------------------------------------
    // 4. Family & Habits Conservatory ('family')
    // ---------------------------------------------------------
    const familyGroup = new THREE.Group();
    familyGroup.position.set(0, 0, -3.5);
    addContactShadow(familyGroup, 1.45);

    const planterProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.76, 0),
      new THREE.Vector2(1.06, 0.62),
      new THREE.Vector2(1.12, 0.72),
      new THREE.Vector2(1.02, 0.76),
      new THREE.Vector2(0.88, 0.58),
      new THREE.Vector2(0, 0.58),
    ];
    const ceramicMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc27b63, roughness: 0.62, metalness: 0.04 }));
    const planter = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(planterProfile, 36)), ceramicMat);
    planter.castShadow = true;
    planter.receiveShadow = true;
    familyGroup.add(planter);

    const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f3128, roughness: 0.96, metalness: 0 }));
    const soil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.94, 0.9, 0.08, 28)), soilMat);
    soil.position.y = 0.6;
    familyGroup.add(soil);

    const barkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9, metalness: 0 }));
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.6, 0),
      new THREE.Vector3(0.08, 1.15, -0.05),
      new THREE.Vector3(-0.04, 1.65, 0.04),
      new THREE.Vector3(0.02, 2.05, 0),
    ]);
    const trunk = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(trunkCurve, 24, 0.095, 12, false)), barkMat);
    trunk.castShadow = true;
    familyGroup.add(trunk);

    const branch1 = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.04, 1.32, -0.02),
            new THREE.Vector3(-0.46, 1.65, 0.2),
            new THREE.Vector3(-0.72, 1.9, 0.28),
          ]),
          16,
          0.048,
          10,
          false
        )
      ),
      barkMat
    );
    const branch2 = new THREE.Mesh(
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.0, 1.48, 0.02),
            new THREE.Vector3(0.5, 1.78, -0.18),
            new THREE.Vector3(0.76, 1.98, -0.25),
          ]),
          16,
          0.045,
          10,
          false
        )
      ),
      barkMat
    );
    familyGroup.add(branch1, branch2);

    // Instanced botanical foliage with per-instance varied greens
    const foliageCount = 26;
    const leafGeo = trackGeo(new THREE.IcosahedronGeometry(0.24, 1));
    const leafMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0.02 }));
    const foliageMesh = new THREE.InstancedMesh(leafGeo, leafMat, foliageCount);
    foliageMesh.castShadow = true;
    const paletteGreens = [0x15803d, 0x16a34a, 0x059669, 0x10b981, 0x22c55e, 0x0d9488];
    const _col = new THREE.Color();
    for (let i = 0; i < foliageCount; i++) {
      const cluster = i % 3;
      const center =
        cluster === 0
          ? [0.02, 2.22, 0.0]
          : cluster === 1
          ? [-0.72, 1.96, 0.26]
          : [0.74, 2.02, -0.24];
      const ang = i * 2.39996;
      const rad = 0.14 + (i % 5) * 0.085;
      _dummy.position.set(
        center[0] + Math.cos(ang) * rad,
        center[1] + ((i % 4) - 1.5) * 0.11,
        center[2] + Math.sin(ang) * rad
      );
      const s = 0.72 + (i % 4) * 0.18;
      _dummy.scale.set(s, s * 0.88, s);
      _dummy.rotation.set(i * 0.4, i * 0.7, 0);
      _dummy.updateMatrix();
      foliageMesh.setMatrixAt(i, _dummy.matrix);
      _col.setHex(paletteGreens[i % paletteGreens.length]);
      foliageMesh.setColorAt(i, _col);
    }
    foliageMesh.instanceMatrix.needsUpdate = true;
    if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
    familyGroup.add(foliageMesh);

    scene.add(familyGroup);
    clickableGroups.push({ group: familyGroup, preset: 'family' });

    // ---------------------------------------------------------
    // 5. Ambient floating dust motes (InstancedMesh)
    // ---------------------------------------------------------
    const dustCount = 48;
    const dustGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
    const dustMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
      })
    );
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    const dustSeeds = Array.from({ length: dustCount }, (_, i) => ({
      x: Math.sin(i * 1.9) * 5.8,
      y: 0.8 + (i % 7) * 0.55,
      z: Math.cos(i * 1.3) * 5.4,
      speed: 0.25 + (i % 5) * 0.08,
      phase: i * 0.7,
    }));
    scene.add(dustMesh);

    // Mood switcher function
    applyMoodRef.current = (nextMood: LightingMood) => {
      const cfg = MOOD_CONFIG[nextMood];
      scene.background = new THREE.Color(cfg.bg);
      scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
      keyLight.color.setHex(cfg.keyColor);
      keyLight.intensity = cfg.keyIntensity;
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      rimLight.color.setHex(cfg.rimColor);
      renderer.toneMappingExposure = cfg.exposure;
      dustMat.opacity = nextMood === 'midnight' ? 0.65 : 0.32;
      dustMat.color.setHex(nextMood === 'midnight' ? 0xbae6fd : 0xffffff);

      const newTex = createFloorTexture(cfg.floorBase, cfg.floorLine);
      newTex.anisotropy = maxAniso;
      floorMat.map = newTex;
      floorMat.needsUpdate = true;
      const oldTex = floorTex;
      floorTex = newTex;
      oldTex.dispose();
    };

    // Raycast click to focus sculpture
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      for (const item of clickableGroups) {
        const hits = raycaster.intersectObject(item.group, true);
        if (hits.length > 0) {
          setPreset(item.preset);
          break;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Pre-allocated scratch helpers outside loop
    const _targetPos = new THREE.Vector3();
    const _targetLook = new THREE.Vector3();
    const _dustDummy = new THREE.Object3D();

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let simTime = 0;
    let lastNow = performance.now();

    const scheduleNext = (drawFn: () => void) => {
      if (disposed) return;
      if (isSoftwareGl && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          if (!sync || gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED) {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(drawFn, 80);
          } else {
            timerId = window.setTimeout(poll, 16);
          }
        };
        timerId = window.setTimeout(poll, 16);
      } else if (isSoftwareGl) {
        timerId = window.setTimeout(drawFn, 80);
      } else {
        rafId = window.requestAnimationFrame(drawFn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current) {
        simTime += dt;
      }

      const exp = explodedRef.current;
      const m = metricsRef.current;

      // Exploded view offsets & continuous gentle life
      orreryHead.position.y = THREE.MathUtils.damp(orreryHead.position.y, 1.9 + exp * 0.85, 6, dt);
      ringTeal.rotation.z = simTime * (0.35 + m.routineRatio * 0.35);
      ringBrass.rotation.x = simTime * 0.28 + exp * 0.5;
      ringSlate.rotation.y = -simTime * 0.42;
      coreCrystal.rotation.y = simTime * 0.55;
      coreCrystal.position.y = Math.sin(simTime * 1.4) * 0.045;

      // Hydration carafe live scale & exploded cap
      const targetFluidH = 1.38 * m.hydrationRatio;
      fluidMesh.scale.y = THREE.MathUtils.damp(fluidMesh.scale.y, m.hydrationRatio, 5, dt);
      fluidMesh.position.y = 0.25 + targetFluidH * 0.5;
      meniscusRing.position.y = 0.25 + targetFluidH;
      carafeCapGroup.position.y = THREE.MathUtils.damp(carafeCapGroup.position.y, 2.46 + exp * 0.95, 6, dt);
      carafe.position.y = THREE.MathUtils.damp(carafe.position.y, 0.24 + exp * 0.28, 6, dt);

      // Finance columns live scale & exploded halo
      const maxH = 1.65;
      const incH = maxH * m.incomeRatio;
      const expH = maxH * m.expenseRatio;
      const netH = maxH * m.netRatio;

      incomeBar.scale.y = THREE.MathUtils.damp(incomeBar.scale.y, incH, 5, dt);
      incomeBar.position.y = 0.3 + incH * 0.5;
      incomeCap.position.set(-0.62, 0.3 + incH + 0.03 + exp * 0.4, 0);

      expenseBar.scale.y = THREE.MathUtils.damp(expenseBar.scale.y, expH, 5, dt);
      expenseBar.position.y = 0.3 + expH * 0.5;
      expenseCap.position.set(0, 0.3 + expH + 0.03 + exp * 0.55, 0);

      netBar.scale.y = THREE.MathUtils.damp(netBar.scale.y, netH, 5, dt);
      netBar.position.y = 0.3 + netH * 0.5;
      netCap.position.set(0.62, 0.3 + netH + 0.03 + exp * 0.7, 0);

      finHalo.position.y = THREE.MathUtils.damp(finHalo.position.y, 1.98 + exp * 0.85, 6, dt);
      finHalo.rotation.z = simTime * 0.18;

      // Family foliage gentle sway & subtle habit growth
      foliageMesh.position.y = THREE.MathUtils.damp(foliageMesh.position.y, exp * 0.55, 5, dt);
      const canopyScale = 0.82 + m.habitRatio * 0.28;
      foliageMesh.scale.setScalar(canopyScale);
      familyGroup.rotation.y = Math.sin(simTime * 0.3) * 0.04;

      // Floating dust motes
      for (let i = 0; i < dustCount; i++) {
        const d = dustSeeds[i];
        _dustDummy.position.set(
          d.x + Math.sin(simTime * d.speed + d.phase) * 0.25,
          d.y + Math.cos(simTime * d.speed * 0.8 + d.phase) * 0.22,
          d.z + Math.sin(simTime * d.speed * 0.6 + d.phase) * 0.25
        );
        _dustDummy.rotation.set(simTime * 0.3 + i, simTime * 0.2, 0);
        _dustDummy.updateMatrix();
        dustMesh.setMatrixAt(i, _dustDummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;

      // Smooth camera transition toward selected preset
      if (transitionActiveRef.current) {
        const p = CAMERA_PRESETS[presetRef.current];
        _targetPos.set(...p.pos);
        _targetLook.set(...p.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 4.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5, dt);
        if (
          camera.position.distanceTo(_targetPos) < 0.03 &&
          controls.target.distanceTo(_targetLook) < 0.03
        ) {
          transitionActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      envTarget.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      applyMoodRef.current = null;
    };
  }, []);

  const isDarkMood = mood === 'midnight';
  const hudBg = isDarkMood ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.9)';
  const hudBorder = isDarkMood ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.12)';
  const hudText = isDarkMood ? '#f1f5f9' : '#0f172a';
  const hudMuted = isDarkMood ? '#94a3b8' : '#475569';

  const activeCaption =
    preset === 'lifecare'
      ? `Hydration ${metrics.todayDrinksMl} / ${metrics.waterGoal} ml · ${metrics.cathCount} caths today`
      : preset === 'finance'
      ? `Income ${formatMoney(metrics.monthlyIncome, metrics.currency)} · Net ${formatMoney(metrics.netCashflow, metrics.currency)}`
      : preset === 'family'
      ? `${metrics.doneHabits}/${metrics.totalHabits} habits done · ${metrics.memberCount} family ${metrics.memberCount === 1 ? 'member' : 'members'}`
      : 'Click any sculpture or drag to orbit · Press H to toggle controls';

  return (
    <div className="relative w-full h-[calc(100dvh-3rem)] md:h-[calc(100vh-4rem)] min-h-[460px] overflow-hidden select-none">
      {/* Dedicated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div
          className="absolute inset-0 flex items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
        >
          <div className="max-w-sm rounded-2xl border p-6 space-y-2" style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}>
            <h2 className="font-display text-lg font-bold">3D View Unavailable</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>{webglError}</p>
            <button
              type="button"
              onClick={onExit}
              className="mt-2 min-h-[40px] px-4 rounded-xl text-xs font-semibold accent-btn"
            >
              Back to Overview
            </button>
          </div>
        </div>
      )}

      {/* Minimal top-left title badge */}
      <div
        className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 rounded-xl border px-3 py-2 sm:px-3.5 sm:py-2.5 max-w-[calc(100vw-7.5rem)] sm:max-w-[300px]"
        style={{ backgroundColor: hudBg, borderColor: hudBorder, color: hudText }}
      >
        <div className="font-display text-xs sm:text-sm font-bold leading-tight truncate">LifeOS 3D Sanctuary</div>
        <div className="text-[10px] sm:text-[11px] mt-0.5 tabular-nums line-clamp-2" style={{ color: hudMuted }}>
          {activeCaption}
        </div>
      </div>

      {/* Top-right compact exit control */}
      <button
        type="button"
        onClick={onExit}
        className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 min-h-[40px] px-3 sm:px-3.5 rounded-xl border text-xs font-semibold transition-colors active:scale-95"
        style={{ backgroundColor: hudBg, borderColor: hudBorder, color: hudText }}
      >
        Exit 3D
      </button>

      {/* Unified Collapsible Bottom Control Dock (no backdrop-filter over WebGL) */}
      <div
        className="fixed md:absolute bottom-[70px] md:bottom-5 z-20 flex flex-col items-center gap-1.5 sm:gap-2 w-[calc(100%-1.5rem)] sm:w-auto max-w-[calc(100%-1.5rem)]"
        style={{ left: '50%', transform: 'translateX(-50%)' }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          aria-expanded={dockOpen}
          className="min-h-[36px] px-3.5 rounded-full border text-[11px] font-semibold flex items-center gap-1.5 shadow-sm active:scale-95"
          style={{ backgroundColor: hudBg, borderColor: hudBorder, color: hudText }}
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
          <span className="hidden sm:inline opacity-60 font-mono-num ml-0.5">(H)</span>
        </button>

        {dockOpen && (
          <div
            className="w-full sm:w-auto rounded-2xl border p-2 sm:p-2.5 shadow-lg flex flex-wrap items-center justify-center gap-1.5 sm:gap-3"
            style={{ backgroundColor: hudBg, borderColor: hudBorder, color: hudText }}
          >
            {/* Camera presets */}
            <div className="no-scrollbar flex items-center gap-1 overflow-x-auto max-w-full">
              {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
                const active = preset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreset(key)}
                    className="min-h-[36px] sm:h-8 px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-fg)' : hudMuted,
                    }}
                  >
                    {CAMERA_PRESETS[key].label}
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block w-px h-5" style={{ backgroundColor: hudBorder }} />

            {/* Exploded View slider */}
            <label className="min-h-[36px] flex items-center gap-2 text-[11px] font-medium whitespace-nowrap px-1" style={{ color: hudMuted }}>
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={exploded}
                onChange={(e) => setExploded(Number(e.target.value))}
                aria-label="Exploded view"
                className="w-20 sm:w-20 accent-[var(--accent)] cursor-pointer"
              />
            </label>

            <div className="hidden sm:block w-px h-5" style={{ backgroundColor: hudBorder }} />

            {/* Lighting Moods */}
            <div className="flex items-center gap-1">
              {([
                { id: 'studio' as LightingMood, Icon: Sun, title: 'Studio lighting' },
                { id: 'dawn' as LightingMood, Icon: Sunset, title: 'Dawn lighting' },
                { id: 'midnight' as LightingMood, Icon: Moon, title: 'Midnight lighting' },
              ]).map(({ id, Icon, title }) => {
                const active = mood === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={title}
                    aria-label={title}
                    onClick={() => setMood(id)}
                    className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-fg)' : hudMuted,
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block w-px h-5" style={{ backgroundColor: hudBorder }} />

            {/* Pause & Reset */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume motion' : 'Pause motion'}
                title={paused ? 'Resume motion' : 'Pause motion'}
                className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center"
                style={{ color: hudText }}
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreset('overview');
                  setExploded(0);
                  transitionActiveRef.current = true;
                }}
                aria-label="Reset camera"
                title="Reset camera"
                className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center"
                style={{ color: hudText }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
