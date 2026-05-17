Let me check out your current setup to give you contextual recommendations.

Nice! Looking at your XMB interface, here are my typography recommendations:

## Font Choice

For this kind of media interface, I'd go with **Inter** or **Geist Sans**:

**Inter** - Clean, modern, excellent at small sizes
- Great for UI labels and metadata
- Slightly wider, very readable
- Variable font available (100-900 weight range)
- Free from Google Fonts

**Geist Sans** - Vercel's font, similar vibe to Inter but slightly more refined
- Slightly tighter spacing
- More contemporary feel
- Also has variable font support

**Alternative: System fonts** - You're already using `system-ui, -apple-system` which is honestly perfect for this. San Francisco (Mac) and Segoe UI (Windows) are both excellent. Zero download, instant rendering.

## Typography Setup Recommendations

### Current Episode (Center, Playing State)

```css
/* Show title above - subtle, secondary */
.playback-show-title {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: rgba(96, 165, 250, 0.8); /* Slightly dimmed blue */
  text-transform: uppercase; /* Optional: makes it feel more like metadata */
}

/* Episode title below - prominent, primary */
.playback-episode-title {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em; /* Slight negative tracking for larger text */
  color: #ffffff;
}
```

### Side Episodes (When Swiping)

```css
/* Episode titles on the sides */
.side-episode-title-label {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: rgba(255, 255, 255, 0.7); /* Dimmer than center */
}

/* Show titles vertical on sides */
.vertical-show-title {
  font-family: 'Inter', system-ui, sans-serif;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.5); /* Even more subtle */
}
```

## Rendering Parameters

Add these to improve text rendering quality:

```css
/* Add to :host or body */
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale;
text-rendering: optimizeLegibility;
```

For labels that animate/transform:

```css
.episode-label {
  /* Your existing styles... */
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: geometricPrecision; /* Better for animated text */
}
```

## Layout Hierarchy Suggestions

**Current episode (playing):**
- Show title: Small, uppercase, dimmed blue - feels like metadata
- Episode title: Large, bold, white - the hero

**Side episodes:**
- Episode titles: Medium weight, slightly dimmed - readable but secondary
- Show titles: Small, uppercase, very subtle - context only

**Size progression:**
- Badge numbers: 9px (current)
- Show metadata: 12-13px
- Side episode titles: 14px
- Center episode title: 18px

## Quick Implementation

If you want to try Inter:

1. Download from Google Fonts or use CDN:
```html
<!-- In index.html <head> -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
```

2. Update your CSS font stacks:
```css
font-family: 'Inter', system-ui, -apple-system, sans-serif;
```

Or for variable font (better):
```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap" rel="stylesheet">
```

## My Honest Take

Your current system font stack is actually really good for this. The main improvements I'd make:

1. **Differentiate hierarchy more** - Make the playing episode title bigger (18-20px) and the show title smaller/uppercase
2. **Adjust letter-spacing** - Tighter for large text (-0.01em), wider for small/uppercase (0.05em)
3. **Use weight variation** - 500 for metadata, 600 for side titles, 700 for center title
4. **Color contrast** - More aggressive dimming on non-active elements

The system fonts (San Francisco, Segoe UI) are honestly perfect for this kind of interface. If you want something custom, Inter is the safest bet - it's basically "system font but consistent across platforms."

Want me to update your config and CSS with these recommendations?