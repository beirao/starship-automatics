import { BookOpen, X } from 'lucide-react';
import type { Language } from '../sim/types';

interface ControlGuideModalProps {
  lang: Language;
  onClose: () => void;
}

export function ControlGuideModal({ lang, onClose }: ControlGuideModalProps) {
  const isFr = lang === 'fr';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 pointer-events-auto">
      <div className="glass-panel max-w-2xl w-full max-h-[86vh] rounded-2xl border border-sky-400/35 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-700/60 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              {isFr
                ? 'Manuel d’Automatique & Contrôle PID — Starbase GNC'
                : 'Automatic Control & PID Field Guide — Starbase GNC'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Curriculum */}
        <div className="p-5 overflow-y-auto gnc-scroll space-y-5 text-xs text-slate-300 leading-relaxed">
          {/* 1. PID Equation */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-sky-300">
              {isFr ? '1. Anatomie d’un Correcteur PID' : '1. Anatomy of a PID Controller'}
            </h3>
            <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 font-mono-num text-center text-sky-200 text-xs">
              u(t) = u_FF + <span className="text-sky-400">Kp · e(t)</span> +{' '}
              <span className="text-amber-400">Ki · ∫ e(τ) dτ</span> +{' '}
              <span className="text-fuchsia-400">Kd · de(t)/dt</span>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 p-2.5">
                <div className="font-bold text-sky-300 mb-1">P — Proportionnel (Ressort)</div>
                <p>
                  {isFr
                    ? 'Agit sur l’erreur PRÉSENTE. Plus le booster est loin de la consigne, plus la poussée/tuyère réagit. Seul, un ressort sans amortisseur oscille indéfiniment !'
                    : 'Reacts to PRESENT error like a spring. The farther from setpoint, the stronger the push. Alone, an undamped spring oscillates forever!'}
                </p>
              </div>
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5">
                <div className="font-bold text-amber-300 mb-1">I — Intégral (Mémoire)</div>
                <p>
                  {isFr
                    ? 'Agit sur les erreurs PASSÉES. Indispensable pour annuler une perturbation constante (gravité sans feedforward, vent latéral, poussée asymétrique après panne moteur).'
                    : 'Accumulates PAST error. Essential to eliminate steady-state offsets from constant disturbances (gravity without FF, crosswind, asymmetric engine-out thrust).'}
                </p>
              </div>
              <div className="rounded-lg bg-fuchsia-500/10 border border-fuchsia-500/30 p-2.5">
                <div className="font-bold text-fuchsia-300 mb-1">D — Dérivé (Amortisseur)</div>
                <p>
                  {isFr
                    ? 'Anticipe le FUTUR via la vitesse. Freine le mouvement avant de dépasser la cible, augmentant l’amortissement ζ. Sensible au bruit capteur → utilisez le filtre τf !'
                    : 'Anticipates FUTURE error via velocity. Acts like a viscous shock absorber increasing damping ratio ζ. Amplifies sensor noise → use low-pass filter τf!'}
                </p>
              </div>
            </div>
          </section>

          {/* 2. Damping Ratio & S-Plane */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-emerald-300">
              {isFr
                ? '2. Fréquence propre ωn, Amortissement ζ & Plan des Pôles'
                : '2. Natural Frequency ωn, Damping Ratio ζ & S-Plane Poles'}
            </h3>
            <p>
              {isFr
                ? 'Nos boucles commandent directement l’accélération (système double intégrateur 1/s²). L’équation caractéristique en boucle fermée est s² + Kd·s + Kp = 0, donnant :'
                : 'Our loops command normalized acceleration (double-integrator plant 1/s²), yielding the textbook closed-loop polynomial s² + Kd·s + Kp = 0:'}
            </p>
            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-2.5 font-mono-num text-center text-emerald-300">
              ωn = √Kp &nbsp;&nbsp;|&nbsp;&nbsp; ζ = Kd / (2 · √Kp)
            </div>
            <ul className="list-disc pl-5 space-y-1 text-slate-300">
              <li>
                <strong className="text-rose-400">Re(s) &gt; 0</strong> :{' '}
                {isFr
                  ? 'Instable ! Les oscillations grandissent exponentiellement (ex: Ki ≥ Kp·Kd par critère de Routh-Hurwitz).'
                  : 'Unstable! Oscillations diverge exponentially (e.g., Ki ≥ Kp·Kd violates Routh-Hurwitz).'}
              </li>
              <li>
                <strong className="text-amber-300">ζ &lt; 0.6</strong> :{' '}
                {isFr
                  ? 'Sous-amorti — dépassement (overshoot) important et oscillations autour des chopsticks.'
                  : 'Underdamped — large overshoot and bouncing around the chopsticks.'}
              </li>
              <li>
                <strong className="text-emerald-300">ζ ∈ [0.75, 1.1]</strong> :{' '}
                {isFr
                  ? 'Zone idéale en aérospatiale ! Convergence rapide sans overshoot dangereux vers la tour.'
                  : 'Aerospace sweet spot! Rapid convergence without dangerous tower overshoot.'}
              </li>
            </ul>
          </section>

          {/* 3. Cascaded Loops & Non-Minimum Phase */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-amber-300">
              {isFr
                ? '3. Boucles en Cascade & Zéro à Phase Non Minimale'
                : '3. Cascaded Control & Rocket Non-Minimum Phase Zero'}
            </h3>
            <p>
              {isFr
                ? 'Une fusée ne peut pas pousser latéralement sans d’abord s’incliner : la boucle externe Latérale (X) calcule une consigne d’angle θ_ref envoyée à la boucle interne Assiette (θ). Deux lois physiques gouvernent ce couplage :'
                : 'A rocket cannot thrust sideways without first pitching: the outer Lateral loop (X) commands a pitch target θ_ref to the inner Attitude loop (θ). Two fundamental laws govern this cascade:'}
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong className="text-sky-200">
                  {isFr ? 'Séparation de bande passante :' : 'Bandwidth Separation:'}
                </strong>{' '}
                {isFr
                  ? 'La boucle interne θ doit être 3× à 5× plus rapide que la boucle externe X (ω_θ ≥ 3·ω_x).'
                  : 'The inner attitude loop must be 3×–5× faster than the outer lateral loop (ω_θ ≥ 3·ω_x).'}
              </li>
              <li>
                <strong className="text-fuchsia-300">
                  {isFr ? 'Zéro RHP (Non-Minimum Phase) :' : 'Right-Half-Plane Zero:'}
                </strong>{' '}
                {isFr
                  ? 'Pour incliner le nez à droite (+θ), la tuyère pousse d’abord le bas vers la gauche (-X) ! Ce zéro instable z₀ = √(T·l/I) ≈ 1.1 rad/s impose une limite absolue : gardez Kd(X) < 0.90 sous peine d’oscillation en cycle limite.'
                  : 'To pitch the nose right (+θ), the bottom nozzle initially pushes left (-X)! This unstable zero z₀ = √(T·l/I) ≈ 1.1 rad/s sets a hard bandwidth cap: keep Lateral Kd < 0.90 to avoid a pitch limit cycle.'}
              </li>
            </ul>
          </section>

          {/* 4. Practical Tuning Recipe */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-cyan-300">
              {isFr
                ? '4. Méthode de Réglage Ingénieur (Recette en 4 étapes)'
                : '4. Step-by-Step Engineering Tuning Recipe'}
            </h3>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                {isFr
                  ? 'Commencez par régler la boucle la plus interne (Assiette θ), puis Verticale (Z), puis Latérale (X).'
                  : 'Always tune innermost loop first (Attitude θ), then Vertical (Z), then outer Lateral (X).'}
              </li>
              <li>
                {isFr
                  ? 'Mettez Ki = 0. Choisissez Kp selon la rapidité voulue (ωn = √Kp).'
                  : 'Start with Ki = 0. Pick Kp for desired responsiveness (ωn = √Kp).'}
              </li>
              <li>
                {isFr
                  ? 'Calculez Kd ≈ 1.8 × √Kp (visez ζ ≈ 0.9) pour tuer l’overshoot.'
                  : 'Set Kd ≈ 1.8 × √Kp (targeting ζ ≈ 0.9) to kill overshoot.'}
              </li>
              <li>
                {isFr
                  ? 'Ajoutez un petit Ki (+ Anti-Windup) uniquement si un vent, la gravité ou une panne moteur crée une erreur statique. En présence de bruit IMU, montez τf à 0.05–0.08 s.'
                  : 'Add modest Ki (+ Anti-Windup) whenever constant disturbances (wind, uncompensated gravity, engine-out) cause steady-state offset. With noisy sensors, raise τf to 0.05–0.08 s.'}
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
