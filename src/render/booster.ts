import * as THREE from 'three';
import {
  BOOSTER_HEIGHT,
  BOOSTER_RADIUS,
  CATCH_PINS_HEIGHT,
  GRID_FINS_HEIGHT,
} from '../sim/constants';
import type { SimState } from '../sim/types';
import { createStainlessSteelTextures } from './textures';

export class SuperHeavyBooster {
  /** Root positioned at booster base (xBase, zBase, 0) and rotated by rotation.z = -theta */
  readonly root = new THREE.Group();
  /** Gimballing center-3 Raptor engine cluster pivot (rotated by rotation.z = +gimbalActual) */
  readonly centerEnginePivot = new THREE.Group();
  /** Outer 10-engine ring anchor (fixed to hull, used for 13-engine braking plume) */
  readonly outerEngineMount = new THREE.Group();
  /** Anchor for iconic SpaceX onboard grid-fin camera */
  readonly finCamAnchor = new THREE.Object3D();
  readonly finCamTarget = new THREE.Object3D();

  private gridFinPivots: THREE.Group[] = [];
  private centerThroatMats: THREE.MeshBasicMaterial[] = [];
  private midThroatMats: THREE.MeshBasicMaterial[] = [];

  constructor() {
    const steelTex = createStainlessSteelTextures();

    const hullMat = new THREE.MeshStandardMaterial({
      map: steelTex.map,
      roughnessMap: steelTex.roughnessMap,
      bumpMap: steelTex.bumpMap,
      bumpScale: 0.16,
      metalness: 0.9,
      roughness: 0.26,
      envMapIntensity: 1.35,
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1d232b,
      metalness: 0.78,
      roughness: 0.42,
    });

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x3b424d,
      metalness: 0.85,
      roughness: 0.38,
    });

    const nozzleMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f38,
      metalness: 0.86,
      roughness: 0.34,
    });

    // =========================================================================
    // 1. 71m x 9m STAINLESS STEEL FUSELAGE (y = 0 at engine skirt -> y = 68m)
    // =========================================================================
    const mainBodyH = BOOSTER_HEIGHT - 3.0; // 68 m body + 3 m hot-stage ring
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(BOOSTER_RADIUS, BOOSTER_RADIUS, mainBodyH, 40, 1, false),
      hullMat
    );
    body.position.y = mainBodyH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    // Top forward dome cap inside hot-stage ring
    const forwardDome = new THREE.Mesh(
      new THREE.SphereGeometry(BOOSTER_RADIUS * 0.96, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      darkMetalMat
    );
    forwardDome.position.y = mainBodyH - 0.5;
    forwardDome.scale.y = 0.55;
    this.root.add(forwardDome);

    // =========================================================================
    // 2. HOT-STAGING RING LATTICE (y = 68m -> 71m)
    // =========================================================================
    const topRing = new THREE.Mesh(
      new THREE.TorusGeometry(BOOSTER_RADIUS * 0.98, 0.24, 10, 36),
      titaniumMat
    );
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = BOOSTER_HEIGHT - 0.2;
    this.root.add(topRing);

    const ventCount = 24;
    const strutGeo = new THREE.BoxGeometry(0.18, 2.9, 0.24);
    for (let i = 0; i < ventCount; i++) {
      const ang = (i / ventCount) * Math.PI * 2;
      const strut = new THREE.Mesh(strutGeo, titaniumMat);
      strut.position.set(
        Math.cos(ang) * (BOOSTER_RADIUS - 0.12),
        mainBodyH + 1.45,
        Math.sin(ang) * (BOOSTER_RADIUS - 0.12)
      );
      strut.rotation.y = -ang;
      this.root.add(strut);
    }

    // =========================================================================
    // 3. RACEWAYS, AERODYNAMIC CHINES & CATCH PINS (at y = 63 m on +/- Z)
    // =========================================================================
    // Vertical black raceway conduits running down the sides
    for (const ang of [Math.PI * 0.18, Math.PI * 1.18]) {
      const raceway = new THREE.Mesh(new THREE.BoxGeometry(0.45, mainBodyH - 6, 0.55), darkMetalMat);
      raceway.position.set(
        Math.cos(ang) * (BOOSTER_RADIUS + 0.12),
        mainBodyH / 2,
        Math.sin(ang) * (BOOSTER_RADIUS + 0.12)
      );
      raceway.rotation.y = -ang;
      this.root.add(raceway);
    }

    // Aerodynamic COPV chines on +X and -X near lower-mid body
    for (const side of [-1, 1]) {
      const chine = new THREE.Mesh(new THREE.BoxGeometry(0.75, 22, 1.3), darkMetalMat);
      chine.position.set(side * (BOOSTER_RADIUS + 0.2), 20, 0);
      this.root.add(chine);
    }

    // Twin heavy Catch Pins (load points that rest on Mechazilla chopsticks at +/- Z)
    const pinGeo = new THREE.CylinderGeometry(0.42, 0.52, 1.65, 14);
    for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(pinGeo, titaniumMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, CATCH_PINS_HEIGHT, side * (BOOSTER_RADIUS + 0.65));
      this.root.add(pin);

      // Structural load pad behind catch pin
      const pad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 0.5), darkMetalMat);
      pad.position.set(0, CATCH_PINS_HEIGHT, side * (BOOSTER_RADIUS + 0.08));
      this.root.add(pad);
    }

    // =========================================================================
    // 4. 4 ANIMATED TITANIUM WAFFLE GRID FINS (at y = 65.5 m)
    // =========================================================================
    const finAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (const ang of finAngles) {
      const mount = new THREE.Group();
      mount.position.set(
        Math.cos(ang) * (BOOSTER_RADIUS + 0.1),
        GRID_FINS_HEIGHT,
        Math.sin(ang) * (BOOSTER_RADIUS + 0.1)
      );
      mount.rotation.y = -ang;

      // Actuator housing fairing
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.5), darkMetalMat);
      mount.add(housing);

      // Pivoting waffle grid fin extending radially along +X of mount
      const finPivot = new THREE.Group();
      finPivot.position.set(0.55, 0, 0);

      // Outer titanium frame (3.8m span x 2.8m chord x 0.45m thickness)
      const span = 3.9;
      const chord = 2.9;
      const frameParts: [number, number, number, number, number, number][] = [
        [span / 2, 0, chord / 2, span, 0.45, 0.16],
        [span / 2, 0, -chord / 2, span, 0.45, 0.16],
        [span, 0, 0, 0.16, 0.45, chord],
        [0.15, 0, 0, 0.28, 0.5, chord],
      ];
      for (const [x, y, z, sx, sy, sz] of frameParts) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), titaniumMat);
        bar.position.set(x, y, z);
        finPivot.add(bar);
      }
      // Internal waffle lattice ribs
      for (let rx = 0.8; rx < span - 0.3; rx += 0.78) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, chord - 0.2), titaniumMat);
        rib.position.set(rx, 0, 0);
        finPivot.add(rib);
      }
      for (let rz = -chord / 2 + 0.55; rz < chord / 2 - 0.3; rz += 0.58) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(span - 0.3, 0.38, 0.08), titaniumMat);
        rib.position.set(span / 2, 0, rz);
        finPivot.add(rib);
      }

      mount.add(finPivot);
      this.gridFinPivots.push(finPivot);
      this.root.add(mount);
    }

    // =========================================================================
    // 5. AFT ENGINE BAY & 33 RAPTOR ENGINES (20 outer + 10 mid + 3 gimballing)
    // =========================================================================
    const heatShield = new THREE.Mesh(
      new THREE.CylinderGeometry(BOOSTER_RADIUS * 0.99, BOOSTER_RADIUS * 0.99, 0.6, 32),
      darkMetalMat
    );
    heatShield.position.y = 0.2;
    this.root.add(heatShield);

    const bellGeo = new THREE.CylinderGeometry(0.32, 0.62, 1.55, 14, 1, true);
    const throatGeo = new THREE.CircleGeometry(0.56, 14);

    // 20 Outer Ring Raptors (shut down during landing, visible silhouette)
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const bell = new THREE.Mesh(bellGeo, nozzleMat);
      bell.position.set(Math.cos(ang) * 3.72, -0.6, Math.sin(ang) * 3.72);
      this.root.add(bell);
    }

    // 10 Middle Ring Raptors (fire during 13-engine braking burn!)
    this.outerEngineMount.position.set(0, -1.25, 0);
    this.root.add(this.outerEngineMount);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const rx = Math.cos(ang) * 2.25;
      const rz = Math.sin(ang) * 2.25;
      const bell = new THREE.Mesh(bellGeo, nozzleMat);
      bell.position.set(rx, -0.65, rz);
      this.root.add(bell);

      const tMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.05, 0.05, 0.06),
        side: THREE.DoubleSide,
      });
      const throat = new THREE.Mesh(throatGeo, tMat);
      throat.rotation.x = Math.PI / 2;
      throat.position.set(rx, -1.35, rz);
      this.root.add(throat);
      this.midThroatMats.push(tMat);
    }

    // 3 Central Gimballing Raptors (mounted inside centerEnginePivot!)
    this.centerEnginePivot.position.set(0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const rx = Math.cos(ang) * 0.88;
      const rz = Math.sin(ang) * 0.88;
      const bell = new THREE.Mesh(bellGeo, nozzleMat);
      bell.position.set(rx, -0.75, rz);
      this.centerEnginePivot.add(bell);

      const tMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.1, 0.1, 0.1),
        side: THREE.DoubleSide,
      });
      const throat = new THREE.Mesh(throatGeo, tMat);
      throat.rotation.x = Math.PI / 2;
      throat.position.set(rx, -1.48, rz);
      this.centerEnginePivot.add(throat);
      this.centerThroatMats.push(tMat);
    }
    this.root.add(this.centerEnginePivot);

    // =========================================================================
    // 6. ONBOARD FIN CAMERA ANCHORS (Iconic SpaceX webcast angle looking down!)
    // =========================================================================
    this.finCamAnchor.position.set(BOOSTER_RADIUS + 2.6, 67.5, 4.2);
    this.finCamTarget.position.set(-4.0, 12.0, 0.0);
    this.root.add(this.finCamAnchor, this.finCamTarget);
  }

  update(state: SimState): void {
    // Exact coordinate & sign convention:
    // Physics (xBase, zBase) -> Three.js (X, Y, 0)
    // Positive theta (clockwise / nose right) -> rotation.z = -theta
    this.root.position.set(state.xBase, state.zBase, 0);
    this.root.rotation.z = -state.theta;

    // Positive gimbalActual (clockwise torque) -> exhaust points local +X -> rotation.z = +gimbalActual
    this.centerEnginePivot.rotation.z = state.gimbalActual;

    // Animate 4 titanium grid fins pitching with aerodynamic control command
    for (let i = 0; i < this.gridFinPivots.length; i++) {
      const sign = i === 0 || i === 3 ? 1 : -1;
      this.gridFinPivots[i].rotation.x = state.gridFinDeflect * sign * 1.4;
    }

    // Incandescent HDR nozzle throat glow for center 3 Raptors (Raptor #2 goes dark on engine-out!)
    const cGlow = state.throttleActual;
    for (let i = 0; i < this.centerThroatMats.length; i++) {
      const dead = state.engineOutActive && i === 1;
      if (dead || cGlow < 0.03) {
        this.centerThroatMats[i].color.setRGB(0.06, 0.05, 0.05);
      } else {
        const k = 0.8 + cGlow * 2.2;
        this.centerThroatMats[i].color.setRGB(1.1 * k, 1.05 * k, 1.55 * k);
      }
    }

    // Incandescent throat glow for 10 middle braking Raptors (13-engine phase!)
    const oGlow = state.outerThrottle;
    for (let i = 0; i < this.midThroatMats.length; i++) {
      if (oGlow < 0.03) {
        this.midThroatMats[i].color.setRGB(0.05, 0.05, 0.06);
      } else {
        const k = 0.7 + oGlow * 2.1;
        this.midThroatMats[i].color.setRGB(1.15 * k, 1.0 * k, 1.5 * k);
      }
    }
  }
}
