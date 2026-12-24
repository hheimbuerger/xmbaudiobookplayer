// Public entry point of the library build (npm run build:lib).
// Importing this module registers the <audiobook-player> custom element.

export { AudiobookPlayer } from './app/audiobook-player.js';

export { AudiobookshelfRepository } from './catalog/audiobookshelf/audiobookshelf.js';
export type { AudiobookshelfConfig } from './catalog/audiobookshelf/audiobookshelf.js';
export { ArchiveOrgRepository } from './catalog/archiveorg/archiveorg.js';
export type { ArchiveOrgConfig } from './catalog/archiveorg/archiveorg.js';
export { SampleRepository } from './catalog/sample/sample-repository.js';

export { CatalogRejectedError } from './catalog/media-repository.js';
export type {
  Show,
  Episode,
  MediaRepository,
  PlaybackSession,
} from './catalog/media-repository.js';
export type { PlayerConfig } from './player-config.js';
