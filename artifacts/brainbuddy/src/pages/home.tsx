import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Paperclip, Send, X, Loader2, Sparkles, Paintbrush } from "lucide-react";
import { useChat } from "@/hooks/use-chat";
import { useSubjects } from "@/hooks/use-subjects";
import { useTheme, Theme } from "@/hooks/use-theme";
import { ChatMessage } from "@/components/chat-message";
import { StudyCalendar } from "@/components/study-calendar";
import { SubjectSidebar } from "@/components/subject-sidebar";
import { AddSubjectDialog } from "@/components/add-subject-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import confetti from "canvas-confetti";

export default function Home() {
  const { activeSubject } = useSubjects();
  const { messages, isUploading, files, uploadFiles, removeFile, sendMessage, isGenerating } = useChat(
    activeSubject?.id ?? null,
    activeSubject?.name
  );
  const { theme, setTheme } = useTheme();
  const [input, setInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: config, isLoading: isConfigLoading } = useQuery({
    queryKey: ["config"],
    queryFn: async () => {
      const res = await fetch("/api/config");
      if (!res.ok) throw new Error("Failed to load config");
      return res.json() as Promise<{
        assistantName: string;
        welcomeMessage: string;
        suggestedPrompts: string[];
      }>;
    },
  });

  // Confetti on first load
  useEffect(() => {
    const hasVisited = localStorage.getItem("brainbuddy-visited");
    if (!hasVisited && config) {
      localStorage.setItem("brainbuddy-visited", "true");
      setTimeout(() => {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#a78bfa', '#34d399', '#fbd38d', '#38bdf8', '#f687b3']
        });
      }, 500);
    }
  }, [config]);

  // Auto scroll
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isGenerating]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage(input);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (selected && selected.length > 0) {
      uploadFiles(Array.from(selected));
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const themes: { id: Theme; label: string; color: string }[] = [
    { id: "lavender", label: "Lavender", color: "bg-[#f4f0ff]" },
    { id: "mint", label: "Mint", color: "bg-[#ecfdf5]" },
    { id: "peach", label: "Peach", color: "bg-[#fff6ed]" },
    { id: "sky", label: "Sky", color: "bg-[#f0f9ff]" },
    { id: "rose", label: "Rose", color: "bg-[#fff1f2]" },
  ];

  if (isConfigLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const assistantName = config?.assistantName || "Cookie";
  const welcomeMessage = config?.welcomeMessage || "Hi! Let's study together.";
  const suggestedPrompts = config?.suggestedPrompts || [];

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background">
      <SubjectSidebar />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
      {/* Header */}
      <header className="flex-none px-6 py-4 flex items-center justify-between border-b bg-card/50 backdrop-blur-sm z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden border border-primary/20 shadow-sm">
            <img
              src={`${import.meta.env.BASE_URL}cookie-avatar.png`}
              alt={assistantName}
              className="w-full h-full object-contain p-0.5"
            />
          </div>
          <div>
            <h1 className="font-semibold text-foreground leading-tight">
              {assistantName}
              {activeSubject && (
                <span className="text-muted-foreground font-normal">
                  {" · "}
                  {activeSubject.name}
                </span>
              )}
            </h1>
            <p className="text-xs text-muted-foreground">
              {activeSubject
                ? `${activeSubject.name} study session`
                : "Your study buddy"}
            </p>
          </div>
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-foreground">
              <Paintbrush className="w-5 h-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 rounded-xl">
            {themes.map((t) => (
              <DropdownMenuItem 
                key={t.id} 
                onClick={() => setTheme(t.id)}
                className={`gap-2 cursor-pointer ${theme === t.id ? 'bg-muted' : ''}`}
              >
                <div className={`w-4 h-4 rounded-full border border-border shadow-sm ${t.color}`} />
                {t.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6" ref={scrollRef}>
        {!activeSubject ? (
          <div className="h-full flex flex-col items-center justify-center max-w-lg mx-auto text-center animate-in fade-in zoom-in duration-500">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden mb-6 shadow-sm border border-primary/20">
              <img
                src={`${import.meta.env.BASE_URL}cookie-avatar.png`}
                alt={assistantName}
                className="w-full h-full object-contain p-1"
              />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-3">Add a subject to start</h2>
            <p className="text-muted-foreground mb-8">
              Each subject gets its own separate chat with {assistantName}.
            </p>
            <AddSubjectDialog
              trigger={
                <Button size="lg" className="rounded-xl gap-2">
                  <Sparkles className="w-4 h-4" />
                  Add your first subject
                </Button>
              }
            />
          </div>
        ) : (
          <div className="max-w-3xl mx-auto h-full" key={activeSubject.id}>
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center max-w-lg mx-auto text-center animate-in fade-in zoom-in duration-500">
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden mb-6 shadow-sm border border-primary/20">
                  <img
                    src={`${import.meta.env.BASE_URL}cookie-avatar.png`}
                    alt={assistantName}
                    className="w-full h-full object-contain p-1"
                  />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-3">{welcomeMessage}</h2>
                <p className="text-muted-foreground mb-8">
                  Let's focus on {activeSubject.name}. What would you like to work on?
                </p>

                <div className="flex flex-col gap-3 w-full">
                  {suggestedPrompts.map((prompt, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(prompt)}
                      className="bg-card hover:bg-muted text-card-foreground px-5 py-3.5 rounded-xl border shadow-sm text-sm text-left transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-between group"
                    >
                      <span>{prompt}</span>
                      <Sparkles className="w-4 h-4 opacity-0 group-hover:opacity-100 text-primary transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6 flex flex-col pb-4">
                {messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    onSubmitAnswer={(question, answer) =>
                      sendMessage(
                        `Here is my answer to the question "${question}":\n\n${answer}\n\nPlease give me feedback on my answer.`
                      )
                    }
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer Area */}
      <div className="flex-none p-4 bg-background border-t">
        <div className="max-w-3xl mx-auto flex flex-col gap-3">
          
          {/* Attached Files */}
          {files.length > 0 && (
            <div className="flex flex-wrap gap-2 px-2">
              {files.map((file, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-card border shadow-sm rounded-lg px-3 py-1.5 text-xs animate-in slide-in-from-bottom-2">
                  <span className="truncate max-w-[150px] font-medium text-foreground">{file.filename}</span>
                  <button onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive transition-colors ml-1">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input Box */}
          <div className="relative bg-card rounded-2xl border shadow-sm focus-within:ring-1 focus-within:ring-primary/50 transition-all flex items-end p-2 gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              accept=".pdf,.txt,.docx,.md"
              multiple
            />
            
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full shrink-0 h-10 w-10 text-muted-foreground hover:text-foreground hover:bg-muted"
              onClick={() => fileInputRef.current?.click()}
              disabled={!activeSubject || isUploading || isGenerating}
            >
              {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
            </Button>

            <StudyCalendar />

            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                activeSubject
                  ? `Ask anything about ${activeSubject.name}...`
                  : "Add a subject to start chatting..."
              }
              disabled={!activeSubject}
              className="min-h-[40px] max-h-[200px] border-0 focus-visible:ring-0 shadow-none resize-none px-2 py-3 bg-transparent placeholder:text-muted-foreground/70"
              rows={1}
            />

            <Button
              onClick={handleSend}
              disabled={!activeSubject || !input.trim() || isGenerating}
              size="icon"
              className="rounded-full shrink-0 h-10 w-10 shadow-sm"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
