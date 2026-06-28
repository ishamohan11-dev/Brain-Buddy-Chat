import { useMemo, useState } from "react";
import { CalendarPlus, Check, Loader2, CalendarDays } from "lucide-react";
import { format } from "date-fns";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import {
  EventType,
  EVENT_TYPES,
  getEventTypeMeta,
  useCalendar,
} from "@/hooks/use-calendar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type PlanItem = {
  date: string;
  title: string;
  type: EventType;
  note?: string;
};

type PlanData = {
  title?: string;
  items: PlanItem[];
};

const VALID_TYPES = new Set(EVENT_TYPES.map((t) => t.id));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidItem(item: unknown): item is PlanItem {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  if (typeof obj.date !== "string" || !DATE_RE.test(obj.date)) return false;
  if (typeof obj.title !== "string" || !obj.title.trim()) return false;
  if (typeof obj.type !== "string" || !VALID_TYPES.has(obj.type as EventType))
    return false;
  if (obj.note !== undefined && typeof obj.note !== "string") return false;
  return true;
}

function parsePlan(raw: string): PlanData | null {
  try {
    const data = JSON.parse(raw.trim());
    if (!data || !Array.isArray(data.items)) return null;
    const items = (data.items as unknown[])
      .filter(isValidItem)
      .map((it) => ({ ...it, note: it.note?.trim() || undefined }))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (items.length === 0) return null;
    return {
      title: typeof data.title === "string" ? data.title.trim() : undefined,
      items,
    };
  } catch {
    return null;
  }
}

function fireConfetti() {
  confetti({
    particleCount: 120,
    spread: 75,
    origin: { y: 0.6 },
    colors: ["#a78bfa", "#34d399", "#fbd38d", "#38bdf8", "#f687b3"],
  });
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function StudyPlan({
  raw,
  complete,
}: {
  raw: string;
  complete: boolean;
}) {
  const data = useMemo(() => parsePlan(raw), [raw]);
  const { addEvents } = useCalendar();
  const { toast } = useToast();
  const [status, setStatus] = useState<"pending" | "added" | "dismissed">(
    "pending"
  );

  if (!data) {
    if (complete) {
      return (
        <div className="not-prose rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground my-1">
          Couldn't build this study plan. Try asking again.
        </div>
      );
    }
    return (
      <div className="not-prose flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground my-1">
        <Loader2 className="w-4 h-4 animate-spin" />
        Putting together your study plan...
      </div>
    );
  }

  const handleAdd = () => {
    if (status !== "pending") return;
    addEvents(
      data.items.map((it) => ({
        date: it.date,
        title: it.title,
        type: it.type,
        note: it.note,
      }))
    );
    setStatus("added");
    setTimeout(fireConfetti, 150);
    toast({
      title: "Added to your calendar",
      description: `${data.items.length} item${
        data.items.length === 1 ? "" : "s"
      } scheduled. Open the calendar to see them.`,
    });
  };

  return (
    <div className="not-prose flex flex-col gap-3 rounded-2xl border border-border bg-background/60 p-4 my-1">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <CalendarDays className="w-4 h-4 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-[15px] leading-tight truncate">
            {data.title || "Your study plan"}
          </p>
          <p className="text-xs text-muted-foreground">
            {data.items.length} scheduled item
            {data.items.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {data.items.map((it, i) => {
          const meta = getEventTypeMeta(it.type);
          const dt = parseDateKey(it.date);
          return (
            <div
              key={i}
              className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 shadow-sm"
            >
              <div className="flex flex-col items-center justify-center rounded-lg bg-muted/60 px-2.5 py-1.5 shrink-0 w-14">
                <span className="text-[10px] font-medium uppercase text-muted-foreground">
                  {format(dt, "MMM")}
                </span>
                <span className="text-lg font-bold leading-none text-foreground">
                  {format(dt, "d")}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-foreground break-words">
                    {it.title}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full border font-medium",
                      meta.badge
                    )}
                  >
                    {meta.label}
                  </span>
                </div>
                {it.note && (
                  <p className="text-xs text-muted-foreground mt-0.5 break-words">
                    {it.note}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {complete && status === "added" && (
        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <Check className="w-4 h-4" />
          Added to your calendar!
        </div>
      )}

      {complete && status === "dismissed" && (
        <div className="text-center text-sm text-muted-foreground py-1">
          No worries — not added to your calendar.
        </div>
      )}

      {complete && status === "pending" && (
        <div className="flex flex-col gap-2 rounded-xl bg-muted/40 border border-border p-3">
          <p className="text-sm text-foreground text-center">
            Want me to add this plan to your calendar?
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button onClick={handleAdd} className="rounded-full gap-1.5">
              <CalendarPlus className="w-4 h-4" />
              Add to calendar
            </Button>
            <Button
              variant="ghost"
              onClick={() => setStatus("dismissed")}
              className="rounded-full text-muted-foreground"
            >
              No thanks
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
