// Type declaration for config.js

import type { PlayerConfig } from './src/player-config.js';
export type { PlayerConfig };

export interface AudiobookshelfRepositoryConfig {
  url: string;
  apiKey: string;
  libraryId: string;
  excludeShowIds?: string[];
  excludeEpisodeIds?: string[];
}

/** Sample repository has no configuration. */
export type SampleRepositoryConfig = Record<string, never>;

export type RepositoryConfig =
  | { type: 'audiobookshelf'; config: AudiobookshelfRepositoryConfig }
  | { type: 'sample'; config?: SampleRepositoryConfig };

export const config: {
  repository: RepositoryConfig;
  player?: PlayerConfig;
};
