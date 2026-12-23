import type { FailureReason, Language, StabilityClass } from '../sim/types';

export interface MissionText {
  title: string;
  subtitle: string;
  concept: string;
  briefing: string;
  objective: string;
  hints: [string, string, string];
}

export interface Dictionary {
  appTitle: string;
  appSubtitle: string;
  launch: string;
  restart: string;
  pause: string;
  resume: string;
  resetGains: string;
  autoTune: string;
  hint: string;
  guide: string;
  vectors: string;
  cameras: {
    tracking: string;
    tower: string;
    fincam: string;
    ortho2d: string;
  };
  lighting: {
    sunset: string;
    day: string;
    night: string;
  };
  loops: {
    vertical: string;
    attitude: string;
    lateral: string;
    advanced: string;
    sandbox: string;
  };
  stability: Record<StabilityClass, string>;
  failures: Record<FailureReason, string>;
  ui: {
    altitude: string;
    velZ: string;
    posX: string;
    tilt: string;
    thrust: string;
    fuel: string;
    engines: string;
    wind: string;
    catchWindow: string;
    attitudeTarget: string;
    holdLock: string;
    scopeTracking: string;
    scopePid: string;
    scopeActuators: string;
    scopeBlock: string;
    poleZeroTitle: string;
    stepPreviewTitle: string;
    gravityFF: string;
    gravityFFDesc: string;
    antiWindup: string;
    antiWindupDesc: string;
    derivFilter: string;
    derivFilterDesc: string;
    gainScheduling: string;
    gainSchedulingDesc: string;
    sensorFilter: string;
    sensorFilterDesc: string;
    maxTilt: string;
    lockedLoop: string;
    autoControlled: string;
    kpTip: string;
    kiTip: string;
    kdTip: string;
    startFlight: string;
    briefingConcept: string;
    briefingObjective: string;
    catchConfirmed: string;
    attitudeStabilized: string;
    rudDetected: string;
    gncDiagnosis: string;
    retryKeepGains: string;
    loadReference: string;
    nextMission: string;
    ghostActive: string;
    engineOutBanner: string;
    scoreLabel: string;
    overshoot: string;
    catchErrX: string;
    catchErrZ: string;
    touchdownVz: string;
    finalTilt: string;
    fuelLeft: string;
    tvcChatter: string;
    sandboxHint: string;
    applySandbox: string;
    sandboxWindBase: string;
    sandboxWindGust: string;
    sandboxNoise: string;
    sandboxActLag: string;
    sandboxInitX: string;
    sandboxInitZ: string;
    sandboxInitVz: string;
    sandboxInitTheta: string;
    sandboxEngineOut: string;
    sandbox13Engines: string;
    shortcuts: string;
  };
  missions: Record<string, MissionText>;
}

