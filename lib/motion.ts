import type { Transition } from "framer-motion";

/**
 * Shared Fey motion tokens — calibrated for a crisp, bookish editorial UI.
 * Curves derived from Emil Kowalski's design engineering specifications.
 */

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
export const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

/** Crisp, zero-oscillation modal / sheet entrance */
export const SPRING_MODAL: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.8,
};

/** Snappy sliding tab pill / segmented control */
export const SPRING_PILL: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 34,
};

/** Fast UI enter/exit transition (asymmetric-friendly) */
export const TRANSITION_FAST: Transition = {
  duration: 0.16,
  ease: EASE_OUT,
};

/** Standard UI progress / bar fill */
export const TRANSITION_BAR: Transition = {
  duration: 0.28,
  ease: EASE_OUT,
};
