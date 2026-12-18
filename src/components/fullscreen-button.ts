import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';

/** Vendor-prefixed Fullscreen API members that lib.dom.d.ts does not declare. */
interface PrefixedFullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void>;
  mozCancelFullScreen?: () => Promise<void>;
  msExitFullscreen?: () => Promise<void>;
}

interface PrefixedFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void>;
  mozRequestFullScreen?: () => Promise<void>;
  msRequestFullscreen?: () => Promise<void>;
}

/**
 * Fullscreen button component that toggles browser fullscreen mode
 * Automatically hides if the browser doesn't support the Fullscreen API
 */
@customElement('fullscreen-button')
export class FullscreenButton extends LitElement {
  @state() private isFullscreen = false;
  @state() private fullscreenSupported = false;

  static styles = css`
    :host {
      display: block;
      position: fixed;
      top: 0;
      right: 0;
      z-index: 1000;
    }

    .fullscreen-button {
      position: absolute;
      top: 0;
      right: 0;
      width: 50px;
      height: 50px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;
      pointer-events: auto;
    }

    .fullscreen-button:hover {
      background: rgba(0, 0, 0, 0.5);
      transform: scale(1.05);
    }

    .fullscreen-button svg {
      width: 25px;
      height: 25px;
      fill: rgba(255, 255, 255, 0.6);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('fullscreenchange', this._handleFullscreenChange);

    // Check if fullscreen API is supported
    const doc = document as PrefixedFullscreenDocument;
    this.fullscreenSupported = !!(
      doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      doc.mozFullScreenEnabled ||
      doc.msFullscreenEnabled
    );

    // Hide the component if not supported
    if (!this.fullscreenSupported) {
      this.setAttribute('hidden', '');
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('fullscreenchange', this._handleFullscreenChange);
  }

  private _handleFullscreenChange = (): void => {
    // Update state based on actual fullscreen status
    const doc = document as PrefixedFullscreenDocument;
    this.isFullscreen = !!(
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement
    );
  };

  private _toggleFullscreen = async (e: Event): Promise<void> => {
    e.stopPropagation();
    e.preventDefault();

    try {
      if (!this.isFullscreen) {
        // Enter fullscreen
        const elem = document.documentElement as PrefixedFullscreenElement;
        if (elem.requestFullscreen) {
          await elem.requestFullscreen();
        } else if (elem.webkitRequestFullscreen) {
          await elem.webkitRequestFullscreen();
        } else if (elem.mozRequestFullScreen) {
          await elem.mozRequestFullScreen();
        } else if (elem.msRequestFullscreen) {
          await elem.msRequestFullscreen();
        }
      } else {
        // Exit fullscreen
        const doc = document as PrefixedFullscreenDocument;
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        } else if (doc.mozCancelFullScreen) {
          await doc.mozCancelFullScreen();
        } else if (doc.msExitFullscreen) {
          await doc.msExitFullscreen();
        }
      }
    } catch (err) {
      // Silently ignore errors (e.g., user denied fullscreen request)
      console.debug('Fullscreen request failed:', err);
    }
  };

  render() {
    if (!this.fullscreenSupported) {
      return html``;
    }

    return html`
      <div
        class="fullscreen-button"
        @click=${this._toggleFullscreen}
        @touchend=${this._toggleFullscreen}
        title="${this.isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}"
      >
        ${this.isFullscreen
          ? html`
              <svg viewBox="0 0 24 24">
                <path
                  d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"
                />
              </svg>
            `
          : html`
              <svg viewBox="0 0 24 24">
                <path
                  d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"
                />
              </svg>
            `}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'fullscreen-button': FullscreenButton;
  }
}
