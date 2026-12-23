import * as THREE from 'three';
import {
  CATCH_X,
  CATCH_Z_PINS,
  OLM_DECK_HEIGHT,
  TOWER_CENTER_X,
  TOWER_EAST_FACE_X,
  TOWER_HALF_WIDTH,
  TOWER_HEIGHT,
} from '../sim/constants';
import type { SimState } from '../sim/types';

export class MechazillaTower {
  readonly group = new THREE.Group();
  private armFrontPivot = new THREE.Group();
  private armBackPivot = new THREE.Group();
  private carriageGroup = new THREE.Group();
  private faaBeaconMat: THREE.MeshBasicMaterial;
  private statusLightMat: THREE.MeshBasicMaterial;
  private currentArmAngle = 0.32; // rad open (~18 deg)

  constructor() {
    const steelDark = new THREE.MeshStandardMaterial({
      color: 0x262d36,
      metalness: 0.72,
      roughness: 0.44,
    });
    const steelMid = new THREE.MeshStandardMaterial({
      color: 0x3b4450,
      metalness: 0.78,
      roughness: 0.36,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x62676d,
      roughness: 0.9,
      metalness: 0.05,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.4,
      roughness: 0.4,
    });

    // =========================================================================
    // 1. 146m MECHAZILLA STEEL TRUSS TOWER at TOWER_CENTER_X (-22.5 m)
    // =========================================================================
    const towerGroup = new THREE.Group();
    towerGroup.position.set(TOWER_CENTER_X, 0, 0);

    // Massive concrete plinth base
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(TOWER_HALF_WIDTH * 2.6, 5.0, TOWER_HALF_WIDTH * 2.6),
      concreteMat
    );
    plinth.position.y = 2.5;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    towerGroup.add(plinth);

