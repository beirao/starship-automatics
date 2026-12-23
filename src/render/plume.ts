import * as THREE from 'three';
import { BOOSTER_RADIUS, RCS_HEIGHT } from '../sim/constants';
import type { SimState } from '../sim/types';
import type { SuperHeavyBooster } from './booster';
import { createSmokeSpriteTexture, createSparkSpriteTexture } from './textures';

const METHALOX_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    // vUv.y = 1.0 at nozzle exit (top of cone), 0.0 at plume tip (bottom)
    float distFromNozzle = 1.0 - uv.y;
    vec3 pos = position;

    // High-frequency acoustic flutter increasing toward plume tip
    float flutter = sin(distFromNozzle * 28.0 - uTime * 52.0 + pos.x * 3.0) * 0.055 * distFromNozzle * uThrottle;
    float flutter2 = cos(distFromNozzle * 17.0 - uTime * 36.0 + pos.z * 4.0) * 0.04 * distFromNozzle * uThrottle;
    pos.x += normal.x * (flutter + flutter2);
    pos.z += normal.z * (flutter - flutter2);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const METHALOX_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uThrottle;
  uniform float uShellType; // 0.0 = inner supersonic Mach-diamond core, 1.0 = outer methalox shear/afterburn

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  // Fast 2D hash & smooth value noise for supersonic exhaust turbulence
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.05;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    if (uThrottle < 0.02) discard;

    // d = 0.0 at nozzle exit, 1.0 at far plume tip
    float d = 1.0 - vUv.y;

    // Fresnel edge softness so plume has zero hard polygon silhouettes from any angle
    float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float edgeSoft = pow(clamp(ndotv, 0.0, 1.0), uShellType < 0.5 ? 1.15 : 1.65);

    // Supersonic scrolling turbulence
    vec2 flowUv = vec2(vUv.x * 6.0, d * 5.5 - uTime * 19.0);
    float turb = fbm(flowUv);
    float fineTurb = fbm(vec2(vUv.x * 13.0 + 3.1, d * 11.0 - uTime * 31.0));

    // Authentic standing Mach shock diamonds (oblique shock compression nodes)
    float diamondFreq = mix(22.0, 14.0, uThrottle);
    float wave = pow(max(0.0, sin(d * diamondFreq - 0.5)), 5.0);
    float diamondDecay = exp(-d * 3.1) * smoothstep(0.0, 0.06, d);
    float machDiamonds = wave * diamondDecay * (0.75 + 0.35 * fineTurb);

    // Axial fade-out
    float tipFade = pow(clamp(1.0 - d, 0.0, 1.0), uShellType < 0.5 ? 1.35 : 1.65);
    float throatFade = smoothstep(0.0, 0.04, d);

    // Realistic Methalox (CH4 + LOX) color palette (HDR > 1.0 triggers UnrealBloomPass!)
    vec3 whiteHot    = vec3(1.95, 1.85, 2.55); // Blinding white-violet throat core
    vec3 diamondCol  = vec3(1.15, 1.35, 2.45); // Electric cyan-violet Mach diamonds
    vec3 methaneBlue = vec3(0.42, 0.55, 1.65); // Translucent blue-violet methalox body
    vec3 magentaMid  = vec3(0.75, 0.36, 1.25); // Violet-magenta intermediate shock
    vec3 afterburn   = vec3(1.55, 0.58, 0.14); // Warm golden-orange outer shear layer

    vec3 col;
    float alpha;

    if (uShellType < 0.5) {
      // Inner supersonic Mach-diamond core
      col = mix(whiteHot, methaneBlue, smoothstep(0.02, 0.42, d));
      col = mix(col, magentaMid, smoothstep(0.35, 0.78, d));
      col += diamondCol * machDiamonds * 2.1;
      col += afterburn * smoothstep(0.55, 0.95, d) * turb * 0.55;
      alpha = edgeSoft * tipFade * throatFade * (0.72 + 0.28 * turb + machDiamonds * 0.55);
      alpha *= clamp(uThrottle * 1.35, 0.0, 1.0);
    } else {
      // Outer translucent hot shear envelope & golden-orange afterburn
      col = mix(methaneBlue * 0.8, afterburn, smoothstep(0.08, 0.52, d + (turb - 0.5) * 0.25));
      col += whiteHot * exp(-d * 7.5) * 0.6;
      col += afterburn * fineTurb * 0.55;
      alpha = edgeSoft * tipFade * throatFade * (0.28 + 0.48 * turb) * clamp(uThrottle * 1.15, 0.0, 0.92);
    }

    gl_FragColor = vec4(col * (0.65 + 0.55 * uThrottle), clamp(alpha, 0.0, 0.96));
  }
