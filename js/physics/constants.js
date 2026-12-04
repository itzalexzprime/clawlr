// All tuning numbers of the simulation. Units: metres, seconds, kilograms-ish.
// y grows downward; ground level is y = 0.

export const DT = 1 / 120;
export const ITERATIONS = 10;
export const GRAVITY = 9.81;
export const MAX_SPEED = 7;
export const JOINT_RADIUS = 0.07; // larger than MAX_SPEED * DT, so nothing tunnels
export const DAMPING = 0.999;

export const MUSCLE_RANGE = 0.3; // a muscle can be 30% shorter or longer
export const MUSCLE_RATE = 1.5; // fraction of rest length per second
export const MUSCLE_STIFFNESS = 0.15; // share of the error fixed per iteration
export const MUSCLE_MAX_FIX = 0.0012; // strength: metres per iteration

export const GRIP = { joint: 1, claw: 2.5, balloon: 1, weight: 1 };
export const MASS = { joint: 1, claw: 1, balloon: 0.4, weight: 3 };
export const BALLOON_LIFT = 0.6; // share of its own weight a balloon cancels
export const FRICTION = { ground: 0.8, ice: 0.04, bounce: 0.5 };
export const BOUNCE = 0.92; // speed kept when hitting a bouncy surface
