import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChevronDown, FileText, User } from "lucide-react";
import { Message } from "@/hooks/use-chat";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex w-full",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <div
        className={cn(
          "max-w-[85%] flex flex-col gap-2 relative",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed",
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-sm"
              : "bg-card text-card-foreground shadow-sm rounded-tl-sm border border-border"
          )}
        >
          {isUser ? (
            <div className="whitespace-pre-wrap">{message.content}</div>
          ) : (
            <div className="prose prose-sm max-w-none dark:prose-invert prose-p:my-2 prose-ul:my-2 prose-ol:my-2">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content || "..."}
              </ReactMarkdown>
              {message.isStreaming && (
                <span className="inline-block w-1.5 h-4 bg-primary animate-pulse ml-1 align-middle" />
              )}
            </div>
          )}
        </div>

        {!isUser && message.citations && message.citations.length > 0 && (
          <Collapsible className="w-full">
            <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors font-medium">
              <ChevronDown className="w-3.5 h-3.5" />
              Sources ({message.citations.length})
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-1.5">
              {message.citations.map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-xs bg-muted/50 px-2.5 py-1.5 rounded-md text-muted-foreground border border-border/50">
                  <FileText className="w-3.5 h-3.5" />
                  <span className="truncate">{c.filename}</span>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  );
}