const FR: Dictionary = {
  appTitle: 'STARSHIP AUTOMATICS',
  appSubtitle: 'Starbase GNC & PID Simulator',
  launch: 'LANCER',
  restart: 'RELANCER',
  pause: 'PAUSE',
  resume: 'REPRENDRE',
  resetGains: 'Reset',
  autoTune: 'Référence',
  hint: 'Indice',
  guide: 'Cours PID',
  vectors: 'Vecteurs',
  cameras: {
    tracking: 'Tracking',
    tower: 'Tour',
    fincam: 'Fin Cam',
    ortho2d: '2D Ingé',
  },
  lighting: {
    sunset: 'Golden Hour',
    day: 'Jour',
    night: 'Nuit',
  },
  loops: {
    vertical: 'Altitude Z',
    attitude: 'Assiette θ',
    lateral: 'Latéral X',
    advanced: 'Avancé',
    sandbox: 'Labo',
  },
  stability: {
    unstable: 'Instable (Pôles Re > 0)',
    marginal: 'Oscillation entretenue',
    underdamped: 'Sous-amorti (Overshoot)',
    optimal: 'Amortissement optimal',
    overdamped: 'Sur-amorti (Lent)',
  },
  failures: {
    none: 'Nominal',
    ground_impact: 'Impact sol détecté',
    olm_impact: 'Impact sur le pas de tir (OLM)',
    tower_collision: 'Collision avec la tour Mechazilla',
    tumble: 'Perte de contrôle d’assiette (> 75°)',
    fuel_empty: 'Réservoirs vides avant capture',
    out_of_bounds: 'Sortie du couloir de vol',
    timeout: 'Temps imparti dépassé',
  },
  ui: {
    altitude: 'ALT PINS',
    velZ: 'VIT Z',
    posX: 'POS X',
    tilt: 'ASSIETTE θ',
    thrust: 'POUSSÉE',
    fuel: 'ERGOLS',
    engines: 'RAPTORS',
    wind: 'VENT',
    catchWindow: 'Fenêtre Capture Mechazilla',
    attitudeTarget: 'Verrouillage Assiette θ',
    holdLock: 'VERROUILLAGE',
    scopeTracking: 'Suivi',
    scopePid: 'P / I / D',
    scopeActuators: 'Actionneurs',
    scopeBlock: 'Schéma Bloc',
    poleZeroTitle: 'Plan Complexe (Pôles s)',
    stepPreviewTitle: 'Réponse Indicielle',
    gravityFF: 'Feedforward Gravité (mg)',
    gravityFFDesc: 'Compense directement le poids mg en boucle ouverte pour annuler la chute statique.',
    antiWindup: 'Anti-Windup (Clamping)',
    antiWindupDesc: 'Gèle l’intégrateur quand les moteurs/tuyères saturent pour éviter l’overshoot.',
    derivFilter: 'Filtre Dérivé τf (s)',
    derivFilterDesc: 'Passe-bas 1er ordre sur le terme D : supprime l’amplification du bruit capteur.',
    gainScheduling: 'Gain Scheduling (Masse/Poussée)',
    gainSchedulingDesc: 'Adapte l’allocation TVC en temps réel selon la masse m(t), l’inertie I(t) et la poussée.',
    sensorFilter: 'Filtre IMU Capteurs (s)',
    sensorFilterDesc: 'Lisse le bruit radar et gyroscopique (attention au déphasage si trop grand).',
    maxTilt: 'Inclinaison Max θ_max',
    lockedLoop: 'Axe verrouillé dans cette mission',
    autoControlled: 'Géré automatiquement (focus pédagogique)',
    kpTip: 'Gain Proportionnel : force de rappel proportionnelle à l’erreur. Trop faible = lent ; trop fort = oscillations.',
    kiTip: 'Gain Intégral : accumule l’erreur dans le temps pour annuler l’erreur statique (gravité, vent, panne moteur).',
    kdTip: 'Gain Dérivé : frein visqueux proportionnel à la vitesse. Ajoute de l’amortissement ζ et réduit le dépassement.',
    startFlight: 'Démarrer la Simulation',
    briefingConcept: 'Concept d’Automatique',
    briefingObjective: 'Objectif de Mission',
    catchConfirmed: 'CAPTURE MECHAZILLA CONFIRMÉE !',
    attitudeStabilized: 'ASSIETTE STABILISÉE !',
    rudDetected: 'RUD — ANALYSE POST-VOL GNC',
    gncDiagnosis: 'Diagnostic Automatique GNC',
    retryKeepGains: 'Réessayer (Garder mes Gains)',
    loadReference: 'Charger Solution Référence',
    nextMission: 'Mission Suivante',
    ghostActive: 'Trajectoire fantôme de l’essai précédent affichée en violet',
    engineOutBanner: 'ALERTE : PANNE RAPTOR-2 (POUSSÉE ASYMÉTRIQUE)',
    scoreLabel: 'Note Ingénieur',
    overshoot: 'Dépassement Z',
    catchErrX: 'Erreur X',
    catchErrZ: 'Erreur Z',
    touchdownVz: 'Vitesse Vz',
    finalTilt: 'Assiette Finale',
    fuelLeft: 'Ergols Restants',
    tvcChatter: 'Vibration TVC',
    sandboxHint: 'Modifiez librement l’environnement et les conditions initiales puis cliquez sur Appliquer.',
    applySandbox: 'Appliquer & Réinitialiser',
    sandboxWindBase: 'Vent Moyen (m/s)',
    sandboxWindGust: 'Rafales (m/s)',
    sandboxNoise: 'Bruit IMU',
    sandboxActLag: 'Retard Tuyère τ (s)',
    sandboxInitX: 'Position X₀ (m)',
    sandboxInitZ: 'Altitude Z₀ (m)',
    sandboxInitVz: 'Vitesse Vz₀ (m/s)',
    sandboxInitTheta: 'Angle θ₀ (°)',
    sandboxEngineOut: 'Panne Moteur en vol (z < 215 m)',
    sandbox13Engines: 'Freinage 13 → 3 Raptors',
    shortcuts: 'Espace: Lancer/Relancer • P: Pause • 1-4: Caméras • R: Reset Vue',
  },
  missions: {
    m01: {
      title: 'Hover Statique : L’Équilibre Vertical',
      subtitle: 'Boucle Altitude (Z) — P, D, Intégral & Feedforward',
      concept: 'Erreur statique gravitaire (mg) & Amortissement visqueux (Kd)',
      briefing:
        'Le Super Heavy est maintenu parfaitement vertical (X et θ verrouillés) à 132 m d’altitude. Votre réglage initial n’a qu’un gain Proportionnel Kp sans compensation de gravité : observez le rebond et la chute statique !',
      objective:
        'Stabilisez les points d’accroche exactement dans les chopsticks à 95 m. Ajoutez Kd pour amortir les oscillations, puis activez le Feedforward gravitaire ou ajoutez Ki pour supprimer l’erreur statique.',
      hints: [
        'Lancez d’abord avec les gains initiaux : sans Kd le booster oscille, et sans gravité compensée il tombe sous 95 m.',
        'Activez "Feedforward Gravité (mg)" (ou ajoutez Ki ≈ 0.15) pour équilibrer exactement le poids de la fusée.',
        'Réglez Kp ≈ 0.85 et Kd ≈ 1.70 (visez ζ ≈ 0.90 dans le graphe des pôles) pour une capture douce sans rebond.',
      ],
    },
    m02: {
      title: 'Le Pendule Inversé : Assiette θ',
      subtitle: 'Boucle Interne d’Assiette (θ → Tuyères TVC)',
      concept: 'Instabilité en boucle ouverte & Placement de pôles (PD)',
      briefing:
        'Un lanceur posé sur sa flamme est un pendule inversé instable. Ici le booster démarre incliné à +16° au large de Starbase pendant que la poussée verticale est auto-gérée.',
      objective:
        'Stabilisez l’assiette à |θ| < 1.5° et |ω| < 2.5°/s pendant 2.5 secondes grâce aux tuyères orientables (TVC).',
      hints: [
        'Avec Kd = 0.15, le booster dépasse la verticale et oscille indéfiniment (pôles très proches de l’axe imaginaire).',
        'Augmentez Kd (θ) pour freiner la rotation avant d’atteindre θ = 0° : essayez Kd ≈ 3.2 à 3.8.',
        'Avec Kp ≈ 3.5 et Kd ≈ 3.6, le taux d’amortissement atteint ζ ≈ 0.96 : redressement net en 4 secondes !',
      ],
    },
    m03: {
      title: 'Contrôle en Cascade : Glissade Latérale',
      subtitle: 'Boucle Externe (X → θ_ref) + Boucle Interne (θ → TVC)',
      concept: 'Séparation de bande passante (ω_θ ≥ 3·ω_x) & Zéro à phase non minimale',
      briefing:
        'Pour déplacer une fusée horizontalement, la boucle externe Latérale (X) commande un angle d’inclinaison θ_ref à la boucle interne Assiette (θ). Attention : si X est trop agressif, la boucle entre en conflit avec θ et le zéro instable de la fusée !',
      objective:
        'Faites glisser le booster depuis X = +52 m jusqu’aux bras Mechazilla (X = 0) sans jamais heurter la tour à gauche.',
      hints: [
        'Règle d’or du contrôle en cascade : rendez la boucle interne Assiette rapide (Kp ≈ 4.0, Kd ≈ 3.9) et la boucle externe Latérale calme !',
        'Attention au zéro à phase non minimale de la fusée : gardez Kd (X) sous 0.85 (essayez Kp ≈ 0.085, Kd ≈ 0.68, Ki = 0).',
        'Sans vent, un double intégrateur a une erreur statique nulle avec Ki (X) = 0 : mettre du Ki ici crée un dépassement vers la tour !',
      ],
    },
    m04: {
      title: 'Capture Mechazilla Complète & Anti-Windup',
      subtitle: 'Coordination des 3 Boucles (Z + X + θ)',
      concept: 'Saturation actionneur & Emballement Intégral (Integral Windup)',
      briefing:
        'Première approche complète depuis 360 m à -46 m/s ! Les réglages initiaux ont un Ki vertical trop fort SANS Anti-Windup : durant le freinage plein gaz, l’intégrateur s’emballe et fait rebondir le booster.',
      objective:
        'Coordonnez les 3 boucles PID, activez l’Anti-Windup et réalisez une capture complète dans les chopsticks.',
      hints: [
        'Activez l’Anti-Windup sur les boucles Altitude et Latéral (onglets Z et X) et baissez Ki (Z) autour de 0.15.',
        'Rendez le freinage vertical propre : Kp (Z) ≈ 0.95, Kd (Z) ≈ 1.90 avec Feedforward Gravité activé.',
        'Pour X et θ : Latéral (Kp ≈ 0.095, Ki = 0, Kd ≈ 0.68) et Assiette (Kp ≈ 4.0, Kd ≈ 3.9).',
      ],
    },
    m05: {
      title: 'Rafales de Boca Chica : Rejet de Perturbations',
      subtitle: 'Vent traversier fort (-11 m/s) + Rafales',
      concept: 'Action Intégrale (Ki) contre les perturbations constantes',
      briefing:
        'Un fort vent côtier souffle vers la gauche, poussant les 639 m² de fuselage droit vers la tour Mechazilla, accompagné d’une rafale soudaine en approche finale !',
      objective:
        'Sans terme Intégral sur X et θ, le vent déporte le booster dans la tour. Introduisez Ki avec Anti-Windup pour rejeter le vent sans osciller.',
      hints: [
        'Observez le booster dériver vers la tour : un contrôleur PD seul nécessite une erreur permanente pour incliner la fusée contre le vent.',
        'Ajoutez du gain Intégral : Ki (θ) ≈ 0.55 et Ki (X) ≈ 0.022 (avec Anti-Windup activé sur toutes les boucles !).',
        'Renforcez légèrement Latéral (Kp ≈ 0.13, Kd ≈ 0.78) et Assiette (Kp ≈ 3.2, Kd ≈ 3.4) pour absorber la rafale à t = 4.5 s.',
      ],
    },
    m06: {
      title: 'Capteurs Bruités & Retard Actionneur TVC',
      subtitle: 'IMU bruité + Délai hydraulique 85 ms',
      concept: 'Filtre passe-bas dérivé (τf) & Marge de phase',
      briefing:
        'Dans la réalité, les gyroscopes et radars sont bruités et les vérins TVC ont un retard de 85 ms. Avec des gains trop élevés et une dérivée brute (τf = 0), les tuyères vibrent violemment et perdent leur marge de phase.',
      objective:
        'Calmez les vibrations TVC grâce aux filtres passe-bas et ajustez les gains pour conserver une solide marge de phase.',
      hints: [
        'Dans l’onglet "Avancé" et sur chaque boucle, augmentez le filtre dérivé τf ≈ 0.06–0.07 s et le filtre capteur IMU ≈ 0.04 s.',
        'Réduisez les gains trop agressifs qui excitent le retard de 85 ms : Assiette (Kp ≈ 2.6, Kd ≈ 2.9), Latéral (Kp ≈ 0.095, Kd ≈ 0.70).',
        'Regardez l’onglet "Actionneurs" de l’oscilloscope : la courbe de tuyère TVC doit devenir lisse au lieu de vibrer en dents de scie !',
      ],
    },
    m07: {
      title: 'Vol IFT-5 Complet : Transition 13 → 3 Raptors',
      subtitle: 'Freinage haute altitude (920 m, -132 m/s) & Masse variable',
      concept: 'Gain Scheduling & Système à paramètres variants dans le temps',
      briefing:
        'Rejouez les 25 dernières secondes historiques du Vol 5 ! 13 Raptors s’allument pour freiner le booster avant de couper à 3 moteurs centraux, tandis que 25 tonnes d’ergols brûlent en vol (modifiant m(t), CoM et inertie I(t)).',
      objective:
        'Activez le Gain Scheduling et réglez les 3 boucles pour survivre à la transition 13 → 3 moteurs et glisser dans les bras de Mechazilla.',
      hints: [
        'Activez d’abord "Gain Scheduling" (onglet Avancé) et l’Anti-Windup sur Z pour adapter automatiquement les tuyères au changement de poussée et de masse.',
        'Renforcez le freinage vertical : Kp (Z) ≈ 1.05, Ki (Z) ≈ 0.16, Kd (Z) ≈ 2.05.',
        'Réglez Assiette (Kp ≈ 3.2, Ki ≈ 0.25, Kd ≈ 3.4) et Latéral (Kp ≈ 0.11, Ki ≈ 0.005, Kd ≈ 0.78).',
      ],
    },
    m08: {
      title: 'Défi Ingénieur GNC : Panne Moteur en Vol',
      subtitle: 'Extinction Raptor #2 à 215 m — Couple asymétrique',
      concept: 'Contrôle robuste & Trim intégral sur défaut matériel',
      briefing:
        'Scénario critique : à 215 m d’altitude, un des 3 moteurs Raptor centraux s’éteint ! La poussée max chute d’un tiers et un couple asymétrique permanent tente de faire basculer le booster.',
      objective:
        'Assurez la tolérance aux pannes : le terme Intégral d’assiette doit trimer rapidement les 2 Raptors restants pour sauver le booster à $100M.',
      hints: [
        'Activez le Gain Scheduling pour que l’allocation TVC compense automatiquement la perte de poussée sur les 2 moteurs restants.',
        'Augmentez fortement Ki (θ) autour de 0.90 (avec Kp ≈ 3.4, Kd ≈ 3.6) pour contre-braquer rapidement le couple asymétrique !',
        'Complétez avec Altitude (Kp ≈ 1.0, Ki ≈ 0.18, Kd ≈ 2.0) et Latéral (Kp ≈ 0.11, Ki ≈ 0.015, Kd ≈ 0.75).',
      ],
    },
    sandbox: {
      title: 'Laboratoire Libre Starbase (Sandbox)',
      subtitle: 'Expérimentation GNC complète',
      concept: 'Concevez vos propres scénarios de vol et comparez vos réglages',
      briefing:
        'Configurez librement le vent, les rafales, le bruit IMU, le retard TVC, la panne moteur, les 13 Raptors et les conditions initiales dans l’onglet "Labo".',
      objective:
        'Testez les limites de l’automatique, comparez vos trajectoires fantômes et explorez l’effet de chaque paramètre sur le plan des pôles.',
      hints: [
        'Utilisez l’onglet "Labo" à gauche pour injecter du vent, du bruit ou une panne moteur.',
        'Appuyez sur "Référence" à tout moment pour retrouver une base stable.',
        'Essayez de désactiver l’Anti-Windup ou le Feedforward pour observer leur impact en direct sur l’oscilloscope P/I/D !',
      ],
    },
  },
};

