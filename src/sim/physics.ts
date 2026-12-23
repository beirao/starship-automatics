import {
  AIR_DENSITY_SL,
  AREA_FRONT,
  AREA_SIDE,
  ATTITUDE_HOLD_OMEGA_DEG,
  ATTITUDE_HOLD_REQUIRED,
  ATTITUDE_HOLD_THETA_DEG,
  BOOSTER_HEIGHT,
  BOOSTER_RADIUS,
  CATCH_HOLD_REQUIRED,
  CATCH_PINS_HEIGHT,
  CATCH_TOL_OMEGA_DEG,
  CATCH_TOL_THETA_DEG,
  CATCH_TOL_VX,
  CATCH_TOL_VZ,
  CATCH_TOL_X,
  CATCH_TOL_Z,
  CATCH_X,
  CATCH_Z_PINS,
  CD_AXIAL,
  CD_NORMAL,
  DEG2RAD,
  DRY_MASS,
  ENGINE_LAG_TAU,
  FIXED_DT,
  GEOM_CENTER_HEIGHT,
  GIMBAL_RATE_LIMIT_RAD,
  GRAVITY,
  GRID_FINS_HEIGHT,
  GRID_FIN_AREA,
  GRID_FIN_CL_ALPHA,
  MAX_GIMBAL_RAD,
  MIN_THROTTLE_3,
  NOMINAL_COM_HEIGHT,
  NOMINAL_INERTIA,
  OLM_DECK_HEIGHT,
  OLM_HALF_WIDTH,
  RAD2DEG,
  RAPTOR_ISP,
  RCS_MAX_TORQUE,
  T_2_MAX,
  T_3_MAX,
  T_OUTER_MAX,
  TOWER_EAST_FACE_X,
  TOWER_HEIGHT,
} from './constants';
import { GuidanceSystem } from './guidance';
import { PIDController } from './pid';
import type {
  CatchReadiness,
  ControlConfig,
  FailureReason,
  LoopBreakdown,
  MissionDef,
  SimState,
  TelemetrySample,
} from './types';

interface RigidState {
  xCm: number;
  zCm: number;
  vx: number;
  vz: number;
  theta: number;
  omega: number;
}

function emptyBreakdown(): LoopBreakdown {
  return {
    setpoint: 0,
    measurement: 0,
    error: 0,
    p: 0,
    i: 0,
    d: 0,
    ff: 0,
    raw: 0,
    output: 0,
    saturated: false,
    integrator: 0,
  };
}

function defaultReadiness(): CatchReadiness {
  return {
    dxOk: false,
    dzOk: false,
    vxOk: false,
    vzOk: false,
    thetaOk: false,
    omegaOk: false,
    allOk: false,
    holdProgress: 0,
  };
}

