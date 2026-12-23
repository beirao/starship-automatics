import { CATCH_X, CATCH_Z_PINS, RAD2DEG } from './constants';
import type {
  ComplexNumber,
  ControlConfig,
  DiagnosticItem,
  FlightDiagnostics,
  FlightGrade,
  FlightMetrics,
  LoopAnalysis,
  MissionDef,
  PIDGains,
  SimState,
  StabilityClass,
  TelemetrySample,
} from './types';

function cSub(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cMul(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function cDiv(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  const denom = b.re * b.re + b.im * b.im + 1e-18;
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}
function cAbs(a: ComplexNumber): number {
  return Math.hypot(a.re, a.im);
}

/**
 * Solves monic cubic s³ + c2*s² + c1*s + c0 = 0 using Durand-Kerner iterations.
 */
function solveCubicRoots(c2: number, c1: number, c0: number): ComplexNumber[] {
  let roots: ComplexNumber[] = [
    { re: -0.4, im: 0.9 },
    { re: -0.4, im: -0.9 },
    { re: -1.1, im: 0.1 },
  ];

  const evalPoly = (z: ComplexNumber): ComplexNumber => {
    const z2 = cMul(z, z);
    const z3 = cMul(z2, z);
    return {
      re: z3.re + c2 * z2.re + c1 * z.re + c0,
      im: z3.im + c2 * z2.im + c1 * z.im,
    };
  };

  for (let iter = 0; iter < 60; iter++) {
    const next: ComplexNumber[] = [];
    for (let i = 0; i < 3; i++) {
      const zi = roots[i];
      let denom: ComplexNumber = { re: 1, im: 0 };
      for (let j = 0; j < 3; j++) {
        if (i !== j) {
          denom = cMul(denom, cSub(zi, roots[j]));
        }
      }
      const delta = cDiv(evalPoly(zi), denom);
      next.push(cSub(zi, delta));
    }
    roots = next;
  }

  return roots.map((r) => (Math.abs(r.im) < 1e-4 ? { re: r.re, im: 0 } : r));
}

/**
 * Computes closed-loop poles, natural frequency wn, damping ratio zeta, stability class,
 * and simulated 60-point unit step response for a double-integrator plant 1/s² under PID:
 * Characteristic polynomial: s³ + Kd·s² + Kp·s + Ki = 0 (or s² + Kd·s + Kp = 0 when Ki = 0).
 */
export function analyzeLoop(gains: PIDGains): LoopAnalysis {
  const { kp, ki, kd } = gains;
  let poles: ComplexNumber[];

  if (kp <= 1e-6 && ki <= 1e-6 && kd <= 1e-6) {
    poles = [
      { re: 0, im: 0 },
      { re: 0, im: 0 },
    ];
  } else if (ki <= 1e-6) {
    // Quadratic: s² + kd*s + kp = 0
    const disc = kd * kd - 4 * kp;
    if (disc >= 0) {
      const sq = Math.sqrt(disc);
      poles = [
        { re: (-kd + sq) / 2, im: 0 },
        { re: (-kd - sq) / 2, im: 0 },
      ];
    } else {
      const im = Math.sqrt(-disc) / 2;
      poles = [
        { re: -kd / 2, im },
        { re: -kd / 2, im: -im },
      ];
    }
  } else {
    poles = solveCubicRoots(kd, kp, ki);
  }

  // Sort poles by rightmost (most dominant / least damped)
  poles.sort((a, b) => b.re - a.re);
  const dom = poles[0];
  const maxRe = dom.re;

  const wn = kp > 0 ? Math.sqrt(kp) : cAbs(dom);
  const zeta =
    kp > 0
      ? kd / (2 * Math.sqrt(kp))
      : cAbs(dom) > 1e-5
      ? -dom.re / cAbs(dom)
      : 0;

  // Routh-Hurwitz for s³ + kd*s² + kp*s + ki = 0 requires kd > 0, kp > 0, ki >= 0, and kd*kp > ki
  let stability: StabilityClass;
  if (maxRe > 0.015 || (ki > 1e-5 && kd * kp <= ki)) {
    stability = 'unstable';
  } else if (maxRe > -0.04 || zeta < 0.12) {
    stability = 'marginal';
  } else if (zeta < 0.65) {
    stability = 'underdamped';
  } else if (zeta <= 1.15) {
    stability = 'optimal';
  } else {
    stability = 'overdamped';
  }

  // Simulate exact unit step response of 1/s² plant with this PID
  const horizon = Math.max(4, Math.min(18, wn > 0.15 ? 9.5 / wn : 10));
  const simDt = 0.01;
  const totalSteps = Math.floor(horizon / simDt);
  const sampleEvery = Math.max(1, Math.floor(totalSteps / 60));

  let y = 0;
  let yd = 0;
  let integ = 0;
  let yPeak = 0;
  let lastOutside2Pct = 0;
  const stepResponse: { t: number; y: number }[] = [{ t: 0, y: 0 }];

  for (let i = 1; i <= totalSteps; i++) {
    const t = i * simDt;
    const e = 1 - y;
    integ += e * simDt;
    const u = kp * e + ki * integ - kd * yd;
    // Clamp acceleration moderately for visual sanity
    const uClamped = Math.max(-40, Math.min(40, u));
    yd += uClamped * simDt;
    y += yd * simDt;
    const yVis = Math.max(-0.5, Math.min(2.6, y));
    if (y > yPeak) yPeak = y;
    if (Math.abs(1 - y) > 0.025) lastOutside2Pct = t;

    if (i % sampleEvery === 0) {
      stepResponse.push({ t, y: yVis });
    }
  }

  const predictedOvershootPct = Math.max(0, Math.min(150, (yPeak - 1) * 100));
  const predictedSettlingTime = stability === 'unstable' ? Infinity : lastOutside2Pct;

  return {
    poles,
    wn,
    zeta,
    stability,
    predictedOvershootPct,
    predictedSettlingTime,
    stepResponse,
  };
}

/**
 * Automated GNC Post-Flight Diagnostics & Scoring Engine.
 * Inspects actual telemetry to pinpoint concrete control-theory root causes.
 */
export function diagnoseFlight(
  mission: MissionDef,
  state: SimState,
  telemetry: TelemetrySample[],
  config: ControlConfig
): FlightDiagnostics {
  const items: DiagnosticItem[] = [];

  // Compute quantitative metrics
  let maxOvershootM = 0;
  let maxThetaDeg = 0;
  let satCount = 0;
  let gimbalDiffSqSum = 0;
  let zeroCrossingsTheta = 0;
  let zeroCrossingsZ = 0;

  for (let i = 0; i < telemetry.length; i++) {
    const s = telemetry[i];
    const absT = Math.abs(s.thetaDeg);
    if (absT > maxThetaDeg) maxThetaDeg = absT;

    // Overshoot below chopsticks (zPins < 95m)
    const below = CATCH_Z_PINS - s.zPins;
    if (below > maxOvershootM) maxOvershootM = below;

    if (s.vSat || s.aSat || s.lSat) satCount++;
    if (i > 0) {
      const dg = s.gimbalDeg - telemetry[i - 1].gimbalDeg;
      gimbalDiffSqSum += dg * dg;
      if (telemetry[i - 1].thetaDeg * s.thetaDeg < 0 && Math.abs(s.thetaDeg) > 1.5) {
        zeroCrossingsTheta++;
      }
      const prevEz = telemetry[i - 1].zRef - telemetry[i - 1].zPins;
      const curEz = s.zRef - s.zPins;
      if (prevEz * curEz < 0 && Math.abs(curEz) > 1.5) {
        zeroCrossingsZ++;
      }
    }
  }

  const n = Math.max(1, telemetry.length);
  const saturationRatio = satCount / n;
  const gimbalChatterRms = Math.sqrt(gimbalDiffSqSum / n);

  // Tail steady-state error (last 20% of flight)
  const tailStart = Math.floor(telemetry.length * 0.8);
  let tailErrSum = 0;
  for (let i = tailStart; i < telemetry.length; i++) {
    tailErrSum += Math.abs(telemetry[i].zRef - telemetry[i].zPins);
  }
  const steadyStateErrM = telemetry.length > 0 ? tailErrSum / Math.max(1, telemetry.length - tailStart) : 0;

  const metrics: FlightMetrics = {
    duration: state.t,
    maxOvershootM,
    maxThetaDeg,
    steadyStateErrM,
    catchErrorX: Math.abs(state.xPins - CATCH_X),
    catchErrorZ: Math.abs(state.zPins - CATCH_Z_PINS),
    catchSpeedVz: Math.abs(state.vz),
    catchSpeedVx: Math.abs(state.vx),
    catchTiltDeg: Math.abs(state.theta * RAD2DEG),
    fuelRemainingPct:
      state.initialPropellant > 0 ? (state.propellant / state.initialPropellant) * 100 : 100,
    gimbalChatterRms,
    saturationRatio,
  };

  // === Control-Theory Fault Detection Rules ===

  // 1. Static gravity droop (Vertical P-only without FF or I)
  if (
    !mission.autoVertical &&
    !config.gravityFeedforward &&
    config.vertical.ki < 0.05 &&
    (state.status === 'crashed' || steadyStateErrM > 2.5)
  ) {
    items.push({
      code: 'gravity_droop',
      severity: 'critical',
      titleFr: 'Erreur statique gravitaire (Static Droop)',
      titleEn: 'Gravity Steady-State Droop',
      detailFr:
        'Sans Feedforward gravitaire (mg) ni terme Intégral Ki, le terme P seul ne peut pas équilibrer la gravité : le booster stagne ou tombe sous la consigne. Activez le Feedforward ou augmentez Ki (Z).',
      detailEn:
        'Without Gravity Feedforward (mg) or Integral gain Ki, pure P cannot balance gravity: the booster droops below setpoint. Enable Gravity FF or add Vertical Ki.',
    });
  }

  // 2. Vertical oscillation / underdamped
  const vertAn = analyzeLoop(config.vertical);
  if (!mission.autoVertical && (vertAn.zeta < 0.45 || zeroCrossingsZ >= 4)) {
    items.push({
      code: 'vertical_underdamped',
      severity: 'warning',
      titleFr: `Boucle Altitude sous-amortie (ζ = ${vertAn.zeta.toFixed(2)})`,
      titleEn: `Underdamped Vertical Loop (ζ = ${vertAn.zeta.toFixed(2)})`,
      detailFr:
        'Le booster oscille verticalement autour de la consigne. Augmentez Kd (Z) pour ajouter un amortissement visqueux (visez ζ ≈ 0.8–1.0).',
      detailEn:
        'The booster bounces around the altitude target. Increase Vertical Kd to add velocity damping (target ζ ≈ 0.8–1.0).',
    });
  }

  // 3. Attitude instability / underdamped inverted pendulum
  const attAn = analyzeLoop(config.attitude);
  if (
    !mission.lockAttitude &&
    (state.failureReason === 'tumble' || attAn.zeta < 0.4 || zeroCrossingsTheta >= 5)
  ) {
    items.push({
      code: 'attitude_oscillation',
      severity: 'critical',
      titleFr: `Assiette instable ou oscillante (ζ_θ = ${attAn.zeta.toFixed(2)})`,
      titleEn: `Unstable or Oscillating Attitude (ζ_θ = ${attAn.zeta.toFixed(2)})`,
      detailFr:
        'Le booster est un pendule inversé instable en boucle ouverte. Assurez-vous d’avoir assez de Kp (θ) pour redresser le booster et surtout assez de Kd (θ) pour freiner la vitesse angulaire.',
      detailEn:
        'The rocket is an open-loop unstable inverted pendulum. Ensure enough Attitude Kp to right the hull and sufficient Attitude Kd to damp angular velocity.',
    });
  }

  // 4. Cascaded bandwidth violation (outer loop too fast relative to inner loop)
  const latAn = analyzeLoop(config.lateral);
  if (
    !mission.lockHorizontal &&
    !mission.lateralDisabled &&
    attAn.wn > 0.1 &&
    latAn.wn > 0.1 &&
    attAn.wn / latAn.wn < 2.2
  ) {
    items.push({
      code: 'cascade_conflict',
      severity: 'warning',
      titleFr: `Conflit de boucles en cascade (ω_θ / ω_x = ${(attAn.wn / latAn.wn).toFixed(1)}×)`,
      titleEn: `Cascaded Loop Bandwidth Conflict (ω_θ / ω_x = ${(attAn.wn / latAn.wn).toFixed(1)}×)`,
      detailFr:
        'La boucle externe Latérale (X) demande des inclinaisons plus vite que la boucle interne Assiette (θ) ne peut les suivre. Règle d’or : ω_interne ≥ 3 × ω_externe. Réduisez Kp (X) ou accélérez la boucle θ.',
      detailEn:
        'The outer Lateral loop commands pitch angles faster than the inner Attitude loop can track. Golden rule: ω_inner ≥ 3 × ω_outer. Lower Lateral Kp or stiffen Attitude loop.',
    });
  }

  // 4b. Non-minimum phase RHP zero bandwidth limit on lateral loop
  if (!mission.lockHorizontal && !mission.lateralDisabled && config.lateral.kd > 1.05) {
    items.push({
      code: 'rhp_zero_limit',
      severity: 'warning',
      titleFr: 'Limite de bande passante — Zéro à phase non minimale (RHP Zero)',
      titleEn: 'Non-Minimum Phase Bandwidth Limit (RHP Zero)',
      detailFr:
        'Sur une fusée (zéro instable z₀ = √(T·l/I) ≈ 1.1 rad/s), pousser la tuyère pour s’incliner à droite pousse d’abord le bas vers la gauche. Avec Kd (X) > 1.0, la boucle latérale dépasse cette limite et entre en cycle limite oscillant. Gardez Kd (X) ∈ [0.55, 0.85].',
      detailEn:
        'A rocket has a Right-Half-Plane zero (z₀ = √(T·l/I) ≈ 1.1 rad/s): gimballing to tilt right initially kicks the tail left. Lateral Kd > 1.0 exceeds this fundamental bandwidth limit and drives a pitch limit cycle. Keep Lateral Kd ∈ [0.55, 0.85].',
    });
  }

  // 5. Integral windup
  if (
    (!config.vertical.antiWindup && config.vertical.ki > 0.15 && saturationRatio > 0.25) ||
    (!config.lateral.antiWindup && config.lateral.ki > 0.05 && saturationRatio > 0.25)
  ) {
    items.push({
      code: 'integral_windup',
      severity: 'critical',
      titleFr: 'Emballement intégral (Integral Windup) détecté',
      titleEn: 'Integral Windup Detected',
      detailFr:
        'Les moteurs ou tuyères sont restés saturés alors que l’intégrateur continuait d’accumuler l’erreur, provoquant un fort dépassement (overshoot). Activez l’Anti-Windup !',
      detailEn:
        'Actuators stayed saturated while the integrator kept accumulating error, causing severe overshoot. Enable Anti-Windup clamping!',
    });
  }

  // 6. Derivative noise chatter (Mission 06)
  if (mission.env.noiseOmega > 0.01 && gimbalChatterRms > 1.35 && config.attitude.derivativeFilterTau < 0.015) {
    items.push({
      code: 'derivative_noise',
      severity: 'warning',
      titleFr: 'Amplification du bruit capteur sur le terme D (Chatter TVC)',
      titleEn: 'Sensor Noise Amplification on Derivative Term (TVC Chatter)',
      detailFr:
        'Le bruit gyroscopique est amplifié par la dérivée brute, faisant vibrer violemment les tuyères Raptor. Augmentez le filtre passe-bas dérivé τf (0.04–0.10 s) ou le filtre capteur.',
      detailEn:
        'Gyro noise is amplified by the raw derivative, causing violent Raptor gimbal chatter. Increase derivative low-pass filter τf (0.04–0.10 s) or sensor LPF.',
    });
  }

  // 7. Wind disturbance / Engine-out static drift without Integral action
  if (
    (Math.abs(mission.env.windBase) >= 8 || mission.env.engineOutAltitude > 0) &&
    (config.lateral.ki < 0.015 || config.attitude.ki < 0.15) &&
    state.status !== 'caught'
  ) {
    items.push({
      code: 'disturbance_rejection',
      severity: 'critical',
      titleFr: 'Perturbation constante non rejetée (Vent / Panne moteur)',
      titleEn: 'Unrejected Constant Disturbance (Wind / Engine-Out)',
      detailFr:
        'Un vent traversier ou une poussée asymétrique crée une dérive permanente qu’un contrôleur PD seul ne peut annuler. Ajoutez un terme Intégral Ki sur l’Assiette (θ) et/ou le Latéral (X).',
      detailEn:
        'Crosswind or asymmetric thrust creates a persistent offset that PD alone cannot eliminate. Add Integral gain Ki on Attitude (θ) and/or Lateral (X).',
    });
  }

  // 8. Tower collision advice
  if (state.failureReason === 'tower_collision') {
    items.push({
      code: 'tower_hit',
      severity: 'critical',
      titleFr: 'Collision avec la tour Mechazilla !',
      titleEn: 'Mechazilla Tower Collision!',
      detailFr:
        'Le booster a dépassé x = 0 vers la gauche (overshoot latéral) et heurté la structure métallique. Augmentez Kd (X) pour mieux freiner la translation latérale avant les bras.',
      detailEn:
        'The booster overshot past x = 0 to the left and struck the steel tower. Increase Lateral Kd to brake horizontal motion smoothly before the arms.',
    });
  }

  // 9. OLM / Ground impact advice
  if (state.failureReason === 'olm_impact' || state.failureReason === 'ground_impact') {
    items.push({
      code: 'ground_impact',
      severity: 'critical',
      titleFr: 'Impact sur le pas de tir / OLM',
      titleEn: 'Launch Mount / Ground Impact',
      detailFr:
        'Le freinage vertical était insuffisant ou trop tardif. Vérifiez le Feedforward gravitaire, augmentez Kp/Kd (Z) ou réduisez l’inclinaison excessive qui réduit la poussée verticale.',
      detailEn:
        'Vertical braking was too weak or too late. Check Gravity Feedforward, strengthen Vertical Kp/Kd, or limit excessive tilt that reduces vertical thrust.',
    });
  }

  // 10. Success feedback if caught!
  if (state.status === 'caught' && items.length === 0) {
    items.push({
      code: 'nominal_catch',
      severity: 'info',
      titleFr: 'Asservissement nominal — Capture Mechazilla réussie !',
      titleEn: 'Nominal GNC Performance — Mechazilla Catch Confirmed!',
      detailFr:
        mission.mode === 'attitude'
          ? 'L’assiette du booster a été stabilisée rapidement sans oscillations résiduelles.'
          : 'Les boucles verticales, latérales et d’assiette ont convergé proprement dans la fenêtre des chopsticks.',
      detailEn:
        mission.mode === 'attitude'
          ? 'Booster attitude converged cleanly to vertical with zero residual oscillation.'
          : 'Vertical, lateral, and attitude control loops converged cleanly inside the chopsticks catch window.',
    });
  }

  // Compute Score & Grade
  if (state.status !== 'caught') {
    return {
      grade: 'RUD',
      stars: 0,
      score: 0,
      metrics,
      items,
    };
  }

  let score = 100;
  if (mission.mode !== 'attitude') {
    score -= Math.min(25, metrics.catchErrorX * 7);
    score -= Math.min(20, metrics.catchErrorZ * 5);
    score -= Math.min(18, metrics.catchSpeedVz * 4.5);
    score -= Math.min(15, metrics.maxOvershootM * 1.4);
  }
  score -= Math.min(12, metrics.catchTiltDeg * 2.5);
  score -= Math.min(12, Math.max(0, metrics.gimbalChatterRms - 0.6) * 6);
  score = Math.max(45, Math.min(100, Math.round(score)));

  let grade: FlightGrade = 'C';
  let stars = 1;
  if (score >= 90) {
    grade = 'S';
    stars = 3;
  } else if (score >= 78) {
    grade = 'A';
    stars = 3;
  } else if (score >= 65) {
    grade = 'B';
    stars = 2;
  }

  return {
    grade,
    stars,
    score,
    metrics,
    items,
  };
}
