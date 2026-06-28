---
name: Per-subject chat store
description: How BrainBuddy isolates one Cookie chat per subject tab, and the deletion-during-stream guard
---

# Per-subject chat isolation

Each subject tab in the left sidebar has its OWN Cookie chat — separate message history, uploaded files, and OpenAI thread (`previousResponseId`). State lives in a single module-level store in `use-chat.ts` keyed by `subjectId` (maps for `chats`, `generating`, `uploading`), exposed via `useSyncExternalStore`, persisted to localStorage `brainbuddy-chats`. Subjects themselves live in `use-subjects.ts` (key `brainbuddy-subjects`), same module-store pattern.

**Why a keyed module store, not per-component useState:** switching tabs must preserve each subject's in-progress conversation and streaming state, and a subject can keep streaming while you view another tab. Component-local state would reset on tab switch / unmount. (Same reasoning as the calendar shared store.)

**Streaming persistence:** delta updates mutate the store WITHOUT writing localStorage (`{ persist: false }`); only the `done`/error/non-stream mutations persist. Avoids a localStorage write per token.

**Deletion-during-stream guard (subtle):** deleting a subject while its request is in flight could let late async callbacks recreate an orphan chat entry in storage. `clearChat(id)` adds the id to a `removed` tombstone Set and aborts the in-flight `AbortController`; `updateChat`/`setGenerating`/`setUploading` early-return if `removed.has(id)`; the fetch catch stays silent when `signal.aborted`. Subject ids are uuids so a tombstoned id never returns.
**How to apply:** any new per-subject chat surface must go through these store helpers; never reintroduce per-component chat state, and keep the `removed`-tombstone guard when adding new store mutations.
