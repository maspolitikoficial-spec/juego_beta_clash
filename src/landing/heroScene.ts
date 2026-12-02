// Escena 3D de la portada (three.js), inspirada en la referencia del usuario: cripta con velas,
// pedestal de piedra con vetas de oro, cristal de ámbar dentro de una jaula dorada que se carga
// de energía, anillos de luz, estallido en esquirlas y haz de luz. Todo se dibuja en 3D a la
// resolución real de la pantalla (tope 2×) para que salga nítido, con resplandor (bloom) encima.
//
// La secuencia depende SOLO del scroll (`setProgress`), así que se puede avanzar y retroceder;
// lo que depende del tiempo es lo ambiental (llamas, giro, chispas).
//
// Este módulo se carga bajo demanda desde `main.ts` (three.js va en un trozo aparte).
// `unmount()` libera geometrías, materiales, texturas, objetivos de render y el contexto WebGL.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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

// Fases de la secuencia (en progreso de scroll 0..1). El CSS de las cartas usa la misma escala.
const PHASE = {
  chargeStart: 0.04,
  chargeEnd: 0.46,
  ringsIn: 0.22,
  ringsOut: 0.6,
  burst: 0.56, // la jaula estalla
  burstEnd: 0.82, // las esquirlas terminan de caer
};

const AMBER = new THREE.Color(0xff9a2e);

