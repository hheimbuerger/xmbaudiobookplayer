# XMB Architecture

## Overview

The XMB (Cross Media Bar) browser is a modular component system for navigating and playing audiobook episodes. The architecture separates concerns into distinct modules with clear responsibilities and interfaces.

This document describes the technical implementation, code structure, and architectural patterns of the XMB module (`src/xmb/`). For user-facing design and interaction behaviors, see [XMB UX](./xmb-ux.md). For detailed state machine logic and playback coordination, see [XMB Orchestration](./xmb-orchestration.md). For configuration system details, see [XMB Configuration](./xmb-configuration.md).

## XMB Module Structure

The XMB module is located in `src/xmb/` and consists of:

```
src/xmb/
├── xmb-browser.ts             # Main XMB browser component
├── xmb-browser.css            # Component styles (imported as string)
├── xmb-template.ts            # Pure-function render template
├── xmb-config.ts              # Centralized configuration constants
├── episode-visuals.ts         # Per-episode visual update pass (stateless)
├── playback-transitions.ts    # Display-state transition side-effects (stateless)
├── create-controllers.ts      # Factory that constructs the controller bag
├── playback-orchestrator.ts   # Playback state coordination
├── media-session-manager.ts   # Media Session API integration
├── components/
│   └── debug-overlay.ts       # Performance debug overlay
└── controllers/
    ├── animation-controller.ts           # Animation state management
    ├── navigation-controller.ts          # Drag, momentum, snap, and physics
    ├── circular-progress-controller.ts   # Circular progress seek-drag state
    ├── play-pause-button-controller.ts   # Play/pause button DOM
    ├── playback-ui-controller.ts         # Progress ring, playhead, playback titles DOM
    ├── input-controller.ts               # DOM event handling
    ├── layout-calculator.ts              # Pure layout functions
    ├── render-loop-controller.ts         # Adaptive render loop (60fps/15fps/idle)
    └── image-preloader-controller.ts     # Image preloading and decoding
```

## Module Responsibilities

For the role of the XMB module within the overall MVC architecture (View) and how it relates to the Playback Orchestrator (Controller) and Media Repository (Model), see [application-architecture.md](./application-architecture.md). This document focuses on what lives inside `src/xmb/`.

### xmb-browser.ts

Main XMB browser component. Coordinates the controllers, delegates rendering to `xmb-template.ts`, and applies visual state via direct DOM manipulation. Receives playback state via properties (set directly by the orchestrator) and emits user-action events (`episode-change`, `play-request`, `pause-request`, `seek`). Owns no playback or audio state of its own; owns no physics or layout math — those live in controllers.

### xmb-template.ts

Pure function that returns the Lit template for the XMB browser's static DOM structure. Takes the shows array, a small handler bag, and an optional debug-stats payload. Emits initial/default values only; all dynamic state (positions, transforms, opacities, progress ring, title text) is applied at runtime by the browser via direct DOM manipulation.

### episode-visuals.ts

Stateless per-frame pass that applies position, scale, and opacity to each episode element and positions the per-episode and per-show label elements. Takes the shows array, current navigation indices/offsets, animation progresses, layout config, and the cached DOM refs; returns the number of on-screen episodes (for the debug overlay). Episodes that are off-screen or fully transparent, and labels that are not shown, get `display: none`. Pulls layout math from `layout-calculator.ts` and does the DOM writes itself.

### playback-transitions.ts

Stateless handler for `isPlaying` / `isLoading` flag changes. Given the old and new flag pair plus the animation, navigation, and render-loop controllers, decides which side-effects to fire: start play animation, start pause animation, pin the button to full scale on loading→playing, reset navigation state when leaving paused (skipped for auto-advance, detected via an active snap), and ensure the render loop runs at high frequency for the resulting animation. Emits trace logs when enabled. The browser still owns the immediately-following visual update calls.

### create-controllers.ts

Factory that builds the browser's controller bag from `XMB_CONFIG` / `XMB_COMPUTED` and the host-provided input/render-loop callbacks. Pulls the construction boilerplate out of the browser's constructor so wiring concerns (which config field feeds which controller) live in one place. Does not touch the DOM; the host attaches the DOM-owning controllers later in its `firstUpdated` / `updated` cycle.

