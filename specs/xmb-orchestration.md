# XMB Orchestration

## Overview

The **PlaybackOrchestrator** is the state machine that coordinates playback between UI components, audio player, and media repository. It separates **user intent** from **system capability**, eliminating race conditions by preserving user intent across all async operations.

This document provides a deep dive into the orchestrator's state machine, reconciliation logic, and intent preservation rules. For the complete system architecture and how all components fit together, see [XMB Architecture](./xmb-architecture.md).

## Architecture Goals

1. **Eliminate Race Conditions** - User intent must never be lost during async operations
2. **Single Source of Truth** - All playback state managed in one place
3. **Predictable Behavior** - State transitions are explicit and deterministic
4. **Testable** - State machine logic is isolated and unit-testable
5. **Maintainable** - Clear separation of concerns between components

## Core Concepts

### User Intent vs System Capability

The state machine separates what the user wants from what the system can do:

**User Intent:** `'play' | 'pause' | null`
- What the user has requested
- Preserved across ALL async operations
- Never cleared except by explicit user action

**System State:** `'ready' | 'loading' | 'error'`
- What the system is currently capable of
- Tracks async operations (episode loading, audio loading)
- Independent of user intent

### State Derivation

All UI state is derived from intent + system:

```
isPlaying = intent === 'play' && system === 'ready'
isLoading = intent === 'play' && system === 'loading'
isPaused = intent !== 'play' && system === 'ready'
navigationLocked = intent === 'play' || system === 'loading'
```

This ensures UI always reflects the true state with no possibility of desync.

## Orchestrator Responsibilities

The PlaybackOrchestrator is the central coordinator that owns the audio element and manages all playback state.

**Owns:**
- HTML5 audio element
- User intent (play/pause/null)
- System state (ready/loading/error)
- Current episode tracking
- Playback session management
- Progress syncing to repository

**Coordinates:**
- Listens to XMB browser user events (play-request, pause-request, seek, episode-change)
- Listens to audio element events (canplay, play, pause, timeupdate, ended, error)
- Sets XMB browser state directly via properties (isPlaying, isLoading, playbackProgress)
- Handles auto-advance internally (navigates browser and loads next episode)

**Important:** The orchestrator sets playback state properties directly on the browser reference, NOT via events that the parent handles. This eliminates redundant Lit re-renders.

**Public API:**
- `requestPlay()` - User wants to play
- `requestPause()` - User wants to pause
- `loadEpisode(showId, episodeId, showTitle, episodeTitle, preserveIntent)` - Load new episode (async)
- `seekToProgress(progress)` - Seek to position (ignored unless the system is ready)
- `getState()` - Get complete current state
- `getCurrentEpisode()` - Get current episode info

**Events:**
- `'state-change'` - Emitted on any state change
- `'episode-changed'` - Emitted when episode loads (for persistence)

**Does NOT Own:**
- Shows catalog (receives from app)
- XMB browser component (receives reference, coordinates with it)
- State persistence (emits events for app to handle)

**Key Behavior:**
- Intent is preserved during `loadEpisode()` if `preserveIntent=true`
- Intent is set to 'play' if `preserveIntent='play'` (auto-advance)
- Intent is cleared during `loadEpisode()` if `preserveIntent=false` (manual episode change)
- Reconciliation happens automatically when system becomes ready
- Auto-advance is handled internally (no external coordination needed)

## State Transitions

### User Presses Play

1. XMB Browser emits `'play-request'`
2. Orchestrator receives event (listening directly)
3. Orchestrator sets `userIntent = 'play'`
4. Orchestrator reconciles:
   - If `systemState === 'ready'`: calls `audio.play()`
   - If `systemState === 'loading'`: intent saved for later
5. Orchestrator updates XMB Browser props: `isPlaying=true` or `isLoading=true`
6. XMB Browser displays accordingly

### Episode Changes During Loading

