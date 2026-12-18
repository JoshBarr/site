// R3F runs callbacks lowest first. Controls, simulation and follow targets
// run at or below zero. A dependency must cross a priority boundary so
// lazily mounted layers can never change the result by mounting last.

/** Resolve follow, scripted flight, lens and ground clearance. */
export const CAMERA_PRIORITY = 0.5;

/** Apply the last projection offset and place the followed tunnel cut. */
export const PROJECTION_PRIORITY = 0.55;

/** Publish the final world/inverse matrices and screen scale. */
export const CAMERA_READY_PRIORITY = 0.6;

/** Derive shadow fits, reflected camera, portal cuts and terrain horizon. */
export const VIEW_PRIORITY = 0.75;

/** All views are ready. Select tiles, LODs and casters for this draw. */
export const VISIBILITY_PRIORITY = 0.8;

/** Only offer speculative work once foreground demand is known. */
export const FORECAST_PRIORITY = 0.85;

/** All tile families have offered this view's reads, including the mirror. */
export const READ_PRIORITY = 0.9;

/** Take over drawing from R3F, before the opening reveal at priority 2. */
export const FRAME_PRIORITY = 1;
