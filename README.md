# 🚀 STARSHIP AUTOMATICS — Starbase GNC & PID Simulator

[![Deploy to GitHub Pages](https://github.com/beirao/starship-automatics/actions/workflows/deploy.yml/badge.svg)](https://github.com/beirao/starship-automatics/actions/workflows/deploy.yml)

**Jouer en ligne / Play Live:** [https://beirao.github.io/starship-automatics/](https://beirao.github.io/starship-automatics/)

---

## 🎯 Concept

**Starship Automatics** est un simulateur d'ingénierie 3D en temps réel conçu pour apprendre **l'automatique et le contrôle PID** en faisant atterrir automatiquement le booster **Super Heavy** de SpaceX dans les bras **Mechazilla** ("chopsticks") à Starbase, Boca Chica.

Pas de pilotage manuel : votre rôle est celui d'un **ingénieur GNC (Guidance, Navigation & Control)** qui conçoit, règle et diagnostique les boucles d'asservissement en cascade pour stabiliser un lanceur de 71 mètres et 250 tonnes sur sa flamme.

> **English:** *Starship Automatics* is an ultra-realistic 3D WebGL control-engineering simulator where you tune cascaded PID controllers, filters, feedforward, and gain scheduling so SpaceX's Super Heavy booster autonomously lands into the Mechazilla chopsticks catch tower.

---

## ✨ Fonctionnalités clés / Key Features

- **Rendu 3D WebGL Ultra-Réaliste (Three.js + Custom GLSL + HDR Bloom)** :
  - Super Heavy Booster 71m × 9m en acier inoxydable 304L brossé procédural (38 anneaux soudés, traces de suie de rentrée, anneau de hot-staging, 4 grid fins en titane animés, 33 tuyères Raptor dont 3 centrales orientables).
  - **Flammes Méthalox réalistes (Shader GLSL sur mesure)** : cœur violet-blanc incandescent HDR, **diamants de Mach** dynamiques selon la poussée, couche de cisaillement ambrée, transition **13 → 3 moteurs**, nuages de vapeur/poussière soufflés radialement sur le pas de tir, propulseurs azote RCS et boule de feu RUD.
  - **Starbase Stage 0** : tour Mechazilla 146 m avec bras articulés qui se referment sur les points d'accroche, Orbital Launch Mount (OLM), Golfe du Mexique animé, 3 ambiances lumineuses (*Golden Hour*, *Jour*, *Nuit*) et 4 caméras SpaceX (*Tracking*, *Tour*, *Onboard Fin Cam*, *2D Ingénieur*).
  - **Audio Web Audio procédural** : grondement méthane/LOX, crépitement supersonique, coupure 13 → 3, claquement métallique des chopsticks et onde de choc RUD (zéro fichier audio externe).
- **Véritable Physique & Automatique Rigoureuse (120 Hz RK4)** :
  - Dynamique corps rigide complète, **zéro à phase non minimale** d'une fusée ($z_0 = \sqrt{T l_{cm} / I}$), traînée aérodynamique et couple des grid fins, cisaillement de vent et rafales, bruit capteurs IMU/radar, retard actionneur TVC, masse/inertie variables et panne moteur asymétrique.
  - **Laboratoire d'Automatique en Direct** : **Plan complexe des pôles (S-Plane)** et **Réponse indicielle prédite** mis à jour en temps réel quand vous glissez $K_p, K_i, K_d$, avec calcul exact de $\omega_n$, du taux d'amortissement $\zeta$, de l'overshoot $M_p$ et du temps de réponse $t_s$.
  - **Oscilloscope Haute Résolution 60 FPS** : Suivi de consigne (`Z, X, θ`), décomposition temps réel **P / I / D / Feedforward**, actionneurs & saturation, schéma bloc interactif, et **trajectoire fantôme** pour comparer deux essais.
  - **Diagnostic GNC Automatique Post-Vol** : identifie automatiquement les causes racines (erreur statique gravitaire, sous-amortissement, conflit de cascade, limite du zéro RHP, integral windup, bruit dérivé) + manuel de cours bilingue **FR / EN**.

---

## 🎓 Parcours Pédagogique (8 Missions + Labo Libre)

| Mission | Sujet | Concept d'Automatique Enseigné |
| :--- | :--- | :--- |
| **M01** | Hover Statique | Erreur statique gravitaire ($mg$), amortissement $K_d$, Intégral $K_i$ & Feedforward |
| **M02** | Le Pendule Inversé | Instabilité en boucle ouverte & placement de pôles PD sur l'assiette $\theta$ |
| **M03** | Contrôle en Cascade | Boucles imbriquées ($X \rightarrow \theta_{ref} \rightarrow \delta$), séparation de bande passante ($\omega_\theta \ge 3\omega_x$) & zéro RHP |
| **M04** | Capture Mechazilla Complète | Coordination 3 axes, saturation actionneur & **Anti-Windup** |
| **M05** | Rafales de Boca Chica | Rejet de perturbations constantes (vent traversier & rafales) par action intégrale |
| **M06** | Capteurs Bruités & Retard TVC | Filtre passe-bas dérivé ($\tau_f$), filtre IMU & marge de phase |
| **M07** | Vol IFT-5 Complet (13 → 3 Raptors) | **Gain Scheduling** & dynamique à masse/poussée variables |
| **M08** | Défi GNC : Panne Moteur en Vol | Contrôle robuste & trim intégral sur couple asymétrique (Engine-Out) |
| **LAB** | Mode Bac à Sable (Sandbox) | Personnalisation libre du vent, bruit, retard, 13 moteurs, pannes et conditions initiales |

---

## 🛠️ Développement Local / Local Development

```bash
pnpm install
pnpm dev       # Serveur de développement Vite
pnpm test      # Tests unitaires PID + vérification automatique des 8 missions (Vitest)
pnpm build     # Build de production (dist/)
```
