import type { ControlConfig, EnvironmentConfig, MissionDef } from './types';

function baseEnv(overrides: Partial<EnvironmentConfig> = {}): EnvironmentConfig {
  return {
    windBase: 0,
    windGustAmp: 0,
    windGustPeriod: 8,
    impulseGustTime: -1,
    impulseGustAmp: 0,
    noiseTheta: 0,
    noiseOmega: 0,
    noisePos: 0,
    noiseVel: 0,
    actuatorLagTau: 0.035,
    thirteenEngineBurn: false,
    engineOutAltitude: -1,
    variableMass: true,
    ...overrides,
  };
}

export function cloneConfig(c: ControlConfig): ControlConfig {
  return {
    vertical: { ...c.vertical },
    attitude: { ...c.attitude },
    lateral: { ...c.lateral },
    gravityFeedforward: c.gravityFeedforward,
    gainScheduling: c.gainScheduling,
    maxTiltDeg: c.maxTiltDeg,
    sensorFilterTau: c.sensorFilterTau,
  };
}

const NOMINAL_REF: ControlConfig = {
  vertical: {
    kp: 0.9,
    ki: 0.14,
    kd: 1.85,
    derivativeFilterTau: 0.02,
    antiWindup: true,
  },
  attitude: {
    kp: 4.0,
    ki: 0.2,
    kd: 3.9,
    derivativeFilterTau: 0.02,
    antiWindup: true,
  },
  lateral: {
    kp: 0.095,
    ki: 0.0,
    kd: 0.68,
    derivativeFilterTau: 0.03,
    antiWindup: true,
  },
  gravityFeedforward: true,
  gainScheduling: true,
  maxTiltDeg: 15,
  sensorFilterTau: 0.0,
};

