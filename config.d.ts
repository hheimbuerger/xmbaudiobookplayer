// Type declaration for config.js

export interface PlayerConfig {
  tracePerformance?: boolean;
  // Seek (⏪/⏩) and skip (⏮/⏭) controls are always registered. But some
  // devices/environments only support skip controls (e.g. Bluetooth headsets
  // and Android notifications).
  // Set this to true to remap skip controls to internally also perform seek
  // behaviour.
  remapSkipToSeek?: boolean;
}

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