    const w = TOWER_HALF_WIDTH; // 4.0 m -> 8m x 8m steel tower shaft
    const colGeo = new THREE.BoxGeometry(0.95, TOWER_HEIGHT, 0.95);
    const corners: [number, number][] = [
      [-w, -w],
      [w, -w],
      [w, w],
      [-w, w],
    ];
    for (const [cx, cz] of corners) {
      const col = new THREE.Mesh(colGeo, steelDark);
      col.position.set(cx, TOWER_HEIGHT / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      towerGroup.add(col);
    }

    // Internal elevator / plumbing core
    const core = new THREE.Mesh(new THREE.BoxGeometry(2.6, TOWER_HEIGHT - 8, 2.6), steelDark);
    core.position.set(-0.6, (TOWER_HEIGHT - 8) / 2 + 4, 0);
    towerGroup.add(core);

    // 10-segment structural horizontal rings + X-bracing diagonals on all 4 faces
    const tiers = 10;
    const tierH = (TOWER_HEIGHT - 6) / tiers;
    const horizBeamX = new THREE.BoxGeometry(w * 2, 0.55, 0.55);
    const horizBeamZ = new THREE.BoxGeometry(0.55, 0.55, w * 2);
    const diagLen = Math.hypot(w * 2, tierH);
    const diagAngle = Math.atan2(w * 2, tierH);
    const diagGeo = new THREE.BoxGeometry(0.38, diagLen, 0.38);

    for (let i = 0; i <= tiers; i++) {
      const y = 5 + i * tierH;
      // Horizontal perimeter beams
      for (const sz of [-w, w]) {
        const bx = new THREE.Mesh(horizBeamX, steelMid);
        bx.position.set(0, y, sz);
        towerGroup.add(bx);
      }
      for (const sx of [-w, w]) {
        const bz = new THREE.Mesh(horizBeamZ, steelMid);
        bz.position.set(sx, y, 0);
        towerGroup.add(bz);
      }

      if (i < tiers) {
        const cy = y + tierH / 2;
        // X-bracing on Front (+Z) and Back (-Z) faces
        for (const sz of [-w, w]) {
          const d1 = new THREE.Mesh(diagGeo, steelDark);
          d1.position.set(0, cy, sz);
          d1.rotation.z = diagAngle;
          towerGroup.add(d1);

          const d2 = new THREE.Mesh(diagGeo, steelDark);
          d2.position.set(0, cy, sz);
          d2.rotation.z = -diagAngle;
          towerGroup.add(d2);
        }
        // X-bracing on West (-X) and East (+X) faces
        for (const sx of [-w, w]) {
          const d1 = new THREE.Mesh(diagGeo, steelDark);
          d1.position.set(sx, cy, 0);
          d1.rotation.x = diagAngle;
          towerGroup.add(d1);

          const d2 = new THREE.Mesh(diagGeo, steelDark);
          d2.position.set(sx, cy, 0);
          d2.rotation.x = -diagAngle;
          towerGroup.add(d2);
        }
      }
    }

    // Tower top cap & lightning mast with blinking FAA red beacon
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 2.2, 2.2, w * 2.2), steelMid);
    cap.position.y = TOWER_HEIGHT + 1.1;
    towerGroup.add(cap);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.35, 16, 8), steelMid);
    mast.position.y = TOWER_HEIGHT + 10;
    towerGroup.add(mast);

    this.faaBeaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.15, 0.1) });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), this.faaBeaconMat);
    beacon.position.y = TOWER_HEIGHT + 18.2;
    towerGroup.add(beacon);

    // Quick Disconnect (QD) Arm folded neatly at z = 62 m
    const qdArm = new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 2.4), steelMid);
    qdArm.position.set(w + 3.5, 62, -w - 1.2);
    qdArm.rotation.y = 0.45;
    towerGroup.add(qdArm);

    this.group.add(towerGroup);

    // =========================================================================
    // 2. ARTICULATED MECHAZILLA CHOPSTICKS CARRIAGE at z = CATCH_Z_PINS (95 m)
    // =========================================================================
    this.carriageGroup.position.set(TOWER_EAST_FACE_X, CATCH_Z_PINS, 0);

    // Heavy carriage collar wrapping around tower rails
    const carriageBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.5, 11.2), steelMid);
    carriageBody.position.set(-0.6, 0, 0);
    carriageBody.castShadow = true;
    this.carriageGroup.add(carriageBody);

    // Status strobe LEDs on carriage (amber during approach -> bright emerald on catch!)
    this.statusLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.1, 0.1) });
    for (const sz of [-5.2, 5.2]) {
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), this.statusLightMat);
      led.position.set(1.2, 4.8, sz);
      this.carriageGroup.add(led);
    }

    // Twin Chopstick Catch Arms spanning from TOWER_EAST_FACE_X (-18.5 m) across x = 0 to x = +7.5 m (~26 m long!)
    const armLength = Math.abs(CATCH_X - TOWER_EAST_FACE_X) + 8.0; // ~26.5 m
    const buildArm = (sideSign: number) => {
      const pivot = new THREE.Group();
      // Hinged at +/- 5.1 m in Z on the east face of the tower
      pivot.position.set(0.6, 0, sideSign * 5.0);

      // Main tapered steel truss arm extending along +X
      const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(armLength, 1.35, 1.25), steelMid);
      upperBeam.position.set(armLength / 2, 1.4, 0);
      upperBeam.castShadow = true;
      pivot.add(upperBeam);

      const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(armLength * 0.94, 1.1, 1.15), steelDark);
      lowerBeam.position.set(armLength * 0.47, -1.35, 0);
      lowerBeam.castShadow = true;
      pivot.add(lowerBeam);

      // Vertical truss struts along arm
      const struts = 8;
      for (let i = 1; i <= struts; i++) {
        const sx = (i / (struts + 0.5)) * armLength;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.9, 0.9), steelDark);
        strut.position.set(sx, 0, 0);
        pivot.add(strut);
      }

      // Cushioned orange-gold catch rail along the inner face (facing booster catch pins!)
      const rail = new THREE.Mesh(new THREE.BoxGeometry(armLength * 0.72, 0.7, 0.45), railMat);
      rail.position.set(armLength * 0.6, 0.2, -sideSign * 0.72);
      pivot.add(rail);

      return pivot;
    };

    this.armFrontPivot = buildArm(1); // +Z side
    this.armBackPivot = buildArm(-1); // -Z side
    this.carriageGroup.add(this.armFrontPivot, this.armBackPivot);
    this.group.add(this.carriageGroup);

    // =========================================================================
    // 3. ORBITAL LAUNCH MOUNT (OLM) RING & DELUGE PLATE at x = 0, z = 0..14 m
    // =========================================================================
    const olmGroup = new THREE.Group();
    olmGroup.position.set(CATCH_X, 0, 0);

    // 6 heavy concrete/steel legs supporting the launch table ring
    const legCount = 6;
    const legGeo = new THREE.CylinderGeometry(1.15, 1.65, OLM_DECK_HEIGHT - 2.4, 10);
    for (let i = 0; i < legCount; i++) {
      const ang = (i / legCount) * Math.PI * 2 + Math.PI / 6;
      const leg = new THREE.Mesh(legGeo, concreteMat);
      leg.position.set(Math.cos(ang) * 7.8, (OLM_DECK_HEIGHT - 2.4) / 2, Math.sin(ang) * 7.8);
      leg.castShadow = true;
      leg.receiveShadow = true;
      olmGroup.add(leg);
    }

    // Thick octagonal/circular steel launch table ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 1.85, 12, 24),
      steelMid
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = OLM_DECK_HEIGHT - 1.5;
    ring.castShadow = true;
    ring.receiveShadow = true;
    olmGroup.add(ring);

    // Water-cooled steel deluge plate centered on ground below OLM
    const delugePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(9.2, 9.6, 0.7, 24),
      new THREE.MeshStandardMaterial({ color: 0x2d343d, metalness: 0.82, roughness: 0.35 })
    );
    delugePlate.position.y = 0.35;
    delugePlate.receiveShadow = true;
    olmGroup.add(delugePlate);

    this.group.add(olmGroup);
    this.setArmAngle(0.32);
  }

  private setArmAngle(rad: number): void {
    // Open angle rotates front (+Z) arm toward +Z (negative Y rotation) and back (-Z) arm toward -Z (positive Y rotation)
    this.armFrontPivot.rotation.y = -rad;
    this.armBackPivot.rotation.y = rad;
  }

  update(state: SimState, time: number, dt: number): void {
    // Blinking red FAA aviation beacon on lightning mast
    const blink = Math.sin(time * 3.4) > 0.25 ? 1.0 : 0.12;
    this.faaBeaconMat.color.setRGB(2.6 * blink, 0.14 * blink, 0.08 * blink);

    // Chopsticks arm opening/clamping choreography
    let targetAngle = 0.32; // Wide open (~18°)
    if (state.status === 'caught') {
      // Firmly clamped onto booster's 4.5m radius catch pins!
      // At pivot z = ±5.0m, rail is at ±4.3m -> angle ~ -0.025 rad hugs pins cleanly!
      targetAngle = -0.01;
      this.statusLightMat.color.setRGB(0.15, 2.4, 0.85);
    } else if (state.status === 'crashed') {
      targetAngle = 0.34;
      this.statusLightMat.color.setRGB(2.5, 0.18, 0.15);
    } else {
      const dist = Math.hypot(state.xPins - CATCH_X, state.zPins - CATCH_Z_PINS);
      if (state.catchReadiness.allOk) {
        // Begin closing smoothly as hold progress fills!
        targetAngle = 0.16 * (1 - state.catchReadiness.holdProgress * 0.85);
        this.statusLightMat.color.setRGB(0.2, 2.2, 0.9);
      } else if (dist < 42) {
        targetAngle = 0.18 + 0.14 * (dist / 42);
        this.statusLightMat.color.setRGB(0.35, 1.6, 2.3);
      } else {
        this.statusLightMat.color.setRGB(1.9, 1.15, 0.15);
      }
    }

    this.currentArmAngle += (targetAngle - this.currentArmAngle) * Math.min(1, dt * 6.5);
    this.setArmAngle(this.currentArmAngle);
  }
}