export function mountHero(host: HTMLElement, opts: HeroOptions = {}): HeroHandle {
  const reducedMotion = opts.reducedMotion ?? false;
  const rng = mulberry32(7); // aleatorio con semilla: la escena es siempre la misma

  // --- Renderizador y posprocesado ------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  const pixelRatio = Math.min(window.devicePixelRatio, 2); // tope de densidad: 2
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.className = 'hero__canvas';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050c);
  scene.fog = new THREE.FogExp2(0x0a0712, 0.04);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);

  // Objetivo con MSAA ×4: bordes limpios aunque haya posprocesado.
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pixelRatio);
  composer.addPass(new RenderPass(scene, camera));
  // Umbral alto: solo brilla lo que emite luz; el resto queda nítido.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.35, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Entorno suave para los reflejos del oro (generado, sin descargas).
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTexture = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.18;

  // --- Luces -----------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0x4a4f8a, 0x120a08, 0.55));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 1.3); // luz fría de la cripta, perfila la piedra
  moon.position.set(-4, 7, 3);
  scene.add(moon);
  const coreLight = new THREE.PointLight(0xff8a2a, 12, 9, 2); // el cristal ilumina el pedestal
  coreLight.position.set(0, 1.9, 0.3);
  scene.add(coreLight);
  const candleLights: THREE.PointLight[] = [];
  for (const [x, z] of [[-3.4, -1.5], [3.4, -1.5], [0, -4.5]] as const) {
    const l = new THREE.PointLight(0xff9b45, 6, 7, 2);
    l.position.set(x, 0.9, z);
    scene.add(l);
    candleLights.push(l);
  }

  // --- Escenario: suelo, columnas, estalactitas de cristal, velas -------------
  const stoneTex = makeStoneTextures(rng);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5a5466, map: stoneTex.color, roughness: 0.85, metalness: 0.05 });

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(30, 64),
    new THREE.MeshStandardMaterial({ color: 0x0f0c16, roughness: 0.32, metalness: 0.55 }), // piedra mojada
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Círculo rúnico en el suelo bajo el pedestal: se enciende con la carga.
  const runeTex = makeRuneCircleTexture();
  const runeMat = new THREE.MeshBasicMaterial({
    map: runeTex,
    color: AMBER,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const runes = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), runeMat);
  runes.rotation.x = -Math.PI / 2;
  runes.position.y = 0.01;
  scene.add(runes);

  // Columnas de la cripta (instanciadas: un solo dibujo).
  const pillarSpots: [number, number][] = [];
  for (let i = 0; i < 4; i++) {
    const z = -1.5 - i * 3.2;
    pillarSpots.push([-3.3 - i * 0.25, z], [3.3 + i * 0.25, z]);
  }
  pillarSpots.push([-1.6, -13], [1.6, -13]);
  const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.5, 10, 8), stoneMat, pillarSpots.length);
  const m4 = new THREE.Matrix4();
  pillarSpots.forEach(([x, z], i) => pillars.setMatrixAt(i, m4.makeTranslation(x, 5, z)));
  scene.add(pillars);

  // Escalones de piedra junto a las columnas (para apoyar velas, como en la referencia).
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.35, 1.1), stoneMat, pillarSpots.length * 2);
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  pillarSpots.forEach(([x, z], i) => {
    steps.setMatrixAt(i * 2, m4.compose(v.set(x, 0.17, z), q.identity(), s.set(1.2, 1, 1.2)));
    steps.setMatrixAt(i * 2 + 1, m4.compose(v.set(x, 0.52, z), q.identity(), s.set(0.8, 1, 0.8)));
  });
  scene.add(steps);

  // Estalactitas de cristal azulado colgando del techo.
  const stalGeo = new THREE.ConeGeometry(0.22, 1.8, 5);
  stalGeo.rotateX(Math.PI); // punta hacia abajo
  const stalMat = new THREE.MeshPhysicalMaterial({
    color: 0x8796c8,
    emissive: 0x2a3470,
    emissiveIntensity: 0.18,
    roughness: 0.15,
    clearcoat: 1,
    flatShading: true,
  });
  const STALS = 26;
  const stals = new THREE.InstancedMesh(stalGeo, stalMat, STALS);
  const eul = new THREE.Euler();
  for (let i = 0; i < STALS; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (2.6 + rng() * 5);
    const z = -3 - rng() * 11;
    const sc = 0.6 + rng() * 1.3;
    eul.set(0, rng() * 6, (rng() - 0.5) * 0.2);
    stals.setMatrixAt(i, m4.compose(v.set(x, 7.4 - sc * 0.6, z), q.setFromEuler(eul), s.set(sc * 0.8, sc, sc * 0.8)));
  }
  scene.add(stals);

  // Velas: cuerpos instanciados + llamas como puntos con un shader de llama nítido.
  const candleSpots: THREE.Vector3[] = [];
  const candleHeights: number[] = [];
  const addCluster = (cx: number, cy: number, cz: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      candleSpots.push(new THREE.Vector3(cx + (rng() - 0.5) * spread, cy, cz + (rng() - 0.5) * spread * 0.7));
      candleHeights.push(0.12 + rng() * 0.38);
    }
  };
  pillarSpots.forEach(([x, z]) => {
    addCluster(x, 0.7, z + 0.2, 5, 0.6); // sobre el escalón alto
    addCluster(x, 0.35, z + 0.55, 4, 1.0); // escalón bajo
    addCluster(x + (x > 0 ? -0.9 : 0.9), 0, z + 0.8, 4, 1.0); // en el suelo
  });
  addCluster(-1.9, 0, 1.2, 4, 0.8);
  addCluster(1.9, 0, 1.2, 4, 0.8);
  const candleGeo = new THREE.CylinderGeometry(0.045, 0.05, 1, 10);
  candleGeo.translate(0, 0.5, 0);
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xe8d6b0, emissive: 0x6a3a10, emissiveIntensity: 0.6, roughness: 0.6 });
  const candles = new THREE.InstancedMesh(candleGeo, candleMat, candleSpots.length);
  const flamePos = new Float32Array(candleSpots.length * 3);
  const flameSeed = new Float32Array(candleSpots.length);
  candleSpots.forEach((p, i) => {
    const h = candleHeights[i];
    const w = 0.8 + rng() * 0.7;
    candles.setMatrixAt(i, m4.compose(v.copy(p), q.identity(), s.set(w, h, w)));
    flamePos.set([p.x, p.y + h + 0.07, p.z], i * 3);
    flameSeed[i] = rng() * 100;
  });
  scene.add(candles);

  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.BufferAttribute(flamePos, 3));
  flameGeo.setAttribute('aSeed', new THREE.BufferAttribute(flameSeed, 1));
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPxScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime; uniform float uPxScale;
      varying float vFlick;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFlick = 0.85 + 0.15 * sin(uTime * 9.0 + aSeed) * sin(uTime * 5.3 + aSeed * 1.7);
        gl_PointSize = 0.16 * uPxScale * vFlick / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vFlick;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;      // -1..1, y hacia abajo
        float y = -c.y;                          // y hacia arriba
        float w = mix(0.55, 0.12, clamp((y + 1.0) * 0.5, 0.0, 1.0)); // gota: ancha abajo, fina arriba
        float d = length(vec2(c.x / w, (y + 0.35) / 1.25));
        float a = 1.0 - smoothstep(0.75, 1.0, d);
        if (a <= 0.0) discard;
        float core = 1.0 - smoothstep(0.0, 0.6, d);
        vec3 col = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.95, 0.75), core) * (2.2 * vFlick);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(flameGeo, flameMat));

  // --- Pedestal octogonal con vetas de oro y emblema de llama -----------------
  const pedestal = new THREE.Group();
  scene.add(pedestal);
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x6a6272,
    map: stoneTex.color,
    emissiveMap: stoneTex.veins,
    emissive: AMBER,
    emissiveIntensity: 0.4,
    roughness: 0.75,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    metalness: 1,
    roughness: 0.28,
    emissive: 0xff7a18,
    emissiveIntensity: 0.15,
  });
  const tiers: [number, number, number, number][] = [
    // radio arriba, radio abajo, alto, y del centro
    [1.75, 1.85, 0.22, 0.11],
    [1.35, 1.5, 0.75, 0.6],
    [1.55, 1.45, 0.2, 1.07],
  ];
  for (const [rTop, rBot, h, y] of tiers) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 8);
    g.rotateY(Math.PI / 8); // una cara mirando a la cámara
    const mesh = new THREE.Mesh(g, veinMat);
    mesh.position.y = y;
    pedestal.add(mesh);
    // Molduras doradas arriba y abajo del bloque (toro de 8 lados = octógono).
    for (const [r, yy] of [[rTop, y + h / 2], [rBot, y - h / 2]] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.028, 6, 8), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = Math.PI / 8 + Math.PI / 2;
      ring.position.y = yy;
      pedestal.add(ring);
    }
  }
  // Nervios dorados en las esquinas del bloque central.
  const ribGeo = new THREE.BoxGeometry(0.07, 0.75, 0.07);
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    const r = 1.42;
    const rib = new THREE.Mesh(ribGeo, goldMat);
    rib.position.set(Math.sin(a) * r, 0.6, Math.cos(a) * r);
    rib.rotation.y = a;
    pedestal.add(rib);
  }
  // Emblema: llama dentro de un anillo, en la cara frontal.
  const emblem = new THREE.Group();
  const emblemMat = new THREE.MeshStandardMaterial({
    color: 0xe0a84a,
    metalness: 1,
    roughness: 0.25,
    emissive: AMBER,
    emissiveIntensity: 0.5,
  });
  emblem.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 48), emblemMat));
  const emblemFlame = new THREE.ExtrudeGeometry(makeFlameShape(), {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 16,
  });
  emblemFlame.center();
  emblem.add(new THREE.Mesh(emblemFlame, emblemMat));
  emblem.position.set(0, 0.6, 1.4 * Math.cos(Math.PI / 8) + 0.05);
  pedestal.add(emblem);

  // --- Cristal de ámbar y jaula dorada ----------------------------------------
  const relic = new THREE.Group();
  relic.position.y = 1.17;
  scene.add(relic);

  const eggProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.5 * (1 - 0.25 * t);
    eggProfile.push(new THREE.Vector2(i === 0 || i === 8 ? 0 : r, 0.12 + t * 1.55));
  }
  const eggMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb347,
    emissive: 0xff6a00,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    flatShading: true, // facetas talladas, aristas nítidas
  });
  relic.add(new THREE.Mesh(new THREE.LatheGeometry(eggProfile, 9), eggMat));

  // Núcleo de luz dentro del cristal.
  const glowTex = makeRadialTexture([
    [0, 'rgba(255,240,200,1)'],
    [0.25, 'rgba(255,170,60,0.75)'],
    [1, 'rgba(255,120,20,0)'],
  ]);
  const coreMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
  const core = new THREE.Sprite(coreMat);
  core.position.y = 0.75;
  relic.add(core);

  // Jaula: garras curvas que nacen de un aro y se cierran en punta, con espinas.
  const CLAWS = 7;
  const thornGeo = new THREE.ConeGeometry(0.045, 0.22, 6);
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < CLAWS; k++) {
    const a0 = (k / CLAWS) * Math.PI * 2;
    const prof: [number, number, number][] = [
      // radio, altura, giro extra (espiral)
      [0.5, 0.0, 0],
      [0.66, 0.35, 0.1],
      [0.7, 0.8, 0.22],
      [0.58, 1.25, 0.36],
      [0.3, 1.62, 0.5],
      [0.04, 1.9, 0.62],
    ];
    const curve = new THREE.CatmullRomCurve3(prof.map(([r, y, tw]) => new THREE.Vector3(Math.sin(a0 + tw) * r, y, Math.cos(a0 + tw) * r)));
    relic.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.045, 10), goldMat));
    for (const t of [0.3, 0.55, 0.78]) {
      const p = curve.getPoint(t);
      const out = new THREE.Vector3(p.x, 0, p.z).normalize();
      const thorn = new THREE.Mesh(thornGeo, goldMat);
      thorn.position.copy(p).addScaledVector(out, 0.07);
      thorn.quaternion.setFromUnitVectors(up, out.add(new THREE.Vector3(0, 0.6, 0)).normalize());
      relic.add(thorn);
    }
  }
  const cageBase = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 8, 48), goldMat);
  cageBase.rotation.x = Math.PI / 2;
  relic.add(cageBase);

  // --- Anillos de energía (arcos con estela) ----------------------------------
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0xffb54a) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv;
      void main() {
        float tail = pow(vUv.x, 2.2);             // de la cola (transparente) a la cabeza (brillante)
        float head = smoothstep(0.9, 1.0, vUv.x);
        vec3 col = mix(uColor, vec3(1.0, 0.97, 0.85), head) * (1.2 + 1.3 * head);
        gl_FragColor = vec4(col, tail * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const rings: { mesh: THREE.Mesh; speed: number }[] = [];
  for (const [r, tube, tx, tz, speed] of [
    [1.45, 0.022, 0.35, 0.15, 2.6],
    [1.9, 0.018, -0.25, -0.2, -2.1],
    [2.35, 0.014, 0.12, 0.3, 1.7],
  ]) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 160, Math.PI * 1.6), ringMat);
    const holder = new THREE.Group();
    holder.rotation.set(Math.PI / 2 + tx, 0, tz);
    holder.position.y = 1.9;
    holder.add(mesh);
    scene.add(holder);
    rings.push({ mesh, speed });
  }

  // --- Estallido: esquirlas, chispas, destello y haz de luz -------------------
  const SHARDS = 46;
  const shardGeo = new THREE.OctahedronGeometry(0.12, 0);
  shardGeo.scale(0.6, 1.6, 0.35);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb347,
    emissive: 0xff7a10,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    clearcoat: 1,
    flatShading: true,
  });
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARDS);
  shards.frustumCulled = false;
  const shardData = Array.from({ length: SHARDS }, () => {
    const a = rng() * Math.PI * 2;
    const lift = 0.2 + rng() * 1.1;
    return {
      origin: new THREE.Vector3(Math.sin(a) * 0.4, 1.3 + rng() * 1.6, Math.cos(a) * 0.4),
      dir: new THREE.Vector3(Math.sin(a), lift, Math.cos(a) + 0.35).normalize(),
      speed: 3 + rng() * 4.5,
      spin: new THREE.Vector3(rng() * 9, rng() * 9, rng() * 9),
      scale: 0.6 + rng() * 1.4,
    };
  });
  scene.add(shards);

  const SPARKS = 700;
  const sparkDir = new Float32Array(SPARKS * 3);
  const sparkInfo = new Float32Array(SPARKS * 2); // velocidad, semilla
  for (let i = 0; i < SPARKS; i++) {
    const a = rng() * Math.PI * 2;
    const d = new THREE.Vector3(Math.sin(a), rng() * 1.6 - 0.15, Math.cos(a)).normalize();
    sparkDir.set([d.x, d.y, d.z], i * 3);
    sparkInfo.set([2 + rng() * 7, rng() * 100], i * 2);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3)); // se calcula en el shader
  sparkGeo.setAttribute('aDir', new THREE.BufferAttribute(sparkDir, 3));
  sparkGeo.setAttribute('aInfo', new THREE.BufferAttribute(sparkInfo, 2));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uBurst: { value: 0 }, uTime: { value: 0 }, uPxScale: { value: 1 }, uCharge: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute vec2 aInfo;
      uniform float uBurst, uTime, uPxScale, uCharge;
      varying float vA;
      void main() {
        vec3 origin = vec3(0.0, 2.0, 0.0);
        vec3 p; float a;
        if (uBurst > 0.0) {
          // estallido: salen del cristal y caen con gravedad
          float t = uBurst * 1.4;
          p = origin + aDir * aInfo.x * t + vec3(0.0, -2.4 * t * t, 0.0);
          a = (1.0 - uBurst) * step(0.0, p.y);
        } else {
          // ascuas que suben despacio alrededor del pedestal (más con la carga)
          float h = fract(aInfo.y * 0.137 + uTime * (0.04 + 0.03 * fract(aInfo.y)));
          float ang = aInfo.y + uTime * 0.3;
          float r = 1.2 + 3.5 * fract(aInfo.y * 0.71);
          p = vec3(sin(ang) * r, h * 6.0, cos(ang) * r - 1.0);
          a = sin(h * 3.14159) * (0.3 + 0.5 * uCharge) * step(0.5, fract(aInfo.y * 0.33 + 0.4));
        }
        vA = a;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.018 + 0.018 * fract(aInfo.y)) * uPxScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.55, 1.0, d)) * vA;
        if (a <= 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.3) * 2.2, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false; // las posiciones reales salen del shader
  scene.add(sparks);

  const flashMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const flash = new THREE.Sprite(flashMat);
  flash.position.set(0, 1.9, 0.2);
  scene.add(flash);

  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying vec2 vUv;
      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-x * x * 60.0);
        float halo = exp(-x * x * 6.0) * 0.35;
        float fade = smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
        vec3 col = mix(vec3(1.0, 0.6, 0.2), vec3(1.0, 0.95, 0.8), core) * 1.6;
        gl_FragColor = vec4(col, (core + halo) * fade * uOpacity);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 14), beamMat);
  beam.position.set(0, 1.2 + 7, 0.1);
  scene.add(beam);

  // --- Tamaño ------------------------------------------------------------------
  let distScale = 1;
  const resize = () => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 52 : 38; // en vertical se abre el plano
    // En vertical la cámara se queda más atrás para que la reliquia quepa entera.
    distScale = camera.aspect < 0.8 ? 1.3 : 1;
    camera.updateProjectionMatrix();
    // Escala de los puntos (llamas, chispas): píxeles por unidad a distancia 1.
    const pxScale = (h * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    flameMat.uniforms.uPxScale.value = pxScale;
    sparkMat.uniforms.uPxScale.value = pxScale;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // --- Bucle -------------------------------------------------------------------
  const timer = new THREE.Timer();
  timer.connect(document);
  let targetProgress = 0;
  let progress = 0;
  let active = true;
  let firstFrameCb: (() => void) | null = null;
  let drewFirstFrame = false;
  let spin = 0;
  const look = new THREE.Vector3();
  const e3 = new THREE.Euler();

  const frame = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    const t = reducedMotion ? 0 : timer.getElapsed();

    progress = reducedMotion ? targetProgress : THREE.MathUtils.damp(progress, targetProgress, 7, dt);
    const p = progress;
    const charge = smooth(PHASE.chargeStart, PHASE.chargeEnd, p);
    const ringsK = smooth(PHASE.ringsIn, PHASE.ringsIn + 0.12, p) * (1 - smooth(PHASE.ringsOut - 0.03, PHASE.ringsOut, p));
    const broken = p >= PHASE.burst;
    const burst = broken ? Math.min(1, (p - PHASE.burst) / (PHASE.burstEnd - PHASE.burst)) : 0;
    const reveal = smooth(0.7, 0.9, p);

    // Cámara: se acerca durante la carga, tiembla un poco al estallar y se aleja para las cartas.
    const approach = easeInOut(smooth(0.0, PHASE.burst, p));
    const back = easeInOut(reveal);
    const shake = broken ? Math.max(0, 1 - burst * 4) * 0.06 : 0;
    camera.position.set(
      Math.sin(p * 900) * shake,
      THREE.MathUtils.lerp(3.1, 2.3, approach) + back * 0.6 + Math.cos(p * 1300) * shake,
      (THREE.MathUtils.lerp(11.5, 6.4, approach) + back * 2.2) * distScale,
    );
    look.set(0, THREE.MathUtils.lerp(1.35, 1.75, approach) + back * 0.5, 0);
    camera.lookAt(look);

    // Reliquia: gira lento; con la carga sube un poco y brilla más.
    if (!reducedMotion) spin += dt * (0.25 + charge * 0.9);
    relic.rotation.y = spin;
    relic.position.y = 1.17 + charge * 0.25 + Math.sin(t * 1.4) * 0.03 * (1 - charge * 0.5);
    relic.visible = !broken;
    eggMat.emissiveIntensity = 0.35 + charge * 1.3 + Math.sin(t * 6) * 0.1 * charge;
    coreMat.opacity = 0.3 + charge * 0.35;
    core.scale.setScalar(0.9 + charge * 0.5 + Math.sin(t * 5) * 0.05 * charge);
    goldMat.emissiveIntensity = 0.1 + charge * 0.35;
    veinMat.emissiveIntensity = 0.3 + charge * 1.1 + (broken ? (1 - burst) * 0.6 : 0);
    emblemMat.emissiveIntensity = 0.5 + charge * 1.5;
    runeMat.opacity = charge * 0.7 * (broken ? 1 - burst * 0.6 : 1);
    runes.rotation.z = -spin * 0.15;
    coreLight.intensity = 8 + charge * 22 + (broken ? (1 - burst) * 40 : 0);
    candleLights.forEach((l, i) => (l.intensity = 5 + Math.sin(t * 7 + i * 2) * 0.8));

    // Anillos de energía.
    ringMat.uniforms.uOpacity.value = ringsK;
    rings.forEach((r, i) => {
      r.mesh.rotation.z = t * r.speed + i * 2 + p * 20;
      r.mesh.scale.setScalar(1 - ringsK * 0.15 + (1 - ringsK) * 0.3);
    });

    // Estallido.
    shards.visible = broken && burst < 1;
    if (shards.visible) {
      const k = burst * 1.25;
      shardData.forEach((d, i) => {
        v.copy(d.origin).addScaledVector(d.dir, d.speed * k);
        v.y = Math.max(v.y - 3.2 * k * k, 0.05);
        e3.set(d.spin.x * k, d.spin.y * k, d.spin.z * k);
        s.setScalar(d.scale * (1 - smooth(0.7, 1, burst)));
        shards.setMatrixAt(i, m4.compose(v, q.setFromEuler(e3), s));
      });
      shards.instanceMatrix.needsUpdate = true;
    }
    sparkMat.uniforms.uBurst.value = broken ? Math.min(burst * 1.15, 0.999) : 0;
    sparkMat.uniforms.uTime.value = t;
    sparkMat.uniforms.uCharge.value = charge;
    flameMat.uniforms.uTime.value = t;
    const flashK = 0.55 * (broken ? Math.exp(-burst * 12) : smooth(PHASE.burst - 0.05, PHASE.burst, p) * 0.5);
    flashMat.opacity = flashK;
    flash.scale.setScalar(2 + flashK * 7);
    beamMat.uniforms.uOpacity.value = broken ? 0.35 + (1 - burst) * 0.4 : smooth(PHASE.burst - 0.04, PHASE.burst, p) * 0.35;
    bloom.strength = 0.45 + charge * 0.25 + flashK * 0.6;

    composer.render();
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
      disposeTree(scene); // geometrías, materiales y sus texturas (cada uno una vez)
      envTexture.dispose();
      scene.environment = null;
      bloom.dispose();
      composer.dispose(); // objetivos de render del posprocesado
      rt.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

// ---------------------------------------------------------------------------
// Texturas generadas en lienzo (a buena resolución, para que se vean nítidas)
// ---------------------------------------------------------------------------

function makeStoneTextures(rng: () => number) {
  const W = 1024;
  const H = 256;
  // Color: piedra con bloques y motas.
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6d6676';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const l = Math.round(70 + rng() * 60);
    g.fillStyle = `rgba(${l},${l - 6},${l + 10},${0.08 + rng() * 0.12})`;
    g.fillRect(rng() * W, rng() * H, 2 + rng() * 10, 2 + rng() * 6);
  }
  g.strokeStyle = 'rgba(20,16,26,0.55)';
  g.lineWidth = 3;
  for (let y = 0; y < H; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
    const off = (y / 64) % 2 ? 64 : 0;
    for (let x = off; x < W; x += 128) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 64);
      g.stroke();
    }
  }
  // Vetas: grietas ramificadas que luego brillan (mapa de emisión).
  const vc = document.createElement('canvas');
  vc.width = W;
  vc.height = H;
  const vg = vc.getContext('2d')!;
  vg.fillStyle = '#000';
  vg.fillRect(0, 0, W, H);
  vg.lineCap = 'round';
  vg.lineJoin = 'round';
  vg.strokeStyle = '#fff';
  const crack = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
    vg.lineWidth = width;
    vg.beginPath();
    vg.moveTo(x, y);
    for (let i = 0; i < len; i++) {
      ang += (rng() - 0.5) * 0.9;
      x += Math.cos(ang) * 9;
      y += Math.sin(ang) * 9;
      vg.lineTo(x, y);
      if (depth < 2 && rng() < 0.12) {
        vg.stroke();
        crack(x, y, ang + (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.6), len * 0.45, width * 0.6, depth + 1);
        vg.lineWidth = width;
        vg.beginPath();
        vg.moveTo(x, y);
      }
    }
    vg.stroke();
  };
  for (let i = 0; i < 16; i++) {
    const top = rng() < 0.5;
    crack(rng() * W, top ? 0 : H, top ? Math.PI / 2 : -Math.PI / 2, 14 + rng() * 16, 2.5 + rng() * 1.5, 0);
  }
  g.globalAlpha = 0.5;
  g.drawImage(vc, 0, 0); // las vetas también se notan en el color
  g.globalAlpha = 1;

  const color = new THREE.CanvasTexture(c);
  const veins = new THREE.CanvasTexture(vc);
  for (const t of [color, veins]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = THREE.RepeatWrapping;
  }
  return { color, veins };
}

function makeRuneCircleTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.translate(S / 2, S / 2);
  g.strokeStyle = '#fff';
  const ring = (r: number, w: number) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  ring(500, 5);
  ring(470, 2);
  ring(360, 3);
  // Marcas rúnicas entre los anillos.
  for (let i = 0; i < 48; i++) {
    g.save();
    g.rotate((i / 48) * Math.PI * 2);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, -455);
    g.lineTo(0, -380);
    const kind = i % 4;
    if (kind === 0) {
      g.moveTo(-14, -440);
      g.lineTo(14, -400);
    } else if (kind === 1) {
      g.moveTo(-14, -420);
      g.lineTo(0, -405);
      g.lineTo(14, -420);
    } else if (kind === 2) {
      g.moveTo(-12, -395);
      g.lineTo(12, -395);
    }
    g.stroke();
    g.restore();
  }
  // Estrella de ocho puntas.
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = ((i * 3) / 8) * Math.PI * 2;
    const x = Math.sin(a) * 350;
    const y = Math.cos(a) * 350;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRadialTexture(stops: [number, string][]): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFlameShape() {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.16);
  sh.bezierCurveTo(0.13, -0.16, 0.16, -0.02, 0.09, 0.07);
  sh.bezierCurveTo(0.06, 0.11, 0.05, 0.15, 0.0, 0.2);
  sh.bezierCurveTo(0.01, 0.12, -0.04, 0.09, -0.06, 0.05);
  sh.bezierCurveTo(-0.08, 0.09, -0.07, 0.12, -0.06, 0.14);
  sh.bezierCurveTo(-0.16, 0.06, -0.15, -0.16, 0, -0.16);
  return sh;
}

// ---------------------------------------------------------------------------

/** Libera geometrías, materiales y texturas de todo el árbol (cada recurso una sola vez). */
function disposeTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const o = obj as THREE.Mesh;
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    if ((obj as THREE.InstancedMesh).isInstancedMesh) (obj as THREE.InstancedMesh).dispose();
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    for (const value of Object.values(m)) {
      if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose();
    }
    // Texturas dentro de uniforms de ShaderMaterial (si las hubiera).
    const uniforms = (m as THREE.ShaderMaterial).uniforms;
    if (uniforms) for (const u of Object.values(uniforms)) if (u.value?.isTexture) u.value.dispose();
    m.dispose();
  }
  root.clear();
}

function smooth(a: number, b: number, x: number) {
  return THREE.MathUtils.smoothstep(x, a, b);
}

function easeInOut(x: number) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
