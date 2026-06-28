import { useCallback, useSyncExternalStore } from "react";
import { useToast } from "@/hooks/use-toast";
import confetti from "canvas-confetti";

export type Citation = { filename: string };

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  citations?: Citation[];
};

export type UploadedFile = {
  vectorStoreId: string;
  filename: string;
};

type ChatState = {
  messages: Message[];
  files: UploadedFile[];
  previousResponseId: string | null;
};

type Store = {
  chats: Record<string, ChatState>;
  generating: Record<string, boolean>;
  uploading: Record<string, boolean>;
};

const STORAGE_KEY = "brainbuddy-chats";
const EMPTY_CHAT: ChatState = { messages: [], files: [], previousResponseId: null };

function loadChats(): Record<string, ChatState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, ChatState> = {};
    for (const [id, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue;
      const v = val as Record<string, unknown>;
      const messages: Message[] = Array.isArray(v.messages)
        ? (v.messages as unknown[])
            .filter(
              (m): m is Message =>
                !!m &&
                typeof (m as Message).id === "string" &&
                ((m as Message).role === "user" ||
                  (m as Message).role === "assistant") &&
                typeof (m as Message).content === "string"
            )
            .map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              citations: Array.isArray(m.citations) ? m.citations : undefined,
            }))
        : [];
      const files: UploadedFile[] = Array.isArray(v.files)
        ? (v.files as unknown[])
            .filter(
              (f): f is UploadedFile =>
                !!f &&
                typeof (f as UploadedFile).vectorStoreId === "string" &&
                typeof (f as UploadedFile).filename === "string"
            )
            .map((f) => ({
              vectorStoreId: f.vectorStoreId,
              filename: f.filename,
            }))
        : [];
      const previousResponseId =
        typeof v.previousResponseId === "string" ? v.previousResponseId : null;
      out[id] = { messages, files, previousResponseId };
    }
    return out;
  } catch {
    return {};
  }
}

let store: Store = {
  chats: typeof window !== "undefined" ? loadChats() : {},
  generating: {},
  uploading: {},
};
const listeners = new Set<() => void>();
// In-flight request controllers keyed by subject id, so a deleted subject can
// abort its stream. `removed` tombstones deleted ids so late async callbacks
// can't resurrect an orphan chat entry in storage.
const controllers = new Map<string, AbortController>();
const removed = new Set<string>();

function emit() {
  for (const listener of listeners) listener();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store.chats));
  } catch {
    // ignore quota / serialization errors
  }
}

function updateChat(
  id: string,
  updater: (chat: ChatState) => ChatState,
  opts: { persist?: boolean } = {}
) {
  if (removed.has(id)) return;
  const current = store.chats[id] ?? EMPTY_CHAT;
  store = { ...store, chats: { ...store.chats, [id]: updater(current) } };
  if (opts.persist !== false) persist();
  emit();
}

function setGenerating(id: string, val: boolean) {
  if (removed.has(id)) return;
  store = { ...store, generating: { ...store.generating, [id]: val } };
  emit();
}

function setUploading(id: string, val: boolean) {
  if (removed.has(id)) return;
  store = { ...store, uploading: { ...store.uploading, [id]: val } };
  emit();
}

export function clearChat(id: string) {
  removed.add(id);
  controllers.get(id)?.abort();
  controllers.delete(id);
  const nextChats = { ...store.chats };
  delete nextChats[id];
  const nextGenerating = { ...store.generating };
  delete nextGenerating[id];
  const nextUploading = { ...store.uploading };
  delete nextUploading[id];
  store = {
    chats: nextChats,
    generating: nextGenerating,
    uploading: nextUploading,
  };
  persist();
  emit();
}

