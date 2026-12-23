export type Language = 'fr' | 'en';

export type CameraMode = 'tracking' | 'tower' | 'fincam' | 'ortho2d';
export type LightingPreset = 'sunset' | 'day' | 'night';
export type LoopId = 'vertical' | 'attitude' | 'lateral';

export interface PIDGains {
  kp: number;
  ki: number;
  kd: number;
  /** Low-pass derivative filter time constant in seconds (0 = raw derivative) */
  derivativeFilterTau: number;
  /** Conditional integration anti-windup enabled */
  antiWindup: boolean;
}

export interface ControlConfig {
  vertical: PIDGains;
  attitude: PIDGains;
  lateral: PIDGains;
  /** Adds mg/cos(theta) gravity compensation feedforward to vertical loop */
  gravityFeedforward: boolean;
  /** Dynamically scales TVC allocation by actual thrust, CoM, and inertia */
  gainScheduling: boolean;
  /** Maximum pitch angle commanded by outer lateral loop (degrees) */
  maxTiltDeg: number;
  /** Sensor low-pass filter time constant (seconds, 0 = unfiltered) */
  sensorFilterTau: number;
}

export interface LoopBreakdown {
  setpoint: number;
  measurement: number;
  error: number;
  p: number;
  i: number;
  d: number;
  ff: number;
  raw: number;
  output: number;
  saturated: boolean;
  integrator: number;
}

export type SimStatus = 'ready' | 'running' | 'caught' | 'crashed';

export type FailureReason =
  | 'none'
  | 'ground_impact'
  | 'olm_impact'
  | 'tower_collision'
  | 'tumble'
  | 'fuel_empty'
  | 'out_of_bounds'
  | 'timeout';

export type MissionMode = 'hover' | 'attitude' | 'lateral_catch' | 'guided';

export interface EnvironmentConfig {
  /** Base horizontal crosswind in m/s (+X blows right, -X blows toward tower) */
  windBase: number;
  /** Gust amplitude in m/s */
  windGustAmp: number;
  /** Gust period in seconds */
  windGustPeriod: number;
  /** Specific impulse gust time (s) or -1 if none */
  impulseGustTime: number;
  /** Impulse gust peak velocity (m/s) */
  impulseGustAmp: number;
  /** IMU attitude angle noise std dev (rad) */
  noiseTheta: number;
  /** IMU angular rate noise std dev (rad/s) */
  noiseOmega: number;
  /** Radar position noise std dev (m) */
  noisePos: number;
  /** Radar velocity noise std dev (m/s) */
  noiseVel: number;
  /** TVC hydraulic actuator 1st-order time constant (s) */
  actuatorLagTau: number;
  /** Enable 13-engine high-altitude braking phase */
  thirteenEngineBurn: boolean;
  /** Trigger altitude (pins z, m) for Raptor #2 engine-out (-1 = disabled) */
  engineOutAltitude: number;
  /** Enable dynamic propellant depletion & changing inertia/CoM */
  variableMass: boolean;
}

export interface InitialConditions {
  /** Initial catch-pin horizontal position (m) */
  xPins: number;
  /** Initial catch-pin altitude (m) */
  zPins: number;
  /** Initial horizontal velocity (m/s) */
  vx: number;
  /** Initial vertical velocity (m/s) */
  vz: number;
  /** Initial pitch angle (deg, + = clockwise/right) */
  thetaDeg: number;
  /** Initial angular velocity (deg/s) */
  omegaDeg: number;
  /** Initial landing propellant mass (kg) */
  propellantKg: number;
}

export interface MissionDef {
  id: string;
  code: string;
  order: number;
  mode: MissionMode;
  isSandbox?: boolean;
  /** Locks horizontal translation (Mission 01) */
  lockHorizontal: boolean;
  /** Locks pitch attitude to 0 (Mission 01) */
  lockAttitude: boolean;
  /** Uses internal reference controller for vertical axis (Missions 02 & 03) */
  autoVertical: boolean;
  /** Disables outer lateral loop (Mission 02) */
  lateralDisabled: boolean;
  /** Offshore staging X coordinate for Flight-5 corridor (0 = straight in) */
  corridorStageX: number;
  /** Planned vertical braking acceleration for guided mode (m/s²) */
  guidanceAccel: number;
  /** Max descent speed cap for guidance (m/s) */
  guidanceMaxVz: number;
  /** Time limit in seconds */
  maxTime: number;
  /** Which loops the player can edit */
  unlockedLoops: LoopId[];
  /** Which advanced toggles are highlighted/unlocked */
  unlockedToggles: {
    gravityFeedforward: boolean;
    antiWindup: boolean;
    derivativeFilter: boolean;
    gainScheduling: boolean;
    sensorFilter: boolean;
  };
  initial: InitialConditions;
  env: EnvironmentConfig;
  /** Deliberately imperfect initial tuning for pedagogical discovery */
  starterConfig: ControlConfig;
  /** Verified reference solution that reliably catches the booster */
  referenceConfig: ControlConfig;
}

