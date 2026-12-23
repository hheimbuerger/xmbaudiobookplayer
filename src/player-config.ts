/**
 * Runtime options of the player component (the `player` section of config.js).
 */
export interface PlayerConfig {
  tracePerformance?: boolean;
  // Seek (⏪/⏩) and skip (⏮/⏭) controls are always registered. But some
  // devices/environments only support skip controls (e.g. Bluetooth headsets
  // and Android notifications).
  // Set this to true to remap skip controls to internally also perform seek
  // behaviour.
  remapSkipToSeek?: boolean;
}
