import { LitElement, html, css, unsafeCSS, PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../xmb/xmb-browser.js';
import { CatalogRejectedError, MediaRepository } from '../catalog/media-repository.js';
import { PlaybackOrchestrator } from '../xmb/playback-orchestrator.js';
import { XMB_COMPUTED, XMB_CONFIG } from '../xmb/xmb-config.js';
import { Show } from '../catalog/media-repository.js';
import type { PlayerConfig } from '../player-config.js';

/** Delay before the first catalog retry; doubles with every further failure. */
const CATALOG_RETRY_BASE_MS = 2000;
/** Upper limit for the delay between catalog retries. */
const CATALOG_RETRY_MAX_MS = 30000;

/**
 * Audiobook player application component
 * Combines XMB browser, audio player, and session management
 *
 * @property {MediaRepository} repository - Media repository instance for data access
 */
@customElement('audiobook-player')
export class AudiobookPlayer extends LitElement {
  @property({ attribute: false }) repository!: MediaRepository;
  @property({ type: Object }) config: PlayerConfig = {};

  @state() private shows: Show[] = [];
  @state() private isCatalogLoaded = false;
  /** Message for a problem the user has to fix; stays null while the server is just unreachable. */
  @state() private catalogError: string | null = null;

  private orchestrator: PlaybackOrchestrator | null = null;
  private setupComplete = false;
  private isCatalogLoading = false;
  private catalogRetryTimer: number | null = null;
  private catalogRetryCount = 0;

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }

    .app-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .status-message {
      margin: auto;
      padding: 1em;
      max-width: 40em;
      text-align: center;
      color: #fff;
      font-family: sans-serif;
    }

    .status-message.error {
      color: #ff8a80;
    }

    /* Same look as the loading state of the XMB's playback ring (xmb-browser.css) */
    .loading-ring {
      box-sizing: border-box;
      width: ${unsafeCSS(2 * XMB_COMPUTED.progressRadius + XMB_CONFIG.progressStrokeWidth)}px;
      height: ${unsafeCSS(2 * XMB_COMPUTED.progressRadius + XMB_CONFIG.progressStrokeWidth)}px;
      margin: auto;
      border: ${unsafeCSS(XMB_CONFIG.progressStrokeWidth)}px solid rgba(255, 255, 255, 0.2);
      border-radius: 50%;
      animation: loading-ring-pulse 2s ease-in-out infinite;
    }

    @keyframes loading-ring-pulse {
      0%, 100% {
        border-color: rgba(255, 255, 255, 0.2);
      }
      50% {
        border-color: rgba(96, 165, 250, 0.7);
      }
    }

    xmb-browser {
      width: 100%;
      flex: 1;
      min-height: 0;
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('online', this._loadShowsNow);
    // Resume if the element was detached while waiting for a retry
    this._loadShowsNow();
  }

  willUpdate(changedProperties: PropertyValues): void {
    // Start loading shows when repository is first set (but don't await)
    if (changedProperties.has('repository')) {
      this._loadShowsNow();
    }
  }

  /** Load the catalog unless that is done or under way. Retries start over with short delays. */
  private _loadShowsNow = (): void => {
    if (!this.repository || this.isCatalogLoaded || this.isCatalogLoading) return;
    this._clearCatalogRetry();
    this.catalogRetryCount = 0;
    void this._loadShows();
  };

  private async _loadShows(): Promise<void> {
    this.isCatalogLoading = true;
    try {
      console.log('[AudiobookPlayer] Loading shows...');
      const shows = await this.repository.getCatalog();
      this.shows = shows;
      this.catalogError = null;
      this.isCatalogLoaded = true;
      console.log('[AudiobookPlayer] Shows loaded:', this.shows.length);
    } catch (error) {
      console.error('[AudiobookPlayer] Failed to load shows:', error);
      this.catalogError = error instanceof CatalogRejectedError ? error.message : null;
      this._scheduleCatalogRetry();
    } finally {
      this.isCatalogLoading = false;
    }
  }

  /**
   * Keep trying after any failure: on a kiosk that boots straight into the player, the
   * page can start before Wi-Fi is up, and nobody is there to reload it.
   */
  private _scheduleCatalogRetry(): void {
    if (!this.isConnected) return;
    const delay = Math.min(CATALOG_RETRY_BASE_MS * 2 ** this.catalogRetryCount, CATALOG_RETRY_MAX_MS);
    this.catalogRetryCount++;
    this.catalogRetryTimer = window.setTimeout(() => {
      this.catalogRetryTimer = null;
      void this._loadShows();
    }, delay);
  }

  private _clearCatalogRetry(): void {
    if (this.catalogRetryTimer !== null) {
      window.clearTimeout(this.catalogRetryTimer);
      this.catalogRetryTimer = null;
    }
  }

  async updated(changedProperties: PropertyValues): Promise<void> {
    // Setup browser once after shows are loaded and rendered
    if (changedProperties.has('shows') && this.shows.length > 0 && !this.setupComplete) {
      this.setupComplete = true;
      // Wait one more frame to ensure child components are rendered
      await this.updateComplete;
      await this._setupBrowser();
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('online', this._loadShowsNow);
    this._clearCatalogRetry();
    if (this.orchestrator) {
      this.orchestrator.destroy();
    }
  }

  private async _setupBrowser(): Promise<void> {
    const browser = this.shadowRoot?.querySelector('xmb-browser');

    if (!browser) {
      console.error('[AudiobookPlayer] Failed to find XMB browser component');
      return;
    }

    // Initialize orchestrator (owns audio element and coordinates all playback)
    this.orchestrator = new PlaybackOrchestrator(this.repository, browser, this.config);

    // Listen to episode-changed for state persistence
    this.orchestrator.addEventListener('episode-changed', (() => {
      this._saveState();
    }) as EventListener);

    // Load saved state and restore position
    const savedState = this._loadSavedState();

    // Navigate to saved show/episode if available
    if (savedState?.currentShowId && savedState?.currentEpisodeId) {
      const navigated = browser.navigateToEpisode(savedState.currentShowId, savedState.currentEpisodeId);
      if (navigated) {
        console.log('[AudiobookPlayer] Restored to show:', savedState.currentShowId, 'episode:', savedState.currentEpisodeId);
      }
    }

    // Load initial episode (orchestrator will handle this)
    const current = browser.getCurrentSelection();
    if (current) {
      await this.orchestrator.loadEpisode(
        current.show.id,
        current.episode.id,
        current.show.title,
        current.episode.title,
        current.show.icon
      );
    }
  }

  private _loadSavedState(): { currentShowId?: string; currentEpisodeId?: string } | null {
    try {
      const saved = localStorage.getItem('xmb-state');
      if (!saved) return null;

      const state = JSON.parse(saved);

      // Restore current episode IDs by mutating shows (necessary for state restoration)
      if (state.episodeStates) {
        state.episodeStates.forEach(({ showId, episodeId }: { showId: string; episodeId: string }) => {
          const show = this.shows.find((s) => s.id === showId);
          if (show) {
            show.currentEpisodeId = episodeId;
          }
        });
      }

      return state;
    } catch (e) {
      console.error('[AudiobookPlayer] Failed to load state:', e);
      return null;
    }
  }

  private _saveState(): void {
    try {
      const browser = this.shadowRoot?.querySelector('xmb-browser');
      if (!browser) return;

      const current = browser.getCurrentSelection();
      if (current) {
        const state = {
          currentShowId: current.show.id,
          currentEpisodeId: current.episode.id,
          episodeStates: this.shows.map((show) => ({
            showId: show.id,
            episodeId: show.currentEpisodeId,
          })),
        };
        localStorage.setItem('xmb-state', JSON.stringify(state));
      }
    } catch (e) {
      console.error('[AudiobookPlayer] Failed to save state:', e);
    }
  }

  render() {
    // Don't render children until shows are loaded
    if (this.catalogError) {
      return html`<div class="app-container">
        <div class="status-message error">
          Could not load the catalog: ${this.catalogError}<br />
          Check the repository settings in config.js.
        </div>
      </div>`;
    }
    if (!this.isCatalogLoaded) {
      return html`<div class="app-container">
        <div class="loading-ring" role="status" aria-label="Loading"></div>
      </div>`;
    }
    if (this.shows.length === 0) {
      return html`<div class="app-container"><div class="status-message">No shows found.</div></div>`;
    }

    return html`
      <div class="app-container">
        <xmb-browser
          .shows=${this.shows}
          .config=${this.config}
        ></xmb-browser>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'audiobook-player': AudiobookPlayer;
  }
}
