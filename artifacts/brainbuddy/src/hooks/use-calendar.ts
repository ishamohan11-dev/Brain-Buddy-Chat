import { useCallback, useSyncExternalStore } from "react";

export type EventType = "test" | "assignment" | "study" | "reminder";

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD (local)
  title: string;
  type: EventType;
  note?: string;
}

const STORAGE_KEY = "brainbuddy-calendar-events";

export const EVENT_TYPES: {
  id: EventType;
  label: string;
  dot: string;
  badge: string;
}[] = [
  { id: "test", label: "Test", dot: "bg-rose-400", badge: "bg-rose-100 text-rose-700 border-rose-200" },
  { id: "assignment", label: "Assignment", dot: "bg-amber-400", badge: "bg-amber-100 text-amber-700 border-amber-200" },
  { id: "study", label: "Study session", dot: "bg-emerald-400", badge: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { id: "reminder", label: "Reminder", dot: "bg-sky-400", badge: "bg-sky-100 text-sky-700 border-sky-200" },
];

export function getEventTypeMeta(type: EventType) {
  return EVENT_TYPES.find((t) => t.id === type) ?? EVENT_TYPES[0];
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function loadEvents(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validTypes = new Set(EVENT_TYPES.map((t) => t.id));
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    return parsed.filter(
      (e): e is CalendarEvent =>
        e &&
        typeof e.id === "string" &&
        typeof e.date === "string" &&
        dateRe.test(e.date) &&
        typeof e.title === "string" &&
        typeof e.type === "string" &&
        validTypes.has(e.type as EventType)
    );
  } catch {
    return [];
  }
}

// Module-level store so every useCalendar() instance (the calendar dialog and
// any "Add to calendar" buttons inside chat messages) stays in sync.
let store: CalendarEvent[] = typeof window !== "undefined" ? loadEvents() : [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota / serialization errors
  }
}

function setStore(next: CalendarEvent[]) {
  store = next;
  persist();
  emit();
}

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useCalendar() {
  const events = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => store,
    () => store
  );

  const addEvent = useCallback((event: Omit<CalendarEvent, "id">) => {
    setStore([...store, { ...event, id: makeId() }]);
  }, []);

  const addEvents = useCallback((newEvents: Omit<CalendarEvent, "id">[]) => {
    if (newEvents.length === 0) return;
    setStore([...store, ...newEvents.map((e) => ({ ...e, id: makeId() }))]);
  }, []);

  const removeEvent = useCallback((id: string) => {
    setStore(store.filter((e) => e.id !== id));
  }, []);

  return { events, addEvent, addEvents, removeEvent };
}
