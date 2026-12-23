import { describe, expect, it } from 'vitest';
import { analyzeLoop } from '../analysis';
import { PIDController } from '../pid';

describe('PIDController', () => {
  it('computes P, I, D, FF terms accurately', () => {
    const pid = new PIDController();
    const res = pid.update(
      { kp: 2, ki: 1, kd: 0.5, derivativeFilterTau: 0, antiWindup: true },
      {
        setpoint: 10,
        measurement: 6,
        errorDot: -2,
        feedforward: 9.81,
        minOutput: -50,
        maxOutput: 50,
        dt: 0.1,
      }
    );

    expect(res.error).toBeCloseTo(4, 6);
    expect(res.p).toBeCloseTo(8, 6);
    expect(res.i).toBeCloseTo(0.4, 6);
    expect(res.d).toBeCloseTo(-1, 6);
    expect(res.ff).toBeCloseTo(9.81, 6);
    expect(res.output).toBeCloseTo(17.21, 6);
    expect(res.saturated).toBe(false);
  });

  it('prevents integral windup when antiWindup is enabled and winds up when disabled', () => {
    const pidAw = new PIDController();
    const pidNoAw = new PIDController();

    for (let i = 0; i < 100; i++) {
      pidAw.update(
        { kp: 5, ki: 2, kd: 0, derivativeFilterTau: 0, antiWindup: true },
        { setpoint: 100, measurement: 0, minOutput: -10, maxOutput: 10, dt: 0.1 }
      );
      pidNoAw.update(
        { kp: 5, ki: 2, kd: 0, derivativeFilterTau: 0, antiWindup: false },
        { setpoint: 100, measurement: 0, minOutput: -10, maxOutput: 10, dt: 0.1 }
      );
    }

    expect(pidAw.getIntegrator()).toBeLessThan(1);
    expect(pidNoAw.getIntegrator()).toBeGreaterThan(500);
  });

  it('low-pass filters noisy derivative spikes when derivativeFilterTau > 0', () => {
    const rawPid = new PIDController();
    const filtPid = new PIDController();
    const dt = 1 / 120;

    let rawMax = 0;
    let filtMax = 0;
    for (let i = 0; i < 60; i++) {
      const noisyDot = i % 2 === 0 ? 10 : -10;
      const r1 = rawPid.update(
        { kp: 0, ki: 0, kd: 1, derivativeFilterTau: 0, antiWindup: true },
        { setpoint: 0, measurement: 0, errorDot: noisyDot, minOutput: -100, maxOutput: 100, dt }
      );
      const r2 = filtPid.update(
        { kp: 0, ki: 0, kd: 1, derivativeFilterTau: 0.08, antiWindup: true },
        { setpoint: 0, measurement: 0, errorDot: noisyDot, minOutput: -100, maxOutput: 100, dt }
      );
      if (i > 35) {
        rawMax = Math.max(rawMax, Math.abs(r1.d));
        filtMax = Math.max(filtMax, Math.abs(r2.d));
      }
    }

    expect(rawMax).toBeCloseTo(10, 3);
    expect(filtMax).toBeLessThan(2.0);
  });
});

describe('analyzeLoop (Pole-Zero & Damping)', () => {
  it('computes exact wn and zeta for PD loop', () => {
    const an = analyzeLoop({
      kp: 4.0,
      ki: 0.0,
      kd: 3.6,
      derivativeFilterTau: 0,
      antiWindup: true,
    });
    expect(an.wn).toBeCloseTo(2.0, 5);
    expect(an.zeta).toBeCloseTo(0.9, 5);
    expect(an.stability).toBe('optimal');
    expect(an.poles.length).toBe(2);
    expect(an.poles[0].re).toBeCloseTo(-1.8, 3);
  });

  it('detects Routh-Hurwitz instability when Ki >= Kp * Kd', () => {
    const an = analyzeLoop({
      kp: 1.0,
      ki: 2.5,
      kd: 1.0,
      derivativeFilterTau: 0,
      antiWindup: true,
    });
    expect(an.stability).toBe('unstable');
    expect(an.poles[0].re).toBeGreaterThan(0);
  });
});