`;

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  drag: number;
  buoyancy: number;
}

class ParticlePool {
  readonly points: THREE.Points;
  private particles: Particle[];
  private cursor = 0;
  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;
  private alphas: Float32Array;
  private geo: THREE.BufferGeometry;

  constructor(
    private maxCount: number,
    texture: THREE.Texture,
    blending: THREE.Blending
  ) {
    this.particles = Array.from({ length: maxCount }, () => ({
      alive: false,
      x: 0,
      y: -9999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 1,
      sizeStart: 4,
      sizeEnd: 16,
      r: 1,
      g: 1,
      b: 1,
      alpha: 0,
      drag: 1.0,
      buoyancy: 0,
    }));

    this.positions = new Float32Array(maxCount * 3);
    this.colors = new Float32Array(maxCount * 3);
    this.sizes = new Float32Array(maxCount);
    this.alphas = new Float32Array(maxCount);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (380.0 / max(-mvPos.z, 1.0)), 1.0, 260.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.004) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a <= 0.004) discard;
          gl_FragColor = vec4(tex.rgb * vColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
    });

    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
  }

  spawn(opts: Omit<Particle, 'alive' | 'age'>): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;
    p.alive = true;
    p.age = 0;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz;
    p.life = opts.life;
    p.sizeStart = opts.sizeStart;
    p.sizeEnd = opts.sizeEnd;
    p.r = opts.r;
    p.g = opts.g;
    p.b = opts.b;
    p.alpha = opts.alpha;
    p.drag = opts.drag;
    p.buoyancy = opts.buoyancy;
  }

  clear(): void {
    for (let i = 0; i < this.maxCount; i++) {
      this.particles[i].alive = false;
      this.alphas[i] = 0;
      this.positions[i * 3 + 1] = -9999;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  update(dt: number, windX: number): void {
    for (let i = 0; i < this.maxCount; i++) {
      const p = this.particles[i];
      if (!p.alive) {
        this.alphas[i] = 0;
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        this.alphas[i] = 0;
        continue;
      }

      const t = p.age / p.life;
      const dragFactor = Math.exp(-p.drag * dt);
      p.vx = p.vx * dragFactor + windX * 0.25 * (1 - dragFactor);
      p.vy = p.vy * dragFactor + p.buoyancy * dt;
      p.vz = p.vz * dragFactor;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Ground bounce/spread for pad impingement steam
      if (p.y < 1.2) {
        p.y = 1.2;
        if (p.vy < 0) p.vy = -p.vy * 0.15;
      }

      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;

      this.colors[i * 3] = p.r;
      this.colors[i * 3 + 1] = p.g;
      this.colors[i * 3 + 2] = p.b;

      this.sizes[i] = p.sizeStart + (p.sizeEnd - p.sizeStart) * Math.pow(t, 0.7);
      const fadeIn = Math.min(1, t / 0.12);
      const fadeOut = Math.pow(1 - t, 1.35);
      this.alphas[i] = p.alpha * fadeIn * fadeOut;
    }

    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

export class RaptorPlumeSystem {
  readonly worldGroup = new THREE.Group();

  private centerCoreMats: THREE.ShaderMaterial[] = [];
  private centerCoreMeshes: THREE.Mesh[] = [];
  private centerOuterMat: THREE.ShaderMaterial;
  private centerOuterMesh: THREE.Mesh;

  private brakingCoreMat: THREE.ShaderMaterial;
  private brakingCoreMesh: THREE.Mesh;
  private brakingOuterMat: THREE.ShaderMaterial;
  private brakingOuterMesh: THREE.Mesh;

  private engineLight: THREE.PointLight;
  private fireballMesh: THREE.Mesh;
  private fireballMat: THREE.MeshBasicMaterial;
  private fireballAge = -1;

  private smokePool: ParticlePool;
  private sparkPool: ParticlePool;
  private rcsPool: ParticlePool;

  private tmpVec = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();
  private spawnAccum = 0;

  constructor(private booster: SuperHeavyBooster) {
    // =========================================================================
    // 1. CENTER 3 GIMBALLING RAPTOR PLUMES (attached to centerEnginePivot)
    // =========================================================================
    const coreGeo = new THREE.CylinderGeometry(0.56, 1.35, 22, 18, 16, true);
    coreGeo.translate(0, -11, 0);

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const mat = this.createPlumeMaterial(0.0);
      const mesh = new THREE.Mesh(coreGeo, mat);
      mesh.position.set(Math.cos(ang) * 0.88, -1.45, Math.sin(ang) * 0.88);
      mesh.renderOrder = 4;
      this.booster.centerEnginePivot.add(mesh);
      this.centerCoreMats.push(mat);
      this.centerCoreMeshes.push(mesh);
    }

    // Combined translucent outer methalox shear/afterburn plume for center cluster
    const outerGeo = new THREE.CylinderGeometry(1.55, 4.4, 34, 24, 18, true);
    outerGeo.translate(0, -17, 0);
    this.centerOuterMat = this.createPlumeMaterial(1.0);
    this.centerOuterMesh = new THREE.Mesh(outerGeo, this.centerOuterMat);
    this.centerOuterMesh.position.set(0, -1.5, 0);
    this.centerOuterMesh.renderOrder = 3;
    this.booster.centerEnginePivot.add(this.centerOuterMesh);

    // =========================================================================
    // 2. 10-ENGINE OUTER RING BRAKING PLUME (13-engine mode in Mission 07!)
    // =========================================================================
    const brkCoreGeo = new THREE.CylinderGeometry(2.75, 5.8, 46, 26, 18, true);
    brkCoreGeo.translate(0, -23, 0);
    this.brakingCoreMat = this.createPlumeMaterial(0.0);
    this.brakingCoreMesh = new THREE.Mesh(brkCoreGeo, this.brakingCoreMat);
    this.brakingCoreMesh.renderOrder = 2;
    this.booster.outerEngineMount.add(this.brakingCoreMesh);

    const brkOuterGeo = new THREE.CylinderGeometry(3.4, 9.2, 62, 26, 18, true);
    brkOuterGeo.translate(0, -31, 0);
    this.brakingOuterMat = this.createPlumeMaterial(1.0);
    this.brakingOuterMesh = new THREE.Mesh(brkOuterGeo, this.brakingOuterMat);
    this.brakingOuterMesh.renderOrder = 1;
    this.booster.outerEngineMount.add(this.brakingOuterMesh);

    // =========================================================================
    // 3. DYNAMIC FLICKERING ENGINE ILLUMINATION LIGHT
    // =========================================================================
    this.engineLight = new THREE.PointLight(0xffb574, 0, 220, 1.35);
    this.engineLight.position.set(0, -10, 0);
    this.booster.centerEnginePivot.add(this.engineLight);

    // =========================================================================
    // 4. GPU PARTICLE POOLS (Steam/Smoke, Sparks, Cold-Gas RCS) & RUD FIREBALL
    // =========================================================================
    const smokeTex = createSmokeSpriteTexture();
    const sparkTex = createSparkSpriteTexture();

    this.smokePool = new ParticlePool(950, smokeTex, THREE.NormalBlending);
    this.sparkPool = new ParticlePool(420, sparkTex, THREE.AdditiveBlending);
    this.rcsPool = new ParticlePool(220, smokeTex, THREE.NormalBlending);

    this.worldGroup.add(this.smokePool.points, this.sparkPool.points, this.rcsPool.points);

    // Multi-stage RUD plasma fireball sphere
    this.fireballMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.8, 1.35, 0.32),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fireballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), this.fireballMat);
    this.fireballMesh.visible = false;
    this.worldGroup.add(this.fireballMesh);
  }

  private createPlumeMaterial(shellType: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uThrottle: { value: 0 },
        uShellType: { value: shellType },
      },
      vertexShader: METHALOX_VERTEX_SHADER,
      fragmentShader: METHALOX_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }

  reset(): void {
    this.smokePool.clear();
    this.sparkPool.clear();
    this.rcsPool.clear();
    this.fireballAge = -1;
    this.fireballMesh.visible = false;
  }

  triggerCatchSparks(x: number, z: number): void {
    // Metallic sparks & hydraulic steam puff when Mechazilla chopsticks clamp onto catch pins!
    for (let i = 0; i < 65; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 14;
      const side = Math.random() > 0.5 ? 1 : -1;
      this.sparkPool.spawn({
        x: x + (Math.random() - 0.5) * 2.5,
        y: z + (Math.random() - 0.5) * 1.5,
        z: side * (BOOSTER_RADIUS + 0.5) + (Math.random() - 0.5) * 1.5,
        vx: Math.cos(ang) * spd,
        vy: Math.random() * 7 - 2,
        vz: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.75,
        sizeStart: 1.6 + Math.random() * 1.8,
        sizeEnd: 0.2,
        r: 2.2,
        g: 1.4,
        b: 0.45,
        alpha: 0.95,
        drag: 1.2,
        buoyancy: -9.8,
      });
    }
    for (let i = 0; i < 24; i++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      this.rcsPool.spawn({
        x: x + (Math.random() - 0.5) * 3,
        y: z + (Math.random() - 0.5) * 2,
        z: side * (BOOSTER_RADIUS + 0.8),
        vx: (Math.random() - 0.5) * 8,
        vy: 1 + Math.random() * 4,
        vz: side * (4 + Math.random() * 6),
        life: 1.1 + Math.random() * 1.2,
        sizeStart: 3.5,
        sizeEnd: 15,
        r: 0.92,
        g: 0.95,
        b: 1.0,
        alpha: 0.45,
        drag: 1.4,
        buoyancy: 2.2,
      });
    }
  }

  triggerExplosion(x: number, z: number): void {
    this.fireballAge = 0;
    this.fireballMesh.visible = true;
    this.fireballMesh.position.set(x, Math.max(4, z), 0);

    // Dense expanding fiery methalox mushroom + dark soot clouds
    for (let i = 0; i < 140; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.75;
      const spd = 8 + Math.random() * 46;
      const hot = Math.random() > 0.38;
      this.smokePool.spawn({
        x: x + (Math.random() - 0.5) * 8,
        y: Math.max(2, z) + (Math.random() - 0.5) * 6,
        z: (Math.random() - 0.5) * 8,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.abs(Math.cos(phi)) * spd * 0.85 + 4,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        life: 2.2 + Math.random() * 3.0,
        sizeStart: hot ? 10 : 12,
        sizeEnd: hot ? 38 : 52,
        r: hot ? 1.55 : 0.24,
        g: hot ? 0.65 : 0.22,
        b: hot ? 0.16 : 0.2,
        alpha: hot ? 0.72 : 0.62,
        drag: 0.9,
        buoyancy: hot ? 7.5 : 4.0,
      });
    }

    // Incandescent debris sparks flying outward
    for (let i = 0; i < 160; i++) {
      const theta = Math.random() * Math.PI * 2;
      const spd = 16 + Math.random() * 68;
      this.sparkPool.spawn({
        x: x + (Math.random() - 0.5) * 6,
        y: Math.max(2, z) + 2,
        z: (Math.random() - 0.5) * 6,
        vx: Math.cos(theta) * spd,
        vy: 10 + Math.random() * 52,
        vz: Math.sin(theta) * spd,
        life: 1.0 + Math.random() * 1.8,
        sizeStart: 2.8 + Math.random() * 2.4,
        sizeEnd: 0.3,
        r: 2.4,
        g: 1.25,
        b: 0.25,
        alpha: 1.0,
        drag: 0.35,
        buoyancy: -12.0,
      });
    }
  }

  update(state: SimState, time: number, dt: number): void {
    const cThr = state.status === 'crashed' ? 0 : state.throttleActual;
    const oThr = state.status === 'crashed' ? 0 : state.outerThrottle;

    // 1. Update Center 3 Raptor Plumes
    for (let i = 0; i < 3; i++) {
      const dead = state.engineOutActive && i === 1;
      const eff = dead ? 0 : cThr;
      const mat = this.centerCoreMats[i];
      mat.uniforms.uTime.value = time + i * 0.73;
      mat.uniforms.uThrottle.value = eff;
      const mesh = this.centerCoreMeshes[i];
      mesh.visible = eff > 0.02;
      const lenScale = 0.45 + eff * 0.95;
      const radScale = 0.72 + eff * 0.45;
      mesh.scale.set(radScale, lenScale, radScale);
    }

    // Combined outer shear plume
    const activeCenterRatio = state.engineOutActive ? 0.72 : 1.0;
    const cOuterThr = cThr * activeCenterRatio;
    this.centerOuterMat.uniforms.uTime.value = time;
    this.centerOuterMat.uniforms.uThrottle.value = cOuterThr;
    this.centerOuterMesh.visible = cOuterThr > 0.02;
    this.centerOuterMesh.scale.set(0.75 + cOuterThr * 0.45, 0.5 + cOuterThr * 0.9, 0.75 + cOuterThr * 0.45);

    // 2. Update 10-Engine Outer Braking Plume (13-engine burn!)
    this.brakingCoreMat.uniforms.uTime.value = time * 1.1;
    this.brakingCoreMat.uniforms.uThrottle.value = oThr;
    this.brakingCoreMesh.visible = oThr > 0.03;
    this.brakingCoreMesh.scale.set(0.85 + oThr * 0.35, 0.65 + oThr * 0.95, 0.85 + oThr * 0.35);

    this.brakingOuterMat.uniforms.uTime.value = time * 1.05;
    this.brakingOuterMat.uniforms.uThrottle.value = oThr;
    this.brakingOuterMesh.visible = oThr > 0.03;
    this.brakingOuterMesh.scale.set(0.85 + oThr * 0.4, 0.65 + oThr * 1.05, 0.85 + oThr * 0.4);

    // 3. Dynamic Flickering Point Light
    const totalGlow = cOuterThr + oThr * 2.2;
    const flicker = 0.85 + 0.15 * Math.sin(time * 67) + 0.1 * Math.cos(time * 113);
    this.engineLight.intensity = totalGlow * 3600 * flicker;
    // Slight color shift from blue-white (deep throttle) to golden-white (high thrust)
    this.engineLight.color.setRGB(
      1.0,
      0.72 + Math.min(0.22, totalGlow * 0.1),
      0.52 + Math.min(0.35, (1 - cThr) * 0.25)
    );

    // 4. Exhaust Trail, Pad Impingement Steam Blast & RCS Particles
    this.spawnAccum += dt;
    const spawnInterval = 1 / 55;
    if (this.spawnAccum >= spawnInterval && state.status !== 'crashed') {
      this.spawnAccum = 0;

      // Compute exhaust direction in world space (exhaust points along (sin(gimbal - theta), -cos(theta - gimbal)))
      const exAngle = state.theta - state.gimbalActual;
      this.tmpDir.set(-Math.sin(exAngle), -Math.cos(exAngle), 0);
      this.tmpVec.set(state.xBase, state.zBase, 0);

      // Engine-out dark sputter smoke puff on Raptor #2
      if (state.engineOutActive && state.status === 'running' && Math.random() < 0.45) {
        this.smokePool.spawn({
          x: state.xBase + (Math.random() - 0.5) * 1.6,
          y: state.zBase - 1.5,
          z: (Math.random() - 0.5) * 1.6,
          vx: this.tmpDir.x * 16 + (Math.random() - 0.5) * 4,
          vy: this.tmpDir.y * 16,
          vz: (Math.random() - 0.5) * 4,
          life: 0.7 + Math.random() * 0.5,
          sizeStart: 2.2,
          sizeEnd: 9.5,
          r: 0.18,
          g: 0.16,
          b: 0.16,
          alpha: 0.58,
          drag: 1.6,
          buoyancy: 2.0,
        });
      }

      // High-altitude / descent exhaust vapor trail
      if (totalGlow > 0.08) {
        const trailCount = oThr > 0.1 ? 3 : 1;
        for (let k = 0; k < trailCount; k++) {
          const distDown = 14 + Math.random() * (oThr > 0.1 ? 26 : 12);
          this.smokePool.spawn({
            x: this.tmpVec.x + this.tmpDir.x * distDown + (Math.random() - 0.5) * 3.5,
            y: Math.max(1.5, this.tmpVec.y + this.tmpDir.y * distDown),
            z: (Math.random() - 0.5) * 3.5,
            vx: this.tmpDir.x * 24 + (Math.random() - 0.5) * 6,
            vy: this.tmpDir.y * 24 + (Math.random() - 0.5) * 4,
            vz: (Math.random() - 0.5) * 6,
            life: 1.0 + Math.random() * 1.1,
            sizeStart: oThr > 0.1 ? 9 : 5,
            sizeEnd: oThr > 0.1 ? 34 : 20,
            r: 0.95,
            g: 0.88,
            b: 0.82,
            alpha: Math.min(0.42, 0.18 * totalGlow),
            drag: 1.8,
            buoyancy: 2.5,
          });
        }
      }

      // PAD IMPINGEMENT STEAM & DUST BLAST when descending near OLM/concrete (< 120 m)
      if (totalGlow > 0.08 && state.zBase < 120) {
        const proximity = Math.pow(1 - Math.max(0, state.zBase) / 120, 1.35);
        const blastCount = Math.ceil(proximity * 6 * Math.min(1.5, totalGlow));
        // Point where exhaust axis intersects ground (y = 2)
        const hitDist = Math.max(0, (state.zBase - 2) / Math.max(0.25, -this.tmpDir.y));
        const hitX = state.xBase + this.tmpDir.x * hitDist;

        for (let b = 0; b < blastCount; b++) {
          const ang = Math.random() * Math.PI * 2;
          const radialSpd = (14 + Math.random() * 32) * proximity * Math.min(1.4, totalGlow);
          const warmLit = Math.random() < 0.45;
          this.smokePool.spawn({
            x: hitX + Math.cos(ang) * (2 + Math.random() * 7),
            y: 1.5 + Math.random() * 4.5,
            z: Math.sin(ang) * (2 + Math.random() * 7),
            vx: Math.cos(ang) * radialSpd,
            vy: 2.5 + Math.random() * 9.5 * proximity,
            vz: Math.sin(ang) * radialSpd,
            life: 1.6 + Math.random() * 1.8,
            sizeStart: 7 + proximity * 8,
            sizeEnd: 32 + proximity * 26,
            r: warmLit ? 1.12 : 0.86,
            g: warmLit ? 0.9 : 0.86,
            b: warmLit ? 0.72 : 0.88,
            alpha: 0.22 + proximity * 0.36,
            drag: 1.15,
            buoyancy: 3.4,
          });
        }

        // Occasional hot sparks kicked off the steel deluge plate
        if (proximity > 0.35 && Math.random() < 0.55) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 12 + Math.random() * 24;
          this.sparkPool.spawn({
            x: hitX + (Math.random() - 0.5) * 6,
            y: 2.5,
            z: (Math.random() - 0.5) * 6,
            vx: Math.cos(ang) * spd,
            vy: 6 + Math.random() * 14,
            vz: Math.sin(ang) * spd,
            life: 0.45 + Math.random() * 0.55,
            sizeStart: 1.8,
            sizeEnd: 0.2,
            r: 2.2,
            g: 1.3,
            b: 0.35,
            alpha: 0.9,
            drag: 0.6,
            buoyancy: -9.8,
          });
        }
      }

      // Cold-gas Nitrogen RCS puffs near top of booster (y = RCS_HEIGHT = 67.5m)
      if (Math.abs(state.rcsCommand) > 0.14 && state.status === 'running') {
        // Positive rcsCommand = clockwise torque -> top thrusters push nose RIGHT (+n) -> gas shoots LEFT (-n)!
        const jetSign = state.rcsCommand > 0 ? -1 : 1;
        const sinT = Math.sin(state.theta);
        const cosT = Math.cos(state.theta);
        const rcsX = state.xBase + RCS_HEIGHT * sinT + jetSign * BOOSTER_RADIUS * cosT;
        const rcsY = state.zBase + RCS_HEIGHT * cosT - jetSign * BOOSTER_RADIUS * sinT;
        const mag = Math.abs(state.rcsCommand);

        this.rcsPool.spawn({
          x: rcsX,
          y: rcsY,
          z: (Math.random() - 0.5) * 0.8,
          vx: state.vx + jetSign * cosT * (18 + mag * 16),
          vy: state.vz - jetSign * sinT * (18 + mag * 16),
          vz: (Math.random() - 0.5) * 3,
          life: 0.32 + Math.random() * 0.25,
          sizeStart: 1.8,
          sizeEnd: 8.5,
          r: 0.94,
          g: 0.98,
          b: 1.0,
          alpha: 0.38 * mag,
          drag: 2.2,
          buoyancy: 0.5,
        });
      }
    }

    // 5. Update RUD Fireball expansion
    if (this.fireballAge >= 0) {
      this.fireballAge += dt;
      const t = this.fireballAge;
      if (t > 2.2) {
        this.fireballMesh.visible = false;
        this.fireballAge = -1;
      } else {
        const radius = 5 + Math.pow(t, 0.55) * 36;
        this.fireballMesh.scale.setScalar(radius);
        this.fireballMat.opacity = Math.max(0, (1 - t / 2.2) * 0.92);
        this.engineLight.intensity = Math.max(0, (1 - t / 1.8) * 18000);
        this.engineLight.color.setHex(0xff7b29);
      }
    }

    // 6. Advance particle pools
    this.smokePool.update(dt, state.windX);
    this.sparkPool.update(dt, state.windX * 0.3);
    this.rcsPool.update(dt, state.windX);
  }
}
