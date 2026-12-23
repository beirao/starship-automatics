import { AlertOctagon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/SoundEngine';
import { getDictionary } from '../i18n/translations';
import { SceneManager } from '../render/SceneManager';
import { diagnoseFlight } from '../sim/analysis';
import { FIXED_DT } from '../sim/constants';
import { MISSIONS, cloneConfig, getMissionById } from '../sim/missions';
import { SimulationEngine } from '../sim/physics';
import type {
  CameraMode,
  ControlConfig,
  FlightDiagnostics,
  GhostPoint,
  Language,
  LightingPreset,
  LoopId,
  MissionDef,
  SimState,
  TelemetrySample,
} from '../sim/types';
import { ControlGuideModal } from './ControlGuideModal';
import { DebriefModal } from './DebriefModal';
import { MissionBriefing } from './MissionBriefing';
import { TelemetryPanel } from './TelemetryPanel';
import { TopBar } from './TopBar';
import { TuningPanel, type TuningTab } from './TuningPanel';

const STORAGE_KEY_STARS = 'starship_automatics_stars_v1';

function loadSavedStars(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STARS);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function App() {
  const [lang, setLang] = useState<Language>('fr');
  const dict = getDictionary(lang);

  const [mission, setMission] = useState<MissionDef>(() => MISSIONS[0]);
  const [config, setConfig] = useState<ControlConfig>(() => cloneConfig(MISSIONS[0].starterConfig));
  const [activeTab, setActiveTab] = useState<TuningTab>('vertical');
  const [completedStars, setCompletedStars] = useState<Record<string, number>>(loadSavedStars);

  const [cameraMode, setCameraMode] = useState<CameraMode>('tracking');
  const [lighting, setLighting] = useState<LightingPreset>('sunset');
  const [showVectors, setShowVectors] = useState(true);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [timeScale, setTimeScale] = useState(1);

  const [showBriefing, setShowBriefing] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [debrief, setDebrief] = useState<FlightDiagnostics | null>(null);

  // Imperative refs for locked 60fps 3D + 120Hz physics without React churn
  const viewportRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const engineRef = useRef<SimulationEngine>(new SimulationEngine(MISSIONS[0]));
  const configRef = useRef<ControlConfig>(config);
  const missionRef = useRef<MissionDef>(mission);
  const pausedRef = useRef(paused);
  const timeScaleRef = useRef(timeScale);
  const telemetryRef = useRef<TelemetrySample[]>([]);
  const ghostTrailRef = useRef<GhostPoint[]>([]);
  const currentTrailRef = useRef<GhostPoint[]>([]);
  const eventHandledRef = useRef(false);
  const engineOutAlarmPlayedRef = useRef(false);
  const debriefTimerRef = useRef<number | null>(null);

  // Throttled HUD snapshot (~20 Hz)
  const [hudState, setHudState] = useState<SimState>(() => ({ ...engineRef.current.getState() }));

  configRef.current = config;
  missionRef.current = mission;
  pausedRef.current = paused;
  timeScaleRef.current = timeScale;

  const clearDebriefTimer = () => {
    if (debriefTimerRef.current !== null) {
      window.clearTimeout(debriefTimerRef.current);
      debriefTimerRef.current = null;
    }
  };

  const resetSimulation = useCallback(
    (targetMission: MissionDef, autoStart: boolean, preserveGhost: boolean) => {
      clearDebriefTimer();
      if (preserveGhost && currentTrailRef.current.length > 5) {
        ghostTrailRef.current = [...currentTrailRef.current];
      } else if (!preserveGhost) {
        ghostTrailRef.current = [];
      }
      currentTrailRef.current = [];
      eventHandledRef.current = false;
      engineOutAlarmPlayedRef.current = false;
      setDebrief(null);
      setPaused(false);

      const engine = engineRef.current;
      engine.reset(targetMission);
      if (autoStart) {
        engine.start();
      }
      telemetryRef.current = engine.getTelemetry();

      const scene = sceneRef.current;
      if (scene) {
        scene.resetEffects();
        scene.setCorridor(engine.getCorridorPoints());
        scene.setGhostTrail(ghostTrailRef.current);
      }

      setHudState({ ...engine.getState() });
    },
    []
  );

  // Mount Three.js SceneManager & Web Audio SoundEngine once
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const scene = new SceneManager(container);
    scene.setCorridor(engineRef.current.getCorridorPoints());
    scene.setOverlaysVisible(true);
    sceneRef.current = scene;

    const sound = new SoundEngine();
    soundRef.current = sound;

    let rafId = 0;
    let lastTime = performance.now();
    let physAccum = 0;
    let uiAccum = 0;
    let ghostAccum = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const engine = engineRef.current;
      const isPaused = pausedRef.current;

      if (!isPaused) {
        const scaledDt = rawDt * timeScaleRef.current;
        physAccum += scaledDt;
        const maxSubSteps = 12;
        let steps = 0;
        while (physAccum >= FIXED_DT && steps < maxSubSteps) {
          engine.step(configRef.current, FIXED_DT);
          physAccum -= FIXED_DT;
          steps++;
        }
        if (steps === maxSubSteps) physAccum = 0;
      }

      const st = engine.getState();
      telemetryRef.current = engine.getTelemetry();

      // Record current ghost breadcrumb trail every ~0.18s while running
      if (!isPaused && st.status === 'running') {
        ghostAccum += rawDt * timeScaleRef.current;
        if (ghostAccum >= 0.18) {
          ghostAccum = 0;
          currentTrailRef.current.push({ xCm: st.xCm, zCm: st.zCm, theta: st.theta });
        }
      }

      // Engine-out audio alarm trigger
      if (st.engineOutActive && !engineOutAlarmPlayedRef.current) {
        engineOutAlarmPlayedRef.current = true;
        sound.playEngineOutAlarm();
      }

      // Handle terminal flight events once (Catch celebration or RUD explosion!)
      if ((st.status === 'caught' || st.status === 'crashed') && !eventHandledRef.current) {
        eventHandledRef.current = true;
        if (st.status === 'caught') {
          scene.triggerCatch(st.xPins, st.zPins);
          sound.playCatchClamp();
        } else {
          const pos = st.impactPos ?? { x: st.xBase, z: Math.max(4, st.zBase) };
          scene.triggerExplosion(pos.x, pos.z);
          sound.playExplosion();
        }

        const activeMission = missionRef.current;
        const diag = diagnoseFlight(activeMission, { ...st }, [...telemetryRef.current], cloneConfig(configRef.current));

        if (st.status === 'caught' && diag.stars > 0) {
          setCompletedStars((prev) => {
            const best = Math.max(prev[activeMission.id] ?? 0, diag.stars);
            const updated = { ...prev, [activeMission.id]: best };
            try {
              localStorage.setItem(STORAGE_KEY_STARS, JSON.stringify(updated));
            } catch {
              // ignore storage errors
            }
            return updated;
          });
        }

        // Delay debrief modal by 1.3s so the player watches the chopsticks clamp or RUD fireball!
        debriefTimerRef.current = window.setTimeout(() => {
          setDebrief(diag);
        }, 1350);
      }

      // Render 3D scene & update procedural Raptor audio
      scene.render(st, isPaused ? 0 : rawDt * Math.min(2, timeScaleRef.current));
      sound.update(st, isPaused);

      // Push throttled HUD snapshot to React at ~20 Hz
      uiAccum += rawDt;
      if (uiAccum >= 0.05) {
        uiAccum = 0;
        setHudState({
          ...st,
          loops: {
            vertical: { ...st.loops.vertical },
            attitude: { ...st.loops.attitude },
            lateral: { ...st.loops.lateral },
          },
          catchReadiness: { ...st.catchReadiness },
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      clearDebriefTimer();
      sound.dispose();
      scene.dispose();
      sceneRef.current = null;
      soundRef.current = null;
    };
  }, []);

  // Handlers
  const handleSelectMission = useCallback(
    (id: string) => {
      const m = getMissionById(id);
      setMission(m);
      const starter = cloneConfig(m.starterConfig);
      setConfig(starter);
      setActiveTab(m.unlockedLoops[0] ?? 'vertical');
      setShowBriefing(true);
      resetSimulation(m, false, false);
    },
    [resetSimulation]
  );

  const handleLaunchOrRestart = useCallback(() => {
    soundRef.current?.unlock();
    setShowBriefing(false);
    const st = engineRef.current.getState();
    if (st.status === 'ready') {
      engineRef.current.start();
      setHudState({ ...engineRef.current.getState() });
    } else {
      resetSimulation(missionRef.current, true, true);
    }
  }, [resetSimulation]);

  const handleTogglePause = useCallback(() => {
    setPaused((p) => !p);
  }, []);

  const handleChangeCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    sceneRef.current?.setCameraMode(mode);
  }, []);

  const handleChangeLighting = useCallback((preset: LightingPreset) => {
    setLighting(preset);
    sceneRef.current?.setLightingPreset(preset);
  }, []);

  const handleToggleVectors = useCallback(() => {
    setShowVectors((v) => {
      const next = !v;
      sceneRef.current?.setOverlaysVisible(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    soundRef.current?.unlock();
    setMuted((m) => {
      const next = !m;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleResetGains = useCallback(() => {
    setConfig(cloneConfig(missionRef.current.starterConfig));
  }, []);

  const handleLoadReference = useCallback(() => {
    setConfig(cloneConfig(missionRef.current.referenceConfig));
  }, []);

  const handleUpdateSandboxMission = useCallback(
    (updated: MissionDef) => {
      setMission(updated);
      resetSimulation(updated, false, false);
    },
    [resetSimulation]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleLaunchOrRestart();
      } else if (e.key === 'p' || e.key === 'P') {
        handleTogglePause();
      } else if (e.key === '1') {
        handleChangeCamera('tracking');
      } else if (e.key === '2') {
        handleChangeCamera('tower');
      } else if (e.key === '3') {
        handleChangeCamera('fincam');
      } else if (e.key === '4') {
        handleChangeCamera('ortho2d');
      } else if (e.key === 'r' || e.key === 'R') {
        sceneRef.current?.resetCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaunchOrRestart, handleTogglePause, handleChangeCamera]);

  const currentIdx = MISSIONS.findIndex((m) => m.id === mission.id);
  const hasNextMission = currentIdx >= 0 && currentIdx < MISSIONS.length - 1;
  const activeScopeLoop: LoopId =
    activeTab === 'vertical' || activeTab === 'attitude' || activeTab === 'lateral'
      ? activeTab
      : mission.unlockedLoops[0] ?? 'vertical';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#06090f]">
      {/* Full-bleed 3D WebGL Starbase Canvas */}
      <div ref={viewportRef} className="absolute inset-0 w-full h-full" />

      {/* Mission Control Glassmorphic HUD Overlay */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 gap-2.5 z-10">
        {/* Top Telemetry & Navigation Bar */}
        <TopBar
          dict={dict}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'fr' ? 'en' : 'fr'))}
          mission={mission}
          completedStars={completedStars}
          onSelectMission={handleSelectMission}
          simState={hudState}
          cameraMode={cameraMode}
          onChangeCamera={handleChangeCamera}
          lighting={lighting}
          onChangeLighting={handleChangeLighting}
          showVectors={showVectors}
          onToggleVectors={handleToggleVectors}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenGuide={() => setShowGuide(true)}
        />

        {/* Engine-Out Caution Alert Banner */}
        {hudState.engineOutActive && hudState.status === 'running' && (
          <div className="mx-auto px-4 py-1.5 rounded-full bg-rose-600/85 border border-rose-300/70 text-white text-xs font-extrabold tracking-wider uppercase flex items-center gap-2 shadow-[0_0_25px_rgba(244,63,94,0.65)] animate-pulse">
            <AlertOctagon className="w-4 h-4" />
            {dict.ui.engineOutBanner}
          </div>
        )}

        {/* Main Middle Region: Left PID Console + Center Overlay + Right Telemetry Scope */}
        <div className="flex-1 flex items-start justify-between gap-3 min-h-0">
          {/* Left PID Tuning Dock */}
          <TuningPanel
            dict={dict}
            mission={mission}
            config={config}
            onChangeConfig={setConfig}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            simState={hudState}
            paused={paused}
            timeScale={timeScale}
            onLaunchOrRestart={handleLaunchOrRestart}
            onTogglePause={handleTogglePause}
            onChangeTimeScale={setTimeScale}
            onResetGains={handleResetGains}
            onLoadReference={handleLoadReference}
            onUpdateSandboxMission={handleUpdateSandboxMission}
          />

          {/* Center Modal Area (Mission Briefing or Post-Flight Debrief) */}
          <div className="flex-1 flex items-center justify-center self-center px-2">
            {showBriefing && !debrief && (
              <MissionBriefing
                dict={dict}
                mission={mission}
                onStart={handleLaunchOrRestart}
                onDismiss={() => setShowBriefing(false)}
              />
            )}

            {debrief && (
              <DebriefModal
                dict={dict}
                lang={lang}
                mission={mission}
                hasNextMission={hasNextMission}
                simState={hudState}
                diagnostics={debrief}
                onRetry={() => resetSimulation(mission, true, true)}
                onLoadReferenceAndRetry={() => {
                  const refCfg = cloneConfig(mission.referenceConfig);
                  setConfig(refCfg);
                  configRef.current = refCfg;
                  resetSimulation(mission, true, true);
                }}
                onNextMission={() => {
                  if (hasNextMission) {
                    handleSelectMission(MISSIONS[currentIdx + 1].id);
                  }
                }}
                onClose={() => setDebrief(null)}
              />
            )}
          </div>

          {/* Right Live Oscilloscope & Catch Window Dock */}
          <TelemetryPanel
            dict={dict}
            mission={mission}
            simState={hudState}
            telemetryRef={telemetryRef}
            activeLoop={activeScopeLoop}
            onSelectLoop={(loop) => setActiveTab(loop)}
          />
        </div>

        {/* Bottom Subtle Keyboard Shortcuts Bar */}
        <div className="flex items-center justify-center">
          <div className="px-3 py-1 rounded-full bg-slate-950/60 border border-slate-800/70 text-[10px] text-slate-400 backdrop-blur-sm">
            {dict.ui.shortcuts}
          </div>
        </div>
      </div>

      {/* Illustrated Control Theory Field Guide Modal */}
      {showGuide && <ControlGuideModal lang={lang} onClose={() => setShowGuide(false)} />}
    </div>
  );
}
