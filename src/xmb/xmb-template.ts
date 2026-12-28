import { html, TemplateResult } from 'lit';
import { Show } from '../catalog/media-repository.js';
import { XMB_CONFIG, XMB_COMPUTED } from './xmb-config.js';
import type { DebugStats } from './controllers/render-loop-controller.js';
import './components/debug-overlay.js';

/**
 * Event handlers wired into the template. The browser component owns these
 * and passes them through so the template stays a pure function of inputs.
 */
export interface XmbTemplateHandlers {
  onPlayPauseClick: (e: Event) => void;
  onCircularProgressMouseDown: (e: MouseEvent) => void;
  onCircularProgressTouchStart: (e: TouchEvent) => void;
}

export interface XmbTemplateProps {
  shows: Show[];
  handlers: XmbTemplateHandlers;
  debugStats: DebugStats | null;
}

/**
 * Render the static DOM structure for the XMB browser.
 *
 * All dynamic visual state (positions, transforms, opacities, progress ring,
 * playhead, title text) is applied post-render via direct DOM manipulation
 * in the browser component. This template only emits initial/default values
 * and the structural elements that will later be mutated.
 *
 * `debugStats` is non-null only when performance tracing is enabled.
 */
export function renderXmbTemplate(props: XmbTemplateProps): TemplateResult {
  const { shows, handlers, debugStats } = props;

  const progressRadius = XMB_COMPUTED.progressRadius;
  const progressCircumference = XMB_COMPUTED.progressCircumference;
  const progressSize = XMB_COMPUTED.progressSize;

  // Initial playhead position (at top of circle, progress = 0)
  const initialPlayheadX = progressRadius + XMB_CONFIG.progressPadding / 2;
  const initialPlayheadY = XMB_CONFIG.progressPadding / 2;

  return html`
    ${shows.flatMap((show) =>
      show.episodes.map((episode, episodeIndex) => {
        const iconToUse = episode.icon || show.icon;
        const isEmoji = !iconToUse.startsWith('http');
        return html`
          <div
            class="episode-item"
            style="width: ${XMB_COMPUTED.iconSize}px; height: ${XMB_COMPUTED.iconSize}px; left: 50%; top: 50%; opacity: 0;"
            data-episode-id="${episode.id}"
          >
            <div class="icon-main ${isEmoji ? 'emoji-icon' : ''}">
              ${isEmoji
                ? html`<span style="font-size: ${XMB_COMPUTED.iconSize * 0.75}px;">${iconToUse}</span>`
                : html`<img src="${iconToUse}" alt="${episode.title}" />`}
            </div>
            <div class="episode-badge">${episode.episodeNumber || (episodeIndex + 1)}</div>
          </div>
        `;
      })
    )}

    <!-- Play/pause button - single element, reparented to current episode at runtime.
         Icon visibility and transform are updated via direct DOM manipulation. -->
    <div
      class="play-pause-overlay"
      @click=${handlers.onPlayPauseClick}
      style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) scale(${XMB_CONFIG.maxZoom}); opacity: 0; pointer-events: none;"
    >
      <svg class="play-icon" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" style="display: block">
        <path d="M8 5v14l11-7z"/>
      </svg>
      <svg class="pause-icon" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" style="display: none">
        <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
      </svg>
    </div>

    <!-- Circular progress SVG - always rendered, visibility controlled by opacity.
         Dynamic values are updated via direct DOM manipulation. -->
    <svg
      class="circular-progress"
      style="
        width: ${progressSize}px;
        height: ${progressSize}px;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        opacity: 0;
      "
      viewBox="0 0 ${progressSize} ${progressSize}"
    >
      <circle
        class="track"
        cx="${progressSize / 2}"
        cy="${progressSize / 2}"
        r="${progressRadius}"
      />
      <circle
        class="progress"
        cx="${progressSize / 2}"
        cy="${progressSize / 2}"
        r="${progressRadius}"
        stroke-dasharray="${progressCircumference}"
        stroke-dashoffset="${progressCircumference}"
        style="display: none"
      />
      <circle
        class="playhead-hitbox"
        cx="${initialPlayheadX}"
        cy="${initialPlayheadY}"
        r="${XMB_CONFIG.playheadHitboxRadius}"
        style="display: none"
        @mousedown=${handlers.onCircularProgressMouseDown}
        @touchstart=${handlers.onCircularProgressTouchStart}
      />
      <circle
        class="playhead"
        cx="${initialPlayheadX}"
        cy="${initialPlayheadY}"
        r="${XMB_CONFIG.playheadRadius}"
        style="display: none"
      />
    </svg>

    <!-- Playback titles - text content and opacity updated via direct DOM manipulation. -->
    <div
      class="playback-show-title"
      style="
        top: calc(50% - ${progressRadius + XMB_CONFIG.playbackTitleTopOffset}px);
        opacity: 0;
      "
    ></div>

    <div
      class="playback-episode-title"
      style="
        top: calc(50% + ${progressRadius + XMB_CONFIG.playbackTitleBottomOffset}px);
        opacity: 0;
      "
    ></div>

    <!-- Navigation labels - positions and opacity updated via direct DOM manipulation. -->
    ${shows.flatMap((show, showIndex) =>
      show.episodes.map((episode, episodeIndex) => html`
        <div
          class="episode-title"
          data-episode-key="${showIndex}-${episodeIndex}"
          style="left: 50%; top: 50%; display: none;"
        >${episode.title}</div>
      `)
    )}

    ${shows.map((show, showIndex) => html`
      <div
        class="show-title"
        data-show-index="${showIndex}"
        style="left: 50%; top: 50%; display: none;"
      >${show.title}</div>
    `)}

    ${debugStats ? html`
      <debug-overlay .stats=${debugStats}></debug-overlay>
    ` : ''}
  `;
}
