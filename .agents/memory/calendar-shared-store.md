---
name: Calendar shared store
description: Why useCalendar uses a module-level store + useSyncExternalStore instead of per-instance useState
---

# Calendar state must be shared across hook instances

`useCalendar` (BrainBuddy frontend) keeps events in a **module-level store** read via `useSyncExternalStore`, not per-component `useState`.

**Why:** there are multiple independent surfaces that read/write the same calendar at once — the calendar dialog trigger button is *always mounted* in the composer, and study-plan cards inside chat messages each have their own "Add to calendar" button. With per-instance `useState`, each hook initialized from localStorage once and never saw writes from the other surface, so a plan added from a chat message would not appear in the always-mounted calendar dialog until a full page reload.

**How to apply:** any new surface that adds/removes calendar events must go through `useCalendar` (which mutates the shared store and persists to localStorage key `brainbuddy-calendar-events`). Do NOT reintroduce local `useState` for events. If you add another always-mounted consumer of any browser-persisted collection, prefer the same module-store + `useSyncExternalStore` pattern.
