import { useState } from "react";
import { useSubjects } from "@/hooks/use-subjects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function AddSubjectDialog({ trigger }: { trigger: React.ReactNode }) {
  const { addSubject } = useSubjects();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const submit = () => {
    const created = addSubject(name);
    if (created) {
      setName("");
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>New subject</DialogTitle>
          <DialogDescription>
            Each subject gets its own separate chat with Cookie.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="e.g. Math, Science, History"
          className="rounded-xl"
          maxLength={40}
        />
        <DialogFooter>
          <Button
            variant="ghost"
            className="rounded-xl"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            className="rounded-xl"
            onClick={submit}
            disabled={!name.trim()}
          >
            Add subject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
