import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { LightingPreset } from '../sim/types';
import { createPadApronTexture, createTerrainTexture } from './textures';

export class StarbaseEnvironment {
  readonly group = new THREE.Group();
  private sky: Sky;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private nightSpot1: THREE.SpotLight;
  private nightSpot2: THREE.SpotLight;
  private starfield: THREE.Points;
  private waterMaterial: THREE.ShaderMaterial;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private sunDir = new THREE.Vector3();

  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();

    // 1. Physical Atmospheric Sky Dome
    this.sky = new Sky();
    this.sky.scale.setScalar(8000);
    this.group.add(this.sky);

    // 2. Lights
    this.sunLight = new THREE.DirectionalLight(0xffdfb8, 3.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 700;
    const sc = 160;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = 240;
    this.sunLight.shadow.camera.bottom = -40;
    this.sunLight.shadow.bias = -0.0005;
    this.group.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x8bb6e8, 0x5c4632, 0.9);
    this.group.add(this.hemiLight);

    this.fillLight = new THREE.DirectionalLight(0x7aa4d6, 0.7);
    this.fillLight.position.set(-140, 80, 120);
    this.group.add(this.fillLight);

    // Stadium floodlights (active in Night mode)
    this.nightSpot1 = new THREE.SpotLight(0xfff1dc, 0, 420, Math.PI / 3.4, 0.55, 1.1);
    this.nightSpot1.position.set(-52, 22, 68);
    this.nightSpot1.target.position.set(-8, 78, 0);
    this.group.add(this.nightSpot1, this.nightSpot1.target);

    this.nightSpot2 = new THREE.SpotLight(0xdbeafe, 0, 420, Math.PI / 3.2, 0.5, 1.1);
    this.nightSpot2.position.set(55, 18, 55);
    this.nightSpot2.target.position.set(0, 75, 0);
    this.group.add(this.nightSpot2, this.nightSpot2.target);

    // 3. Starfield for Night mode
    this.starfield = this.buildStarfield();
    this.group.add(this.starfield);

    // 4. Boca Chica coastal land + Starbase concrete pad apron
    const terrainTex = createTerrainTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: terrainTex,
      roughness: 0.92,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(-480, -0.05, 0);
    ground.receiveShadow = true;
    this.group.add(ground);

