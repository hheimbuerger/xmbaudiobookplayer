/**
 * Playback state transition handler.
 *
 * The XMB browser collapses the orchestrator's intent/system state machine
 * into two boolean display flags (`isPlaying`, `isLoading`). When either flag
 * changes, this module decides which visual side-effects to trigger:
 *
 *   paused → active           — start play animation, reset drag, kick the loop
 *   active → paused           — start pause animation, kick the loop
 *   active → active (loading→playing) — pin button to full scale
 *
 * The two flags collapse to a single "active" state for the purposes of the
 * outer transition; the within-active branch is reserved for the
 * loading→playing fine-tuning.
 */

import { AnimationController } from './controllers/animation-controller.js';
import { NavigationController } from './controllers/navigation-controller.js';
import { RenderLoopController } from './controllers/render-loop-controller.js';

export interface PlaybackTransitionInput {
  oldIsPlaying: boolean;
  oldIsLoading: boolean;
  newIsPlaying: boolean;
  newIsLoading: boolean;
  tracePerformance: boolean;
  animation: AnimationController;
  navigation: NavigationController;
  renderLoop: RenderLoopController;
}

export function handlePlaybackTransition(input: PlaybackTransitionInput): void {
  const {
    oldIsPlaying, oldIsLoading,
    newIsPlaying, newIsLoading,
    tracePerformance,
    animation, navigation, renderLoop,
  } = input;

  const wasActive = oldIsPlaying || oldIsLoading;
  const isActive = newIsPlaying || newIsLoading;

  if (tracePerformance && wasActive !== isActive) {
    const oldState = wasActive ? (oldIsLoading ? 'loading' : 'playing') : 'paused';
    const newState = isActive ? (newIsLoading ? 'loading' : 'playing') : 'paused';
    console.log(`[XMB] State transition: ${oldState} → ${newState}`);
  }

  if (!wasActive && isActive) {
    // paused → loading/playing.
    // If a snap is running this is auto-advance: leave drag/fade state alone,
    // just start the play animation and let snap completion finish the job.
    const isAutoAdvance = navigation.isSnapping();

    if (tracePerformance) {
      console.log('[XMB] paused→active transition:', {
        isAutoAdvance,
        isLoading: newIsLoading,
        isPlaying: newIsPlaying,
        isAnimatingToPlay: animation.isAnimatingToPlay(),
        action: 'START_PLAY_ANIMATION',
      });
    }

    animation.startPlayAnimation();

    if (!isAutoAdvance) {
      // Make the button visible immediately so it's clickable, drop any
      // residual drag direction lock, and stop fade animations.
      animation.setButtonScale(1.0);
      navigation.resetAllState();
      animation.cancelFadeAnimations();
    }

    renderLoop.ensureHighFrequencyLoop();
    return;
  }

  if (wasActive && !isActive) {
    animation.startPauseAnimation();
    renderLoop.ensureHighFrequencyLoop();
    return;
  }

  // active → active. Only the loading → playing edge needs work: the play
  // animation is already running from the earlier paused → loading edge, so
  // we only need to pin the button at full scale.
  if (oldIsLoading && newIsPlaying) {
    if (tracePerformance) {
      console.log('[XMB] loading→playing transition:', {
        isAnimatingToPlay: animation.isAnimatingToPlay(),
        playAnimProgress: animation.getPlayAnimationProgress(),
        action: 'SET_BUTTON_SCALE_ONLY',
      });
    }
    animation.setButtonScale(1.0);
  }

  renderLoop.ensureHighFrequencyLoop();
}