/** Deterministic PRNG (Mulberry32) so tests and replays are reproducible */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRandom(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export class SimulationEngine {
  private mission!: MissionDef;
  private state!: SimState;
  private guidance = new GuidanceSystem();
  private verticalPid = new PIDController();
  private attitudePid = new PIDController();
  private lateralPid = new PIDController();
  private autoVerticalPid = new PIDController();
  private rng = createRng(42);

  // Filtered sensor estimates
  private filtX = 0;
  private filtZ = 0;
  private filtVx = 0;
  private filtVz = 0;
  private filtTheta = 0;
  private filtOmega = 0;

  // 13 -> 3 engine transition latch
  private outerEnginesCut = false;

  // Recorded telemetry (downsampled to ~30 Hz)
  private telemetry: TelemetrySample[] = [];
  private nextTelemetryT = 0;

  constructor(mission: MissionDef) {
    this.reset(mission);
  }

  reset(mission: MissionDef, seed = 1337): void {
    this.mission = mission;
    this.rng = createRng(seed);
    this.guidance.reset(mission);
    this.verticalPid.reset();
    this.attitudePid.reset();
    this.lateralPid.reset();
    this.autoVerticalPid.reset();
    this.outerEnginesCut = !mission.env.thirteenEngineBurn;
    this.telemetry = [];
    this.nextTelemetryT = 0;

    const prop = mission.initial.propellantKg;
    const mass = DRY_MASS + prop;
    const lCm = this.computeComHeight(prop);
    const inertia = this.computeInertia(mass);

    const theta = mission.lockAttitude ? 0 : mission.initial.thetaDeg * DEG2RAD;
    const omega = mission.lockAttitude ? 0 : mission.initial.omegaDeg * DEG2RAD;

    const uX = Math.sin(theta);
    const uZ = Math.cos(theta);
    const pinsOffset = CATCH_PINS_HEIGHT - lCm;

    const xPins = mission.lockHorizontal ? CATCH_X : mission.initial.xPins;
    const zPins = mission.initial.zPins;
    const xCm = xPins - pinsOffset * uX;
    const zCm = zPins - pinsOffset * uZ;
    const xBase = xCm - lCm * uX;
    const zBase = zCm - lCm * uZ;

    const vx = mission.lockHorizontal ? 0 : mission.initial.vx;
    const vz = mission.initial.vz;

    const hoverThrottle = Math.max(MIN_THROTTLE_3, Math.min(1, (mass * GRAVITY) / T_3_MAX));

    this.filtX = xCm;
    this.filtZ = zPins;
    this.filtVx = vx;
    this.filtVz = vz;
    this.filtTheta = theta;
    this.filtOmega = omega;

    this.state = {
      t: 0,
      status: 'ready',
      failureReason: 'none',
      xCm,
      zCm,
      vx,
      vz,
      theta,
      omega,
      xBase,
      zBase,
      xPins,
      zPins,
      mass,
      propellant: prop,
      initialPropellant: prop,
      lCm,
      inertia,
      throttleCmd: hoverThrottle,
      throttleActual: hoverThrottle,
      outerThrottle: mission.env.thirteenEngineBurn ? 0.55 : 0,
      activeEngines: mission.env.thirteenEngineBurn ? 13 : 3,
      engineOutActive: false,
      thrustN: hoverThrottle * T_3_MAX,
      gimbalCmd: 0,
      gimbalActual: 0,
      gridFinDeflect: 0,
      rcsCommand: 0,
      windX: this.computeWind(zCm, 0),
      xRef: mission.mode === 'attitude' ? xPins : CATCH_X,
      zRef: mission.mode === 'hover' ? CATCH_Z_PINS : zPins,
      vxRef: 0,
      vzRef: mission.mode === 'guided' ? vz : 0,
      thetaRef: 0,
      loops: {
        vertical: emptyBreakdown(),
        attitude: emptyBreakdown(),
        lateral: emptyBreakdown(),
      },
      catchHoldTime: 0,
      catchReadiness: defaultReadiness(),
      postEventTime: 0,
      impactPos: null,
    };
  }

  start(): void {
    if (this.state.status === 'ready') {
      this.state.status = 'running';
    }
  }

  getState(): SimState {
    return this.state;
  }

  getTelemetry(): TelemetrySample[] {
    return this.telemetry;
  }

  getCorridorPoints(): { x: number; z: number }[] {
    return this.guidance.getCorridorPoints();
  }

  private computeComHeight(propellant: number): number {
    return NOMINAL_COM_HEIGHT + 3.0 * Math.max(0, Math.min(1, propellant / 55_000));
  }

  private computeInertia(mass: number): number {
    return NOMINAL_INERTIA * (mass / (DRY_MASS + 25_000));
  }

  private computeWind(z: number, t: number): number {
    const env = this.mission.env;
    const altFactor = Math.pow(Math.max(z, 8) / 100, 0.22);
    let w = env.windBase * altFactor;
    if (env.windGustAmp !== 0 && env.windGustPeriod > 0) {
      w += env.windGustAmp * Math.sin((2 * Math.PI * t) / env.windGustPeriod + 0.6);
      w += 0.35 * env.windGustAmp * Math.sin((2 * Math.PI * t) / (env.windGustPeriod * 0.47));
    }
    if (env.impulseGustTime >= 0 && env.impulseGustAmp !== 0) {
      const dtGust = t - env.impulseGustTime;
      if (dtGust >= 0 && dtGust <= 4.0) {
        // Smooth raised-cosine gust pulse lasting 4 seconds
        w += env.impulseGustAmp * 0.5 * (1 - Math.cos((2 * Math.PI * dtGust) / 4.0));
      }
    }
    return w;
  }

  step(config: ControlConfig, dt = FIXED_DT): SimState {
    const s = this.state;
    if (s.status === 'ready') {
      return s;
    }

    if (s.status === 'caught') {
      // Celebration settling phase: engines spool down, booster gently settles onto chopsticks
      s.postEventTime += dt;
      s.t += dt;
      s.throttleActual = Math.max(0, s.throttleActual - dt * 1.15);
      s.outerThrottle = Math.max(0, s.outerThrottle - dt * 2.5);
      s.activeEngines = s.throttleActual > 0.02 ? (s.engineOutActive ? 2 : 3) : 0;
      s.thrustN = s.throttleActual * (s.engineOutActive ? T_2_MAX : T_3_MAX);
      s.gimbalActual *= Math.max(0, 1 - dt * 5);
      s.rcsCommand = 0;

      if (this.mission.mode !== 'attitude') {
        // Spring-damp pins smoothly into exact chopsticks rest position
        const settleRate = Math.min(1, dt * 4.5);
        s.theta += (0 - s.theta) * settleRate;
        s.omega *= Math.max(0, 1 - dt * 6);
        s.vx *= Math.max(0, 1 - dt * 5);
        s.vz *= Math.max(0, 1 - dt * 5);
        const targetZCm = CATCH_Z_PINS - (CATCH_PINS_HEIGHT - s.lCm) * Math.cos(s.theta);
        const targetXCm = CATCH_X - (CATCH_PINS_HEIGHT - s.lCm) * Math.sin(s.theta);
        s.xCm += (targetXCm - s.xCm) * settleRate;
        s.zCm += (targetZCm - s.zCm) * settleRate;
        this.updateDerivedPositions();
      }
      return s;
    }

    if (s.status === 'crashed') {
      s.postEventTime += dt;
      s.throttleActual = 0;
      s.outerThrottle = 0;
      s.activeEngines = 0;
      s.thrustN = 0;
      s.rcsCommand = 0;
      return s;
    }

    // === ACTIVE FLIGHT TICK ===
    const env = this.mission.env;

    // 1. Engine-out fault check (Mission 08 / Sandbox)
    if (
      !s.engineOutActive &&
      env.engineOutAltitude > 0 &&
      s.zPins <= env.engineOutAltitude &&
      s.t > 0.5
    ) {
      s.engineOutActive = true;
    }

    // 2. Guidance update
    const guide = this.guidance.update(this.mission, s.xPins, s.zPins, dt);
    s.xRef = guide.xRef;
    s.zRef = guide.zRef;
    s.vxRef = guide.vxRef;
    s.vzRef = guide.vzRef;

    // 3. Sensor readings (with optional Gaussian IMU/radar noise + LPF)
    // Lateral loop tracks CoM horizontal position xCm whose exact derivative is vx (avoids nose lever-arm coupling)
    const measXRaw = s.xCm + (env.noisePos > 0 ? gaussianRandom(this.rng) * env.noisePos : 0);
    const measZRaw = s.zPins + (env.noisePos > 0 ? gaussianRandom(this.rng) * env.noisePos : 0);
    const measVxRaw = s.vx + (env.noiseVel > 0 ? gaussianRandom(this.rng) * env.noiseVel : 0);
    const measVzRaw = s.vz + (env.noiseVel > 0 ? gaussianRandom(this.rng) * env.noiseVel : 0);
    const measThetaRaw = s.theta + (env.noiseTheta > 0 ? gaussianRandom(this.rng) * env.noiseTheta : 0);
    const measOmegaRaw = s.omega + (env.noiseOmega > 0 ? gaussianRandom(this.rng) * env.noiseOmega : 0);

    const sTau = Math.max(0, config.sensorFilterTau);
    if (sTau <= 1e-5) {
      this.filtX = measXRaw;
      this.filtZ = measZRaw;
      this.filtVx = measVxRaw;
      this.filtVz = measVzRaw;
      this.filtTheta = measThetaRaw;
      this.filtOmega = measOmegaRaw;
    } else {
      const aS = sTau / (sTau + dt);
      this.filtX = aS * this.filtX + (1 - aS) * measXRaw;
      this.filtZ = aS * this.filtZ + (1 - aS) * measZRaw;
      this.filtVx = aS * this.filtVx + (1 - aS) * measVxRaw;
      this.filtVz = aS * this.filtVz + (1 - aS) * measVzRaw;
      this.filtTheta = aS * this.filtTheta + (1 - aS) * measThetaRaw;
      this.filtOmega = aS * this.filtOmega + (1 - aS) * measOmegaRaw;
    }

    // 4. Determine 13 -> 3 engine mode
    if (env.thirteenEngineBurn && !this.outerEnginesCut) {
      if (s.zPins < 225 || s.vz > -32) {
        this.outerEnginesCut = true;
      }
    }
    const maxCenterThrust = s.engineOutActive ? T_2_MAX : T_3_MAX;
    const outerAvailable = env.thirteenEngineBurn && !this.outerEnginesCut ? T_OUTER_MAX : 0;
    const totalMaxThrust = maxCenterThrust + outerAvailable;

    // Estimated mass used by controller (exact if gainScheduling ON, nominal otherwise)
    const mEst = config.gainScheduling ? s.mass : DRY_MASS + 25_000;
    const lCmEst = config.gainScheduling ? s.lCm : NOMINAL_COM_HEIGHT;
    const iEst = config.gainScheduling ? s.inertia : NOMINAL_INERTIA;

    // 5. VERTICAL LOOP -> Throttle command
    const cosThetaSafe = Math.max(0.45, Math.cos(this.filtTheta));
    const maxAccelUp = (totalMaxThrust * cosThetaSafe) / mEst - GRAVITY;
    const minAccelUp = (MIN_THROTTLE_3 * maxCenterThrust * cosThetaSafe) / mEst - GRAVITY;

    let vertBreakdown: LoopBreakdown;
    if (this.mission.autoVertical) {
      vertBreakdown = this.autoVerticalPid.update(
        { kp: 0.9, ki: 0.08, kd: 1.75, derivativeFilterTau: 0.02, antiWindup: true },
        {
          setpoint: s.zRef,
          measurement: this.filtZ,
          errorDot: s.vzRef - this.filtVz,
          feedforward: GRAVITY,
          minOutput: minAccelUp + GRAVITY,
          maxOutput: maxAccelUp + GRAVITY,
          dt,
        }
      );
    } else {
      const gFF = config.gravityFeedforward ? GRAVITY : 0;
      vertBreakdown = this.verticalPid.update(config.vertical, {
        setpoint: s.zRef,
        measurement: this.filtZ,
        errorDot: s.vzRef - this.filtVz,
        feedforward: gFF,
        minOutput: (MIN_THROTTLE_3 * maxCenterThrust * cosThetaSafe) / mEst,
        maxOutput: (totalMaxThrust * cosThetaSafe) / mEst,
        dt,
      });
    }
    s.loops.vertical = vertBreakdown;

    const totalThrustCmd = Math.max(
      MIN_THROTTLE_3 * maxCenterThrust,
      Math.min(totalMaxThrust, (mEst * vertBreakdown.output) / cosThetaSafe)
    );

    // Split thrust between 3 center engines and 10 outer braking engines
    let outerThrottleCmd = 0;
    let centerThrottleCmd = 0;
    if (outerAvailable > 0 && totalThrustCmd > maxCenterThrust * 0.85) {
      // Share load across 13 engines smoothly
      const sharedFrac = Math.min(1, totalThrustCmd / totalMaxThrust);
      centerThrottleCmd = Math.max(0.55, sharedFrac);
      const remThrust = Math.max(0, totalThrustCmd - centerThrottleCmd * maxCenterThrust);
      outerThrottleCmd = Math.min(1, remThrust / T_OUTER_MAX);
    } else {
      outerThrottleCmd = 0;
      centerThrottleCmd = Math.max(MIN_THROTTLE_3, Math.min(1, totalThrustCmd / maxCenterThrust));
    }

    // 6. LATERAL OUTER LOOP -> theta_ref
    const maxTiltRad = Math.max(3, Math.min(35, config.maxTiltDeg)) * DEG2RAD;
    const maxLatAccel = Math.tan(maxTiltRad) * Math.max(vertBreakdown.output, GRAVITY);

    let latBreakdown: LoopBreakdown;
    if (this.mission.lockHorizontal || this.mission.lateralDisabled) {
      latBreakdown = emptyBreakdown();
      s.thetaRef = 0;
    } else {
      latBreakdown = this.lateralPid.update(config.lateral, {
        setpoint: s.xRef,
        measurement: this.filtX,
        errorDot: s.vxRef - this.filtVx,
        feedforward: 0,
        minOutput: -maxLatAccel,
        maxOutput: maxLatAccel,
        dt,
      });
      const denom = Math.max(vertBreakdown.output, 5.0);
      s.thetaRef = Math.max(-maxTiltRad, Math.min(maxTiltRad, Math.atan2(latBreakdown.output, denom)));
    }
    s.loops.lateral = latBreakdown;

    // 7. ATTITUDE INNER LOOP -> gimbal_cmd (+ grid fin + RCS assist)
    let attBreakdown: LoopBreakdown;
    if (this.mission.lockAttitude) {
      attBreakdown = emptyBreakdown();
      s.gimbalCmd = 0;
      s.gridFinDeflect = 0;
      s.rcsCommand = 0;
    } else {
      // Effective thrust for gimbal allocation
      const tAlloc = config.gainScheduling
        ? Math.max(1.2e6, s.throttleActual * maxCenterThrust)
        : T_3_MAX * 0.45;
      const maxAlphaEst = (tAlloc * lCmEst * Math.sin(MAX_GIMBAL_RAD) + RCS_MAX_TORQUE) / iEst;

      // Note: When derivativeFilterTau == 0 and noiseOmega > 0, raw omega noise passes directly into D term!
      const thetaError = s.thetaRef - this.filtTheta;
      attBreakdown = this.attitudePid.update(config.attitude, {
        setpoint: s.thetaRef,
        measurement: this.filtTheta,
        errorDot: -this.filtOmega,
        feedforward: 0,
        minOutput: -maxAlphaEst,
        maxOutput: maxAlphaEst,
        dt,
      });

      const desiredTorque = iEst * attBreakdown.output;
      const sinDelta = desiredTorque / Math.max(tAlloc * lCmEst, 1e6);
      const clampedSin = Math.max(-Math.sin(MAX_GIMBAL_RAD), Math.min(Math.sin(MAX_GIMBAL_RAD), sinDelta));
      s.gimbalCmd = Math.asin(clampedSin);

      // Grid fins deflect proportionally to attitude demand
      const finCmd = Math.max(-0.32, Math.min(0.32, attBreakdown.output * 0.42 + thetaError * 0.25));
      s.gridFinDeflect += (finCmd - s.gridFinDeflect) * Math.min(1, dt * 10);

      // Auxiliary cold-gas RCS provides gentle backup torque when TVC is near saturation or low thrust
      const tvcDelivered = s.throttleActual * maxCenterThrust * lCmEst * Math.sin(s.gimbalCmd);
      const torqueResidual = desiredTorque - tvcDelivered;
      s.rcsCommand = Math.max(-1, Math.min(1, torqueResidual / RCS_MAX_TORQUE));
    }
    s.loops.attitude = attBreakdown;

    // 8. Actuator dynamics (1st-order lags + gimbal rate limit)
    if (s.propellant <= 0) {
      s.throttleCmd = 0;
      s.throttleActual = Math.max(0, s.throttleActual - dt * 8);
      s.outerThrottle = Math.max(0, s.outerThrottle - dt * 8);
      s.activeEngines = 0;
    } else {
      s.throttleCmd = centerThrottleCmd;
      const engAlpha = dt / (ENGINE_LAG_TAU + dt);
      s.throttleActual += (centerThrottleCmd - s.throttleActual) * engAlpha;
      const outerAlpha = dt / (0.14 + dt);
      s.outerThrottle += (outerThrottleCmd - s.outerThrottle) * outerAlpha;
      if (s.outerThrottle < 0.02 && outerThrottleCmd === 0) {
        s.outerThrottle = 0;
      }
      s.activeEngines = (s.outerThrottle > 0.05 ? 10 : 0) + (s.engineOutActive ? 2 : 3);
    }

    const actTau = Math.max(0.005, env.actuatorLagTau);
    const gTarget = s.gimbalCmd;
    const gLagStep = ((gTarget - s.gimbalActual) / actTau) * dt;
    const maxRateStep = GIMBAL_RATE_LIMIT_RAD * dt;
    s.gimbalActual += Math.max(-maxRateStep, Math.min(maxRateStep, gLagStep));
    s.gimbalActual = Math.max(-MAX_GIMBAL_RAD, Math.min(MAX_GIMBAL_RAD, s.gimbalActual));

    const thrustCenter = s.propellant > 0 ? s.throttleActual * maxCenterThrust : 0;
    const thrustOuter = s.propellant > 0 ? s.outerThrottle * T_OUTER_MAX : 0;
    s.thrustN = thrustCenter + thrustOuter;

    // Propellant burn
    if (env.variableMass && s.thrustN > 0 && s.propellant > 0) {
      const mdot = s.thrustN / (RAPTOR_ISP * GRAVITY);
      s.propellant = Math.max(0, s.propellant - mdot * dt);
      s.mass = DRY_MASS + s.propellant;
      s.lCm = this.computeComHeight(s.propellant);
      s.inertia = this.computeInertia(s.mass);
    }

    // 9. RK4 Rigid-Body Integration
    s.windX = this.computeWind(s.zCm, s.t);
    const y0: RigidState = {
      xCm: s.xCm,
      zCm: s.zCm,
      vx: s.vx,
      vz: s.vz,
      theta: s.theta,
      omega: s.omega,
    };

    const k1 = this.derivatives(y0, thrustCenter, thrustOuter, s.gimbalActual, s.gridFinDeflect, s.rcsCommand, s.t);
    const k2 = this.derivatives(this.addScaled(y0, k1, dt * 0.5), thrustCenter, thrustOuter, s.gimbalActual, s.gridFinDeflect, s.rcsCommand, s.t + dt * 0.5);
    const k3 = this.derivatives(this.addScaled(y0, k2, dt * 0.5), thrustCenter, thrustOuter, s.gimbalActual, s.gridFinDeflect, s.rcsCommand, s.t + dt * 0.5);
    const k4 = this.derivatives(this.addScaled(y0, k3, dt), thrustCenter, thrustOuter, s.gimbalActual, s.gridFinDeflect, s.rcsCommand, s.t + dt);

    s.xCm += (dt / 6) * (k1.xCm + 2 * k2.xCm + 2 * k3.xCm + k4.xCm);
    s.zCm += (dt / 6) * (k1.zCm + 2 * k2.zCm + 2 * k3.zCm + k4.zCm);
    s.vx += (dt / 6) * (k1.vx + 2 * k2.vx + 2 * k3.vx + k4.vx);
    s.vz += (dt / 6) * (k1.vz + 2 * k2.vz + 2 * k3.vz + k4.vz);
    s.theta += (dt / 6) * (k1.theta + 2 * k2.theta + 2 * k3.theta + k4.theta);
    s.omega += (dt / 6) * (k1.omega + 2 * k2.omega + 2 * k3.omega + k4.omega);

    if (this.mission.lockHorizontal) {
      s.xCm = CATCH_X;
      s.vx = 0;
    }
    if (this.mission.lockAttitude) {
      s.theta = 0;
      s.omega = 0;
    }

    s.t += dt;
    this.updateDerivedPositions();

    // 10. Record downsampled telemetry (~30 Hz)
    if (s.t >= this.nextTelemetryT) {
      this.nextTelemetryT = s.t + 1 / 30;
      this.telemetry.push({
        t: s.t,
        xPins: s.xPins,
        zPins: s.zPins,
        vx: s.vx,
        vz: s.vz,
        thetaDeg: s.theta * RAD2DEG,
        omegaDeg: s.omega * RAD2DEG,
        xRef: s.xRef,
        zRef: s.zRef,
        thetaRefDeg: s.thetaRef * RAD2DEG,
        throttle: s.throttleActual,
        gimbalDeg: s.gimbalActual * RAD2DEG,
        windX: s.windX,
        fuelPct: s.initialPropellant > 0 ? (s.propellant / s.initialPropellant) * 100 : 100,
        vP: s.loops.vertical.p,
        vI: s.loops.vertical.i,
        vD: s.loops.vertical.d,
        vFF: s.loops.vertical.ff,
        aP: s.loops.attitude.p,
        aI: s.loops.attitude.i,
        aD: s.loops.attitude.d,
        lP: s.loops.lateral.p,
        lI: s.loops.lateral.i,
        lD: s.loops.lateral.d,
        vSat: s.loops.vertical.saturated,
        aSat: s.loops.attitude.saturated,
        lSat: s.loops.lateral.saturated,
      });
    }

    // 11. Check catch readiness & collisions
    this.evaluateCatchAndFailure(dt);

    return s;
  }

  private addScaled(y: RigidState, dy: RigidState, h: number): RigidState {
    return {
      xCm: y.xCm + dy.xCm * h,
      zCm: y.zCm + dy.zCm * h,
      vx: y.vx + dy.vx * h,
      vz: y.vz + dy.vz * h,
      theta: y.theta + dy.theta * h,
      omega: y.omega + dy.omega * h,
    };
  }

  private derivatives(
    y: RigidState,
    thrustCenter: number,
    thrustOuter: number,
    gimbal: number,
    finDeflect: number,
    rcsCmd: number,
    t: number
  ): RigidState {
    const s = this.state;
    const sinT = Math.sin(y.theta);
    const cosT = Math.cos(y.theta);

    // Center 3 Raptors gimbal by `gimbal`; 10 outer braking Raptors fire straight along booster axis
    const fxThrust =
      thrustCenter * Math.sin(y.theta - gimbal) + thrustOuter * sinT;
    const fzThrust =
      thrustCenter * Math.cos(y.theta - gimbal) + thrustOuter * cosT;

    // Aerodynamics (relative air velocity with wind shear)
    const windX = this.computeWind(y.zCm, t);
    const rho = AIR_DENSITY_SL * Math.exp(-Math.max(0, y.zCm) / 8500);
    const vRelX = y.vx - windX;
    const vRelZ = y.vz;
    const vPar = vRelX * sinT + vRelZ * cosT; // along booster axis (+ toward nose)
    const vPerp = vRelX * cosT - vRelZ * sinT; // perpendicular right (+n)

    const fDragPar = -0.5 * rho * CD_AXIAL * AREA_FRONT * vPar * Math.abs(vPar);
    const fDragPerp = -0.5 * rho * CD_NORMAL * AREA_SIDE * vPerp * Math.abs(vPerp);

    const fxAero = fDragPar * sinT + fDragPerp * cosT;
    const fzAero = fDragPar * cosT - fDragPerp * sinT;

    // Torques (+ = clockwise / nose right)
    const tauTvc = thrustCenter * s.lCm * Math.sin(gimbal);

    // Aerodynamic torque from hull crossflow at geometric center (above CoM -> weathercock stabilizing on tail-first descent)
    const tauAero = fDragPerp * (GEOM_CENTER_HEIGHT - s.lCm);

    // Grid fin torque during high-speed tail-first descent
    let tauFins = 0;
    if (vPar < -4) {
      const qDyn = 0.5 * rho * (vRelX * vRelX + vRelZ * vRelZ);
      tauFins = qDyn * GRID_FIN_AREA * GRID_FIN_CL_ALPHA * finDeflect * (GRID_FINS_HEIGHT - s.lCm);
    }

    // Auxiliary cold-gas RCS torque
    const tauRcs = rcsCmd * RCS_MAX_TORQUE;

    // Engine-out asymmetric thrust torque (Raptor #2 offset ~ 0.65m creating persistent clockwise disturbance)
    const tauEngineOut = s.engineOutActive ? thrustCenter * 0.72 : 0;

    // Mild aerodynamic rotational damping
    const tauRotDamp = -0.5 * rho * 3.8e4 * y.omega * Math.abs(y.omega) - 1.2e6 * y.omega;

    const totalFx = this.mission.lockHorizontal ? 0 : fxThrust + fxAero;
    const totalFz = fzThrust + fzAero - s.mass * GRAVITY;
    const totalTau = this.mission.lockAttitude
      ? 0
      : tauTvc + tauAero + tauFins + tauRcs + tauEngineOut + tauRotDamp;

    return {
      xCm: y.vx,
      zCm: y.vz,
      vx: totalFx / s.mass,
      vz: totalFz / s.mass,
      theta: y.omega,
      omega: totalTau / s.inertia,
    };
  }

  private updateDerivedPositions(): void {
    const s = this.state;
    const uX = Math.sin(s.theta);
    const uZ = Math.cos(s.theta);
    s.xBase = s.xCm - s.lCm * uX;
    s.zBase = s.zCm - s.lCm * uZ;
    const pinsOffset = CATCH_PINS_HEIGHT - s.lCm;
    s.xPins = s.xCm + pinsOffset * uX;
    s.zPins = s.zCm + pinsOffset * uZ;
  }

  private evaluateCatchAndFailure(dt: number): void {
    const s = this.state;

    // Attitude stabilization mission (M02)
    if (this.mission.mode === 'attitude') {
      const thetaOk = Math.abs(s.theta * RAD2DEG) <= ATTITUDE_HOLD_THETA_DEG;
      const omegaOk = Math.abs(s.omega * RAD2DEG) <= ATTITUDE_HOLD_OMEGA_DEG;
      const allOk = thetaOk && omegaOk;

      if (allOk) {
        s.catchHoldTime += dt;
      } else {
        s.catchHoldTime = Math.max(0, s.catchHoldTime - dt * 1.5);
      }

      s.catchReadiness = {
        dxOk: true,
        dzOk: true,
        vxOk: true,
        vzOk: true,
        thetaOk,
        omegaOk,
        allOk,
        holdProgress: Math.min(1, s.catchHoldTime / ATTITUDE_HOLD_REQUIRED),
      };

      if (s.catchHoldTime >= ATTITUDE_HOLD_REQUIRED) {
        s.status = 'caught';
        s.postEventTime = 0;
        return;
      }
    } else {
      // Mechazilla chopsticks catch check
      const dx = Math.abs(s.xPins - CATCH_X);
      const dz = Math.abs(s.zPins - CATCH_Z_PINS);
      const dxOk = dx <= CATCH_TOL_X;
      const dzOk = dz <= CATCH_TOL_Z;
      const vxOk = Math.abs(s.vx) <= CATCH_TOL_VX;
      const vzOk = Math.abs(s.vz) <= CATCH_TOL_VZ;
      const thetaOk = Math.abs(s.theta * RAD2DEG) <= CATCH_TOL_THETA_DEG;
      const omegaOk = Math.abs(s.omega * RAD2DEG) <= CATCH_TOL_OMEGA_DEG;
      const allOk = dxOk && dzOk && vxOk && vzOk && thetaOk && omegaOk;

      if (allOk) {
        s.catchHoldTime += dt;
      } else {
        s.catchHoldTime = Math.max(0, s.catchHoldTime - dt * 2.0);
      }

      s.catchReadiness = {
        dxOk,
        dzOk,
        vxOk,
        vzOk,
        thetaOk,
        omegaOk,
        allOk,
        holdProgress: Math.min(1, s.catchHoldTime / CATCH_HOLD_REQUIRED),
      };

      if (s.catchHoldTime >= CATCH_HOLD_REQUIRED) {
        s.status = 'caught';
        s.postEventTime = 0;
        return;
      }
    }

    // Check failure / RUD conditions
    let reason: FailureReason = 'none';
    const xNose = s.xCm + (BOOSTER_HEIGHT - s.lCm) * Math.sin(s.theta);
    const zNose = s.zCm + (BOOSTER_HEIGHT - s.lCm) * Math.cos(s.theta);
    const minHullX = Math.min(s.xBase, s.xCm, xNose) - BOOSTER_RADIUS;

    if (s.zBase <= 0.5 || zNose <= 1.0) {
      reason = 'ground_impact';
    } else if (Math.abs(s.xBase) < OLM_HALF_WIDTH && s.zBase <= OLM_DECK_HEIGHT) {
      reason = 'olm_impact';
    } else if (!this.mission.lockHorizontal && minHullX < TOWER_EAST_FACE_X && s.zBase < TOWER_HEIGHT) {
      reason = 'tower_collision';
    } else if (Math.abs(s.theta * RAD2DEG) > 75) {
      reason = 'tumble';
    } else if (Math.abs(s.xCm) > 650 || s.zCm > 2100) {
      reason = 'out_of_bounds';
    } else if (s.t >= this.mission.maxTime) {
      reason = 'timeout';
    }

    if (reason !== 'none') {
      s.status = 'crashed';
      s.failureReason = reason;
      s.postEventTime = 0;
      s.impactPos = { x: s.xBase, z: Math.max(2, s.zBase) };
    }
  }
}
