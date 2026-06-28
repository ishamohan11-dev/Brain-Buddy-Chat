import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChevronDown, FileText } from "lucide-react";
import { Message } from "@/hooks/use-chat";
import { Quiz } from "@/components/quiz";
import { StudyPlan } from "@/components/study-plan";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type BlockKind = "quiz" | "studyplan";

type Segment =
  | { kind: "text"; value: string }
  | { kind: BlockKind; value: string; complete: boolean };

const BLOCK_FENCE = /```(quiz|studyplan)\s*/;

function parseSegments(content: string): Segment[] {
  const segments: Segment[] = [];
  let rest = content;

  while (rest.length > 0) {
    const open = rest.match(BLOCK_FENCE);
    if (!open || open.index === undefined) {
      segments.push({ kind: "text", value: rest });
      break;
    }

    const kind = open[1] as BlockKind;
    const before = rest.slice(0, open.index);
    if (before.trim()) segments.push({ kind: "text", value: before });

    const afterOpen = rest.slice(open.index + open[0].length);
    const close = afterOpen.indexOf("```");

    if (close === -1) {
      // Block is still streaming in (no closing fence yet).
      segments.push({ kind, value: afterOpen, complete: false });
      break;
    }

    segments.push({
      kind,
      value: afterOpen.slice(0, close),
      complete: true,
    });
    rest = afterOpen.slice(close + 3);
  }

  return segments;
}

export function ChatMessage({
  message,
  onSubmitAnswer,
}: {
  message: Message;
  onSubmitAnswer?: (question: string, answer: string) => void;
}) {
  const isUser = message.role === "user";
  const segments = isUser ? [] : parseSegments(message.content);

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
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
              : "bg-card text-card-foreground shadow-sm rounded-tl-sm border border-border w-full"
          )}
        >
          {isUser ? (
            <div className="whitespace-pre-wrap">{message.content}</div>
          ) : (
            <div className="prose prose-sm max-w-none dark:prose-invert prose-p:my-2 prose-ul:my-2 prose-ol:my-2">
              {segments.length === 0 && !message.content && (
                <span className="text-muted-foreground">...</span>
              )}
              {segments.map((seg, i) => {
                if (seg.kind === "text") {
                  return (
                    <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>
                      {seg.value}
                    </ReactMarkdown>
                  );
                }
                if (seg.kind === "studyplan") {
                  return (
                    <StudyPlan key={i} raw={seg.value} complete={seg.complete} />
                  );
                }
                return (
                  <Quiz
                    key={i}
                    raw={seg.value}
                    complete={seg.complete}
                    onSubmitAnswer={onSubmitAnswer}
                  />
                );
              })}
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