1. User navigates to new episode
2. XMB Browser emits `'episode-change'`
3. Orchestrator receives event (listening directly)
4. Orchestrator calls `loadEpisode()` internally
5. Orchestrator sets `systemState = 'loading'`, `userIntent = null`
6. User presses play (DURING loading)
7. Orchestrator sets `userIntent = 'play'`
8. Audio finishes loading, fires `'canplay'` event
9. Orchestrator sets `systemState = 'ready'`
10. Orchestrator reconciles: calls `audio.play()` (intent fulfilled!)
11. Orchestrator updates XMB Browser: `isPlaying=true`

**Key:** Intent set in step 7 is preserved through steps 8-10 and fulfilled in step 10.

### Auto-Advance

Auto-advance creates a three-animation sequence when an episode ends:

**Sequence:**

1. **Audio element fires `'ended'` event**
2. **Orchestrator clears intent** → `userIntent = null`
3. **Orchestrator updates XMB Browser** → `isPlaying=false`
4. **Pause animation starts** (progress ring fades out) - 300ms
5. **Orchestrator starts 300ms timeout** (allows pause animation to complete)
6. **Timeout fires** → Orchestrator calls internal `_handleAutoAdvance()`
7. **Orchestrator calls `browser.navigateToNextEpisode()`**
   - XMB Browser updates internal state
   - Starts snap animation (episode slides up) - 500ms
   - Does NOT emit `episode-change` event (programmatic navigation)
8. **Orchestrator calls `loadEpisode(..., preserveIntent='play')`**
   - Sets `systemState = 'loading'` and `userIntent = 'play'`
   - Updates XMB Browser: `isLoading=true`
   - Does NOT start play animation yet (snap is running)
9. **Snap animation completes**
10. **Audio element fires `'canplay'` event**
11. **Orchestrator reconciles** → `loading → playing` transition
12. **Orchestrator updates XMB Browser** → `isPlaying=true`
13. **Play animation starts** (progress ring fades in) - 300ms
14. **Playback continues seamlessly**

**Key Points:**
- Three sequential animations: pause (300ms) → snap (500ms) → play (300ms)
- Total transition time: ~1100ms
- Using `preserveIntent='play'` sets intent to play during load
- Snap animation is NOT cancelled when loading starts (auto-advance detection)
- Play animation is delayed until `loading → playing` transition

**User Interruption:**
- User can click play/pause during auto-advance
- Any user action cancels the pending auto-advance timeout
- Prevents unwanted navigation after user has taken control
- If snap animation is already running, it completes (navigation is locked)

## Reconciliation

The state manager's reconciliation logic is the heart of the system:

```
reconcile():
  if systemState === 'ready':
    if userIntent === 'play':
      audio.play()
    else if userIntent === 'pause':
      audio.pause()
  
  // If systemState === 'loading', intent is saved and will be
  // fulfilled when 'canplay' event fires
  
  update XMB browser props (isPlaying, isLoading, playbackProgress)
```

This ensures:
- User intent is always fulfilled when system becomes ready
- No race conditions between user actions and async operations
- State changes are atomic and predictable

## Intent Preservation Rules

### When Intent is Cleared
- Manual episode change (user navigates to different episode)
- Explicit user action (play → pause or pause → play)

### When Intent is Preserved
- Auto-advance (episode ends, next episode loads with `preserveIntent='play'`)
- Episode loading in progress (user presses play during load)
- Audio loading in progress (metadata being fetched)

### Special Case: Auto-Advance
Auto-advance uses `preserveIntent='play'` which explicitly sets the intent to 'play' during the load. This is different from `preserveIntent=true` which preserves the existing intent (which would be null after episode ends).

### Why This Matters

Without intent preservation:
```
1. User navigates to episode → loadEpisode() starts
2. loadEpisode() clears intent
3. User presses play → intent set to 'play'
4. loadEpisode() continues... and clears intent again! ❌
5. Audio ready → no intent to fulfill → stays paused ❌
```

With intent preservation:
```
1. User navigates to episode → loadEpisode() starts
2. loadEpisode() clears intent (manual change)
3. User presses play → intent set to 'play'
4. loadEpisode() continues... intent NOT cleared ✓
5. Audio ready → intent fulfilled → starts playing ✓
```