export function useChat(subjectId: string | null, subjectName?: string) {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => store,
    () => store
  );
  const { toast } = useToast();

  const chat = (subjectId && snap.chats[subjectId]) || EMPTY_CHAT;
  const isGenerating = subjectId ? !!snap.generating[subjectId] : false;
  const isUploading = subjectId ? !!snap.uploading[subjectId] : false;

  const uploadFiles = useCallback(
    async (fileList: File[]) => {
      if (!subjectId || fileList.length === 0) return;
      setUploading(subjectId, true);
      try {
        const results = await Promise.allSettled(
          fileList.map(async (file) => {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/upload", {
              method: "POST",
              body: formData,
            });
            if (!res.ok) throw new Error(file.name);
            return (await res.json()) as UploadedFile;
          })
        );

        const succeeded: UploadedFile[] = [];
        const failed: string[] = [];
        results.forEach((result, i) => {
          if (result.status === "fulfilled") succeeded.push(result.value);
          else failed.push(fileList[i].name);
        });

        if (succeeded.length > 0) {
          updateChat(subjectId, (c) => ({
            ...c,
            files: [...c.files, ...succeeded],
          }));
        }

        if (succeeded.length > 0 && failed.length === 0) {
          toast({
            title: succeeded.length === 1 ? "File uploaded" : "Files uploaded",
            description: `Successfully attached ${succeeded.length} file${
              succeeded.length === 1 ? "" : "s"
            }.`,
          });
        } else if (succeeded.length > 0 && failed.length > 0) {
          toast({
            title: "Some files uploaded",
            description: `Attached ${succeeded.length}, but couldn't process: ${failed.join(
              ", "
            )}.`,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Upload failed",
            description: "There was a problem uploading your files.",
            variant: "destructive",
          });
        }
      } finally {
        setUploading(subjectId, false);
      }
    },
    [subjectId, toast]
  );

  const removeFile = useCallback(
    (index: number) => {
      if (!subjectId) return;
      updateChat(subjectId, (c) => ({
        ...c,
        files: c.files.filter((_, i) => i !== index),
      }));
    },
    [subjectId]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!subjectId || !text.trim()) return;
      const id = subjectId;
      const current = store.chats[id] ?? EMPTY_CHAT;

      const userMsg: Message = {
        id: `user-${Date.now()}`,
        role: "user",
        content: text,
      };
      const assistantMsgId = `assistant-${Date.now()}`;
      updateChat(id, (c) => ({
        ...c,
        messages: [
          ...c.messages,
          userMsg,
          { id: assistantMsgId, role: "assistant", content: "", isStreaming: true },
        ],
      }));
      setGenerating(id, true);

      const controller = new AbortController();
      controllers.set(id, controller);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            previousResponseId: current.previousResponseId,
            vectorStoreIds: current.files.map((f) => f.vectorStoreId),
            subject: subjectName,
          }),
          signal: controller.signal,
        });

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let done = false;
        let assistantContent = "";

        while (!done) {
          const { value, done: doneReading } = await reader.read();
          done = doneReading;
          if (!value) continue;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n\n");
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const dataStr = line.slice(6);
            if (dataStr === "[DONE]") continue;
            try {
              const data = JSON.parse(dataStr);
              if (data.type === "delta") {
                assistantContent += data.text;
                updateChat(
                  id,
                  (c) => ({
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? { ...m, content: assistantContent }
                        : m
                    ),
                  }),
                  { persist: false }
                );
              } else if (data.type === "done") {
                updateChat(id, (c) => ({
                  ...c,
                  previousResponseId: data.responseId,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, isStreaming: false, citations: data.citations }
                      : m
                  ),
                }));
                checkScoreAndConfetti(assistantContent);
              } else if (data.type === "error") {
                toast({
                  title: "Error",
                  description:
                    data.message || "An error occurred during generation.",
                  variant: "destructive",
                });
                updateChat(id, (c) => ({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                  ),
                }));
              }
            } catch (e) {
              console.error("Failed to parse SSE event", e);
            }
          }
        }
      } catch {
        // Aborted (e.g. subject deleted mid-stream) — stay silent.
        if (!controller.signal.aborted && !removed.has(id)) {
          toast({
            title: "Connection error",
            description: "Could not connect to the assistant.",
            variant: "destructive",
          });
          updateChat(id, (c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, isStreaming: false } : m
            ),
          }));
        }
      } finally {
        controllers.delete(id);
        setGenerating(id, false);
      }
    },
    [subjectId, subjectName, toast]
  );

  return {
    messages: chat.messages,
    files: chat.files,
    isGenerating,
    isUploading,
    uploadFiles,
    removeFile,
    sendMessage,
  };
}

// Simple score detection heuristics
function checkScoreAndConfetti(text: string) {
  const matchPercent =
    text.match(/(?:score|got|result).*?(\d{1,3})%/i) || text.match(/(\d{1,3})%/);
  const matchRatio = text.match(
    /(?:score|got|result).*?(\d{1,3})\s*\/\s*(\d{1,3})/i
  );

  let score = 0;

  if (matchRatio) {
    const num = parseInt(matchRatio[1], 10);
    const den = parseInt(matchRatio[2], 10);
    if (den > 0 && den <= 1000) {
      score = (num / den) * 100;
    }
  } else if (matchPercent) {
    score = parseInt(matchPercent[1], 10);
  }

  if (score >= 80) {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#a78bfa", "#34d399", "#fbd38d", "#38bdf8", "#f687b3"],
    });
  }
}
