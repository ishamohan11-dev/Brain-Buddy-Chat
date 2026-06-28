import { useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  EVENT_TYPES,
  EventType,
  getEventTypeMeta,
  toDateKey,
  useCalendar,
} from "@/hooks/use-calendar";
import { cn } from "@/lib/utils";

export function StudyCalendar() {
  const { events, addEvent, removeEvent } = useCalendar();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Date>(new Date());

  const [title, setTitle] = useState("");
  const [type, setType] = useState<EventType>("test");
  const [note, setNote] = useState("");

  const selectedKey = toDateKey(selected);

  const eventDates = useMemo(() => {
    const set = new Set(events.map((e) => e.date));
    return Array.from(set)
      .map((key) => {
        const [y, m, d] = key.split("-").map(Number);
        return new Date(y, m - 1, d);
      })
      .filter((d) => !isNaN(d.getTime()));
  }, [events]);

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => e.date === selectedKey)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [events, selectedKey]
  );

  const upcoming = useMemo(() => {
    const todayKey = toDateKey(new Date());
    return events
      .filter((e) => e.date >= todayKey)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [events]);

  const handleAdd = () => {
    if (!title.trim()) return;
    addEvent({
      date: selectedKey,
      title: title.trim(),
      type,
      note: note.trim() || undefined,
    });
    setTitle("");
    setNote("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full shrink-0 h-10 w-10 text-muted-foreground hover:text-foreground hover:bg-muted"
          aria-label="Open study calendar"
        >
          <CalendarDays className="w-5 h-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <CalendarDays className="w-5 h-5 text-primary" />
            My Study Calendar
          </DialogTitle>
          <DialogDescription>
            Keep track of upcoming tests, assignments, and study sessions.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col md:flex-row max-h-[70vh]">
          {/* Calendar side */}
          <div className="flex flex-col items-center p-4 border-b md:border-b-0 md:border-r">
            <Calendar
              mode="single"
              selected={selected}
              onSelect={(d) => d && setSelected(d)}
              modifiers={{ hasEvent: eventDates }}
              modifiersClassNames={{
                hasEvent:
                  "relative after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-1 after:w-1 after:rounded-full after:bg-primary",
              }}
              className="p-0"
            />
            {upcoming.length > 0 && (
              <div className="w-full mt-4 px-1">
                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
                  Upcoming
                </p>
                <div className="flex flex-col gap-1.5">
                  {upcoming.map((e) => {
                    const meta = getEventTypeMeta(e.type);
                    const [y, m, d] = e.date.split("-").map(Number);
                    const dt = new Date(y, m - 1, d);
                    return (
                      <button
                        key={e.id}
                        onClick={() => setSelected(dt)}
                        className="flex items-center gap-2 text-left text-xs rounded-lg px-2 py-1.5 hover:bg-muted transition-colors"
                      >
                        <span
                          className={cn("h-2 w-2 rounded-full shrink-0", meta.dot)}
                        />
                        <span className="font-medium text-foreground truncate flex-1">
                          {e.title}
                        </span>
                        <span className="text-muted-foreground shrink-0">
                          {format(dt, "MMM d")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Events / editor side */}
          <div className="flex-1 flex flex-col min-w-0 p-4 overflow-y-auto">
            <p className="text-sm font-semibold text-foreground mb-3">
              {format(selected, "EEEE, MMMM d, yyyy")}
            </p>

            {/* Existing events for the day */}
            <div className="flex flex-col gap-2 mb-4">
              {dayEvents.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  Nothing scheduled. Add something below!
                </p>
              ) : (
                dayEvents.map((e) => {
                  const meta = getEventTypeMeta(e.type);
                  return (
                    <div
                      key={e.id}
                      className="group flex items-start gap-2 rounded-xl border bg-card p-2.5 shadow-sm animate-in fade-in slide-in-from-bottom-1"
                    >
                      <span
                        className={cn(
                          "mt-1 h-2.5 w-2.5 rounded-full shrink-0",
                          meta.dot
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground break-words">
                            {e.title}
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
                        {e.note && (
                          <p className="text-xs text-muted-foreground mt-0.5 break-words">
                            {e.note}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeEvent(e.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors opacity-60 group-hover:opacity-100 shrink-0"
                        aria-label={`Delete ${e.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Add form */}
            <div className="mt-auto flex flex-col gap-2.5 rounded-xl border bg-muted/30 p-3">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="e.g. Biology midterm"
                className="bg-card"
              />
              <div className="flex flex-wrap gap-1.5">
                {EVENT_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    className={cn(
                      "flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border transition-all",
                      type === t.id
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", t.dot)} />
                    {t.label}
                  </button>
                ))}
              </div>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="Optional note (chapters, room, etc.)"
                className="bg-card"
              />
              <Button
                onClick={handleAdd}
                disabled={!title.trim()}
                className="rounded-lg gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add to {format(selected, "MMM d")}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
