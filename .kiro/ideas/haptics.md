Great question! Haptic feedback on mobile browsers has come a long way. Here's what you can work with:

## Current Browser Support

The **Vibration API** is well-supported on modern mobile browsers:
- **Android Chrome/Firefox**: Full support
- **iOS Safari**: Supported since iOS 13 (but limited to simple patterns)
- **API**: `navigator.vibrate(pattern)`

## What You Can Do

The API accepts either a single duration or a pattern:

```typescript
// Simple vibration (200ms)
navigator.vibrate(200);

// Pattern: [vibrate, pause, vibrate, pause, ...]
navigator.vibrate([50, 100, 50]);

// Stop vibration
navigator.vibrate(0);
```

## Haptic Effects for Your XMB

Here are some suggested patterns that would work well:

### 1. Episode Change (Subtle Tick)
```typescript
// Light, crisp feedback when scrolling between episodes
navigator.vibrate(10);  // Very brief, like a mechanical click
```

### 2. Snap to Episode (Confirmation)
```typescript
// Slightly stronger when snapping into place
navigator.vibrate(20);  // Short but noticeable
```

### 3. Play/Pause Toggle
```typescript
// Play: Single medium pulse
navigator.vibrate(30);

// Pause: Double tap pattern
navigator.vibrate([25, 50, 25]);  // Two quick pulses
```

### 4. Additional Ideas

**Enter/Exit XMB Mode:**
```typescript
// Entering: Rising pattern
navigator.vibrate([10, 30, 20, 30, 30]);

// Exiting: Falling pattern
navigator.vibrate([30, 30, 20, 30, 10]);
```

**Error/Boundary Hit:**
```typescript
// Three quick pulses when hitting start/end of list
navigator.vibrate([15, 50, 15, 50, 15]);
```

## Implementation Tips

1. **Feature Detection:**
```typescript
const supportsVibration = 'vibrate' in navigator;
```

2. **User Preference:**
```typescript
// Add to your config
interface XMBConfig {
  hapticsEnabled: boolean;
  hapticsIntensity: 'light' | 'medium' | 'strong';
}
```

3. **Intensity Multipliers:**
```typescript
const intensityMap = {
  light: 0.5,
  medium: 1.0,
  strong: 1.5
};

function vibrate(duration: number) {
  if (!config.hapticsEnabled) return;
  const adjusted = duration * intensityMap[config.hapticsIntensity];
  navigator.vibrate(adjusted);
}
```

## Limitations

- **iOS**: More restrictive, patterns may be simplified
- **Battery**: Excessive vibration drains battery
- **User Control**: Some users disable vibration system-wide
- **No Intensity Control**: Can only control duration, not strength
- **Requires User Gesture**: Must be triggered by user interaction (not automatic)

## Best Practices

- **Keep it subtle**: 10-30ms for most interactions
- **Don't overuse**: Only on meaningful interactions
- **Make it optional**: Always provide a toggle
- **Test on devices**: Feels different on different phones
- **Respect system settings**: Check if vibration is enabled

The key is subtlety - think of it like sound design. The best haptics are the ones you barely notice consciously but that make the interface feel more responsive and "real."