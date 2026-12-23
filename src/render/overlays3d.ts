import * as THREE from 'three';
import {
  CATCH_TOL_X,
  CATCH_TOL_Z,
  CATCH_X,
  CATCH_Z_PINS,
} from '../sim/constants';
import type { GhostPoint, SimState } from '../sim/types';

export class EngineeringOverlays3D {
  readonly group = new THREE.Group();

  private corridorLine: THREE.Line;
  private ghostLine: THREE.Line;
  private catchBoxMat: THREE.LineBasicMaterial;
  private catchBoxMesh: THREE.LineSegments;
  private targetReticle: THREE.Group;
  private comMarker: THREE.Mesh;
  private thrustArrow: THREE.ArrowHelper;
  private velArrow: THREE.ArrowHelper;
  private windStreaks: THREE.LineSegments;
  private windPositions: Float32Array;
  private readonly windCount = 36;

  constructor() {
    // 1. Flight-5 Glowing Cyan Glide-Slope Approach Corridor
    const corrGeo = new THREE.BufferGeometry();
    const corrMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.7,
    });
    this.corridorLine = new THREE.Line(corrGeo, corrMat);
    this.group.add(this.corridorLine);

    // 2. Previous Attempt Ghost Trajectory (dashed amber-violet curve)
    const ghostGeo = new THREE.BufferGeometry();
    const ghostMat = new THREE.LineDashedMaterial({
      color: 0xe879f9,
      dashSize: 3.5,
      gapSize: 2.2,
      transparent: true,
      opacity: 0.65,
    });
    this.ghostLine = new THREE.Line(ghostGeo, ghostMat);
    this.group.add(this.ghostLine);

    // 3. Mechazilla Catch Window Wireframe Box (turns emerald when all tolerances satisfied!)
    const boxGeo = new THREE.EdgesGeometry(
      new THREE.BoxGeometry(CATCH_TOL_X * 2, CATCH_TOL_Z * 2, 11.0)
    );
    this.catchBoxMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
    });
    this.catchBoxMesh = new THREE.LineSegments(boxGeo, this.catchBoxMat);
    this.catchBoxMesh.position.set(CATCH_X, CATCH_Z_PINS, 0);
    this.group.add(this.catchBoxMesh);

    // 4. Moving Guidance Target Setpoint Reticle (glowing cyan ring)
    this.targetReticle = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.16, 8, 28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 2.5), transparent: true, opacity: 0.85 })
    );
    this.targetReticle.add(ring);
    this.group.add(this.targetReticle);

    // 5. Center of Mass (CoM) Engineering Marker
    this.comMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, depthTest: false, transparent: true, opacity: 0.9 })
    );
    this.comMarker.renderOrder = 20;
    this.group.add(this.comMarker);

    // 6. Thrust & Velocity Force Vectors
    this.thrustArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(),
      15,
      0xf97316,
      3.5,
      2.2
    );
    this.velArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(),
      15,
      0x10b981,
      3.5,
      2.2
    );
    this.group.add(this.thrustArrow, this.velArrow);

    // 7. Animated Wind Streamlines (visible whenever wind is nonzero!)
    this.windPositions = new Float32Array(this.windCount * 2 * 3);
    for (let i = 0; i < this.windCount; i++) {
      const rx = (Math.random() - 0.5) * 260;
      const ry = 20 + Math.random() * 240;
      const rz = -12 + Math.random() * 24;
      this.windPositions[i * 6] = rx;
      this.windPositions[i * 6 + 1] = ry;
      this.windPositions[i * 6 + 2] = rz;
      this.windPositions[i * 6 + 3] = rx + 12;
      this.windPositions[i * 6 + 4] = ry;
      this.windPositions[i * 6 + 5] = rz;
    }
    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(this.windPositions, 3));
    this.windStreaks = new THREE.LineSegments(
      windGeo,
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35 })
    );
    this.group.add(this.windStreaks);
  }

  setCorridor(points: { x: number; z: number }[]): void {
    const verts = points.map((p) => new THREE.Vector3(p.x, p.z, 0.2));
    this.corridorLine.geometry.dispose();
    this.corridorLine.geometry = new THREE.BufferGeometry().setFromPoints(verts);
  }

  setGhostTrail(points: GhostPoint[]): void {
    const verts = points.map((p) => new THREE.Vector3(p.xCm, p.zCm, 0.35));
    this.ghostLine.geometry.dispose();
    this.ghostLine.geometry = new THREE.BufferGeometry().setFromPoints(verts);
    if (verts.length > 1) {
      this.ghostLine.computeLineDistances();
    }
    this.ghostLine.visible = verts.length > 1;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  update(state: SimState, dt: number): void {
    if (!this.group.visible) return;

    // Catch window color
    if (state.status === 'caught' || state.catchReadiness.allOk) {
      this.catchBoxMat.color.setHex(0x10b981);
    } else if (state.catchReadiness.dxOk && state.catchReadiness.dzOk) {
      this.catchBoxMat.color.setHex(0x38bdf8);
    } else {
      this.catchBoxMat.color.setHex(0xf59e0b);
    }

    // Guidance reticle
    this.targetReticle.position.set(state.xRef, state.zRef, 0.25);
    this.targetReticle.rotation.z += dt * 1.4;

    // CoM marker
    this.comMarker.position.set(state.xCm, state.zCm, 5.2);

    // Thrust vector from base
    if (state.thrustN > 1e5 && state.status !== 'crashed') {
      const exAngle = state.theta - state.gimbalActual;
      const dir = new THREE.Vector3(Math.sin(exAngle), Math.cos(exAngle), 0).normalize();
      const len = Math.min(48, Math.max(8, (state.thrustN / 1e6) * 3.8));
      this.thrustArrow.visible = true;
      this.thrustArrow.position.set(state.xBase, state.zBase, 5.4);
      this.thrustArrow.setDirection(dir);
      this.thrustArrow.setLength(len, Math.min(4.2, len * 0.28), 2.4);
    } else {
      this.thrustArrow.visible = false;
    }

    // Velocity vector from CoM
    const spd = Math.hypot(state.vx, state.vz);
    if (spd > 0.6 && state.status !== 'crashed') {
      const dir = new THREE.Vector3(state.vx, state.vz, 0).normalize();
      const len = Math.min(46, Math.max(5, spd * 0.85));
      this.velArrow.visible = true;
      this.velArrow.position.set(state.xCm, state.zCm, 5.4);
      this.velArrow.setDirection(dir);
      this.velArrow.setLength(len, Math.min(4.0, len * 0.28), 2.2);
    } else {
      this.velArrow.visible = false;
    }

    // Wind streaks
    const windAbs = Math.abs(state.windX);
    this.windStreaks.visible = windAbs > 1.2;
    if (this.windStreaks.visible) {
      const len = Math.min(28, 6 + windAbs * 1.1) * Math.sign(state.windX);
      for (let i = 0; i < this.windCount; i++) {
        let x0 = this.windPositions[i * 6] + state.windX * dt * 2.8;
        if (x0 < -140) x0 += 280;
        if (x0 > 140) x0 -= 280;
        const y0 = this.windPositions[i * 6 + 1];
        const z0 = this.windPositions[i * 6 + 2];
        this.windPositions[i * 6] = x0;
        this.windPositions[i * 6 + 3] = x0 + len;
        this.windPositions[i * 6 + 4] = y0;
        this.windPositions[i * 6 + 5] = z0;
      }
      this.windStreaks.geometry.attributes.position.needsUpdate = true;
    }
  }
}
