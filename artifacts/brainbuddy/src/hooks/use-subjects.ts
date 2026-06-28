import { useCallback, useSyncExternalStore } from "react";

export interface Subject {
  id: string;
  name: string;
  colorIndex: number;
}

export const SUBJECT_COLORS: { bg: string; text: string; ring: string }[] = [
  { bg: "bg-violet-100", text: "text-violet-700", ring: "ring-violet-400" },
  { bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-400" },
  { bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-400" },
  { bg: "bg-sky-100", text: "text-sky-700", ring: "ring-sky-400" },
  { bg: "bg-rose-100", text: "text-rose-700", ring: "ring-rose-400" },
  { bg: "bg-teal-100", text: "text-teal-700", ring: "ring-teal-400" },
  { bg: "bg-fuchsia-100", text: "text-fuchsia-700", ring: "ring-fuchsia-400" },
  { bg: "bg-orange-100", text: "text-orange-700", ring: "ring-orange-400" },
];

export function getSubjectColor(colorIndex: number) {
  return SUBJECT_COLORS[colorIndex % SUBJECT_COLORS.length];
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const STORAGE_KEY = "brainbuddy-subjects";

interface SubjectsState {
  subjects: Subject[];
  activeId: string | null;
}

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultState(): SubjectsState {
  const general: Subject = { id: makeId(), name: "General", colorIndex: 0 };
  return { subjects: [general], activeId: general.id };
}

function loadState(): SubjectsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.subjects)) return defaultState();
    const subjects: Subject[] = parsed.subjects
      .filter(
        (s: unknown): s is Subject =>
          !!s &&
          typeof (s as Subject).id === "string" &&
          typeof (s as Subject).name === "string" &&
          typeof (s as Subject).colorIndex === "number"
      )
      .map((s: Subject) => ({
        id: s.id,
        name: s.name,
        colorIndex: s.colorIndex,
      }));
    if (subjects.length === 0) return defaultState();
    const activeId =
      typeof parsed.activeId === "string" &&
      subjects.some((s) => s.id === parsed.activeId)
        ? parsed.activeId
        : subjects[0].id;
    return { subjects, activeId };
  } catch {
    return defaultState();
  }
}

let state: SubjectsState =
  typeof window !== "undefined"
    ? loadState()
    : { subjects: [], activeId: null };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function setState(next: SubjectsState) {
  state = next;
  persist();
  emit();
}

export function useSubjects() {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state
  );

  const addSubject = useCallback((name: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const id = makeId();
    const colorIndex = state.subjects.length % SUBJECT_COLORS.length;
    setState({
      subjects: [...state.subjects, { id, name: trimmed, colorIndex }],
      activeId: id,
    });
    return id;
  }, []);

  const removeSubject = useCallback((id: string) => {
    const subjects = state.subjects.filter((s) => s.id !== id);
    const activeId =
      state.activeId === id ? subjects[0]?.id ?? null : state.activeId;
    setState({ subjects, activeId });
  }, []);

  const setActive = useCallback((id: string) => {
    if (!state.subjects.some((s) => s.id === id)) return;
    setState({ ...state, activeId: id });
  }, []);

  const activeSubject =
    snap.subjects.find((s) => s.id === snap.activeId) ??
    snap.subjects[0] ??
    null;

  return {
    subjects: snap.subjects,
    activeSubject,
    addSubject,
    removeSubject,
    setActive,
  };
}
