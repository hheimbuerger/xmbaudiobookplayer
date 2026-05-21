/**
 * Factory that constructs the XMB browser's controller bag from XMB_CONFIG
 * and the host-provided callbacks. Splits the wiring/boilerplate out of the
 * component so the browser file shows what it owns, not how each piece is
 * configured.
 *
 * Stateful controllers that need lifecycle attachment (input, play/pause
 * button, playback UI) are constructed here but attached later by the
 * browser; this factory does not touch the DOM.
 */

import { AnimationController } from './controllers/animation-controller.js';
import { NavigationController } from './controllers/navigation-controller.js';
import { CircularProgressController } from './controllers/circular-progress-controller.js';
import { InputController, InputCallbacks } from './controllers/input-controller.js';
import { ImagePreloaderController } from './controllers/image-preloader-controller.js';
import { RenderLoopController, RenderLoopCallbacks } from './controllers/render-loop-controller.js';
import { PlayPauseButtonController } from './controllers/play-pause-button-controller.js';
import { PlaybackUIController } from './controllers/playback-ui-controller.js';
import { LayoutConfig } from './controllers/layout-calculator.js';
import { XMB_CONFIG, XMB_COMPUTED } from './xmb-config.js';

export interface ControllerHandlers extends InputCallbacks, RenderLoopCallbacks {}

export interface XmbControllers {
  animation: AnimationController;
  navigation: NavigationController;
  circularProgress: CircularProgressController;
  input: InputController;
  renderLoop: RenderLoopController;
  imagePreloader: ImagePreloaderController;
  playPauseButton: PlayPauseButtonController;
  playbackUI: PlaybackUIController;
  layoutConfig: LayoutConfig;
}

export function createControllers(handlers: ControllerHandlers): XmbControllers {
  const animation = new AnimationController({
    animationDuration: XMB_CONFIG.animationDuration,
    verticalDragFadeDuration: XMB_CONFIG.verticalDragFadeDuration,
    horizontalDragFadeDuration: XMB_CONFIG.horizontalDragFadeDuration,
    playPauseButtonAnimDuration: XMB_CONFIG.playPauseButtonAnimDuration,
  });

  const navigation = new NavigationController({
    showSpacing: XMB_COMPUTED.showSpacingPx,
    episodeSpacing: XMB_COMPUTED.episodeSpacingPx,
    directionLockThreshold: XMB_COMPUTED.directionLockThresholdPx,
    momentumVelocityScale: XMB_CONFIG.momentumVelocityScale,
    momentumFriction: XMB_CONFIG.momentumFriction,
    momentumMinDuration: XMB_CONFIG.momentumMinDuration,
    momentumMaxDuration: XMB_CONFIG.momentumMaxDuration,
    momentumVelocityThreshold: XMB_CONFIG.momentumVelocityThreshold,
    snapDuration: XMB_CONFIG.snapDuration,
  });

  const input = new InputController(
    {
      onDragStart: handlers.onDragStart,
      onDragMove: handlers.onDragMove,
      onDragEnd: handlers.onDragEnd,
      onPlayPauseClick: handlers.onPlayPauseClick,
      onCircularProgressStart: handlers.onCircularProgressStart,
      onCircularProgressMove: handlers.onCircularProgressMove,
      onCircularProgressEnd: handlers.onCircularProgressEnd,
    },
    {
      tapTimeThreshold: XMB_CONFIG.tapTimeThreshold,
      tapDistanceThreshold: XMB_CONFIG.tapDistanceThreshold,
    },
  );

  // tracePerformance is propagated from the browser's willUpdate when config changes.
  const renderLoop = new RenderLoopController(
    {
      onHighFreqFrame: handlers.onHighFreqFrame,
      onLowFreqFrame: handlers.onLowFreqFrame,
    },
    false,
  );

  const layoutConfig: LayoutConfig = {
    showSpacing: XMB_COMPUTED.showSpacingPx,
    episodeSpacing: XMB_COMPUTED.episodeSpacingPx,
    fadeRange: XMB_CONFIG.fadeRange,
    maxScale: XMB_CONFIG.maxZoom,
    minScale: XMB_CONFIG.minZoom,
    scaleDistance: XMB_COMPUTED.scaleDistancePx,
    radialPushDistance: XMB_CONFIG.radialPushDistance,
    baseIconSize: XMB_CONFIG.baseIconSize,
  };

  return {
    animation,
    navigation,
    circularProgress: new CircularProgressController(),
    input,
    renderLoop,
    imagePreloader: new ImagePreloaderController(),
    playPauseButton: new PlayPauseButtonController(),
    playbackUI: new PlaybackUIController(),
    layoutConfig,
  };
}
