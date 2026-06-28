import { useState, useCallback, useEffect } from "react";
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

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [previousResponseId, setPreviousResponseId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const uploadFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;
    setIsUploading(true);
    try {
      const results = await Promise.allSettled(
        fileList.map(async (file) => {
          const formData = new FormData();
          formData.append("file", file);

          const res = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });

          if (!res.ok) {
            throw new Error(file.name);
          }

          return (await res.json()) as UploadedFile;
        })
      );

      const succeeded: UploadedFile[] = [];
      const failed: string[] = [];
      results.forEach((result, i) => {
        if (result.status === "fulfilled") {
          succeeded.push(result.value);
        } else {
          failed.push(fileList[i].name);
        }
      });

      if (succeeded.length > 0) {
        setFiles((prev) => [...prev, ...succeeded]);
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
      setIsUploading(false);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;

      const userMsg: Message = { id: `user-${Date.now()}`, role: "user", content: text };
      const assistantMsgId = `assistant-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantMsgId, role: "assistant", content: "", isStreaming: true },
      ]);
      setIsGenerating(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            previousResponseId,
            vectorStoreIds: files.map((f) => f.vectorStoreId),
          }),
        });

        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let done = false;
        let assistantContent = "";

        while (!done) {
          const { value, done: doneReading } = await reader.read();
          done = doneReading;
          if (value) {
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n\n");
            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const dataStr = line.slice(6);
                if (dataStr === "[DONE]") continue;
                
                try {
                  const data = JSON.parse(dataStr);
                  if (data.type === "delta") {
                    assistantContent += data.text;
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, content: assistantContent }
                          : m
                      )
                    );
                  } else if (data.type === "done") {
                    setPreviousResponseId(data.responseId);
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, isStreaming: false, citations: data.citations }
                          : m
                      )
                    );
                    
                    // Score detection for confetti
                    checkScoreAndConfetti(assistantContent);
                  } else if (data.type === "error") {
                    toast({
                      title: "Error",
                      description: data.message || "An error occurred during generation.",
                      variant: "destructive",
                    });
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, isStreaming: false }
                          : m
                      )
                    );
                  }
                } catch (e) {
                  console.error("Failed to parse SSE event", e);
                }
              }
            }
          }
        }
      } catch (err) {
        toast({
          title: "Connection error",
          description: "Could not connect to the assistant.",
          variant: "destructive",
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, isStreaming: false } : m
          )
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [previousResponseId, files, toast]
  );

  return {
    messages,
    isUploading,
    files,
    uploadFiles,
    removeFile,
    sendMessage,
    isGenerating,
  };
}

// Simple score detection heuristics
function checkScoreAndConfetti(text: string) {
  const matchPercent = text.match(/(?:score|got|result).*?(\d{1,3})%/i) || text.match(/(\d{1,3})%/);
  const matchRatio = text.match(/(?:score|got|result).*?(\d{1,3})\s*\/\s*(\d{1,3})/i);
  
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
      colors: ['#a78bfa', '#34d399', '#fbd38d', '#38bdf8', '#f687b3']
    });
  }
}
