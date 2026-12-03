/**
 * APERTURA CINEMATOGRÁFICA 3D de una Ofrenda (three.js + WebGL). Solo representa: las recompensas ya están calculadas y
 * guardadas antes de empezar (Sanctuary.openingOverlay). Misma interfaz que la versión 2D (stage.ts), que queda como
 * respaldo si el equipo no tiene WebGL.
 *
 * Línea de tiempo de las elementales (encargo del usuario, ≈ 4 s; Primordial ×1,25 y Celestial ×1,5, como hasta ahora):
 *  0,0–0,4  reposo: la Ofrenda sobre el altar, motas, brillo suave del cristal.
 *  0,4–1,0  activación: se encienden las runas del altar y el emblema; el núcleo y la luz del entorno suben.
 *  1,0–1,8  acumulación: levita con aceleración suave, gira, anillos de energía, partículas en órbita, haz al altar.
 *  1,8–2,5  máximo: anillos más rápidos, grietas de luz, las piezas empiezan a separarse, vibración muy leve.
 *  2,5–3,1  ruptura: las piezas reales salen despedidas con giro y gravedad, destello acotado, onda, partículas.
 *  3,1–4,0  revelación: la energía se disipa y las recompensas (DOM) aparecen delante del altar.
 * Cámara frontal estable: un acercamiento lento al acumular y una vuelta suave al revelar.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OfferingKind } from '../../../../economy/config';
import { THEMES, type OfferingTheme } from '../themes';
import type { KeyName } from '../stage';
import { applyCrackMaps, buildAltar, buildOffering, type AltarModel, type OfferingModel } from './models';
import { beamTexture, crackTexture, dotTexture, energyTexture, leafTexture, smokeTexture, starTexture } from './textures';

/** Momentos clave (s) de la apertura elemental en 3D. Primordial y Celestial se alargan con `pace`. */
export const KEY3D: Record<KeyName, number> = {
  activation: 0.4, runes: 0.5, energy: 0.7, element: 0.8, vortex: 1.0, accumulate: 1.0, stable: 1.4, elevate: 1.0,
  charge: 1.8, peak: 2.2, rupture: 1.9, fragment: 2.2, release: 2.5, dissipate: 2.8, form: 3.1, appear: 3.25,
  reveal: 3.45, values: 3.6, confirm: 3.8, end: 4.0,
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const seg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const easeOut = (k: number): number => 1 - (1 - k) ** 3;
const rand = (a: number, b: number): number => a + Math.random() * (b - a);

// ---------------- Partículas (THREE.Points con tamaño, color y transparencia por partícula) ----------------

interface Particle {
  p: THREE.Vector3;
  v: THREE.Vector3;
  g: number;
  drag: number;
  life: number;
  age: number;
  s0: number;
  s1: number;
  a0: number;
  color: THREE.Color;
  /** Órbita alrededor del eje vertical: radio, velocidad angular, ángulo, y altura que sube. */
  orbit?: { r: number; w: number; ang: number; vy: number; dr: number };
}

class ParticleSystem {
  readonly points: THREE.Points;
  private list: Particle[] = [];
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly alpha: Float32Array;

  constructor(private readonly max: number, map: THREE.Texture, additive: boolean, private readonly scale: number) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, scale: { value: scale } },
      vertexShader: `
        attribute float size; attribute float alpha; varying vec3 vColor; varying float vAlpha;
        uniform float scale;
        void main() {
          vColor = color; vAlpha = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
        void main() {
          vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha);
          if (gl_FragColor.a < 0.003) discard;
        }`,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }

  setScale(s: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms.scale.value = s * this.scale;
  }

  add(p: Partial<Omit<Particle, 'color'>> & { p: THREE.Vector3; life: number; s0: number; color: THREE.Color | string }): void {
    if (this.list.length >= this.max) return;
    this.list.push({ v: new THREE.Vector3(), g: 0, drag: 0, age: 0, s1: p.s0, a0: 1, ...p, color: p.color instanceof THREE.Color ? p.color : new THREE.Color(p.color) });
  }

  clear(): void {
    this.list = [];
  }

  update(dt: number): void {
    let n = 0;
    for (const q of this.list) {
      q.age += dt;
      if (q.age >= q.life) continue;
      if (q.orbit) {
        const o = q.orbit;
        o.ang += o.w * dt;
        o.r = Math.max(0, o.r + o.dr * dt);
        q.p.x = Math.cos(o.ang) * o.r;
        q.p.z = Math.sin(o.ang) * o.r;
        q.p.y += o.vy * dt;
      } else {
        const f = Math.exp(-q.drag * dt);
        q.v.multiplyScalar(f);
        q.v.y -= q.g * dt;
        q.p.addScaledVector(q.v, dt);
      }
      const k = q.age / q.life;
      const fade = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.5) / 0.5);
      this.pos.set([q.p.x, q.p.y, q.p.z], n * 3);
      this.col.set([q.color.r, q.color.g, q.color.b], n * 3);
      this.size[n] = q.s0 + (q.s1 - q.s0) * k;
      this.alpha[n] = q.a0 * fade;
      this.list[n++] = q;
    }
    this.list.length = n;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    for (const name of ['position', 'color', 'size', 'alpha']) (g.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------- Distorsión (Primordial y Celestial): onda que deforma la imagen alrededor del núcleo ----------------

const DistortShader = {
  uniforms: { tDiffuse: { value: null }, center: { value: new THREE.Vector2(0.5, 0.5) }, strength: { value: 0 }, radius: { value: 0.25 }, time: { value: 0 }, aspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 center; uniform float strength; uniform float radius; uniform float time; uniform float aspect;
    varying vec2 vUv;
    void main(){
      vec2 d = vUv - center; d.x *= aspect;
      float r = length(d);
      float w = smoothstep(radius, 0.0, r);
      float ripple = sin(r * 60.0 - time * 9.0) * 0.5 + 0.5;
      vec2 off = (r > 0.0 ? d / r : vec2(0.0)) * strength * w * ripple * 0.02;
      off.x /= aspect;
      gl_FragColor = texture2D(tDiffuse, vUv - off);
    }`,
};

interface Flying {
  obj: THREE.Object3D;
  v: THREE.Vector3;
  w: THREE.Vector3;
  mats: THREE.Material[];
}

/** Interfaz común con la apertura 2D. */
export interface OpeningView {
  readonly canvas: HTMLCanvasElement;
  readonly bg: HTMLCanvasElement;
  clock: number;
  focus: [number, number];
  targets: [number, number][];
  key(n: KeyName): number;
  skip(): void;
  start(): void;
  stop(): void;
}

export class OpeningScene3D implements OpeningView {
  readonly canvas: HTMLCanvasElement;
  /** Sin fondo aparte: el escenario se dibuja dentro de la escena 3D. */
  readonly bg = document.createElement('canvas');
  clock = 0;
  focus: [number, number] = [0, 0];
  targets: [number, number][] = [];
  private readonly t: OfferingTheme;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly distort: ShaderPass;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  private readonly offering: OfferingModel;
  private readonly altar: AltarModel;
  private readonly holder = new THREE.Group();
  private readonly coreLight: THREE.PointLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rings: THREE.Mesh[] = [];
  private readonly beam: THREE.Mesh;
  private readonly flash: THREE.Sprite;
  private readonly shock: THREE.Mesh;
  private readonly rays: THREE.Mesh[] = [];
  private readonly add: ParticleSystem;
  private readonly norm: ParticleSystem;
  private readonly leaves: ParticleSystem | null;
  private flying: Flying[] = [];
  private released = false;
  private raf = 0;
  private last = 0;
  private running = false;
  private acc = new Map<string, number>();
  private readonly density: number;
  private w = 1;
  private h = 1;

  constructor(kind: OfferingKind, sceneImage: HTMLImageElement) {
    this.t = THEMES[kind];
    const touch = document.documentElement.classList.contains('is-touch');
    this.density = ((navigator.hardwareConcurrency ?? 8) <= 4 ? 0.6 : 1) * (touch ? 0.8 : 1) * this.t.density;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(touch ? 1.5 : 2, window.devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvas = this.renderer.domElement;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.scene.background = new THREE.Color('#07050d');
    this.scene.fog = new THREE.Fog('#07050d', 9, 22);

    // Fondo: el propio Santuario (la imagen del menú), lejos y algo oscurecido, para que el altar sea el protagonista.
    const bgTex = new THREE.Texture(sceneImage);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    const setBg = () => {
      bgTex.needsUpdate = true;
    };
    if (sceneImage.complete) setBg();
    else sceneImage.addEventListener('load', setBg, { once: true });
    const bgW = 26;
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(bgW, bgW / (2736 / 1260)), new THREE.MeshBasicMaterial({ map: bgTex, color: '#8a86a0', fog: false }));
    bgPlane.position.set(0, 2.4, -9);
    this.scene.add(bgPlane);

    // Luz: ambiente frío del Santuario, luz principal cálida desde arriba a la izquierda, contra azul, y la del núcleo.
    this.scene.add(new THREE.HemisphereLight('#5d6590', '#100c16', 0.5));
    this.keyLight = new THREE.DirectionalLight('#ffe0bc', 1.25);
    this.keyLight.position.set(-2.5, 4.5, 4);
    this.scene.add(this.keyLight);
    const rim = new THREE.DirectionalLight('#7f9cff', 1.0);
    rim.position.set(3, 2.5, -3);
    this.scene.add(rim);
    this.coreLight = new THREE.PointLight(this.t.glow, 0.8, 5, 1.6);
    this.scene.add(this.coreLight);

    this.altar = buildAltar(kind, this.t.tier);
    this.scene.add(this.altar.root);
    this.offering = buildOffering(kind);
    applyCrackMaps(this.offering, crackTexture(kind.length));
    this.holder.add(this.offering.root);
    this.scene.add(this.holder);

    // Anillos de energía (el "vórtice" del storyboard): más y más rápidos cuanto más rara la Ofrenda.
    const ringTex = energyTexture();
    const nRings = 2 + this.t.tier;
    for (let i = 0; i < nRings; i++) {
      const tex = ringTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.set(2 + i, 1);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: i % 2 ? this.t.glow : this.t.core, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85 + i * 0.16, 0.035 + i * 0.006, 6, 96), mat);
      // Inclinación fija hacia la cámara (nunca de canto: de canto un anillo se ve como una vara). El giro lo da la
      // energía que fluye por el anillo (desplazamiento de la textura).
      ring.rotation.order = 'ZXY';
      ring.rotation.x = Math.PI / 2 + 0.26 + i * 0.1;
      ring.rotation.z = (i % 2 ? -1 : 1) * (0.1 + i * 0.05);
      this.scene.add(ring);
      this.rings.push(ring);
    }
    // Haz que une el altar con la Ofrenda mientras se acumula la energía.
    const beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: this.t.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1, 24, 1, true), beamMat);
    this.scene.add(this.beam);
    // Destello acotado (nunca pantalla blanca) y onda expansiva sobre la losa.
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: this.t.core, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.scene.add(this.flash);
    this.shock = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 96), new THREE.MeshBasicMaterial({ color: this.t.core, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.shock.rotation.x = -Math.PI / 2;
    this.shock.position.y = 0.02;
    this.scene.add(this.shock);
    // Celestial: rayos divinos que bajan sobre el altar.
    if (this.t.tier === 2) {
      for (let i = 0; i < 7; i++) {
        const mat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: '#fff2c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
        const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.35 + Math.random() * 0.3, 7), mat);
        ray.position.set((i - 3) * 0.45, 3.6, -0.6 - Math.random() * 0.6);
        ray.rotation.z = (i - 3) * 0.07;
        this.scene.add(ray);
        this.rays.push(ray);
      }
    }

    // Partículas: luz (aditiva), humo/ceniza (normal) y hojas (Jade).
    const addMap = this.t.particle === 'star' || this.t.particle === 'frost' ? starTexture() : dotTexture();
    this.add = new ParticleSystem(Math.round(700 * this.density), addMap, true, 1);
    this.norm = new ParticleSystem(Math.round(160 * this.density), smokeTexture(), false, 1);
    this.leaves = this.t.particle === 'leaf' ? new ParticleSystem(120, leafTexture(), false, 1) : null;
    this.scene.add(this.add.points, this.norm.points);
    if (this.leaves) this.scene.add(this.leaves.points);

    // Posproceso: resplandor (solo en lo muy luminoso), distorsión en las raras y salida con corrección de color.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.distort = new ShaderPass(DistortShader);
    this.distort.enabled = this.t.tier > 0;
    this.composer.addPass(this.distort);
    this.composer.addPass(new OutputPass());
  }

  key(n: KeyName): number {
    return KEY3D[n] * this.t.pace;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    const loop = (now: number) => {
      if (!this.canvas.isConnected && this.last) return this.stop();
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
      this.last = now;
      this.resize();
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.renderer.dispose();
  }

  /** Salta al estado final: la Ofrenda ya abierta, sin piezas en el aire. */
  skip(): void {
    this.clock = this.key('end') + 0.01;
    if (!this.released) this.release(true);
    for (const f of this.flying) f.obj.visible = false;
    this.add.clear();
    this.norm.clear();
    this.leaves?.clear();
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(Math.round(w / 2), Math.round(h / 2));
    this.camera.aspect = w / h;
    // En pantallas verticales se abre el campo de visión para que el altar entero quepa.
    this.camera.fov = this.camera.aspect < 1 ? 30 / Math.max(0.55, this.camera.aspect) ** 0.85 : 30;
    this.camera.updateProjectionMatrix();
    (this.distort.uniforms.aspect as { value: number }).value = w / h;
    const pxScale = h * this.renderer.getPixelRatio() * 0.5;
    this.add.setScale(pxScale);
    this.norm.setScale(pxScale);
    this.leaves?.setScale(pxScale);
  }

  private emit(key: string, rate: number, dt: number, fn: () => void): void {
    let a = (this.acc.get(key) ?? Math.random()) + rate * this.density * dt;
    while (a >= 1) {
      a -= 1;
      fn();
    }
    this.acc.set(key, a);
  }

  private frame(dt: number): void {
    this.clock += dt;
    const c = this.clock;
    const t = this.t;
    const K = (n: KeyName) => this.key(n);
    const off = this.offering;

    // Fases (0–1).
    const activ = easeInOut(seg(c, K('activation'), K('activation') + 0.6 * t.pace));
    const accum = seg(c, K('accumulate'), K('charge'));
    const peak = seg(c, K('charge'), K('release'));
    const after = seg(c, K('release'), K('end'));
    const energy = this.released ? Math.max(0, 1 - after * 1.4) : clamp01(0.15 + activ * 0.25 + accum * 0.35 + peak * 0.4);

    // Levitación: sube con aceleración y frenado (ease in-out), balanceo suave, giro que se acelera.
    const lift = easeInOut(accum) * 0.55 + peak * 0.06;
    this.holder.position.y = lift + Math.sin(c * 2.1) * 0.025 * accum;
    const spinSpeed = 0.15 + accum * 0.9 + peak * 2.4;
    this.holder.rotation.y += spinSpeed * dt;
    // Máximo: temblor fino y las piezas empiezan a separarse.
    const sep = this.released ? 0 : easeOut(seg(c, K('fragment'), K('release'))) * 0.06;
    if (!this.released) {
      for (const p of off.pieces) p.obj.position.copy(p.home).addScaledVector(p.dir, sep * (0.6 + 0.4 / p.mass));
      const tr = peak * 0.012;
      this.holder.position.x = (Math.random() - 0.5) * tr;
      this.holder.position.z = (Math.random() - 0.5) * tr;
    }
    for (const s of off.spinners) {
      s.obj.rotation.x += s.speed.x * dt * (1 + energy * 3);
      s.obj.rotation.z += s.speed.z * dt * (1 + energy * 3);
    }
    // Telas: ondean con el aire caliente (y más al acumular energía).
    for (const cl of off.cloth) {
      const p = cl.mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const by = cl.base[i * 3 + 1];
        const w = Math.sin(c * 3 + by * 9 + i * 0.3) * cl.amp * (1 + energy * 2);
        p.setX(i, cl.base[i * 3] + w * 0.6);
        p.setZ(i, cl.base[i * 3 + 2] + w);
      }
      p.needsUpdate = true;
    }

    // Brillo: cristal, ventana y gema suben con la energía; grietas de luz al final de la carga.
    // Las Ofrendas claras (Primordial, Cobalto) ya son luminosas: suben menos para no quemar la imagen.
    const bright = t.kind === 'primordial' || t.kind === 'cobalto' ? 0.65 : 1;
    for (const m of off.glow) m.emissiveIntensity = (0.45 + energy * 1.05) * bright + Math.sin(c * 4) * 0.06;
    const crack = this.released ? 0 : easeOut(seg(c, K('rupture'), K('release')));
    for (const m of off.cracks) m.opacity = crack * 0.9;
    // Altar: runas, emblema y borde se encienden de forma gradual.
    this.altar.runes.forEach((m, i) => {
      (m.material as THREE.MeshBasicMaterial).opacity = activ * (0.45 + energy * 0.25) * (1 - after * 0.5);
      m.rotation.z += (i % 2 ? -1 : 1) * (0.1 + energy * 0.5) * dt;
    });
    this.altar.emblem.opacity = 0.3 + activ * 0.7;
    this.altar.rim.emissiveIntensity = 0.25 + activ * 0.6 + energy * 0.5;
    // Luz del núcleo: ilumina la Ofrenda, el altar y el entorno según la energía.
    const corePos = new THREE.Vector3(0, 1.1 * 1 + this.holder.position.y, 0);
    this.coreLight.position.copy(corePos);
    this.coreLight.intensity = 0.5 + energy * 3 + (this.released ? Math.max(0, 1 - after * 3) * 2.5 : 0);
    this.keyLight.intensity = 1.25 * (1 - energy * 0.35);

    // Anillos de energía: aparecen al levitar, aceleran al máximo y se deshacen en la ruptura.
    const ringOn = this.released ? Math.max(0, 1 - after * 5) : easeOut(seg(c, K('accumulate'), K('stable')));
    this.rings.forEach((r, i) => {
      const mat = r.material as THREE.MeshBasicMaterial;
      mat.opacity = ringOn * (0.55 + 0.35 * peak);
      mat.map!.offset.x -= dt * (0.25 + i * 0.12 + peak * 1.4) * (i % 2 ? -1 : 1);
      r.position.y = 0.6 + this.holder.position.y + (i - 1) * 0.12;
      const sc = (this.released ? 1 + after * 3 : 1.25 - easeOut(accum) * 0.25 - peak * 0.12);
      r.scale.setScalar(sc);
    });
    // Haz al altar.
    const beamOn = this.released ? 0 : seg(c, K('accumulate') + 0.1, K('stable')) * (0.6 + 0.4 * Math.sin(c * 25));
    (this.beam.material as THREE.MeshBasicMaterial).opacity = beamOn;
    this.beam.scale.set(1, Math.max(0.01, this.holder.position.y + 0.05), 1);
    this.beam.position.y = (this.holder.position.y + 0.05) / 2;

    // Partículas propias de cada elemento.
    const base = new THREE.Vector3(0, this.holder.position.y + 0.6, 0);
    if (!this.released) this.emit('amb', 4 + energy * 40, dt, () => this.emitElement(base, energy));
    if (!this.released && accum > 0) this.emit('orb', 10 + peak * 50, dt, () => this.emitOrbit(base));
    if (!this.released && peak > 0) this.emit('in', 30 * peak, dt, () => this.emitInward(corePos));
    if (this.released) this.emit('after', Math.max(0, 14 * (1 - after)), dt, () => this.emitElement(new THREE.Vector3(0, 0.3, 0), 0.4));

    // Ruptura.
    if (!this.released && c >= K('release')) this.release(false);
    this.updateFlying(dt);
    const sinceRel = this.released ? c - K('release') : -1;
    if (sinceRel >= 0) {
      const fk = clamp01(sinceRel / (0.45 + t.tier * 0.1));
      (this.flash.material as THREE.SpriteMaterial).opacity = (1 - fk) ** 2 * (0.42 + t.tier * 0.06);
      this.flash.scale.setScalar((0.8 + t.tier * 0.2) * (0.6 + fk * 1.1));
      this.flash.position.copy(corePos);
      const sk = clamp01(sinceRel / 0.7);
      (this.shock.material as THREE.MeshBasicMaterial).opacity = (1 - sk) * 0.8;
      this.shock.scale.setScalar(0.4 + sk * (2.2 + t.tier * 0.6));
    }
    // Celestial: rayos que bajan durante el clímax.
    if (this.rays.length) {
      const rk = seg(c, K('accumulate'), K('peak')) * (1 - seg(c, K('values'), K('end') + 0.6));
      this.rays.forEach((r, i) => ((r.material as THREE.MeshBasicMaterial).opacity = rk * (0.2 + 0.1 * Math.sin(c * 2 + i))));
    }

    // Cámara: frontal y estable; acercamiento lento al acumular, vibración muy leve en el máximo y en la ruptura,
    // y vuelta suave al revelar para dejar sitio a las recompensas.
    const dolly = easeInOut(accum) * 0.55 + peak * 0.2 - easeInOut(seg(c, K('dissipate'), K('end'))) * 0.85;
    const shake = (peak * 0.01 + (sinceRel >= 0 ? Math.max(0, 1 - sinceRel * 3) * (0.035 + t.tier * 0.01) : 0)) * (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 1);
    this.camera.position.set((Math.random() - 0.5) * shake, 1.55 + dolly * 0.12 + (Math.random() - 0.5) * shake, 7.6 - dolly * 1.2);
    this.camera.lookAt(0, 0.5 + lift * 0.45, 0);

    // Posproceso: el resplandor sube con la energía (sin saturar) y la distorsión late en las raras.
    this.bloom.strength = 0.28 + energy * 0.2 + (sinceRel >= 0 ? Math.max(0, 1 - sinceRel * 2) * 0.15 : 0);
    if (this.distort.enabled) {
      const u = this.distort.uniforms as Record<string, { value: unknown }>;
      const sp = corePos.clone().project(this.camera);
      (u.center.value as THREE.Vector2).set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
      u.strength.value = (peak * 0.8 + (sinceRel >= 0 ? Math.max(0, 1 - sinceRel * 1.5) * 1.6 : 0)) * t.tier;
      u.time.value = c;
    }

    this.add.update(dt);
    this.norm.update(dt);
    this.leaves?.update(dt);
    this.composer.render(dt);

    // Punto de pantalla del núcleo (para colocar las recompensas delante del altar).
    const sp = new THREE.Vector3(0, 0.75, 0).project(this.camera);
    const pr = this.renderer.getPixelRatio();
    this.focus = [(sp.x * 0.5 + 0.5) * this.w * pr, (-sp.y * 0.5 + 0.5) * this.h * pr];
  }

  private color(): THREE.Color {
    const t = this.t;
    return new THREE.Color(Math.random() < 0.5 ? t.core : t.glow);
  }

  /** Partícula de ambiente del elemento (identidad propia, no solo color). */
  private emitElement(at: THREE.Vector3, power: number): void {
    const t = this.t;
    const p = at.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.3, 0.2), rand(-0.5, 0.5)));
    switch (t.particle) {
      case 'ember':
        this.add.add({ p, v: new THREE.Vector3(rand(-0.15, 0.15), rand(0.4, 1) * (1 + power), rand(-0.15, 0.15)), g: -0.2, drag: 0.6, life: rand(1, 2), s0: rand(0.05, 0.09), s1: 0.015, color: Math.random() < 0.5 ? '#ffb347' : '#ffd77a' });
        break;
      case 'frost':
        this.add.add({ p, life: rand(1.2, 2.2), s0: rand(0.08, 0.13), s1: 0.03, color: Math.random() < 0.6 ? '#e6f6ff' : '#6fb8ff', orbit: { r: rand(0.5, 0.9), w: rand(1.2, 2.2), ang: rand(0, 6.28), vy: rand(0.05, 0.25), dr: -0.08 } });
        break;
      case 'leaf':
        this.leaves?.add({ p, v: new THREE.Vector3(rand(-0.2, 0.2), rand(0.2, 0.6), rand(-0.2, 0.2)), drag: 0.4, life: rand(1.5, 2.5), s0: rand(0.12, 0.18), color: '#ffffff' });
        if (Math.random() < 0.5) this.add.add({ p, v: new THREE.Vector3(0, rand(0.2, 0.5), 0), life: rand(1, 2), s0: 0.06, s1: 0.02, color: '#9dff9a' });
        break;
      case 'ash':
        if (Math.random() < 0.55) this.norm.add({ p, v: new THREE.Vector3(rand(-0.1, 0.1), rand(0.15, 0.35), rand(-0.1, 0.1)), drag: 0.3, life: rand(2, 3.2), s0: rand(0.5, 0.8), s1: rand(1.2, 1.7), a0: 0.55, color: Math.random() < 0.5 ? '#3c2f52' : '#6d5d82' });
        else this.add.add({ p, v: new THREE.Vector3(rand(-0.1, 0.1), rand(0.2, 0.5), rand(-0.1, 0.1)), drag: 0.4, life: rand(1.5, 2.6), s0: 0.05, s1: 0.02, color: Math.random() < 0.3 ? '#d08cff' : '#cfc3d8' });
        break;
      case 'arcane':
        this.add.add({ p, life: rand(1.2, 2), s0: rand(0.06, 0.1), s1: 0.03, color: Math.random() < 0.6 ? '#c08cff' : '#ffd56a', orbit: { r: rand(0.6, 1), w: rand(1.5, 2.6), ang: rand(0, 6.28), vy: rand(0.1, 0.3), dr: -0.1 } });
        break;
      case 'star':
        this.add.add({ p: p.add(new THREE.Vector3(0, rand(0, 0.8), 0)), v: new THREE.Vector3(0, rand(0.05, 0.2), 0), life: rand(0.8, 1.8), s0: rand(0.1, 0.18), s1: 0.03, color: Math.random() < 0.5 ? '#ffffff' : '#ffe39a' });
        break;
    }
  }

  private emitOrbit(at: THREE.Vector3): void {
    this.add.add({ p: at.clone(), life: rand(0.9, 1.6), s0: rand(0.05, 0.09), s1: 0.02, color: this.color(), orbit: { r: rand(0.7, 1.1), w: rand(2.5, 4.5) * (Math.random() < 0.5 ? 1 : -1), ang: rand(0, 6.28), vy: rand(-0.05, 0.25), dr: -0.35 } });
  }

  private emitInward(core: THREE.Vector3): void {
    const d = new THREE.Vector3(rand(-1, 1), rand(-0.6, 0.8), rand(-1, 1)).normalize().multiplyScalar(rand(1, 1.5));
    this.add.add({ p: core.clone().add(d), v: d.clone().multiplyScalar(-2.6), life: 0.38, s0: 0.07, s1: 0.02, color: this.t.core });
  }

  /** La ruptura: cada pieza de la Ofrenda sale despedida con su giro (física simple con gravedad y rozamiento). */
  private release(silent: boolean): void {
    this.released = true;
    const t = this.t;
    const off = this.offering;
    const shell = off.root.getObjectByName('crackShell');
    if (shell) shell.visible = false;
    if (silent) {
      off.root.visible = false;
      return;
    }
    this.holder.updateMatrixWorld(true);
    const power = 1 + t.tier * 0.35;
    for (const p of off.pieces) {
      const obj = p.obj;
      const wp = new THREE.Vector3();
      const wq = new THREE.Quaternion();
      const ws = new THREE.Vector3();
      obj.matrixWorld.decompose(wp, wq, ws);
      this.scene.attach(obj);
      const mats = (Array.isArray((obj as THREE.Mesh).material) ? (obj as THREE.Mesh).material : [(obj as THREE.Mesh).material]) as THREE.Material[];
      const own = mats.filter(Boolean).map((m) => {
        const c = m.clone();
        c.transparent = true;
        return c;
      });
      if (own.length) (obj as THREE.Mesh).material = own.length === 1 ? own[0] : own;
      const dir = p.dir.clone().applyQuaternion(this.holder.quaternion);
      const v = dir.multiplyScalar(rand(1.6, 2.8) * power / Math.sqrt(p.mass)).add(new THREE.Vector3(0, rand(0.6, 1.6), 0));
      this.flying.push({ obj, v, w: new THREE.Vector3(rand(-6, 6), rand(-6, 6), rand(-6, 6)), mats: own });
    }
    // Halos y anillos orbitales: se abren hacia fuera y se desvanecen con el resto (no se quedan flotando).
    for (const sp of off.spinners) {
      this.scene.attach(sp.obj);
      const m = ((sp.obj as THREE.Mesh).material as THREE.Material).clone();
      m.transparent = true;
      (sp.obj as THREE.Mesh).material = m;
      this.flying.push({ obj: sp.obj, v: new THREE.Vector3(0, rand(1.2, 2), 0), w: new THREE.Vector3(rand(-2, 2), rand(-1, 1), rand(-2, 2)), mats: [m] });
    }
    // Ráfaga del elemento.
    const core = new THREE.Vector3(0, this.holder.position.y + 1.0, 0);
    const n = Math.round((90 + 60 * t.tier) * this.density);
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3(rand(-1, 1), rand(-0.4, 1), rand(-1, 1)).normalize();
      const sp = rand(1.5, 4.5);
      const col = this.color();
      if (t.particle === 'ash' && i % 3 === 0) this.norm.add({ p: core.clone(), v: d.clone().multiplyScalar(sp * 0.4), drag: 1.2, life: rand(1.4, 2.4), s0: 0.6, s1: 1.8, a0: 0.75, color: Math.random() < 0.5 ? '#2a2038' : '#5c4c72' });
      else if (t.particle === 'leaf' && i % 3 === 0) this.leaves?.add({ p: core.clone(), v: d.clone().multiplyScalar(sp * 0.7), g: 1.2, drag: 1.4, life: rand(1.2, 2), s0: rand(0.14, 0.2), color: '#ffffff' });
      else this.add.add({ p: core.clone(), v: d.multiplyScalar(sp), g: t.particle === 'ember' ? 1.5 : 0.4, drag: 1.6, life: rand(0.7, 1.4), s0: rand(0.07, 0.13), s1: 0.02, color: col });
    }
    // Chispas largas en todas direcciones (rayos de la explosión del vídeo de referencia).
    for (let i = 0; i < 40 * this.density; i++) {
      const d = new THREE.Vector3(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize();
      this.add.add({ p: core.clone(), v: d.multiplyScalar(rand(6, 10)), drag: 5, life: rand(0.3, 0.5), s0: 0.1, s1: 0.03, color: t.core });
    }
  }

  private updateFlying(dt: number): void {
    const c = this.clock;
    const age = c - this.key('release');
    for (const f of this.flying) {
      if (!f.obj.visible) continue;
      f.v.multiplyScalar(Math.exp(-1.1 * dt));
      f.v.y -= 3.2 * dt;
      f.obj.position.addScaledVector(f.v, dt);
      f.obj.rotation.x += f.w.x * dt;
      f.obj.rotation.y += f.w.y * dt;
      f.obj.rotation.z += f.w.z * dt;
      const fade = clamp01(1 - (age - 0.45) / 0.55);
      for (const m of f.mats) m.opacity = fade;
      if (fade <= 0) f.obj.visible = false;
    }
  }
}

/** ¿Puede este equipo dibujar la apertura en 3D? (si no, se usa la versión 2D). */
export function canUse3D(): boolean {
  // Decisión del usuario: la apertura es la animación 2D sobre la imagen oficial de cada Ofrenda. El 3D queda solo
  // para comparar, con `?con3d` en la dirección.
  if (typeof location === 'undefined' || !/[?&]con3d\b/.test(location.search)) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
