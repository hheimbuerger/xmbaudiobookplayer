/**
 * Playback UI DOM controller.
 *
 * Owns the circular progress ring, track, playhead (and its hitbox), and the
 * playback show/episode titles. Applies progress/visibility/text via direct
 * DOM manipulation so that playback updates do not trigger Lit re-renders.
 *
 * Coordinates with CircularProgressController for seek-drag state, but does
 * not own that state itself.
 */

import { XMB_CONFIG, XMB_COMPUTED } from '../xmb-config.js';

export interface PlaybackUIState {
  /** Current playback progress, 0..1. */
  progress: number;
  isPlaying: boolean;
  isLoading: boolean;
  /** When true, the ring/playhead are being driven by a seek drag; skip them. */
  isSeekDragging: boolean;
}

export class PlaybackUIController {
  private container: SVGElement | null = null;
  private progressRing: SVGCircleElement | null = null;
  private progressTrack: SVGCircleElement | null = null;
  private playhead: SVGCircleElement | null = null;
  private playheadHitbox: SVGCircleElement | null = null;
  private showTitle: HTMLElement | null = null;
  private episodeTitle: HTMLElement | null = null;

  /** Cache DOM references. Call after every render that may have rebuilt the subtree. */
  public attach(shadowRoot: ShadowRoot): void {
    this.container = shadowRoot.querySelector('.circular-progress') as SVGElement;
    this.progressRing = shadowRoot.querySelector('.circular-progress .progress') as SVGCircleElement;
    this.progressTrack = shadowRoot.querySelector('.circular-progress .track') as SVGCircleElement;
    this.playhead = shadowRoot.querySelector('.circular-progress .playhead') as SVGCircleElement;
    this.playheadHitbox = shadowRoot.querySelector('.circular-progress .playhead-hitbox') as SVGCircleElement;
    this.showTitle = shadowRoot.querySelector('.playback-show-title') as HTMLElement;
    this.episodeTitle = shadowRoot.querySelector('.playback-episode-title') as HTMLElement;
  }

  /**
   * Apply the per-frame fade overlay opacity to ring and titles. Called from
   * the visual update pass; separate from update() because it runs in a
   * different lifecycle (every visual frame vs. every playback-ui frame).
   */
  public applyFadeOpacity(playAnimationProgress: number): void {
    this.container!.style.opacity = playAnimationProgress.toString();
    this.showTitle!.style.opacity = playAnimationProgress.toString();
    this.episodeTitle!.style.opacity = playAnimationProgress.toString();
  }

  /**
   * Update the title text. Cheap; idempotent — safe to call every frame.
   */
  public setTitles(showTitle: string, episodeTitle: string): void {
    this.showTitle!.textContent = showTitle;
    this.episodeTitle!.textContent = episodeTitle;
  }

  /**
   * Apply playback state: progress ring offset, playhead position, ring/icon
   * visibility, loading class.
   *
   * Skips progress-ring/playhead writes when `isSeekDragging` is true — the
   * caller is driving those directly via setProgressOnly().
   */
  public update(state: PlaybackUIState): void {
    if (!state.isSeekDragging) {
      this.setProgressOnly(state.progress, state.isPlaying);
    }

    this.progressRing!.style.display = state.isPlaying ? 'block' : 'none';

    if (state.isLoading) {
      this.progressTrack!.classList.add('loading');
    } else {
      this.progressTrack!.classList.remove('loading');
    }
  }

  /**
   * Write the progress ring's stroke-dashoffset and the playhead position for
   * a given progress value. Used during seek drag (where the progress comes
   * from the drag angle rather than playback) and from update() during normal
   * playback.
   */
  public setProgressOnly(progress: number, isPlayingForPlayhead: boolean): void {
    const circumference = 2 * Math.PI * XMB_COMPUTED.progressRadius;
    const offset = circumference * (1 - progress);
    this.progressRing!.setAttribute('stroke-dashoffset', offset.toString());

    const shouldShowPlayhead = isPlayingForPlayhead && progress > 0;

    if (shouldShowPlayhead) {
      const angle = progress * 2 * Math.PI - Math.PI / 2;
      const x = XMB_COMPUTED.progressRadius + Math.cos(angle) * XMB_COMPUTED.progressRadius;
      const y = XMB_COMPUTED.progressRadius + Math.sin(angle) * XMB_COMPUTED.progressRadius;
      const playheadX = x + XMB_CONFIG.progressPadding / 2;
      const playheadY = y + XMB_CONFIG.progressPadding / 2;

      this.playhead!.setAttribute('cx', playheadX.toString());
      this.playhead!.setAttribute('cy', playheadY.toString());
      this.playheadHitbox!.setAttribute('cx', playheadX.toString());
      this.playheadHitbox!.setAttribute('cy', playheadY.toString());
    }

    this.playhead!.style.display = shouldShowPlayhead ? 'block' : 'none';
    this.playheadHitbox!.style.display = shouldShowPlayhead ? 'block' : 'none';
  }
}
