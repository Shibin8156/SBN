import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Moon, Sun, Sunrise, X } from 'lucide-react';
import type { CalmLifeState } from '../../lib/calmLifeTypes';

interface Props {
  calm: CalmLifeState;
  onClose: () => void;
}

type MoodMode = 'day' | 'golden' | 'night';
type CameraPresetKey = 'overview' | 'windmill' | 'lighthouse' | 'cottage' | 'garden';

const CAMERA_PRESETS: Record<CameraPresetKey, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  overview: { pos: [0, 14, 29], target: [0, 1.8, -1], label: 'Overview' },
  windmill: { pos: [14, 8, 12], target: [8.5, 4.2, -3.5], label: 'Windmill' },
  lighthouse: { pos: [-16, 9, 12], target: [-10, 4.8, -4.5], label: 'Lighthouse' },
  cottage: { pos: [3.5, 5.2, 11.5], target: [-1.5, 1.8, 2.2], label: 'Cottage' },
  garden: { pos: [4.2, 4.0, 14.2], target: [3.5, 1.1, 6.2], label: 'Garden' },
};

// Reusable module-scope math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();

function terrainHeightAt(x: number, z: number): number {
  const basinDist = Math.hypot(x - 1.5, z - 6.5);
  const pondDip = basinDist < 4.8 ? -Math.max(0, Math.cos((basinDist / 4.8) * (Math.PI / 2))) * 1.15 : 0;
  const eastHill = Math.exp(-((x - 8.5) ** 2 + (z + 3.5) ** 2) / 36) * 3.4;
  const westCliff = Math.exp(-((x + 10) ** 2 + (z + 4.5) ** 2) / 34) * 3.8;
  const northRidge = Math.exp(-((x + 0.5) ** 2 + (z + 11.5) ** 2) / 60) * 5.2;
  const undulation = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.35;
  return eastHill + westCliff + northRidge + undulation + pondDip;
}

function makeGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5eb66b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? 'rgba(134, 224, 128, 0.36)' : 'rgba(42, 134, 72, 0.32)';
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeStoneBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(40,40,40,0.45)';
    ctx.fillRect(0, y, 128, 2);
    const offset = (y / 16) % 2 === 0 ? 0 : 16;
    for (let x = offset; x < 128; x += 32) {
      ctx.fillStyle = `rgba(${100 + Math.floor(Math.random() * 80)},${100 + Math.floor(Math.random() * 80)},${100 + Math.floor(Math.random() * 80)},0.35)`;
      ctx.fillRect(x + 2, y + 2, 28, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.44)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadow(radius: number, tex: THREE.CanvasTexture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.04;
  return m;
}

// Composite Windmill (9 parts)
function buildWindmill(stoneBump: THREE.CanvasTexture, shadowTex: THREE.CanvasTexture) {
  const group = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    metalness: 0.02,
    bumpMap: stoneBump,
    bumpScale: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72, metalness: 0.06 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.82 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, metalness: 0.05 }));
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.32, 4.4, 8), plasterMat);
  tower.position.y = 2.75;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  const balcony = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 8, 16), trimMat);
  balcony.rotation.x = Math.PI / 2;
  balcony.position.y = 1.95;
  group.add(balcony);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.35, 8), roofMat);
  roof.position.y = 5.55;
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.05, 0.18), trimMat);
  door.position.set(0, 0.92, 1.24);
  group.add(door);

  // Rotor hub & 4 beveled sails
  const rotor = new THREE.Group();
  rotor.position.set(0, 4.35, 1.06);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12), ironMat);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 }));
  cap.position.z = 0.2;
  rotor.add(cap);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.8, 0.08), trimMat);
    spar.position.y = 1.4;
    spar.castShadow = true;
    arm.add(spar);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.06, 0.55);
    bladeShape.lineTo(0.68, 0.62);
    bladeShape.lineTo(0.56, 2.68);
    bladeShape.lineTo(0.06, 2.62);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    const blade = new THREE.Mesh(bladeGeo, sailMat);
    blade.position.z = 0.02;
    blade.rotation.y = 0.14;
    blade.castShadow = true;
    arm.add(blade);
    rotor.add(arm);
  }
  group.add(rotor);
  group.add(createContactShadow(2.2, shadowTex));
  return { group, rotor };
}

