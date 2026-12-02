// Escena 3D de la portada (three.js). Este módulo SOLO se carga bajo demanda desde
// `main.ts` con `import()`, así three.js va en un trozo aparte y no frena la primera pintura.
//
// - Objeto: el Cristal de Velaria (cambiarlo = reescribir `buildHeroObject`).
// - Luz de estudio suave: entorno de "sala" (reflejos) + luz principal, de relleno y de contorno,
//   y una sombra de contacto falsa (sin mapas de sombra: más barato y más suave).
// - Animación: giro lento y leve flotación; la cámara avanza ("dolly") según el scroll.
// - `unmount()` libera geometrías, materiales, texturas, el entorno y el contexto WebGL.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface HeroHandle {
  /** Progreso del scroll dentro de la portada, de 0 (arriba) a 1 (final). */
  setProgress(p: number): void;
  /** Pausa/reanuda el bucle (p. ej. cuando la portada sale de la pantalla). */
  setActive(active: boolean): void;
  /** Se llama una vez, tras el primer fotograma dibujado. */
  onFirstFrame(cb: () => void): void;
  /** Detiene todo y libera la memoria de la GPU. */
  unmount(): void;
}

export interface HeroOptions {
  reducedMotion?: boolean;
}

// Recorrido de la cámara: de lejos y algo elevada → cerca y a la altura del cristal.
const CAM_FROM = new THREE.Vector3(0, 0.6, 10.6);
const CAM_TO = new THREE.Vector3(0, 0.5, 5.4);
const LOOK_FROM = new THREE.Vector3(0, -1.1, 0); // mira bajo el cristal: queda arriba, el texto debajo
const LOOK_TO = new THREE.Vector3(0, 0.1, 0);

export function mountHero(host: HTMLElement, opts: HeroOptions = {}): HeroHandle {
  const reducedMotion = opts.reducedMotion ?? false;

  // --- Renderizador --------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // tope de densidad de píxeles: 2
  renderer.setClearColor(0x000000, 0); // fondo transparente: el degradado lo pone el CSS
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.className = 'hero__canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.copy(CAM_FROM);

  // --- Luz de estudio suave ------------------------------------------------
  // Entorno generado (sin descargar HDR): da los reflejos suaves de "caja de luz".
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTexture = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.3;

  const key = new THREE.DirectionalLight(0xfff1dc, 2.4); // principal, cálida, arriba-derecha
  key.position.set(4, 6, 5);
  const fill = new THREE.DirectionalLight(0x9fc4ff, 0.7); // relleno frío desde la izquierda
  fill.position.set(-6, 2, 3);
  const rim = new THREE.DirectionalLight(0x7fe8ff, 3.2); // contorno por detrás: perfila las aristas
  rim.position.set(-2, 3, -6);
  const bounce = new THREE.HemisphereLight(0xcfe4ff, 0x1a1020, 0.35);
  scene.add(key, fill, rim, bounce);

  // --- Objeto principal ----------------------------------------------------
  const hero = buildHeroObject();
  scene.add(hero.root);

  // Sombra de contacto: un degradado radial en un plano (una textura, un dibujo).
  const shadowTex = makeRadialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.55;
  scene.add(shadow);

  // Halo detrás del cristal (aditivo, no recibe luz).
  const glowTex = makeRadialTexture('rgba(120,220,255,0.55)', 'rgba(120,220,255,0)');
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.scale.set(5.5, 5.5, 1);
  glow.position.set(0, 0.2, -1.2);
  scene.add(glow);

  // --- Tamaño --------------------------------------------------------------
  const resize = () => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // En vertical (móvil) se abre el ángulo para que el cristal quepa entero.
    camera.fov = camera.aspect < 0.8 ? 48 : 35;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // --- Bucle ---------------------------------------------------------------
  const timer = new THREE.Timer();
  timer.connect(document); // congela el delta con la pestaña oculta
  let targetProgress = 0;
  let progress = 0;
  let active = true;
  let firstFrameCb: (() => void) | null = null;
  let drewFirstFrame = false;
  const look = new THREE.Vector3();

  const frame = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    const t = timer.getElapsed();

    // Dolly amortiguado: sigue al scroll con suavidad y sin depender de los FPS.
    progress = reducedMotion ? targetProgress : THREE.MathUtils.damp(progress, targetProgress, 6, dt);
    const e = easeInOutCubic(progress);
    camera.position.lerpVectors(CAM_FROM, CAM_TO, e);
    look.lerpVectors(LOOK_FROM, LOOK_TO, e);
    camera.lookAt(look);

    if (!reducedMotion) {
      hero.root.rotation.y += dt * 0.22; // giro lento
      hero.root.position.y = Math.sin(t * 0.9) * 0.08; // flotación
      hero.satellites.rotation.y -= dt * 0.35;
      const s = 1 + Math.sin(t * 0.9) * 0.04;
      shadow.scale.set(1 / s, 1 / s, 1); // la sombra encoge cuando el cristal sube
      glow.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.15;
    }

    renderer.render(scene, camera);
    if (!drewFirstFrame) {
      drewFirstFrame = true;
      firstFrameCb?.();
    }
  };
  renderer.setAnimationLoop(frame);

  let disposed = false;
  return {
    setProgress(p) {
      targetProgress = THREE.MathUtils.clamp(p, 0, 1);
    },
    setActive(next) {
      if (disposed || next === active) return;
      active = next;
      renderer.setAnimationLoop(active ? frame : null);
    },
    onFirstFrame(cb) {
      if (drewFirstFrame) cb();
      else firstFrameCb = cb;
    },
    unmount() {
      if (disposed) return;
      disposed = true;
      renderer.setAnimationLoop(null);
      ro.disconnect();
      timer.dispose();
      disposeTree(scene); // geometrías, materiales y sus texturas
      envTexture.dispose();
      scene.environment = null;
      renderer.dispose();
      renderer.forceContextLoss(); // libera el contexto WebGL al descartar el lienzo
      renderer.domElement.remove();
    },
  };
}

