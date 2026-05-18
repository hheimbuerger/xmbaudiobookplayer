/**
 * Play/pause button DOM controller.
 *
 * Owns the play/pause overlay element and its two icon children. The button is
 * a single instance that gets reparented to whichever episode element is the
 * current centre, so it inherits the episode's transform during drag and
 * navigation animations.
 *
 * All other coordinates and visibility are applied here via direct DOM
 * manipulation; no Lit re-renders are involved.
 */

import { XMB_CONFIG } from '../xmb-config.js';

export interface PlayPauseButtonState {
  /** Animated 0..1 scale from AnimationController. Driven to ~1 during playback/loading. */
  scale: number;
  isPlaying: boolean;
  isLoading: boolean;
}

export class PlayPauseButtonController {
  private button: HTMLElement | null = null;
  private playIcon: SVGElement | null = null;
  private pauseIcon: SVGElement | null = null;

  /**
   * Cache DOM references. Call after every render that may have rebuilt the
   * relevant subtree. Fail-fast: assumes the template rendered these elements.
   */
  public attach(shadowRoot: ShadowRoot): void {
    this.button = shadowRoot.querySelector('.play-pause-overlay') as HTMLElement;
    this.playIcon = shadowRoot.querySelector('.play-icon') as SVGElement;
    this.pauseIcon = shadowRoot.querySelector('.pause-icon') as SVGElement;
  }

  /**
   * Move the button to be a child of the given parent (typically the current
   * centre episode element). Uses appendChild, which moves rather than clones.
   * No-op if attach() hasn't been called or there is no button yet.
   */
  public reparentTo(parent: HTMLElement): void {
    if (!this.button) return;
    parent.appendChild(this.button);
  }

  /**
   * Apply transform, opacity, pointer-events, and icon visibility in one pass.
   * The button is always rendered at full scale; we only animate opacity to
   * avoid SVG rasterisation issues when scaling from zero.
   */
  public update(state: PlayPauseButtonState): void {
    const clampedScale = state.scale < 0.01 ? 0 : state.scale;

    this.button!.style.transform =
      `translate(-50%, -50%) translateZ(0) scale(${XMB_CONFIG.maxZoom})`;
    this.button!.style.opacity = clampedScale.toString();
    this.button!.style.pointerEvents = clampedScale > 0 ? 'auto' : 'none';

    const isActive = state.isPlaying || state.isLoading;
    this.playIcon!.style.display = isActive ? 'none' : 'block';
    this.pauseIcon!.style.display = isActive ? 'block' : 'none';
  }
}