export interface CatchReadiness {
  dxOk: boolean;
  dzOk: boolean;
  vxOk: boolean;
  vzOk: boolean;
  thetaOk: boolean;
  omegaOk: boolean;
  allOk: boolean;
  holdProgress: number; // 0..1
}

export interface SimState {
  t: number;
  status: SimStatus;
  failureReason: FailureReason;
  /** Center of mass position (m) */
  xCm: number;
  zCm: number;
  /** Linear velocity of CoM (m/s) */
  vx: number;
  vz: number;
  /** Pitch angle (rad, + = clockwise / nose right) */
  theta: number;
  /** Pitch angular velocity (rad/s) */
  omega: number;
  /** Derived positions (m) */
  xBase: number;
  zBase: number;
  xPins: number;
  zPins: number;
  /** Current mass properties */
  mass: number;
  propellant: number;
  initialPropellant: number;
  lCm: number;
  inertia: number;
  /** Actuators */
  throttleCmd: number;
  throttleActual: number;
  outerThrottle: number; // 0..1 for 10 outer-of-13 engines
  activeEngines: number; // 13, 3, 2, or 0
  engineOutActive: boolean;
  thrustN: number;
  gimbalCmd: number; // rad
  gimbalActual: number; // rad
  gridFinDeflect: number; // rad (-0.35..0.35)
  rcsCommand: number; // -1..1
  /** Environment at current instant */
  windX: number;
  /** Guidance setpoints */
  xRef: number;
  zRef: number;
  vxRef: number;
  vzRef: number;
  thetaRef: number;
  /** Loop breakdowns for oscilloscope & bars */
  loops: {
    vertical: LoopBreakdown;
    attitude: LoopBreakdown;
    lateral: LoopBreakdown;
  };
  /** Catch hold status */
  catchHoldTime: number;
  catchReadiness: CatchReadiness;
  /** Post-catch animation timer */
  postEventTime: number;
  /** Impact position if crashed */
  impactPos: { x: number; z: number } | null;
}

export interface TelemetrySample {
  t: number;
  xPins: number;
  zPins: number;
  vx: number;
  vz: number;
  thetaDeg: number;
  omegaDeg: number;
  xRef: number;
  zRef: number;
  thetaRefDeg: number;
  throttle: number;
  gimbalDeg: number;
  windX: number;
  fuelPct: number;
  vP: number;
  vI: number;
  vD: number;
  vFF: number;
  aP: number;
  aI: number;
  aD: number;
  lP: number;
  lI: number;
  lD: number;
  vSat: boolean;
  aSat: boolean;
  lSat: boolean;
}

export interface GhostPoint {
  xCm: number;
  zCm: number;
  theta: number;
}

export interface ComplexNumber {
  re: number;
  im: number;
}

export type StabilityClass = 'unstable' | 'marginal' | 'underdamped' | 'optimal' | 'overdamped';

export interface LoopAnalysis {
  poles: ComplexNumber[];
  wn: number;
  zeta: number;
  stability: StabilityClass;
  predictedOvershootPct: number;
  predictedSettlingTime: number;
  stepResponse: { t: number; y: number }[];
}

export type FlightGrade = 'S' | 'A' | 'B' | 'C' | 'RUD';

export interface DiagnosticItem {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  titleFr: string;
  titleEn: string;
  detailFr: string;
  detailEn: string;
}

export interface FlightMetrics {
  duration: number;
  maxOvershootM: number;
  maxThetaDeg: number;
  steadyStateErrM: number;
  catchErrorX: number;
  catchErrorZ: number;
  catchSpeedVz: number;
  catchSpeedVx: number;
  catchTiltDeg: number;
  fuelRemainingPct: number;
  gimbalChatterRms: number;
  saturationRatio: number;
}

export interface FlightDiagnostics {
  grade: FlightGrade;
  stars: number; // 0..3
  score: number; // 0..100
  metrics: FlightMetrics;
  items: DiagnosticItem[];
}