// ---------------------------------------------------------------------------
// El objeto. Para usar otro (un modelo .glb, un logo…), basta con devolver otro `root`.
// ---------------------------------------------------------------------------
function buildHeroObject() {
  const root = new THREE.Group();

  // Cristal hexagonal de puntas afiladas, por revolución de un perfil (6 lados = facetas).
  const profile = [
    new THREE.Vector2(0, -1.55),
    new THREE.Vector2(0.5, -0.95),
    new THREE.Vector2(0.62, 0.55),
    new THREE.Vector2(0.42, 1.15),
    new THREE.Vector2(0, 1.75),
  ];
  const crystalGeo = new THREE.LatheGeometry(profile, 6);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c9be0,
    emissive: 0x06305e,
    emissiveIntensity: 0.6,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 0.35,
    flatShading: true, // caras planas: se lee como gema tallada
  });
  const crystal = new THREE.Mesh(crystalGeo, crystalMat);
  crystal.rotation.z = 0.08;
  root.add(crystal);

  // Cristales pequeños que orbitan (comparten geometría y material entre ellos).
  const satellites = new THREE.Group();
  const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc46b,
    emissive: 0x5a2a00,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    clearcoat: 1,
    flatShading: true,
  });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.position.set(Math.cos(a) * 1.35, Math.sin(a * 2) * 0.35 + 0.1, Math.sin(a) * 1.35);
    shard.scale.set(0.8, 1.6, 0.8);
    shard.rotation.set(a, a * 0.5, 0);
    satellites.add(shard);
  }
  root.add(satellites);

  return { root, satellites };
}

function makeRadialTexture(inner: string, outer: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Libera geometrías, materiales y texturas de todo el árbol (cada recurso una sola vez). */
function disposeTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const o = obj as THREE.Mesh | THREE.Sprite;
    if ('geometry' in o && o.geometry) geometries.add(o.geometry);
    if ('material' in o && o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    }
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    for (const value of Object.values(m)) {
      if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose();
    }
    m.dispose();
  }
  root.clear();
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