// Composite Lighthouse (9 parts)
function buildLighthouse(shadowTex: THREE.CanvasTexture) {
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.02 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.58, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.86 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.55, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 }));
  base.position.y = 0.3;
  base.receiveShadow = true;
  group.add(base);

  const bands: Array<[number, number, number, number, THREE.Material]> = [
    [1.12, 1.24, 1.3, 1.25, whiteMat],
    [0.98, 1.12, 1.25, 2.52, redMat],
    [0.84, 0.98, 1.25, 3.77, whiteMat],
    [0.72, 0.84, 1.15, 4.97, redMat],
  ];
  bands.forEach(([rt, rb, h, y, mat]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), mat);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.82, 0.24, 16), ironMat);
  gallery.position.y = 5.66;
  group.add(gallery);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.88, 14), glassMat);
  lantern.position.y = 6.2;
  group.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.95, 14), redMat);
  cap.position.y = 7.1;
  cap.castShadow = true;
  group.add(cap);

  // Rotating volumetric-style beam
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, 6.22, 0);
  const beamGeo = new THREE.ConeGeometry(2.1, 10.5, 18, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(5.25, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  beamPivot.add(new THREE.Mesh(beamGeo, beamMat));
  group.add(beamPivot);

  group.add(createContactShadow(2.0, shadowTex));
  return { group, beamPivot, beamMat, lanternMat: glassMat };
}

// Composite Cottage (7 parts)
function buildCottage(shadowTex: THREE.CanvasTexture) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 2.2), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, metalness: 0.05 }));
  base.position.y = 0.175;
  base.receiveShadow = true;
  group.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 1.95), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.86, metalness: 0.02 }));
  walls.position.y = 1.12;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.52, 0);
  roofShape.lineTo(0, 1.18);
  roofShape.lineTo(1.52, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  roofGeo.translate(0, 0, -1.15);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.56, metalness: 0.1 }));
  roof.position.y = 1.88;
  roof.castShadow = true;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.95, 0.36), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.05 }));
  chimney.position.set(0.75, 2.65, -0.4);
  chimney.castShadow = true;
  group.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.88, 0.12), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72, metalness: 0.05 }));
  door.position.set(0, 0.78, 1.0);
  group.add(door);

  const winMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xfbbf24, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.1 });
  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.1), winMat);
  winL.position.set(-0.72, 1.18, 0.98);
  const winR = winL.clone();
  winR.position.x = 0.72;
  group.add(winL, winR);

  group.add(createContactShadow(2.2, shadowTex));
  return { group, winMat };
}

