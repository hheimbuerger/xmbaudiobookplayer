/**
 * Wraps the Media Session API to expose lock screen / notification controls.
 *
 * The orchestrator owns an instance of this class and calls:
 *   - setMetadata()         on episode load
 *   - setPlaybackState()    on every state change
 *   - updatePositionState() on every timeupdate event
 *   - destroy()             when the orchestrator is torn down
 */

const DEFAULT_SEEK_SECONDS = 30;

const MANAGED_ACTIONS = [
  'play', 'pause',
  'seekbackward', 'seekforward', 'seekto',
  'previoustrack', 'nexttrack',
] as const satisfies MediaSessionAction[];

function artworkMimeType(url: string): string | undefined {
  if (/\.jpe?g$/i.test(url)) return 'image/jpeg';
  if (/\.png$/i.test(url))   return 'image/png';
  if (/\.webp$/i.test(url))  return 'image/webp';
  return undefined; // let the browser sniff it
}

export interface MediaSessionOptions {
  /**
   * When true, the previoustrack / nexttrack actions (physical skip buttons on
   * headphones, car stereos, etc.) seek backward / forward by DEFAULT_SEEK_SECONDS
   * instead of navigating to an adjacent episode.
   *
   * Useful for audiobook listeners who want rewind/fast-forward on those buttons
   * rather than chapter skipping.
   */
  remapSkipToSeek?: boolean;
}

export class MediaSessionManager {
  private readonly audio: HTMLAudioElement;
  readonly supported = 'mediaSession' in navigator;

  constructor(
    audio: HTMLAudioElement,
    onPlay: () => void,
    onPause: () => void,
    onSeekTo: (seconds: number) => void,
    onPreviousTrack: () => void,
    onNextTrack: () => void,
    options: MediaSessionOptions = {},
  ) {
    this.audio = audio;
    if (!this.supported) return;

    navigator.mediaSession.setActionHandler('play', onPlay);
    navigator.mediaSession.setActionHandler('pause', onPause);

    navigator.mediaSession.setActionHandler('seekbackward', (d) => {
      onSeekTo(Math.max(0, audio.currentTime - (d.seekOffset ?? DEFAULT_SEEK_SECONDS)));
    });
    navigator.mediaSession.setActionHandler('seekforward', (d) => {
      onSeekTo(Math.min(audio.duration, audio.currentTime + (d.seekOffset ?? DEFAULT_SEEK_SECONDS)));
    });
    navigator.mediaSession.setActionHandler('seekto', (d) => {
      if (d.seekTime != null) onSeekTo(d.seekTime);
    });

    if (options.remapSkipToSeek) {
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        onSeekTo(Math.max(0, audio.currentTime - DEFAULT_SEEK_SECONDS));
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        onSeekTo(Math.min(audio.duration, audio.currentTime + DEFAULT_SEEK_SECONDS));
      });
    } else {
      navigator.mediaSession.setActionHandler('previoustrack', onPreviousTrack);
      navigator.mediaSession.setActionHandler('nexttrack', onNextTrack);
    }
  }

  setMetadata(episodeTitle: string, showTitle: string, artwork?: string): void {
    if (!this.supported) return;

    const artworkList: MediaImage[] = [];
    if (artwork && (artwork.startsWith('http') || artwork.startsWith('/'))) {
      const entry: MediaImage = { src: artwork, sizes: '512x512' };
      const type = artworkMimeType(artwork);
      if (type) entry.type = type;
      artworkList.push(entry);
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: episodeTitle,
      artist: showTitle,
      album: showTitle,
      artwork: artworkList,
    });
  }

  setPlaybackState(isPlaying: boolean): void {
    if (!this.supported) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }

  updatePositionState(): void {
    if (!this.supported || !isFinite(this.audio.duration)) return;
    navigator.mediaSession.setPositionState({
      duration: this.audio.duration,
      playbackRate: this.audio.playbackRate,
      position: this.audio.currentTime,
    });
  }

  destroy(): void {
    if (!this.supported) return;
    for (const action of MANAGED_ACTIONS) {
      navigator.mediaSession.setActionHandler(action, null);
    }
    navigator.mediaSession.playbackState = 'none';
  }
}
