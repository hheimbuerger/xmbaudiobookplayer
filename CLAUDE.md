# XMB Audiobook Player — Claude Guide

## What this project is

A PS3 XrossMediaBar-inspired audiobook/podcast player built with Lit web components and TypeScript. The XMB grid lets users navigate shows horizontally and episodes vertically, with inline playback and progress sync to Audiobookshelf.

## Project instructions live in `.kiro/`

This project uses Kiro conventions for LLM guidance:

- **`.kiro/steering/`** — cross-cutting rules, always read these:
  - [specs-guidance.md](.kiro/steering/specs-guidance.md) — when to read which spec, and your responsibility to keep specs in sync with code
  - [lit-svg-conditional-rendering.md](.kiro/steering/lit-svg-conditional-rendering.md) — **gotcha:** conditionally rendering SVG via Lit's `html` tag silently breaks due to namespace issues; always render at full presence, toggle visibility with CSS
  - [svg-scale-rasterization.md](.kiro/steering/svg-scale-rasterization.md) — **gotcha:** SVGs scaled from 0 rasterize at low res; always render at scale 1, animate opacity only
  - [xmb-reference-frame-snap.md](.kiro/steering/xmb-reference-frame-snap.md) — **gotcha:** when snapping after a drag, calculate the delta *before* updating `currentShowIndex`, or animations play in reverse
  - [todo-file-exclusion.md](.kiro/steering/todo-file-exclusion.md) — `todo.md` is user-only, do not read or modify it

- **`.kiro/specs/`** — in-progress feature specs (requirements, design, tasks)

## Binding specs live in `specs/`

These are contracts, not docs — implement what they say, or update them to reflect a better approach. Never leave specs and code out of sync.

Read selectively based on your task:

| Task area | Read |
|---|---|
| UI, interactions, visual design | [xmb-ux.md](specs/xmb-ux.md) |
| Overall app structure, MVC, data flow | [application-architecture.md](specs/application-architecture.md) |
| XMB module internals, component structure | [xmb-architecture.md](specs/xmb-architecture.md) |
| State machine, playback coordination, intent preservation | [xmb-orchestration.md](specs/xmb-orchestration.md) |
| Drag / coast / snap / settle navigation system | [xmb-drag-momentum.md](specs/xmb-drag-momentum.md) |
| Layout constants, animation timing, CSS config | [xmb-configuration.md](specs/xmb-configuration.md) |
| Audiobookshelf progress sync | [audiobookshelf-progress-sync.md](specs/audiobookshelf-progress-sync.md) |
| Render loop | [xmb-render-loop.md](specs/xmb-render-loop.md) |

Start with [application-architecture.md](specs/application-architecture.md) when working in unfamiliar areas or making cross-cutting changes.

## Local tooling

- Python is available on this machine (Windows), but only through the `py` launcher: run `py script.py`. `python` is not on the PATH.