    // Concrete Starbase Stage 0 Pad Apron
    const apronTex = createPadApronTexture();
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.82,
      metalness: 0.08,
    });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(170, 150), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(-12, 0.02, 0);
    apron.receiveShadow = true;
    this.group.add(apron);

    // 5. Gulf of Mexico animated shimmering water to the East (+X)
    this.waterMaterial = this.createGulfWaterMaterial();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(4500, 4500), this.waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(2380, -0.2, 0);
    this.group.add(water);

    // 6. Distant Starbase Cryogenic Tank Farm (LOX/CH4 vertical silos & spheres)
    this.buildTankFarm();

    // 7. Distant coastal dune berm
    const bermMat = new THREE.MeshStandardMaterial({ color: 0x7a6b54, roughness: 0.95 });
    const berm = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 1200), bermMat);
    berm.position.set(125, 0.8, 0);
    this.group.add(berm);

    this.scene.add(this.group);
    this.setLightingPreset('sunset');
  }

  private buildStarfield(): THREE.Points {
    const count = 1400;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const r = 3200;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe2ecff,
      size: 6.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private buildTankFarm(): void {
    const farm = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.25,
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.6,
    });

    // Vertical cryogenic GSE tanks (Starbase style)
    const tankPositions = [
      [-68, -42],
      [-80, -42],
      [-92, -42],
      [-104, -42],
      [-74, -60],
      [-88, -60],
      [-102, -60],
    ];
    const cylGeo = new THREE.CylinderGeometry(4.2, 4.2, 26, 18);
    const domeGeo = new THREE.SphereGeometry(4.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);

    for (const [tx, tz] of tankPositions) {
      const tank = new THREE.Mesh(cylGeo, whiteMat);
      tank.position.set(tx, 13, tz);
      tank.castShadow = true;
      tank.receiveShadow = true;
      farm.add(tank);

      const dome = new THREE.Mesh(domeGeo, whiteMat);
      dome.position.set(tx, 26, tz);
      farm.add(dome);
    }

    // Two large spherical cryo tanks
    const sphereGeo = new THREE.SphereGeometry(7.2, 22, 16);
    for (const [sx, sz] of [
      [-55, -72],
      [-74, -84],
    ]) {
      const sp = new THREE.Mesh(sphereGeo, whiteMat);
      sp.position.set(sx, 11, sz);
      sp.castShadow = true;
      farm.add(sp);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 5, 10), darkSteel);
      base.position.set(sx, 2.5, sz);
      farm.add(base);
    }

    // Horizontal methane/LOX subcoolers & piping berm
    const berm = new THREE.Mesh(new THREE.BoxGeometry(58, 6, 4), darkSteel);
    berm.position.set(-85, 3, -24);
    farm.add(berm);

    // Distant Starbase Mega Bay silhouette on the western horizon
    const megaBay = new THREE.Mesh(
      new THREE.BoxGeometry(45, 112, 45),
      new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.75, metalness: 0.3 })
    );
    megaBay.position.set(-680, 56, -240);
    farm.add(megaBay);

    this.group.add(farm);
  }

  private createGulfWaterMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.6, 0.2, -0.7).normalize() },
        uSunColor: { value: new THREE.Color(0xffb46b) },
        uWaterDeep: { value: new THREE.Color(0x0b2538) },
        uWaterShallow: { value: new THREE.Color(0x1b4f68) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uWaterDeep;
        uniform vec3 uWaterShallow;
        varying vec3 vWorldPos;

        void main() {
          vec2 p = vWorldPos.xz * 0.045;
          float w1 = sin(p.x * 1.4 + uTime * 0.9 + sin(p.y * 0.8)) * 0.5;
          float w2 = cos(p.y * 2.1 - uTime * 1.3 + p.x * 0.7) * 0.35;
          float w3 = sin((p.x - p.y) * 3.4 + uTime * 1.9) * 0.15;
          vec3 n = normalize(vec3((w1 + w3) * 0.12, 1.0, (w2 - w3) * 0.12));

          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.5);
          vec3 col = mix(uWaterShallow, uWaterDeep, clamp((vWorldPos.x - 130.0) / 900.0, 0.0, 1.0));

          // Sun specular shimmer on Gulf waves
          vec3 halfVec = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(n, halfVec), 0.0), 96.0);
          col += uSunColor * spec * 1.4;
          col = mix(col, uSunColor * 0.45 + vec3(0.12, 0.18, 0.28), fresnel * 0.55);

          // Horizon fog blend
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(dist * 0.00055, 2.0));
          col = mix(col, uSunColor * 0.28 + vec3(0.08, 0.1, 0.15), clamp(fogFactor, 0.0, 0.88));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }

  setLightingPreset(preset: LightingPreset): void {
    const uniforms = this.sky.material.uniforms;

    if (preset === 'sunset') {
      // Iconic IFT-5 Boca Chica golden hour
      uniforms['turbidity'].value = 8.5;
      uniforms['rayleigh'].value = 2.6;
      uniforms['mieCoefficient'].value = 0.008;
      uniforms['mieDirectionalG'].value = 0.86;
      const phi = THREE.MathUtils.degToRad(90 - 7.5); // 7.5° elevation
      const theta = THREE.MathUtils.degToRad(118); // Sun over Gulf of Mexico
      this.sunDir.setFromSphericalCoords(1, phi, theta);
      uniforms['sunPosition'].value.copy(this.sunDir);

      this.sunLight.position.copy(this.sunDir).multiplyScalar(380);
      this.sunLight.color.setHex(0xffb570);
      this.sunLight.intensity = 3.4;

      this.hemiLight.color.setHex(0x88b4e6);
      this.hemiLight.groundColor.setHex(0x6c4c34);
      this.hemiLight.intensity = 0.95;

      this.fillLight.color.setHex(0x6e98c9);
      this.fillLight.intensity = 0.8;

      this.nightSpot1.intensity = 0;
      this.nightSpot2.intensity = 0;
      (this.starfield.material as THREE.PointsMaterial).opacity = 0;

      this.scene.fog = new THREE.FogExp2(0x4b4248, 0.00038);
      this.waterMaterial.uniforms.uSunColor.value.setHex(0xff9e52);
      this.waterMaterial.uniforms.uWaterDeep.value.setHex(0x0c2136);
      this.waterMaterial.uniforms.uWaterShallow.value.setHex(0x1f495e);
    } else if (preset === 'day') {
      uniforms['turbidity'].value = 3.2;
      uniforms['rayleigh'].value = 1.4;
      uniforms['mieCoefficient'].value = 0.004;
      uniforms['mieDirectionalG'].value = 0.78;
      const phi = THREE.MathUtils.degToRad(90 - 44);
      const theta = THREE.MathUtils.degToRad(142);
      this.sunDir.setFromSphericalCoords(1, phi, theta);
      uniforms['sunPosition'].value.copy(this.sunDir);

      this.sunLight.position.copy(this.sunDir).multiplyScalar(420);
      this.sunLight.color.setHex(0xfff7ea);
      this.sunLight.intensity = 3.6;

      this.hemiLight.color.setHex(0xa8d4ff);
      this.hemiLight.groundColor.setHex(0x7c705e);
      this.hemiLight.intensity = 1.15;

      this.fillLight.color.setHex(0xcbe2ff);
      this.fillLight.intensity = 0.75;

      this.nightSpot1.intensity = 0;
      this.nightSpot2.intensity = 0;
      (this.starfield.material as THREE.PointsMaterial).opacity = 0;

      this.scene.fog = new THREE.FogExp2(0x8cb8d8, 0.00024);
      this.waterMaterial.uniforms.uSunColor.value.setHex(0xffffff);
      this.waterMaterial.uniforms.uWaterDeep.value.setHex(0x093556);
      this.waterMaterial.uniforms.uWaterShallow.value.setHex(0x166d85);
    } else {
      // Dramatic Starbase Night Launch / Catch
      uniforms['turbidity'].value = 2.0;
      uniforms['rayleigh'].value = 0.15;
      uniforms['mieCoefficient'].value = 0.001;
      uniforms['mieDirectionalG'].value = 0.7;
      const phi = THREE.MathUtils.degToRad(90 + 18); // Sun below horizon
      const theta = THREE.MathUtils.degToRad(120);
      this.sunDir.setFromSphericalCoords(1, phi, theta);
      uniforms['sunPosition'].value.copy(this.sunDir);

      this.sunLight.position.set(140, 220, 180);
      this.sunLight.color.setHex(0x6b8ec4);
      this.sunLight.intensity = 0.45;

      this.hemiLight.color.setHex(0x1b2b48);
      this.hemiLight.groundColor.setHex(0x10141c);
      this.hemiLight.intensity = 0.65;

      this.fillLight.color.setHex(0x4b6a96);
      this.fillLight.intensity = 0.4;

      this.nightSpot1.intensity = 4200;
      this.nightSpot2.intensity = 3600;
      (this.starfield.material as THREE.PointsMaterial).opacity = 0.85;

      this.scene.fog = new THREE.FogExp2(0x070b14, 0.00048);
      this.waterMaterial.uniforms.uSunColor.value.setHex(0x4a7ab5);
      this.waterMaterial.uniforms.uWaterDeep.value.setHex(0x030812);
      this.waterMaterial.uniforms.uWaterShallow.value.setHex(0x071524);
    }

    this.waterMaterial.uniforms.uSunDir.value.copy(this.sunDir).normalize();

    // Re-bake HDR PMREM environment map from the Sky so stainless steel reflects accurately
    this.rebuildEnvMap(preset);
  }

  private rebuildEnvMap(preset: LightingPreset): void {
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(1000);
    const srcU = this.sky.material.uniforms;
    const dstU = envSky.material.uniforms;
    dstU['turbidity'].value = srcU['turbidity'].value;
    dstU['rayleigh'].value = srcU['rayleigh'].value;
    dstU['mieCoefficient'].value = srcU['mieCoefficient'].value;
    dstU['mieDirectionalG'].value = srcU['mieDirectionalG'].value;
    dstU['sunPosition'].value.copy(srcU['sunPosition'].value);
    envScene.add(envSky);

    // Add a warm/cool bounce floor in the env scene so underside steel reflections look rich
    const floorColor = preset === 'night' ? 0x162236 : preset === 'sunset' ? 0x5c4230 : 0x5c6870;
    const envFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshBasicMaterial({ color: floorColor })
    );
    envFloor.rotation.x = -Math.PI / 2;
    envFloor.position.y = -20;
    envScene.add(envFloor);

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = this.pmremGenerator.fromScene(envScene, 0.02);
    this.scene.environment = this.envRenderTarget.texture;
  }

  update(time: number): void {
    this.waterMaterial.uniforms.uTime.value = time;
  }

  dispose(): void {
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
  }
}
