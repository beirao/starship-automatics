import type { LoopBreakdown, PIDGains } from './types';

export interface PIDUpdateInput {
  setpoint: number;
  measurement: number;
  /** Optional explicit error derivative (e.g., v_ref - v_meas) for velocity-sensed loops */
  errorDot?: number;
  feedforward?: number;
  minOutput: number;
  maxOutput: number;
  dt: number;
}

export class PIDController {
  private integrator = 0;
  private filteredDeriv = 0;
  private prevError = 0;
  private initialized = false;

  reset(): void {
    this.integrator = 0;
    this.filteredDeriv = 0;
    this.prevError = 0;
    this.initialized = false;
  }

  getIntegrator(): number {
    return this.integrator;
  }

  update(gains: PIDGains, input: PIDUpdateInput): LoopBreakdown {
    const { setpoint, measurement, dt, minOutput, maxOutput } = input;
    const ff = input.feedforward ?? 0;
    const error = setpoint - measurement;

    // Raw derivative: either supplied explicit errorDot or finite difference of error
    let rawDeriv: number;
    if (input.errorDot !== undefined) {
      rawDeriv = input.errorDot;
    } else if (!this.initialized) {
      rawDeriv = 0;
    } else {
      rawDeriv = (error - this.prevError) / Math.max(dt, 1e-6);
    }

    // First-order low-pass filter on derivative term
    const tau = Math.max(0, gains.derivativeFilterTau);
    if (!this.initialized) {
      this.filteredDeriv = rawDeriv;
      this.initialized = true;
    } else if (tau <= 1e-5) {
      this.filteredDeriv = rawDeriv;
    } else {
      const alpha = tau / (tau + dt);
      this.filteredDeriv = alpha * this.filteredDeriv + (1 - alpha) * rawDeriv;
    }

    this.prevError = error;

    const pTerm = gains.kp * error;
    const dTerm = gains.kd * this.filteredDeriv;

    // Candidate integration step
    const candidateIntegrator = this.integrator + error * dt;
    const candidateITerm = gains.ki * candidateIntegrator;
    const candidateRaw = ff + pTerm + candidateITerm + dTerm;

    let saturated = false;
    if (candidateRaw > maxOutput) {
      saturated = true;
    } else if (candidateRaw < minOutput) {
      saturated = true;
    }

    // Conditional integration anti-windup: freeze integrator when pushing further into saturation
    if (gains.antiWindup && gains.ki > 0) {
      const pushingHigh = candidateRaw > maxOutput && error > 0;
      const pushingLow = candidateRaw < minOutput && error < 0;
      if (!pushingHigh && !pushingLow) {
        this.integrator = candidateIntegrator;
      }
      // Also softly clamp integrator magnitude to output span
      const maxInt = Math.max(Math.abs(maxOutput), Math.abs(minOutput)) / Math.max(gains.ki, 1e-4);
      this.integrator = Math.max(-maxInt, Math.min(maxInt, this.integrator));
    } else {
      // Anti-windup OFF: integrator winds up freely (capped only at huge safety ceiling to avoid NaN)
      const safetyCeil = 2500;
      this.integrator = Math.max(-safetyCeil, Math.min(safetyCeil, candidateIntegrator));
    }

    const iTerm = gains.ki * this.integrator;
    const raw = ff + pTerm + iTerm + dTerm;
    const output = Math.max(minOutput, Math.min(maxOutput, raw));

    return {
      setpoint,
      measurement,
      error,
      p: pTerm,
      i: iTerm,
      d: dTerm,
      ff,
      raw,
      output,
      saturated,
      integrator: this.integrator,
    };
  }
}