const EN: Dictionary = {
  appTitle: 'STARSHIP AUTOMATICS',
  appSubtitle: 'Starbase GNC & PID Simulator',
  launch: 'LAUNCH',
  restart: 'RESTART',
  pause: 'PAUSE',
  resume: 'RESUME',
  resetGains: 'Reset',
  autoTune: 'Reference',
  hint: 'Hint',
  guide: 'PID Guide',
  vectors: 'Vectors',
  cameras: {
    tracking: 'Tracking',
    tower: 'Tower',
    fincam: 'Fin Cam',
    ortho2d: '2D Eng',
  },
  lighting: {
    sunset: 'Golden Hour',
    day: 'Day',
    night: 'Night',
  },
  loops: {
    vertical: 'Altitude Z',
    attitude: 'Attitude θ',
    lateral: 'Lateral X',
    advanced: 'Advanced',
    sandbox: 'Lab',
  },
  stability: {
    unstable: 'Unstable (Re > 0)',
    marginal: 'Sustained Oscillation',
    underdamped: 'Underdamped (Overshoot)',
    optimal: 'Optimal Damping',
    overdamped: 'Overdamped (Slow)',
  },
  failures: {
    none: 'Nominal',
    ground_impact: 'Ground impact detected',
    olm_impact: 'Orbital Launch Mount impact',
    tower_collision: 'Mechazilla tower collision',
    tumble: 'Attitude loss of control (> 75°)',
    fuel_empty: 'Propellant depleted before catch',
    out_of_bounds: 'Exited flight corridor',
    timeout: 'Mission time limit exceeded',
  },
  ui: {
    altitude: 'PINS ALT',
    velZ: 'VEL Z',
    posX: 'POS X',
    tilt: 'TILT θ',
    thrust: 'THRUST',
    fuel: 'FUEL',
    engines: 'RAPTORS',
    wind: 'WIND',
    catchWindow: 'Mechazilla Catch Window',
    attitudeTarget: 'Attitude Lock θ',
    holdLock: 'CATCH LOCK',
    scopeTracking: 'Tracking',
    scopePid: 'P / I / D',
    scopeActuators: 'Actuators',
    scopeBlock: 'Block Diag',
    poleZeroTitle: 'S-Plane Poles',
    stepPreviewTitle: 'Step Response',
    gravityFF: 'Gravity Feedforward (mg)',
    gravityFFDesc: 'Directly compensates rocket weight mg open-loop to eliminate static gravity droop.',
    antiWindup: 'Anti-Windup (Clamping)',
    antiWindupDesc: 'Freezes integrator during actuator saturation to prevent massive overshoot.',
    derivFilter: 'Derivative Filter τf (s)',
    derivFilterDesc: '1st-order low-pass filter on D term: prevents gyro/radar noise amplification.',
    gainScheduling: 'Gain Scheduling (Mass/Thrust)',
    gainSchedulingDesc: 'Dynamically adapts TVC torque allocation to real-time mass m(t), inertia I(t), and thrust.',
    sensorFilter: 'IMU Sensor Filter (s)',
    sensorFilterDesc: 'Smooths noisy radar & gyro readings (beware phase lag if set too high).',
    maxTilt: 'Max Tilt Angle θ_max',
    lockedLoop: 'Axis locked in this mission',
    autoControlled: 'Auto-guided (focus on active loop)',
    kpTip: 'Proportional Gain: restoring force proportional to error. Too low = sluggish; too high = oscillation.',
    kiTip: 'Integral Gain: accumulates past error to eliminate steady-state offset (gravity, wind, engine-out).',
    kdTip: 'Derivative Gain: viscous velocity damper. Increases damping ratio ζ and suppresses overshoot.',
    startFlight: 'Start Flight Test',
    briefingConcept: 'Control Theory Concept',
    briefingObjective: 'Mission Objective',
    catchConfirmed: 'MECHAZILLA CATCH CONFIRMED!',
    attitudeStabilized: 'ATTITUDE STABILIZED!',
    rudDetected: 'RUD — GNC POST-FLIGHT ANALYSIS',
    gncDiagnosis: 'Automated GNC Diagnosis',
    retryKeepGains: 'Retry (Keep My Gains)',
    loadReference: 'Load Reference Tuning',
    nextMission: 'Next Mission',
    ghostActive: 'Previous attempt ghost trajectory shown in violet',
    engineOutBanner: 'CAUTION: RAPTOR-2 FLAMEOUT (ASYMMETRIC THRUST)',
    scoreLabel: 'GNC Score',
    overshoot: 'Z Overshoot',
    catchErrX: 'Catch ΔX',
    catchErrZ: 'Catch ΔZ',
    touchdownVz: 'Speed Vz',
    finalTilt: 'Final Tilt',
    fuelLeft: 'Fuel Left',
    tvcChatter: 'TVC Chatter',
    sandboxHint: 'Customize wind, noise, actuator lag, and initial conditions, then click Apply.',
    applySandbox: 'Apply & Reset',
    sandboxWindBase: 'Mean Wind (m/s)',
    sandboxWindGust: 'Wind Gusts (m/s)',
    sandboxNoise: 'IMU Noise',
    sandboxActLag: 'TVC Lag τ (s)',
    sandboxInitX: 'Initial X₀ (m)',
    sandboxInitZ: 'Initial Z₀ (m)',
    sandboxInitVz: 'Initial Vz₀ (m/s)',
    sandboxInitTheta: 'Initial θ₀ (°)',
    sandboxEngineOut: 'Mid-flight Engine-Out (z < 215 m)',
    sandbox13Engines: '13 → 3 Raptor Braking Burn',
    shortcuts: 'Space: Launch/Restart • P: Pause • 1-4: Cameras • R: Reset View',
  },
  missions: {
    m01: {
      title: 'Static Hover: Vertical Equilibrium',
      subtitle: 'Altitude Loop (Z) — P, D, Integral & Feedforward',
      concept: 'Gravity Static Droop (mg) & Viscous Damping (Kd)',
      briefing:
        'Super Heavy is constrained vertically (X & θ locked) at 132 m altitude. The initial controller only uses pure Proportional gain without gravity compensation—watch it bounce and droop!',
      objective:
        'Hold the catch pins inside the chopsticks at 95 m. Add Kd to damp oscillations, then enable Gravity Feedforward or add Ki to cancel static error.',
      hints: [
        'Run first with starter gains: with Kd = 0 it bounces endlessly, and without gravity FF it droops below 95 m.',
        'Enable "Gravity Feedforward (mg)" (or add Ki ≈ 0.15) to offset booster weight.',
        'Set Kp ≈ 0.85 and Kd ≈ 1.70 (target ζ ≈ 0.90 on the pole map) for a crisp, deadbeat catch.',
      ],
    },
    m02: {
      title: 'The Inverted Pendulum: Attitude θ',
      subtitle: 'Inner Attitude Loop (θ → TVC Gimbal)',
      concept: 'Open-Loop Instability & PD Pole Placement',
      briefing:
        'A rocket balancing on its exhaust plume is an open-loop unstable inverted pendulum. Here the booster starts tilted +16° offshore while vertical hover is auto-managed.',
      objective:
        'Stabilize attitude to |θ| < 1.5° and |ω| < 2.5°/s for 2.5 seconds using Raptor Thrust Vector Control (TVC).',
      hints: [
        'With Kd = 0.15 the booster overshoots vertical and oscillates (poles sit right next to the imaginary axis).',
        'Increase Attitude Kd to brake angular velocity before reaching 0°: try Kd ≈ 3.2–3.8.',
        'Kp ≈ 3.5 and Kd ≈ 3.6 yield ζ ≈ 0.96, stabilizing the 71m booster in ~4 seconds!',
      ],
    },
    m03: {
      title: 'Cascaded Control: Lateral Slide-In',
      subtitle: 'Outer Loop (X → θ_ref) + Inner Loop (θ → TVC)',
      concept: 'Bandwidth Separation (ω_θ ≥ 3·ω_x) & Non-Minimum Phase Zero',
      briefing:
        'To move sideways, the outer Lateral loop commands a pitch setpoint θ_ref to the inner Attitude loop. If X is too aggressive, it fights θ and excites the rocket’s Right-Half-Plane zero!',
      objective:
        'Translate the booster smoothly from X = +52 m into the Mechazilla chopsticks (X = 0) without striking the tower.',
      hints: [
        'Cascade golden rule: keep the inner Attitude loop fast (Kp ≈ 4.0, Kd ≈ 3.9) and the outer Lateral loop gentle!',
        'Respect the rocket RHP zero bandwidth limit: keep Lateral Kd < 0.85 (try Kp ≈ 0.085, Kd ≈ 0.68, Ki = 0).',
        'Without wind, a double integrator has zero steady-state step error with Ki (X) = 0; adding Ki causes leftward overshoot into the tower!',
      ],
    },
    m04: {
      title: 'Full Mechazilla Catch & Anti-Windup',
      subtitle: 'Coordinating All 3 Loops (Z + X + θ)',
      concept: 'Actuator Saturation & Integral Windup',
      briefing:
        'Your first full 3-DOF landing from 360 m at -46 m/s! Starter gains feature aggressive vertical Ki WITHOUT Anti-Windup: during max-thrust braking the integrator winds up and triggers violent overshoot.',
      objective:
        'Coordinate all 3 PID loops, enable Anti-Windup, and stick a clean Mechazilla chopsticks catch.',
      hints: [
        'Enable Anti-Windup on Altitude & Lateral loops and lower Vertical Ki to ~0.15.',
        'Tune Vertical cleanly: Kp ≈ 0.95, Kd ≈ 1.90 with Gravity Feedforward enabled.',
        'Use smooth Lateral (Kp ≈ 0.095, Ki = 0, Kd ≈ 0.68) and crisp Attitude (Kp ≈ 4.0, Kd ≈ 3.9).',
      ],
    },
    m05: {
      title: 'Boca Chica Gusts: Disturbance Rejection',
      subtitle: 'Strong Crosswind (-11 m/s) + Wind Gust',
      concept: 'Integral Action (Ki) Against Constant Disturbances',
      briefing:
        'A strong coastal crosswind pushes the 639 m² booster hull straight toward the Mechazilla tower, compounded by a sudden gust during final approach!',
      objective:
        'Without Integral action on X and θ, crosswind forces a steady offset into the tower. Add Ki + Anti-Windup to reject the wind.',
      hints: [
        'Watch the booster drift toward the tower: pure PD needs permanent error to lean into constant wind.',
        'Add Integral trim: Ki (θ) ≈ 0.55 and Ki (X) ≈ 0.022 (with Anti-Windup ON!).',
        'Firm up Lateral (Kp ≈ 0.13, Kd ≈ 0.78) and Attitude (Kp ≈ 3.2, Kd ≈ 3.4) to reject the gust at t = 4.5 s.',
      ],
    },
    m06: {
      title: 'Noisy IMU Sensors & TVC Actuator Lag',
      subtitle: 'Noisy Gyro/Radar + 85 ms Hydraulic Lag',
      concept: 'Derivative Low-Pass Filtering (τf) & Phase Margin',
      briefing:
        'Real sensors carry noise and TVC actuators exhibit phase lag (85 ms). With overly aggressive gains and raw differentiation (τf = 0), noise drives violent nozzle chatter and eats away phase margin.',
      objective:
        'Tame TVC chatter with derivative & sensor low-pass filters and back off gains to preserve phase margin.',
      hints: [
        'Increase Derivative Filter τf ≈ 0.06–0.07 s on each loop and Sensor LPF ≈ 0.04 s in Advanced.',
        'Moderate aggressive gains that excite the 85 ms lag: Attitude (Kp ≈ 2.6, Kd ≈ 2.9), Lateral (Kp ≈ 0.095, Kd ≈ 0.70).',
        'Check the "Actuators" oscilloscope tab—the TVC curve should turn smooth instead of buzzing!',
      ],
    },
    m07: {
      title: 'Full IFT-5 Profile: 13 → 3 Raptor Transition',
      subtitle: 'High-Altitude Braking (920 m, -132 m/s) & Variable Mass',
      concept: 'Gain Scheduling & Time-Varying Plant Dynamics',
      briefing:
        'Relive the iconic Flight 5 final 25 seconds! Thirteen Raptors ignite for high-speed braking before cutting down to 3 center engines while burning 25+ tons of propellant (shifting mass, CoM, and inertia).',
      objective:
        'Enable Gain Scheduling and tune all 3 loops to ride through the 13 → 3 transition right into the chopsticks.',
      hints: [
        'Enable "Gain Scheduling" (Advanced tab) and Anti-Windup so TVC torque allocation tracks live thrust and mass.',
        'Strengthen Vertical braking: Kp ≈ 1.05, Ki ≈ 0.16, Kd ≈ 2.05.',
        'Pair with Attitude (Kp ≈ 3.2, Ki ≈ 0.25, Kd ≈ 3.4) and Lateral (Kp ≈ 0.11, Ki ≈ 0.005, Kd ≈ 0.78).',
      ],
    },
    m08: {
      title: 'GNC Master Challenge: Mid-Flight Engine-Out',
      subtitle: 'Raptor #2 Flameout at 215 m — Asymmetric Torque',
      concept: 'Robust Control & Fault-Tolerant Integral Trim',
      briefing:
        'Critical anomaly: at 215 m altitude, one of the 3 center Raptors flames out! Available thrust drops by a third and an off-center thrust torque persistently tries to flip the booster.',
      objective:
        'Survive hardware failure: tune strong Attitude Integral trim + Gain Scheduling to land safely on 2 engines.',
      hints: [
        'Enable Gain Scheduling so TVC allocation immediately compensates for lower 2-engine thrust.',
        'Increase Attitude Ki ≈ 0.90 (with Kp ≈ 3.4, Kd ≈ 3.6) to trim out the asymmetric torque fast!',
        'Pair with Vertical (Kp ≈ 1.0, Ki ≈ 0.18, Kd ≈ 2.0) and Lateral (Kp ≈ 0.11, Ki ≈ 0.015, Kd ≈ 0.75).',
      ],
    },
    sandbox: {
      title: 'Starbase Free Engineering Lab (Sandbox)',
      subtitle: 'Full GNC Experimentation Mode',
      concept: 'Design custom flight scenarios and compare controller responses',
      briefing:
        'Freely configure crosswind, gusts, IMU noise, actuator lag, engine-out faults, 13-engine burns, and initial states in the "Lab" tab.',
      objective:
        'Explore the boundaries of control theory, compare ghost trajectories, and inspect live pole movement.',
      hints: [
        'Open the "Lab" tab on the left to inject wind, sensor noise, or mid-flight engine failure.',
        'Click "Reference" anytime to restore a proven stable baseline.',
        'Try toggling Anti-Windup or Gravity Feedforward OFF to watch their exact effect on the P/I/D oscilloscope!',
      ],
    },
  },
};

export function getDictionary(lang: Language): Dictionary {
  return lang === 'fr' ? FR : EN;
}
