/**
 * Physical constants for SpaceX Super Heavy Booster & Starbase Mechazilla Tower.
 *
 * Coordinate & Sign Convention:
 * - x (m): horizontal (+X = right / offshore toward Gulf of Mexico). Catch center at x = 0.
 * - z (m): vertical (+Z = altitude up above ground z = 0).
 * - theta (rad): pitch angle (+ = clockwise tilt, nose leaning right toward +X).
 *   Unit axis vector (base -> nose): u = (sin(theta), cos(theta))
 *   Three.js mapping: boosterGroup.rotation.z = -theta
 * - delta (rad): TVC gimbal deflection (+ = clockwise pitch torque, nose pitches right).
 *   Thrust force: Fx = T * sin(theta - delta), Fz = T * cos(theta - delta)
 *   Pitch torque: tau_TVC = +T * l_cm * sin(delta)
 *   Three.js mapping: enginePivot.rotation.z = +delta
 */

export const GRAVITY = 9.81; // m/s²
export const AIR_DENSITY_SL = 1.225; // kg/m³
export const FIXED_DT = 1 / 120; // 120 Hz RK4 fixed timestep

// Super Heavy Booster geometry
export const BOOSTER_HEIGHT = 71.0; // m
export const BOOSTER_RADIUS = 4.5; // m (9 m diameter)
export const BOOSTER_DIAMETER = 9.0; // m
export const CATCH_PINS_HEIGHT = 63.0; // m from base
export const GRID_FINS_HEIGHT = 65.5; // m from base
export const RCS_HEIGHT = 67.5; // m from base
export const GEOM_CENTER_HEIGHT = 35.5; // m from base

// Starbase Stage 0 / Mechazilla geometry
export const CATCH_X = 0.0; // m
export const CATCH_Z_PINS = 95.0; // m (booster base hovers at 32 m when pins are at 95 m)
export const TOWER_CENTER_X = -22.5; // m
export const TOWER_HALF_WIDTH = 4.0; // m -> east face at x = -18.5 m (realistic chopsticks reach)
export const TOWER_EAST_FACE_X = TOWER_CENTER_X + TOWER_HALF_WIDTH; // -18.5 m
export const TOWER_HEIGHT = 146.0; // m
export const OLM_DECK_HEIGHT = 14.0; // m
export const OLM_HALF_WIDTH = 8.5; // m

// Mass & inertia
export const DRY_MASS = 220_000; // kg
export const NOMINAL_COM_HEIGHT = 25.0; // m from base
export const NOMINAL_INERTIA = 5.0e7; // kg·m²

// Propulsion (Raptor 2/3 sea-level)
export const RAPTOR_THRUST_MAX = 2.3e6; // N (2.3 MN each)
export const CENTER_ENGINES_COUNT = 3;
export const OUTER_BRAKING_ENGINES_COUNT = 10;
export const T_3_MAX = CENTER_ENGINES_COUNT * RAPTOR_THRUST_MAX; // 6.9 MN
export const T_2_MAX = 2 * RAPTOR_THRUST_MAX; // 4.6 MN (engine-out)
export const T_OUTER_MAX = OUTER_BRAKING_ENGINES_COUNT * RAPTOR_THRUST_MAX; // 23.0 MN
export const MIN_THROTTLE_3 = 0.18; // Deep throttle floor (~1.24 MN, TWR ~ 0.54)
export const RAPTOR_ISP = 327; // s

// TVC & actuator limits
export const MAX_GIMBAL_DEG = 15.0;
export const MAX_GIMBAL_RAD = (MAX_GIMBAL_DEG * Math.PI) / 180;
export const GIMBAL_RATE_LIMIT_RAD = (120.0 * Math.PI) / 180; // rad/s (Raptor electric TVC)
export const ENGINE_LAG_TAU = 0.055; // s

// Auxiliary RCS & Aerodynamics
export const RCS_MAX_TORQUE = 0.11 * NOMINAL_INERTIA; // N·m (~5.5 MN·m, ~0.11 rad/s²)
export const CD_AXIAL = 0.85;
export const CD_NORMAL = 1.05;
export const AREA_FRONT = Math.PI * BOOSTER_RADIUS * BOOSTER_RADIUS; // 63.6 m²
export const AREA_SIDE = BOOSTER_DIAMETER * BOOSTER_HEIGHT; // 639 m²
export const GRID_FIN_AREA = 14.0; // m² effective total area of 4 fins
export const GRID_FIN_CL_ALPHA = 2.4;

// Catch tolerances
export const CATCH_TOL_X = 2.2; // m
export const CATCH_TOL_Z = 2.5; // m
export const CATCH_TOL_VX = 1.8; // m/s
export const CATCH_TOL_VZ = 2.8; // m/s
export const CATCH_TOL_THETA_DEG = 4.0; // deg
export const CATCH_TOL_OMEGA_DEG = 8.0; // deg/s
export const CATCH_HOLD_REQUIRED = 0.5; // s

// Attitude-only mission (M02) tolerances
export const ATTITUDE_HOLD_THETA_DEG = 1.5;
export const ATTITUDE_HOLD_OMEGA_DEG = 2.5;
export const ATTITUDE_HOLD_REQUIRED = 2.5; // s

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
