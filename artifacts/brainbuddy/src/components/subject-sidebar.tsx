import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  useSubjects,
  getSubjectColor,
  getInitials,
  type Subject,
} from "@/hooks/use-subjects";
import { clearChat } from "@/hooks/use-chat";
import { AddSubjectDialog } from "@/components/add-subject-dialog";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function SubjectSidebar() {
  const { subjects, activeSubject, setActive, removeSubject } = useSubjects();
  const [pendingDelete, setPendingDelete] = useState<Subject | null>(null);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    clearChat(pendingDelete.id);
    removeSubject(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <TooltipProvider delayDuration={300}>
      <aside className="flex-none w-[76px] h-full flex flex-col items-center gap-2 py-4 border-r bg-card/40 backdrop-blur-sm overflow-y-auto">
        <div className="flex flex-col items-center gap-3 flex-1 w-full">
          {subjects.map((subject) => {
            const color = getSubjectColor(subject.colorIndex);
            const isActive = activeSubject?.id === subject.id;
            return (
              <div key={subject.id} className="relative group">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => setActive(subject.id)}
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm transition-all ${
                        color.bg
                      } ${color.text} ${
                        isActive
                          ? `ring-2 ring-offset-2 ring-offset-background ${color.ring} scale-105 shadow-sm`
                          : "opacity-70 hover:opacity-100 hover:scale-105"
                      }`}
                      aria-label={subject.name}
                    >
                      {getInitials(subject.name)}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{subject.name}</TooltipContent>
                </Tooltip>

                <button
                  onClick={() => setPendingDelete(subject)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110"
                  aria-label={`Delete ${subject.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        <AddSubjectDialog
          trigger={
            <Button
              variant="outline"
              size="icon"
              className="w-12 h-12 rounded-2xl border-dashed shrink-0 text-muted-foreground hover:text-primary hover:border-primary/50"
              aria-label="Add subject"
            >
              <Plus className="w-5 h-5" />
            </Button>
          }
        />
      </aside>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{pendingDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes this subject and its entire chat history
              with Cookie. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