export function CalmWorld3D({ calm, onClose }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [mood, setMood] = useState<MoodMode>('day');
  const [preset, setPreset] = useState<CameraPresetKey>('overview');
  const [dockOpen, setDockOpen] = useState(true);

  const moodRef = useRef<MoodMode>('day');
  const camGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; active: boolean }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
    active: false,
  });

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  const jumpToPreset = (key: CameraPresetKey) => {
    setPreset(key);
    const p = CAMERA_PRESETS[key];
    camGoalRef.current.pos.set(...p.pos);
    camGoalRef.current.target.set(...p.target);
    camGoalRef.current.active = true;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key.toLowerCase() === 'h') setDockOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // Detect software WebGL strictly for rendering cost/pacing (same content & layout!)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7cc4fa);
    scene.fog = new THREE.FogExp2(0x8ed1fc, 0.017);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
      0.2,
      160
    );
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 6;
    controls.maxDistance = 46;
    controls.addEventListener('start', () => {
      camGoalRef.current.active = false;
    });

    // Balanced 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xcce7ff, 0x3b7a4a, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1cc, 2.2);
    keyLight.position.set(16, 22, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 64;
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const grassTex = makeGrassTexture(maxAniso);
    const stoneBump = makeStoneBumpTexture();
    const shadowTex = makeContactShadowTexture();

    // Rolling continuous terrain extending out to the horizon fog
    const terrainGeo = new THREE.PlaneGeometry(96, 96, 72, 72);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, terrainHeightAt(vx, vz));
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.01,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Animated water pond (MeshPhysicalMaterial + onBeforeCompile ripples!)
    const waterUniforms = { uTime: { value: 0 } };
    const waterGeo = new THREE.CircleGeometry(4.6, 40);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.y += sin(position.x * 1.9 + uTime * 2.1) * 0.035 + cos(position.z * 2.1 + uTime * 1.6) * 0.03;`
        );
    };
    const pond = new THREE.Mesh(waterGeo, waterMat);
    pond.position.set(1.5, -0.34, 6.5);
    pond.receiveShadow = true;
    scene.add(pond);

    // Glowing Sun / Moon orb
    const sunOrbMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(2.8, 24, 20), sunOrbMat);
    sunOrb.position.set(18, 17, -28);
    scene.add(sunOrb);

    // Composite hero structures grounded on exact terrainHeightAt(x, z)
    const windmill = buildWindmill(stoneBump, shadowTex);
    windmill.group.position.set(8.5, terrainHeightAt(8.5, -3.5) - 0.15, -3.5);
    windmill.group.rotation.y = -0.38;
    scene.add(windmill.group);

    const lighthouse = buildLighthouse(shadowTex);
    lighthouse.group.position.set(-10, terrainHeightAt(-10, -4.5) - 0.2, -4.5);
    scene.add(lighthouse.group);

    const cottage = buildCottage(shadowTex);
    cottage.group.position.set(-1.8, terrainHeightAt(-1.8, 2.2) - 0.08, 2.2);
    cottage.group.rotation.y = 0.34;
    scene.add(cottage.group);

    // Mountain Goal Flags (reflecting user's actual goals!)
    const flagPivots: THREE.Mesh[] = [];
    const flagPositions: Array<[number, number]> = [
      [-3.2, -8.5],
      [-0.8, -10.8],
      [2.2, -9.2],
      [4.5, -7.2],
    ];
    calm.goals.slice(0, 4).forEach((g, idx) => {
      const [fx, fz] = flagPositions[idx];
      const fy = terrainHeightAt(fx, fz);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 2.6, 8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.6 })
      );
      pole.position.set(fx, fy + 1.2, fz);
      pole.castShadow = true;
      scene.add(pole);

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.56, 0.05),
        new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.62, metalness: 0.08 })
      );
      banner.position.set(fx + 0.58, fy + 2.15, fz);
      banner.castShadow = true;
      flagPivots.push(banner);
      scene.add(banner);
    });

    // Instanced pine trees (trunks + cones) for natural outdoor perimeter
    const treeCount = 46;
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.15, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, metalness: 0.02 });
    const leafGeo = new THREE.ConeGeometry(0.88, 2.25, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeCount);
    trunks.castShadow = !isSoftwareGl;
    leaves.castShadow = !isSoftwareGl;

    const treePalette = [0x15803d, 0x16a34a, 0x0f766e, 0x22c55e];
    let placed = 0;
    for (let i = 0; i < 120 && placed < treeCount; i++) {
      const ang = i * 2.39996;
      const rad = 11.5 + (i % 7) * 2.15;
      const tx = Math.cos(ang) * rad;
      const tz = Math.sin(ang) * rad - 2;
      if (Math.hypot(tx - 8.5, tz + 3.5) < 4 || Math.hypot(tx + 10, tz + 4.5) < 4) continue;
      if (Math.hypot(tx - 1.5, tz - 6.5) < 5.5 || Math.hypot(tx + 1.8, tz - 2.2) < 4) continue;
      const ty = terrainHeightAt(tx, tz);
      const sc = 0.85 + Math.random() * 0.45;
      _euler.set(0, Math.random() * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scaleVec.set(sc, sc, sc);
      _vec3.set(tx, ty + 0.55 * sc, tz);
      _mat4.compose(_vec3, _quat, _scaleVec);
      trunks.setMatrixAt(placed, _mat4);
      _vec3.set(tx, ty + 1.9 * sc, tz);
      _mat4.compose(_vec3, _quat, _scaleVec);
      leaves.setMatrixAt(placed, _mat4);
      _color.setHex(treePalette[placed % treePalette.length]);
      leaves.setColorAt(placed, _color);
      placed++;
    }
    trunks.count = placed;
    leaves.count = placed;
    trunks.computeBoundingSphere();
    leaves.computeBoundingSphere();
    scene.add(trunks, leaves);

    // Focus garden flowers (matching calm.gardenFlowers count!)
    const flowerCount = Math.min(28, Math.max(8, calm.gardenFlowers.length + 6));
    const flowerHeadGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const flowerHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.04 });
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.58, 6);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85, metalness: 0.0 });
    const flowerHeads = new THREE.InstancedMesh(flowerHeadGeo, flowerHeadMat, flowerCount);
    const flowerStems = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
    const fPalette = [0xec4899, 0x8b5cf6, 0xf59e0b, 0x3b82f6, 0xef4444, 0x14b8a6];
    for (let i = 0; i < flowerCount; i++) {
      const fx = 5.4 + (i % 6) * 0.62 - Math.sin(i) * 0.25;
      const fz = 3.2 + Math.floor(i / 6) * 0.72 + Math.cos(i) * 0.2;
      const fy = terrainHeightAt(fx, fz);
      const sc = 0.85 + Math.random() * 0.35;
      _quat.identity();
      _scaleVec.set(sc, sc, sc);
      _vec3.set(fx, fy + 0.28 * sc, fz);
      _mat4.compose(_vec3, _quat, _scaleVec);
      flowerStems.setMatrixAt(i, _mat4);
      _vec3.set(fx, fy + 0.62 * sc, fz);
      _mat4.compose(_vec3, _quat, _scaleVec);
      flowerHeads.setMatrixAt(i, _mat4);
      _color.setHex(fPalette[i % fPalette.length]);
      flowerHeads.setColorAt(i, _color);
    }
    flowerStems.computeBoundingSphere();
    flowerHeads.computeBoundingSphere();
    scene.add(flowerStems, flowerHeads);

    // Drifting multi-puff cloud groups
    const cloudGroups: THREE.Group[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 });
    const cloudSeeds: Array<[number, number, number, number]> = [
      [-10, 12.5, -14, 1.1],
      [4, 13.8, -16, 1.3],
      [16, 11.4, -12, 0.95],
      [-2, 11.2, -20, 1.2],
    ];
    cloudSeeds.forEach(([cx, cy, cz, sc]) => {
      const cg = new THREE.Group();
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 1.5],
        [-1.35, -0.22, 0.1, 1.05],
        [1.4, -0.18, -0.1, 1.15],
        [0.45, 0.55, 0.05, 0.95],
      ];
      puffs.forEach(([px, py, pz, pr]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(pr, 12, 10), cloudMat);
        m.position.set(px, py, pz);
        m.scale.y = 0.68;
        cg.add(m);
      });
      cg.position.set(cx, cy, cz);
      cg.scale.setScalar(sc);
      cg.userData.baseX = cx;
      cg.userData.speed = 0.25 + Math.random() * 0.25;
      cg.userData.phase = Math.random() * Math.PI * 2;
      cloudGroups.push(cg);
      scene.add(cg);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize listener
    const handleResize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = Math.max(1, mount.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Lighting mood targets
    const bgTarget = new THREE.Color();
    const fogTarget = new THREE.Color();
    const keyTarget = new THREE.Color();

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Animate hero mechanisms
      windmill.rotor.rotation.z -= dt * 0.9;
      lighthouse.beamPivot.rotation.y += dt * 0.72;
      waterUniforms.uTime.value = elapsed;

      flagPivots.forEach((b, i) => {
        b.rotation.y = Math.sin(elapsed * 2.8 + i) * 0.22;
      });
      cloudGroups.forEach((cg) => {
        cg.position.x = cg.userData.baseX + Math.sin(elapsed * 0.14 + cg.userData.phase) * 3.8;
      });

      // Mood interpolation
      const curMood = moodRef.current;
      if (curMood === 'day') {
        bgTarget.setHex(0x7cc4fa);
        fogTarget.setHex(0x8ed1fc);
        keyTarget.setHex(0xfff1cc);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 2.2, 4, dt);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.9, 4, dt);
        sunOrbMat.color.setHex(0xfde047);
        lighthouse.beamMat.opacity = THREE.MathUtils.damp(lighthouse.beamMat.opacity, 0.16, 4, dt);
        cottage.winMat.emissiveIntensity = THREE.MathUtils.damp(cottage.winMat.emissiveIntensity, 0.25, 4, dt);
      } else if (curMood === 'golden') {
        bgTarget.setHex(0xf7b277);
        fogTarget.setHex(0xfbc78d);
        keyTarget.setHex(0xffb454);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 2.6, 4, dt);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.65, 4, dt);
        sunOrbMat.color.setHex(0xfb923c);
        lighthouse.beamMat.opacity = THREE.MathUtils.damp(lighthouse.beamMat.opacity, 0.34, 4, dt);
        cottage.winMat.emissiveIntensity = THREE.MathUtils.damp(cottage.winMat.emissiveIntensity, 0.85, 4, dt);
      } else {
        bgTarget.setHex(0x0f172a);
        fogTarget.setHex(0x16213e);
        keyTarget.setHex(0x93c5fd);
        keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, 0.72, 4, dt);
        hemi.intensity = THREE.MathUtils.damp(hemi.intensity, 0.38, 4, dt);
        sunOrbMat.color.setHex(0xe2e8f0);
        lighthouse.beamMat.opacity = THREE.MathUtils.damp(lighthouse.beamMat.opacity, 0.56, 4, dt);
        cottage.winMat.emissiveIntensity = THREE.MathUtils.damp(cottage.winMat.emissiveIntensity, 1.55, 4, dt);
      }
      (scene.background as THREE.Color).lerp(bgTarget, 1 - Math.exp(-3.5 * dt));
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
      keyLight.color.lerp(keyTarget, 1 - Math.exp(-3.5 * dt));

      // Smooth damped camera presets
      if (camGoalRef.current.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalRef.current.pos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalRef.current.pos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalRef.current.pos.z, 4.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalRef.current.target.x, 4.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalRef.current.target.y, 4.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalRef.current.target.z, 4.5, dt);
        _targetVec.copy(camGoalRef.current.pos);
        if (camera.position.distanceTo(_targetVec) < 0.08) {
          camGoalRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      grassTex.dispose();
      stoneBump.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [calm.goals, calm.gardenFlowers.length]);

  return (
    <div className="fixed inset-0 z-50 bg-sky-300 overflow-hidden select-none">
      {/* Full-bleed WebGL Canvas Container */}
      <div ref={mountRef} className="w-screen h-screen" />

      {/* Minimal Top-Left Title Badge (solid rgba, NO backdrop-filter over WebGL) */}
      <div
        className="fixed top-4 left-4 z-10 px-4 py-2 rounded-2xl border border-white/25 text-slate-900 shadow-lg flex items-center gap-2.5"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.88)' }}
      >
        <Compass className="w-4 h-4 text-blue-600" />
        <div>
          <div className="font-serif-editorial text-sm font-semibold leading-tight">
            {calm.profileName}&apos;s Calm World 3D
          </div>
          <div className="text-[10px] text-slate-500">
            {calm.goals.length} goal flags · {calm.gardenFlowers.length} garden blooms · drag to orbit
          </div>
        </div>
      </div>

      {/* Minimal Top-Right Close Button */}
      <button
        type="button"
        onClick={onClose}
        className="fixed top-4 right-4 z-10 w-10 h-10 rounded-full text-slate-800 shadow-lg flex items-center justify-center cursor-pointer border border-white/30 hover:scale-105 transition-transform"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.90)' }}
        aria-label="Close 3D World"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Collapsible Unified Bottom Dock (<= 15% viewport height, NO backdrop-filter over WebGL) */}
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center transition-transform duration-300"
        style={{ maxWidth: 'min(860px, 94vw)' }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-slate-800 shadow-md flex items-center gap-1 cursor-pointer border border-white/30"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.90)' }}
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div
            className="rounded-2xl px-3.5 py-2.5 shadow-xl border border-white/30 flex flex-wrap items-center justify-center gap-2"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
          >
            <div className="flex items-center gap-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => jumpToPreset(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    preset === key ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>
            <div className="w-px h-5 bg-slate-300/80 hidden sm:block" />
            <div className="flex items-center gap-1">
              {([
                { k: 'day', label: 'Day', icon: Sun },
                { k: 'golden', label: 'Golden', icon: Sunrise },
                { k: 'night', label: 'Night', icon: Moon },
              ] as const).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.k}
                    type="button"
                    onClick={() => setMood(m.k)}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                      mood === m.k ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