export const MISSIONS: MissionDef[] = [
  // =========================================================================
  // MISSION 01 — Vertical Hover: P + D + Gravity Feedforward / Integral
  // =========================================================================
  {
    id: 'm01',
    code: 'M01',
    order: 1,
    mode: 'hover',
    lockHorizontal: true,
    lockAttitude: true,
    autoVertical: false,
    lateralDisabled: true,
    corridorStageX: 0,
    guidanceAccel: 6.5,
    guidanceMaxVz: 40,
    maxTime: 45,
    unlockedLoops: ['vertical'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: false,
      gainScheduling: false,
      sensorFilter: false,
    },
    initial: {
      xPins: 0,
      zPins: 132,
      vx: 0,
      vz: 0,
      thetaDeg: 0,
      omegaDeg: 0,
      propellantKg: 25_000,
    },
    env: baseEnv({ variableMass: false }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 0.75, ki: 0.0, kd: 0.0, derivativeFilterTau: 0, antiWindup: true },
      gravityFeedforward: false,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 0.85, ki: 0.12, kd: 1.7, derivativeFilterTau: 0.01, antiWindup: true },
      gravityFeedforward: true,
    },
  },

  // =========================================================================
  // MISSION 02 — Inverted Pendulum: Attitude Stabilization (Theta)
  // =========================================================================
  {
    id: 'm02',
    code: 'M02',
    order: 2,
    mode: 'attitude',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: true,
    lateralDisabled: true,
    corridorStageX: 0,
    guidanceAccel: 6.5,
    guidanceMaxVz: 40,
    maxTime: 35,
    unlockedLoops: ['attitude'],
    unlockedToggles: {
      gravityFeedforward: false,
      antiWindup: true,
      derivativeFilter: false,
      gainScheduling: false,
      sensorFilter: false,
    },
    initial: {
      xPins: 52,
      zPins: 158,
      vx: 0,
      vz: 0,
      thetaDeg: 16,
      omegaDeg: 4,
      propellantKg: 25_000,
    },
    env: baseEnv({ variableMass: false }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      attitude: { kp: 2.2, ki: 0.0, kd: 0.15, derivativeFilterTau: 0, antiWindup: true },
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      attitude: { kp: 3.6, ki: 0.1, kd: 3.6, derivativeFilterTau: 0.01, antiWindup: true },
    },
  },

  // =========================================================================
  // MISSION 03 — Cascaded Control: Lateral X -> Attitude Theta -> TVC
  // =========================================================================
  {
    id: 'm03',
    code: 'M03',
    order: 3,
    mode: 'lateral_catch',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: true,
    lateralDisabled: false,
    corridorStageX: 0,
    guidanceAccel: 6.5,
    guidanceMaxVz: 40,
    maxTime: 55,
    unlockedLoops: ['lateral', 'attitude'],
    unlockedToggles: {
      gravityFeedforward: false,
      antiWindup: true,
      derivativeFilter: false,
      gainScheduling: false,
      sensorFilter: false,
    },
    initial: {
      xPins: 52,
      zPins: 122,
      vx: 0,
      vz: 0,
      thetaDeg: 0,
      omegaDeg: 0,
      propellantKg: 28_000,
    },
    env: baseEnv({ variableMass: false }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // Deliberately breaks cascade bandwidth separation & lacks lateral damping -> slams into tower!
      lateral: { kp: 1.4, ki: 0.0, kd: 0.15, derivativeFilterTau: 0, antiWindup: true },
      attitude: { kp: 1.8, ki: 0.0, kd: 1.6, derivativeFilterTau: 0, antiWindup: true },
      maxTiltDeg: 22,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      lateral: { kp: 0.085, ki: 0.0, kd: 0.68, derivativeFilterTau: 0.02, antiWindup: true },
      attitude: { kp: 4.0, ki: 0.0, kd: 3.9, derivativeFilterTau: 0.02, antiWindup: true },
      maxTiltDeg: 14,
    },
  },

  // =========================================================================
  // MISSION 04 — Full 3-Loop Mechazilla Catch & Anti-Windup
  // =========================================================================
  {
    id: 'm04',
    code: 'M04',
    order: 4,
    mode: 'guided',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 12,
    guidanceAccel: 6.8,
    guidanceMaxVz: 65,
    maxTime: 65,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: false,
      gainScheduling: false,
      sensorFilter: false,
    },
    initial: {
      xPins: 46,
      zPins: 360,
      vx: -6,
      vz: -46,
      thetaDeg: -7,
      omegaDeg: 0,
      propellantKg: 30_000,
    },
    env: baseEnv({ variableMass: true }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // Anti-windup disabled + overly aggressive vertical Ki causes windup bounce & OLM crash
      vertical: { kp: 0.45, ki: 0.95, kd: 0.65, derivativeFilterTau: 0, antiWindup: false },
      lateral: { kp: 0.35, ki: 0.0, kd: 0.45, derivativeFilterTau: 0, antiWindup: false },
      attitude: { kp: 3.2, ki: 0.0, kd: 2.2, derivativeFilterTau: 0, antiWindup: true },
      gravityFeedforward: true,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 0.95, ki: 0.15, kd: 1.9, derivativeFilterTau: 0.02, antiWindup: true },
      attitude: { kp: 4.0, ki: 0.2, kd: 3.9, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.095, ki: 0.0, kd: 0.68, derivativeFilterTau: 0.02, antiWindup: true },
      gravityFeedforward: true,
      gainScheduling: true,
      maxTiltDeg: 15,
    },
  },

  // =========================================================================
  // MISSION 05 — Boca Chica Crosswind & Gusts (Disturbance Rejection)
  // =========================================================================
  {
    id: 'm05',
    code: 'M05',
    order: 5,
    mode: 'guided',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 10,
    guidanceAccel: 6.5,
    guidanceMaxVz: 60,
    maxTime: 70,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: true,
      gainScheduling: false,
      sensorFilter: false,
    },
    initial: {
      xPins: 42,
      zPins: 340,
      vx: -4,
      vz: -42,
      thetaDeg: 4,
      omegaDeg: 0,
      propellantKg: 32_000,
    },
    env: baseEnv({
      windBase: -11, // Strong coastal crosswind blowing left toward the tower!
      windGustAmp: 3.5,
      windGustPeriod: 9,
      impulseGustTime: 4.5,
      impulseGustAmp: -6.5,
      variableMass: true,
    }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // Zero integral on lateral & attitude -> steady crosswind pushes booster right into the tower!
      vertical: { kp: 0.9, ki: 0.12, kd: 1.8, derivativeFilterTau: 0.02, antiWindup: true },
      attitude: { kp: 2.6, ki: 0.0, kd: 2.6, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.14, ki: 0.0, kd: 0.55, derivativeFilterTau: 0.02, antiWindup: false },
      maxTiltDeg: 16,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 1.0, ki: 0.16, kd: 1.95, derivativeFilterTau: 0.02, antiWindup: true },
      attitude: { kp: 3.2, ki: 0.55, kd: 3.4, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.13, ki: 0.022, kd: 0.78, derivativeFilterTau: 0.03, antiWindup: true },
      gravityFeedforward: true,
      gainScheduling: true,
      maxTiltDeg: 18,
    },
  },

  // =========================================================================
  // MISSION 06 — Noisy IMU Sensors & TVC Actuator Lag (Derivative Filter)
  // =========================================================================
  {
    id: 'm06',
    code: 'M06',
    order: 6,
    mode: 'guided',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 10,
    guidanceAccel: 6.5,
    guidanceMaxVz: 58,
    maxTime: 70,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: true,
      gainScheduling: true,
      sensorFilter: true,
    },
    initial: {
      xPins: 45,
      zPins: 330,
      vx: -5,
      vz: -40,
      thetaDeg: -6,
      omegaDeg: 0,
      propellantKg: 32_000,
    },
    env: baseEnv({
      windBase: -5,
      windGustAmp: 2,
      noiseTheta: 0.012, // ~0.7 deg RMS noise
      noiseOmega: 0.065, // ~3.7 deg/s RMS gyro noise!
      noisePos: 0.35,
      noiseVel: 0.45,
      actuatorLagTau: 0.085, // Noticeable hydraulic phase lag
      variableMass: true,
    }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // High aggressive gains with zero derivative/sensor filtering -> severe phase lag instability & TVC buzz!
      vertical: { kp: 1.4, ki: 0.15, kd: 2.2, derivativeFilterTau: 0.0, antiWindup: true },
      attitude: { kp: 7.5, ki: 0.3, kd: 5.5, derivativeFilterTau: 0.0, antiWindup: true },
      lateral: { kp: 0.55, ki: 0.03, kd: 1.1, derivativeFilterTau: 0.0, antiWindup: true },
      sensorFilterTau: 0.0,
      maxTiltDeg: 18,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 0.85, ki: 0.12, kd: 1.75, derivativeFilterTau: 0.07, antiWindup: true },
      attitude: { kp: 2.6, ki: 0.15, kd: 2.9, derivativeFilterTau: 0.06, antiWindup: true },
      lateral: { kp: 0.095, ki: 0.008, kd: 0.7, derivativeFilterTau: 0.07, antiWindup: true },
      gravityFeedforward: true,
      gainScheduling: true,
      sensorFilterTau: 0.04,
      maxTiltDeg: 15,
    },
  },

  // =========================================================================
  // MISSION 07 — Full IFT-5 Flight Profile (13 -> 3 Engines & Variable Mass)
  // =========================================================================
  {
    id: 'm07',
    code: 'M07',
    order: 7,
    mode: 'guided',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 12,
    guidanceAccel: 7.2,
    guidanceMaxVz: 155,
    maxTime: 85,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: true,
      gainScheduling: true,
      sensorFilter: true,
    },
    initial: {
      xPins: 110,
      zPins: 920,
      vx: -10,
      vz: -132,
      thetaDeg: 10,
      omegaDeg: 0,
      propellantKg: 54_000,
    },
    env: baseEnv({
      windBase: -5,
      windGustAmp: 2,
      windGustPeriod: 11,
      noiseTheta: 0.002,
      noiseOmega: 0.008,
      actuatorLagTau: 0.04,
      thirteenEngineBurn: true,
      variableMass: true,
    }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // Gain scheduling OFF + weak vertical braking & slow attitude during 13->3 transition
      vertical: { kp: 0.32, ki: 0.0, kd: 0.7, derivativeFilterTau: 0.02, antiWindup: false },
      attitude: { kp: 1.6, ki: 0.0, kd: 1.4, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.12, ki: 0.0, kd: 0.45, derivativeFilterTau: 0.02, antiWindup: true },
      gainScheduling: false,
      gravityFeedforward: true,
      maxTiltDeg: 22,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 1.05, ki: 0.16, kd: 2.05, derivativeFilterTau: 0.03, antiWindup: true },
      attitude: { kp: 3.2, ki: 0.25, kd: 3.4, derivativeFilterTau: 0.03, antiWindup: true },
      lateral: { kp: 0.11, ki: 0.005, kd: 0.78, derivativeFilterTau: 0.03, antiWindup: true },
      gravityFeedforward: true,
      gainScheduling: true,
      sensorFilterTau: 0.015,
      maxTiltDeg: 18,
    },
  },

  // =========================================================================
  // MISSION 08 — GNC Master Challenge: Mid-Flight Raptor Engine-Out
  // =========================================================================
  {
    id: 'm08',
    code: 'M08',
    order: 8,
    mode: 'guided',
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 10,
    guidanceAccel: 6.2,
    guidanceMaxVz: 60,
    maxTime: 75,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: true,
      gainScheduling: true,
      sensorFilter: true,
    },
    initial: {
      xPins: 48,
      zPins: 360,
      vx: -6,
      vz: -44,
      thetaDeg: -5,
      omegaDeg: 0,
      propellantKg: 40_000,
    },
    env: baseEnv({
      windBase: -6,
      windGustAmp: 2.5,
      noiseTheta: 0.002,
      noiseOmega: 0.008,
      actuatorLagTau: 0.045,
      engineOutAltitude: 215,
      variableMass: true,
    }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      // No integral trim on attitude/lateral -> asymmetric torque from dead Raptor #2 flips booster off course!
      vertical: { kp: 0.85, ki: 0.08, kd: 1.7, derivativeFilterTau: 0.02, antiWindup: true },
      attitude: { kp: 2.4, ki: 0.0, kd: 2.1, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.2, ki: 0.0, kd: 0.75, derivativeFilterTau: 0.02, antiWindup: true },
      gainScheduling: false,
      gravityFeedforward: true,
      maxTiltDeg: 18,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      vertical: { kp: 1.0, ki: 0.18, kd: 2.0, derivativeFilterTau: 0.03, antiWindup: true },
      attitude: { kp: 3.4, ki: 0.9, kd: 3.6, derivativeFilterTau: 0.03, antiWindup: true },
      lateral: { kp: 0.11, ki: 0.015, kd: 0.75, derivativeFilterTau: 0.03, antiWindup: true },
      gravityFeedforward: true,
      gainScheduling: true,
      sensorFilterTau: 0.015,
      maxTiltDeg: 17,
    },
  },

  // =========================================================================
  // SANDBOX — Free Starbase GNC Engineering Lab
  // =========================================================================
  {
    id: 'sandbox',
    code: 'LAB',
    order: 9,
    mode: 'guided',
    isSandbox: true,
    lockHorizontal: false,
    lockAttitude: false,
    autoVertical: false,
    lateralDisabled: false,
    corridorStageX: 10,
    guidanceAccel: 6.8,
    guidanceMaxVz: 90,
    maxTime: 90,
    unlockedLoops: ['vertical', 'attitude', 'lateral'],
    unlockedToggles: {
      gravityFeedforward: true,
      antiWindup: true,
      derivativeFilter: true,
      gainScheduling: true,
      sensorFilter: true,
    },
    initial: {
      xPins: 60,
      zPins: 420,
      vx: -8,
      vz: -50,
      thetaDeg: -8,
      omegaDeg: 0,
      propellantKg: 40_000,
    },
    env: baseEnv({
      windBase: -6,
      windGustAmp: 3,
      windGustPeriod: 10,
      actuatorLagTau: 0.04,
      variableMass: true,
    }),
    starterConfig: {
      ...cloneConfig(NOMINAL_REF),
      attitude: { kp: 3.2, ki: 0.2, kd: 3.4, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.1, ki: 0.01, kd: 0.72, derivativeFilterTau: 0.03, antiWindup: true },
      maxTiltDeg: 16,
    },
    referenceConfig: {
      ...cloneConfig(NOMINAL_REF),
      attitude: { kp: 3.2, ki: 0.2, kd: 3.4, derivativeFilterTau: 0.02, antiWindup: true },
      lateral: { kp: 0.1, ki: 0.01, kd: 0.72, derivativeFilterTau: 0.03, antiWindup: true },
      maxTiltDeg: 16,
    },
  },
];

export function getMissionById(id: string): MissionDef {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}
