import { CATCH_X, CATCH_Z_PINS } from './constants';
import type { MissionDef } from './types';

export interface GuidanceSetpoint {
  xRef: number;
  zRef: number;
  vxRef: number;
  vzRef: number;
  /** Trajectory preview points for 3D cyan glide-slope corridor */
  corridorPoints: { x: number; z: number }[];
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes lateral corridor x(z) for Flight-5 tower-avoidance approach.
 * Stays offshore at +stageX when high (>= 240m), then slides cleanly to x = 0 by z = 122m.
 */
export function evaluateLateralCorridor(zPins: number, stageX: number): { x: number } {
  if (Math.abs(stageX) < 1e-3) {
    return { x: CATCH_X };
  }
  const zHigh = 260.0;
  const zLow = 128.0;
  const u = (zPins - zLow) / (zHigh - zLow);
  return {
    x: CATCH_X + stageX * smoothstep(u),
  };
}

/**
 * Smooth lateral guidance x(z) joining initial xStart seamlessly into the Flight-5 corridor
 * and arriving vertically at x = 0 well above the chopsticks (z = 122 m).
 */
export function evaluateGuidedX(
  z: number,
  zStart: number,
  xStart: number,
  stageX: number
): number {
  const u = Math.max(0, Math.min(1, (zStart - z) / Math.max(1, zStart - CATCH_Z_PINS)));
  const blend = smoothstep(Math.min(1, u / 0.55));
  const xCorr = evaluateLateralCorridor(z, stageX).x;
  return xStart * (1 - blend) + xCorr * blend;
}

export class GuidanceSystem {
  private zRef = CATCH_Z_PINS;
  private vzRef = 0;
  private xRef = CATCH_X;
  private vxRef = 0;
  private corridorPoints: { x: number; z: number }[] = [];

  reset(mission: MissionDef): void {
    if (mission.mode === 'hover') {
      this.zRef = CATCH_Z_PINS;
      this.vzRef = 0;
      this.xRef = CATCH_X;
      this.vxRef = 0;
    } else if (mission.mode === 'attitude') {
      this.zRef = mission.initial.zPins;
      this.vzRef = 0;
      this.xRef = mission.initial.xPins;
      this.vxRef = 0;
    } else if (mission.mode === 'lateral_catch') {
      this.zRef = mission.initial.zPins;
      this.vzRef = 0;
      this.xRef = CATCH_X;
      this.vxRef = 0;
    } else {
      // Guided descent (Moving Setpoint Rabbit)
      this.zRef = mission.initial.zPins;
      this.vzRef = mission.initial.vz;
      this.xRef = evaluateGuidedX(
        this.zRef,
        mission.initial.zPins,
        mission.initial.xPins,
        mission.corridorStageX
      );
      this.vxRef = mission.initial.vx;
    }

    this.corridorPoints = this.buildCorridorPreview(mission);
  }

  private buildCorridorPreview(mission: MissionDef): { x: number; z: number }[] {
    const pts: { x: number; z: number }[] = [];
    if (mission.mode === 'hover' || mission.mode === 'attitude') {
      pts.push({ x: mission.initial.xPins, z: mission.initial.zPins });
      pts.push({ x: this.xRef, z: this.zRef });
      return pts;
    }
    if (mission.mode === 'lateral_catch') {
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = mission.initial.xPins * (1 - smoothstep(u));
        const z = mission.initial.zPins + (CATCH_Z_PINS - mission.initial.zPins) * smoothstep(u);
        pts.push({ x, z });
      }
      return pts;
    }