## Navigation Locking

Navigation is locked when:
- `userIntent === 'play'` (user wants to play)
- `systemState === 'loading'` (episode is loading)

This prevents:
- Accidental episode changes during playback
- Episode changes during loading (which would cancel the load)

The XMB Browser checks `isPlaying || isLoading` to determine if navigation should be locked.

## Loading States

### Three Visual States

1. **Paused** - `!isPlaying && !isLoading`
   - Play button visible
   - Navigation unlocked
   - No progress ring

2. **Loading** - `isLoading` (intent='play', system='loading')
   - Pause button visible
   - Navigation locked
   - Progress ring with loading animation
   - No playhead (position unknown)

3. **Playing** - `isPlaying` (intent='play', system='ready')
   - Pause button visible
   - Navigation locked
   - Progress ring with playhead
   - Scrubber interactive

### Loading Trigger

`isLoading` only returns true when:
- `systemState === 'loading'` AND
- `userIntent === 'play'`

This means:
- Background episode loading (no play intent) doesn't show loading state
- User must explicitly request play to see loading UI
- Provides immediate feedback that play was registered

### Superseded Loads

Every `loadEpisode()` call takes a new load token. After each asynchronous step
(closing the previous session, starting the new session, the deferred audio setup)
the load checks whether it is still the latest one. A superseded load:
- Returns `false` without touching state or the audio element, because the newer load owns both
- Closes any playback session it opened in the meantime, so no session leaks on the server

This keeps fast episode switching (A → B → C) from ending up playing B while C is shown.

### Previous Episode During a Load

The audio element is reused, so it holds the previous episode until the new playback URL is known.
- `loadEpisode()` pauses the previous episode immediately. The user intent is not affected.
- `canplay` and `error` events that arrive before the new URL is set belong to the previous episode and are ignored.
  Otherwise the load would count as finished too early and the new episode would never start.
- Seeks are ignored unless the system is ready.

### OS Media Notification

The Media Session playback state is `'playing'` when `isPlaying` or `isLoading` is true, and `'paused'` otherwise.
The notification therefore offers pause while the next episode loads, matching the in-app button.

### Pauses and Refusals Not Requested by the User

The orchestrator keeps the UI truthful when audio stops for reasons other than a user request:
- **Unrequested pause** (headphones disconnected, phone call, another app took audio focus):
  when the audio element fires `pause` while the system is ready and the intent is `'play'`,
  the intent becomes `'pause'`. Navigation unlocks and the play button returns.
  The pause at the natural end of an episode is excluded; `ended` handles that.
- **Refused `audio.play()`** (e.g. autoplay policy for a play call made after an asynchronous load):
  the rejection is caught and the intent becomes `'pause'`. An `AbortError`
  (play interrupted by a pause or a new load) is ignored.

## Error Handling

If episode loading fails:
1. State Manager sets `systemState = 'error'`
2. State Manager emits `'state-change'` with error state
3. UI can display error message
4. User intent is preserved (can retry)

If the catalog cannot be loaded at all, `AudiobookPlayer` keeps showing the loading ring and retries. Only
if the server rejects the request does it show the error message in place of the XMB (see
[Application Architecture](./application-architecture.md#repository-errors)). An empty catalog shows
"No shows found." and is not retried.

## Benefits

### Eliminates Race Conditions
User intent is preserved across all async boundaries. No more "play then immediately pause" bugs.

### Predictable State
All state derived from two simple values. Easy to reason about, debug, and test.

### Single Source of Truth
Components just display state, don't manage it. No synchronization needed.

### Maintainable
Clear separation of concerns. State logic isolated in one place.

### Testable
State machine can be unit tested independently of UI components.

## Implementation Notes

### Event Flow
- State flows DOWN via props (unidirectional)
- Events flow UP via custom events
- No circular dependencies
- Clear data flow

### Performance
- State changes emit single event
- Components update only when state changes
- No polling or timers needed
- Efficient reconciliation

### Debugging
- All state transitions logged
- Single place to add breakpoints
- State history could be added for time-travel debugging
- Clear event trail
