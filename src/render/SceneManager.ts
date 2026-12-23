import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CATCH_Z_PINS } from '../sim/constants';
import type { CameraMode, GhostPoint, LightingPreset, SimState } from '../sim/types';
import { SuperHeavyBooster } from './booster';
import { StarbaseEnvironment } from './environment';
import { EngineeringOverlays3D } from './overlays3d';
import { RaptorPlumeSystem } from './plume';
import { MechazillaTower } from './tower';

export class SceneManager {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private controls: OrbitControls;

  private environment: StarbaseEnvironment;
  private tower: MechazillaTower;
  private booster: SuperHeavyBooster;
  private plume: RaptorPlumeSystem;
  private overlays: EngineeringOverlays3D;

  private cameraMode: CameraMode = 'tracking';
  private userOrbiting = false;
  private clockTime = 0;
  private shakeIntensity = 0;
  private resizeObserver: ResizeObserver;

  private smoothCamPos = new THREE.Vector3(65, 118, 225);
  private smoothCamTarget = new THREE.Vector3(0, 95, 0);
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();

  constructor(private container: HTMLElement) {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.8, 12000);
    this.camera.position.copy(this.smoothCamPos);

    // Post-processing pipeline with HDR UnrealBloomPass for blinding Raptor Mach diamonds & sparks
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.52, 0.62, 0.88);
    this.composer.addPass(this.bloomPass);

    // OrbitControls for optional free inspection
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 24;
    this.controls.maxDistance = 1600;
    this.controls.addEventListener('start', () => {
      if (this.cameraMode !== 'fincam') {
        this.userOrbiting = true;
      }
    });

    // Assemble Starbase 3D world
    this.environment = new StarbaseEnvironment(this.scene, this.renderer);
    this.tower = new MechazillaTower();
    this.scene.add(this.tower.group);

    this.booster = new SuperHeavyBooster();
    this.scene.add(this.booster.root);

    this.plume = new RaptorPlumeSystem(this.booster);
    this.scene.add(this.plume.worldGroup);

    this.overlays = new EngineeringOverlays3D();
    this.scene.add(this.overlays.group);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.userOrbiting = false;
    this.controls.enabled = mode !== 'fincam';
    if (mode === 'ortho2d') {
      this.camera.fov = 22;
      this.camera.updateProjectionMatrix();
    } else if (mode === 'fincam') {
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
    } else {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
    }
  }

  resetCamera(): void {
    this.userOrbiting = false;
  }

  setLightingPreset(preset: LightingPreset): void {
    this.environment.setLightingPreset(preset);
    this.bloomPass.strength = preset === 'night' ? 0.68 : 0.5;
  }

  setOverlaysVisible(visible: boolean): void {
    this.overlays.setVisible(visible);
  }

  setCorridor(points: { x: number; z: number }[]): void {
    this.overlays.setCorridor(points);
  }

  setGhostTrail(points: GhostPoint[]): void {
    this.overlays.setGhostTrail(points);
  }

  resetEffects(): void {
    this.plume.reset();
    this.shakeIntensity = 0;
  }

  triggerCatch(x: number, z: number): void {
    this.plume.triggerCatchSparks(x, z);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
  }

  triggerExplosion(x: number, z: number): void {
    this.plume.triggerExplosion(x, z);
    this.shakeIntensity = 2.6;
  }

  render(state: SimState, dt: number): void {
    this.clockTime += dt;

    this.environment.update(this.clockTime, dt, state.windX);
    this.tower.update(state, this.clockTime, dt);
    this.booster.update(state);
    this.plume.update(state, this.clockTime, dt);
    this.overlays.update(state, dt);

    // Update camera
    this.updateCamera(state, dt);

    // Render with HDR Bloom
    this.composer.render();
  }

  private updateCamera(state: SimState, dt: number): void {
    const tLerp = Math.min(1, dt * 4.5);

    if (this.cameraMode === 'fincam') {
      // Iconic SpaceX onboard booster grid-fin camera looking down the stainless steel hull!
      this.booster.root.updateMatrixWorld(true);
      this.booster.finCamAnchor.getWorldPosition(this.tmpA);
      this.booster.finCamTarget.getWorldPosition(this.tmpB);
      this.camera.position.copy(this.tmpA);
      this.camera.lookAt(this.tmpB);
      this.applyCameraShake(state, dt, 0.12);
      return;
    }

    if (this.userOrbiting) {
      this.controls.update();
      return;
    }

    if (this.cameraMode === 'tower') {
      // Dramatic chopsticks-level upward/side telephoto angle
      this.tmpA.set(22, CATCH_Z_PINS - 8, 62);
      this.tmpB.set(
        state.xCm * 0.65,
        Math.max(40, state.zCm * 0.72 + CATCH_Z_PINS * 0.28),
        0
      );
    } else if (this.cameraMode === 'ortho2d') {
      // Long-focal-length clean engineering 2D side-profile (near-zero perspective distortion!)
      const spanZ = Math.max(175, state.zPins + 55);
      const midX = state.xCm * 0.45 - 6;
      const midY = Math.max(82, (state.zCm + CATCH_Z_PINS) * 0.5);
      const dist = Math.max(460, spanZ * 2.4);
      this.tmpA.set(midX, midY, dist);
      this.tmpB.set(midX, midY, 0);
    } else {
      // Default SpaceX Webcast Tracking Camera
      if (state.status === 'caught') {
        // Triumphant slow cinematic orbit around caught booster in Mechazilla arms!
        const ang = 0.25 + state.postEventTime * 0.22;
        this.tmpA.set(
          Math.sin(ang) * 148 - 6,
          CATCH_Z_PINS + 14,
          Math.cos(ang) * 148
        );
        this.tmpB.set(-4, CATCH_Z_PINS - 12, 0);
      } else {
        const alt = Math.max(state.zCm, 75);
        const dist = Math.min(540, Math.max(175, alt * 1.15 + Math.abs(state.xCm) * 1.35 + 85));
        const targetX = state.xCm * 0.6 - 5;
        const targetY = Math.max(70, state.zCm * 0.75 + 22);
        this.tmpA.set(targetX + dist * 0.28, Math.max(42, targetY * 0.78 + 25), dist);
        this.tmpB.set(targetX, targetY, 0);
      }
    }

    this.smoothCamPos.lerp(this.tmpA, tLerp);
    this.smoothCamTarget.lerp(this.tmpB, tLerp);

    this.camera.position.copy(this.smoothCamPos);
    this.controls.target.copy(this.smoothCamTarget);
    this.camera.lookAt(this.smoothCamTarget);

    this.applyCameraShake(state, dt, 1.0);
  }

  private applyCameraShake(state: SimState, dt: number, scale: number): void {
    // Acoustic Raptor engine rumble proportional to thrust & proximity
    const distToCam = this.camera.position.distanceTo(new THREE.Vector3(state.xBase, state.zBase, 0));
    const thrustFactor = (state.thrustN / 1e7) * (150 / Math.max(45, distToCam));
    const rumble = state.status === 'running' ? Math.min(0.45, thrustFactor * 0.22) : 0;

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.6);
    const totalShake = (rumble + this.shakeIntensity) * scale;

    if (totalShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * totalShake * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * totalShake * 1.4;
    }
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.environment.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