### playback-orchestrator.ts

Playback state coordination. Owns the audio element, the playback state machine, and intent preservation across async operations. Its detailed behavior, state machine, and reconciliation rules live in [xmb-orchestration.md](./xmb-orchestration.md).

### controllers/animation-controller.ts

Owns all animation state: play/pause animations (radial push/collapse), fade animations for vertical/horizontal drag modes, button show/hide. Tracks animation progress and reports whether a visual update is needed on each tick. Pure state, no DOM.

### controllers/navigation-controller.ts

Owns all navigation state and physics: drag, direction locking, momentum (cubic ease-out with velocity-scaled duration), snap, and friction-based snap-target calculation. Given current indices and bounds, computes where a drag should land (with clamping) and the offsets to animate from in the post-navigation reference frame. Manages vertical/horizontal drag mode activation. Pure state, no DOM.

### controllers/circular-progress-controller.ts

Owns the circular-progress drag state for seeking. Handles angle updates with boundary jump prevention and converts angles to progress values (0–1). Pure state, no DOM — the corresponding DOM updates live in `playback-ui-controller.ts`.

### controllers/play-pause-button-controller.ts

Owns the play/pause overlay element and its two icon children. Caches the DOM references on attach, reparents the single button instance to whichever episode is the current centre (so it inherits that episode's transform during drag), and applies scale/opacity/pointer-events plus play/pause icon visibility based on a small state bag. All other concerns (when to play vs. pause, what the animated scale is) live elsewhere.

### controllers/playback-ui-controller.ts

Owns the circular progress ring, the playhead and its hitbox, and the two playback titles. Caches those DOM references and exposes three operations: fade-opacity overlay (applied every visual frame), title text (set on episode change), and a state-driven update for ring offset, playhead position, ring visibility, and loading class. A separate `setProgressOnly` path is used during seek drag, where the visible playhead is driven by the drag angle rather than playback progress.

### controllers/input-controller.ts

Owns all DOM event listeners (mouse + touch). Coordinates between drag, tap, and circular-progress interactions; uses event composition paths to detect UI element clicks through the shadow DOM; suppresses synthetic mouse events after touch; distinguishes quick taps from drags. Delegates outcomes to callbacks — knows nothing about navigation or playback.

### controllers/layout-calculator.ts

Pure functions for layout: episode position/scale, opacity based on distance and mode, label positioning and visibility. Takes a `LayoutContext` parameter object; no state, no side effects.

### controllers/render-loop-controller.ts

Owns the adaptive render loop: high-frequency mode (60fps) for drag/momentum/snap/UI animations, low-frequency mode (15fps) for playback progress, and idle when nothing is happening. Selects modes from application state and tracks performance metrics. See [xmb-render-loop.md](./xmb-render-loop.md).

### controllers/image-preloader-controller.ts

Preloads and decodes show/episode icons using `Image.decode()` for async GPU preparation, so show switches do not stutter on first display.

## External Interfaces

The XMB module's external wiring (how it connects to the Playback Orchestrator, audio element, and Media Repository) is described in [application-architecture.md](./application-architecture.md). This section lists only the XMB module's own surface.

### Properties (set on `xmb-browser` by the orchestrator)

- `shows` — catalog data
- `config` — player configuration
- `isPlaying`, `isLoading`, `playbackProgress` — playback state for display

These three playback properties are set directly via property assignment (not Lit template bindings), which avoids parent re-renders during playback.

### Events (emitted by `xmb-browser`)

- `episode-change` — user navigated to a different episode (carries the show/episode)
- `play-request` — user clicked play
- `pause-request` — user clicked pause
- `seek` — user dragged the progress scrubber (carries a 0–1 progress value)

The orchestrator subscribes to these events and reconciles them against its state machine. For the orchestrator's own event surface, see [xmb-orchestration.md](./xmb-orchestration.md).

## Edge Case Handling

### User Actions During Animation

**New drag during animation:**
- Cancels current momentum/snap animation
- Starts new drag immediately
- Handled in `_onDragStart()` by calling `stopMomentum()` and `stopSnap()`

**Play button during animation:**
- Works normally - orchestrator handles play intent
- Episode is already loading (early loading)
- Animation continues while playback starts
- No special handling needed

**Multiple rapid swipes:**
- Each swipe cancels previous animation
- New target calculated and applied
- Only the final swipe's target is loaded
- Episode-change events may fire multiple times (orchestrator handles this)

**Navigation during loading:**
- New episode-change event cancels previous load
- Orchestrator preserves user intent
- Loading state managed by orchestrator, not XMB

### Intent Preservation

The XMB browser emits events and lets the orchestrator handle intent:
- XMB: "User wants episode X" (emits `episode-change`)
- Orchestrator: Manages loading, preserves play intent, handles errors
- XMB: Continues visual animation regardless of loading state

This separation ensures smooth UX even when loading is slow or fails.

## State Management Patterns

### Unidirectional Data Flow

The XMB browser is a pure display component:
- State flows down via props (`isPlaying`, `isLoading`, `playbackProgress`)
- Events flow up via custom events (`play-request`, `pause-request`, `seek`)
- No internal state tracking of playback
- No state computation from props

### Intent Preservation

The orchestrator preserves user intent across async operations:
- User clicks play → intent set to 'play', system enters 'loading'
- Episode loads from server → system transitions to 'ready'
- Orchestrator reconciles: intent is 'play' and system is 'ready' → audio plays
- If user clicks pause during load → intent changes to 'pause'
- When system becomes ready → audio does not play (intent was changed)

See [XMB Orchestration](./xmb-orchestration.md) for detailed intent preservation rules and edge cases.

### Controller State Isolation

Each controller owns its state and provides methods to query it:
- AnimationController: animation progress values
- NavigationController: drag offsets, momentum state, tap detection
- LayoutCalculator: stateless pure functions

The XMB browser queries controllers during `render()` and `updateVisuals()` but never modifies their state directly.

## Performance Considerations

### Rendering Optimization

**Direct Style Manipulation:**
- Episode positions updated via direct style manipulation in `updateVisuals()`
- Bypasses Lit template system for high-frequency updates
- `render()` defines DOM structure, `updateVisuals()` modifies appearance
- Template only updates for structural changes (labels, buttons)
- **Critical:** `currentShowIndex` is NOT `@state()` - prevents Lit re-renders on show switch
- Show switching only updates transforms/opacity, no DOM recreation

**Element Caching:**
- `_cacheElements()` queries DOM once and stores references
- Only re-caches when show structure changes (episodes added/removed)
- Switching shows doesn't trigger re-cache (DOM structure unchanged)
- Eliminates expensive `querySelectorAll()` on every navigation

**Image Preloading:**
- All show icons preloaded and decoded on app startup
- Uses `Image.decode()` API for async GPU preparation
- Eliminates decode stutter when switching to new shows
- Runs in background without blocking UI

**GPU Acceleration:**
- Each visible `.episode-item` is exactly one layer (`will-change: transform, opacity`), so moving, scaling and fading it does not repaint
- Its image must not get a layer of its own (no `translateZ(0)` or `backface-visibility`); extra layers cost frames on slow devices
- Only visible elements may have layers: fully transparent episodes and unused labels are `display: none`, not just `opacity: 0`
- Labels have no `will-change` and are positioned with `transform` only; changing `left`/`top` would force a layout per frame
- High-quality image rendering hints

### Animation Performance

**Adaptive Render Loop:**
- Three modes: high-freq (60fps), low-freq (15fps), idle (0fps)
- Automatically switches based on application state
- High-freq for drag, momentum, snap, UI animations
- Low-freq for playback progress updates
- Idle when nothing is happening
- See [XMB Render Loop](./xmb-render-loop.md) for details

**Direct DOM Manipulation:**
- Playback state uses manual getters/setters (not Lit `@property`)
- Visual updates via direct style manipulation, not Lit re-renders
- DOM references cached once per structural render: the browser caches episode and label elements, while the button and playback-UI controllers cache their own
- Zero Lit re-renders during steady-state playback

**RequestAnimationFrame Loop:**
- Single RAF loop for all animations
- Controllers return boolean indicating if visual update needed
- `updateVisuals()` called only when necessary to apply new positions/styles

**Momentum Calculation:**
- Drag history limited to last 5 points
- Velocity calculated from recent movement
- Friction applied each frame for natural deceleration

## Configuration

All XMB configuration is centralized in `src/xmb/xmb-config.ts` - a single source of truth for layout, animation, and interaction constants. The configuration system provides:

- `XMB_CONFIG` - Base configuration object with all tunable constants
- `XMB_COMPUTED` - Derived values calculated from base config
- `generateCSSVariables()` - Injects config into CSS custom properties
- CSS integration via custom properties (e.g., `var(--xmb-icon-size)`)

**Key benefits:**
- Single source of truth for all constants
- Type-safe configuration
- CSS and TypeScript share the same values
- Easy to tweak and experiment
- No magic numbers scattered throughout code

For detailed configuration documentation, including all available constants, usage patterns, and maintenance guidelines, see [XMB Configuration](./xmb-configuration.md).

## Technical Implementation Details

### Immutable Navigation Calculations

Navigation target calculation is a pure function (`NavigationController.calculateSnapTarget`) that does not mutate state. The browser then applies the target — the single mutation point that updates `currentShowIndex` / `currentEpisodeId` and emits `episode-change` — and finally starts the snap or momentum animation. Keeping these three phases separate prevents mid-calculation reference frame changes, eliminates double-delta bugs, and gives a single source of truth for index updates.

**Early Loading:** Because target calculation is decoupled from animation start, `episode-change` is emitted immediately on drag end. Episode loading runs in parallel with the visual transition, reducing perceived loading time.

### Reference Frame Management in Snap Animations

**CRITICAL:** When snapping to a new show/episode after updating `currentShowIndex` or `currentEpisodeIndex`, the snap offset must be adjusted by the delta to compensate for the reference frame change. Otherwise animations play in reverse. The post-navigation reference frame is the contract that `calculateSnapTarget` returns its `adjustedOffsetX` / `adjustedOffsetY` in. See `.kiro/steering/xmb-reference-frame-snap.md` for the full explanation.

### Shadow DOM Event Handling

The XMB browser uses shadow DOM, which affects event handling:

**composedPath() for Click Detection:**
- `e.target` returns the host element, not shadow children
- `e.composedPath()` is used to find the actually clicked element
- Critical for distinguishing play button clicks from general clicks

**Document-Level Listeners:**
- `mousemove` and `touchmove` are bound on `document` for smooth dragging
- Allows drag to continue when the pointer leaves the component
- Properly cleaned up in `disconnectedCallback()`

### Touch and Mouse Parity

Full parity between touch and mouse interactions:

**Synthetic Event Prevention:**
- Touch events are followed by synthetic mouse events
- `lastTouchTime` tracks recent touches
- Mouse events are ignored within 500ms of a touch

**Event Mapping:**
- Mouse: mousedown → mousemove → mouseup → click
- Touch: touchstart → touchmove → touchend → click (a `touchcancel` ends the drag like a release but never counts as a tap)
- Both paths share the same drag state and logic

### SVG Namespace Handling

SVG elements must be in the SVG namespace to render. Conditionally rendering SVG via Lit's `html` template creates elements in the HTML namespace — they appear in the DOM but do not render. The XMB browser always renders SVG elements and controls visibility via CSS (`display`, `visibility`, `opacity`). See `.kiro/steering/lit-svg-conditional-rendering.md` for details.

## Testing Strategy

### Unit Testing

**Controllers:**
- AnimationController: Test animation progress calculations
- NavigationController: Test drag state, momentum, tap detection
- LayoutCalculator: Test pure layout functions

**Orchestrator:**
- Test state machine transitions
- Test intent preservation
- Test event emission

### Integration Testing

**Component Interactions:**
- Test XMB browser event emission
- Test orchestrator coordination
- Test audio player integration

### Manual Testing

**User Interactions:**
- Drag and swipe gestures
- Play/pause button clicks
- Circular progress seeking
- Auto-advance behavior
