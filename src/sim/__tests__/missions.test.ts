import { describe, expect, it } from 'vitest';
import { diagnoseFlight } from '../analysis';
import { FIXED_DT } from '../constants';
import { MISSIONS } from '../missions';
import { SimulationEngine } from '../physics';
import type { ControlConfig, MissionDef } from '../types';

function runHeadlessMission(mission: MissionDef, config: ControlConfig) {
  const engine = new SimulationEngine(mission);
  engine.start();
  const maxSteps = Math.ceil((mission.maxTime + 2) / FIXED_DT);
  for (let i = 0; i < maxSteps; i++) {
    const st = engine.step(config, FIXED_DT);
    if (st.status === 'caught' || st.status === 'crashed') {
      break;
    }
  }
  const finalState = engine.getState();
  const diagnostics = diagnoseFlight(mission, finalState, engine.getTelemetry(), config);
  return { finalState, diagnostics };
}

describe('Starship Automatics — All 8 Missions + Sandbox Solvability', () => {
  for (const mission of MISSIONS) {
    it(`${mission.code} (${mission.id}) achieves confirmed catch with referenceConfig`, () => {
      const { finalState, diagnostics } = runHeadlessMission(mission, mission.referenceConfig);
      expect(
        finalState.status,
        `${mission.code} failed (${finalState.failureReason}) at t=${finalState.t.toFixed(2)}s, xPins=${finalState.xPins.toFixed(2)}, zPins=${finalState.zPins.toFixed(2)}, vx=${finalState.vx.toFixed(2)}, vz=${finalState.vz.toFixed(2)}, theta=${((finalState.theta * 180) / Math.PI).toFixed(2)}deg`
      ).toBe('caught');
      expect(diagnostics.stars).toBeGreaterThanOrEqual(2);
    });
  }

  for (const mission of MISSIONS.filter((m) => !m.isSandbox)) {
    it(`${mission.code} starterConfig presents a genuine tuning challenge`, () => {
      const { finalState, diagnostics } = runHeadlessMission(mission, mission.starterConfig);
      // Either fails (RUD/timeout) or produces diagnostic warnings with lower grade
      const isChallenge = finalState.status !== 'caught' || diagnostics.items.some((d) => d.severity !== 'info');
      expect(
        isChallenge,
        `${mission.code} starterConfig passed effortlessly with grade ${diagnostics.grade}`
      ).toBe(true);
    });
  }
});
