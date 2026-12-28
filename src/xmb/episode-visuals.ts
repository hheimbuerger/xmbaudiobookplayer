/**
 * Per-episode visual update pass.
 *
 * Given the cached episode item DOM nodes and the current animation/drag
 * state, applies position, scale, and opacity to each visible episode and
 * positions the per-episode and per-show label elements. Episodes that are
 * off-screen or fully transparent, and labels that are not shown, are taken
 * out of rendering with `display: none`.
 *
 * Stateless: takes inputs and refs, mutates the DOM, returns a single
 * statistic (number of on-screen episodes) for the debug overlay.
 */

import { Show, getCurrentEpisodeIndex } from '../catalog/media-repository.js';
import { XMB_CONFIG } from './xmb-config.js';
import {
  LayoutConfig,
  LayoutContext,
  calculateEpisodeLayout,
  calculateOpacity,
  calculateLabelLayout,
} from './controllers/layout-calculator.js';

export interface EpisodeElement {
  element: HTMLElement;
  showIndex: number;
  episodeIndex: number;
}

export interface EpisodeVisualRefs {
  /** All cached episode item elements, in render order. */
  episodes: EpisodeElement[];
  /** Per-episode label elements keyed by `"${showIndex}-${episodeIndex}"`. */
  episodeTitles: Map<string, HTMLElement>;
  /** Per-show rotated label elements keyed by `showIndex`. */
  showTitles: Map<number, HTMLElement>;
}

export interface EpisodeVisualParams {
  shows: Show[];
  currentShowIndex: number;
  offsetX: number;
  offsetY: number;
  playAnimationProgress: number;
  verticalDragFadeProgress: number;
  horizontalDragFadeProgress: number;
  layoutConfig: LayoutConfig;
}

/** Margin in pixels around the viewport used when deciding what to cull. */
const CULLING_MARGIN = 200;

function hideUnusedLabels(labels: Map<unknown, HTMLElement>, visible: Set<HTMLElement>): void {
  labels.forEach(label => {
    if (!visible.has(label) && label.style.display !== 'none') {
      label.style.display = 'none';
    }
  });
}

export function applyEpisodeVisuals(
  params: EpisodeVisualParams,
  refs: EpisodeVisualRefs,
): { episodesOnScreen: number } {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const viewportHalfWidth = viewportWidth >> 1;
  const viewportHalfHeight = viewportHeight >> 1;
  let episodesOnScreen = 0;

  // Labels shown in this pass; all others are hidden at the end.
  const visibleLabels = new Set<HTMLElement>();

  // Show-title positions are collected during the per-episode pass and
  // applied in a second pass — one write per show, not per episode.
  const showTitleUpdates = new Map<number, { x: number; y: number; opacity: number; color: string }>();

  refs.episodes.forEach(({ element, showIndex, episodeIndex }) => {
    const show = params.shows[showIndex];
    if (!show) return;

    const currentEpisodeIndex = getCurrentEpisodeIndex(show);

    const ctx: LayoutContext = {
      showIndex,
      episodeIndex,
      currentShowIndex: params.currentShowIndex,
      currentEpisodeIndex,
      offsetX: params.offsetX,
      offsetY: params.offsetY,
      playAnimationProgress: params.playAnimationProgress,
      verticalDragFadeProgress: params.verticalDragFadeProgress,
      horizontalDragFadeProgress: params.horizontalDragFadeProgress,
      config: params.layoutConfig,
    };

    const layout = calculateEpisodeLayout(ctx);

    const showOffsetFromCenter = showIndex - params.currentShowIndex + params.offsetX;
    const isCurrentShow = showIndex === params.currentShowIndex;
    const isCenterEpisode = isCurrentShow && episodeIndex === currentEpisodeIndex;
    const opacity = calculateOpacity(ctx, showOffsetFromCenter, isCurrentShow, isCenterEpisode);

    const episodeScreenX = viewportHalfWidth + layout.x;
    const episodeScreenY = viewportHalfHeight + layout.y;
    const isOnScreen = !(
      episodeScreenX < -CULLING_MARGIN ||
      episodeScreenX > viewportWidth + CULLING_MARGIN ||
      episodeScreenY < -CULLING_MARGIN ||
      episodeScreenY > viewportHeight + CULLING_MARGIN
    );

    if (!isOnScreen || opacity <= 0) {
      element.style.display = 'none';
      return;
    }

    episodesOnScreen++;
    element.style.transform =
      `translate(calc(-50% + ${layout.x}px), calc(-50% + ${layout.y}px)) scale(${layout.scale})`;
    element.style.opacity = opacity.toString();
    element.style.display = '';

    const episode = show.episodes[episodeIndex];
    if (!episode) return;

    const distanceFromCenter = Math.sqrt(layout.x * layout.x + layout.y * layout.y);
    const scale = layout.scale * XMB_CONFIG.maxZoom;
    const isCurrentEpisodeOfShow = episodeIndex === currentEpisodeIndex;

    const labelLayout = calculateLabelLayout(
      show.title,
      episode.title,
      layout.x,
      layout.y,
      distanceFromCenter,
      scale,
      opacity,
      isCurrentShow,
      isCurrentEpisodeOfShow,
      ctx,
    );
    if (!labelLayout) return;

    const labelX = labelLayout.x;
    const labelY = labelLayout.y;

    if (labelLayout.episodeTitleOpacity > 0) {
      const episodeTitleX = labelX + XMB_CONFIG.baseIconSize + XMB_CONFIG.labelSpacing;
      const episodeTitle = refs.episodeTitles.get(`${showIndex}-${episodeIndex}`);
      if (episodeTitle) {
        visibleLabels.add(episodeTitle);
        episodeTitle.style.display = '';
        // Position with transform only: changing left/top would force a layout per frame.
        episodeTitle.style.transform = `translate(${episodeTitleX}px, calc(-50% + ${labelY}px))`;
        episodeTitle.style.opacity = labelLayout.episodeTitleOpacity.toString();
        episodeTitle.style.color = labelLayout.color;
      }
    }

    // The show title is per-show, not per-episode; record its position from
    // the current episode of each show and apply once below.
    if (labelLayout.showTitleOpacity > 0 && isCurrentEpisodeOfShow) {
      const x = labelX - (XMB_CONFIG.baseIconSize * labelLayout.scale) / 2 - XMB_CONFIG.verticalLabelOffset;
      const y = labelY + XMB_CONFIG.baseIconSize / 2;
      showTitleUpdates.set(showIndex, {
        x,
        y,
        opacity: labelLayout.showTitleOpacity,
        color: labelLayout.color,
      });
    }
  });

  showTitleUpdates.forEach((update, showIndex) => {
    const showTitle = refs.showTitles.get(showIndex);
    if (showTitle) {
      visibleLabels.add(showTitle);
      showTitle.style.display = '';
      showTitle.style.transform = `translate(${update.x}px, ${update.y}px) rotate(-90deg)`;
      showTitle.style.opacity = update.opacity.toString();
      showTitle.style.color = update.color;
    }
  });

  hideUnusedLabels(refs.episodeTitles, visibleLabels);
  hideUnusedLabels(refs.showTitles, visibleLabels);

  return { episodesOnScreen };
}