    const zStart = mission.initial.zPins;
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const z = zStart + (CATCH_Z_PINS - zStart) * u;
      const x = evaluateGuidedX(z, zStart, mission.initial.xPins, mission.corridorStageX);
      pts.push({ x, z });
    }
    return pts;
  }

  update(mission: MissionDef, actualXPins: number, actualZPins: number, dt: number): GuidanceSetpoint {
    if (mission.mode === 'hover') {
      this.zRef = CATCH_Z_PINS;
      this.vzRef = 0;
      this.xRef = CATCH_X;
      this.vxRef = 0;
    } else if (mission.mode === 'attitude') {
      this.zRef = mission.initial.zPins;
      this.vzRef = 0;
      this.xRef = actualXPins;
      this.vxRef = 0;
    } else if (mission.mode === 'lateral_catch') {
      // Smoothly lower target altitude to chopsticks once lateral error reduces
      const hRem = Math.max(0, this.zRef - CATCH_Z_PINS);
      const latFactor = Math.max(0.15, 1 - Math.abs(actualXPins - CATCH_X) / 70);
      const desiredVz = hRem > 0.05 ? -Math.min(4.2, hRem * 0.45) * latFactor : 0;
      this.vzRef += (desiredVz - this.vzRef) * Math.min(1, dt * 3.0);
      this.zRef = Math.max(CATCH_Z_PINS, this.zRef + this.vzRef * dt);
      if (this.zRef <= CATCH_Z_PINS + 0.02) {
        this.zRef = CATCH_Z_PINS;
        this.vzRef = 0;
      }
      this.xRef = CATCH_X;
      this.vxRef = 0;
    } else {
      // Guided descent: Moving Setpoint Rabbit with progress coupling
      const hRef = Math.max(0, this.zRef - CATCH_Z_PINS);
      const aBase = mission.guidanceAccel;
      const aPlan = mission.env.thirteenEngineBurn
        ? aBase + 11.5 * smoothstep((hRef - 115) / 110)
        : aBase;

      let vProfile = 0;
      const flareH = 14.0;
      if (hRef > flareH) {
        vProfile = -Math.min(mission.guidanceMaxVz, Math.sqrt(2 * aPlan * hRef));
      } else if (hRef > 0.01) {
        const vFlare = Math.sqrt(2 * aPlan * flareH);
        vProfile = -(vFlare * (hRef / flareH));
      } else {
        vProfile = 0;
      }

      // Progress coupling: if booster lags far above rabbit, slow rabbit down
      const lag = actualZPins - this.zRef;
      let progressScale = 1.0;
      if (lag > 25) {
        progressScale = Math.max(0.15, 1.0 - (lag - 25) / 55);
      }
      const targetVz = vProfile * progressScale;

      const maxAccel = mission.env.thirteenEngineBurn ? 32.0 : 18.0;
      const dv = targetVz - this.vzRef;
      const maxDv = maxAccel * dt;
      this.vzRef += Math.max(-maxDv, Math.min(maxDv, dv));
      this.zRef += this.vzRef * dt;

      if (this.zRef <= CATCH_Z_PINS) {
        this.zRef = CATCH_Z_PINS;
        this.vzRef = 0;
      }

      // Smooth lateral rabbit riding the exact 3D Flight-5 glide-slope trajectory
      const zStart = mission.initial.zPins;
      const xStart = mission.initial.xPins;
      const stageX = mission.corridorStageX;
      const zSample = Math.max(CATCH_Z_PINS, this.zRef);
      this.xRef = evaluateGuidedX(zSample, zStart, xStart, stageX);
      const xPlus = evaluateGuidedX(zSample + 0.2, zStart, xStart, stageX);
      const xMinus = evaluateGuidedX(zSample - 0.2, zStart, xStart, stageX);
      const dxdz = (xPlus - xMinus) / 0.4;
      this.vxRef = Math.max(-18, Math.min(18, dxdz * this.vzRef));
    }

    return {
      xRef: this.xRef,
      zRef: this.zRef,
      vxRef: this.vxRef,
      vzRef: this.vzRef,
      corridorPoints: this.corridorPoints,
    };
  }

  getCorridorPoints(): { x: number; z: number }[] {
    return this.corridorPoints;
  }
}
