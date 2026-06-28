import { useMemo, useState } from "react";
import { Check, X, Loader2, CheckCircle2, Send } from "lucide-react";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type McqQuestion = {
  type: "mcq";
  question: string;
  options: string[];
  correct: number;
  explanation?: string;
};

type OpenQuestion = {
  type: "open";
  question: string;
};

type QuizQuestion = McqQuestion | OpenQuestion;

type QuizData = {
  questions: QuizQuestion[];
};

function isValidQuestion(q: unknown): q is QuizQuestion {
  if (!q || typeof q !== "object") return false;
  const obj = q as Record<string, unknown>;

  if (obj.type === "open") {
    return typeof obj.question === "string" && obj.question.trim().length > 0;
  }

  if (obj.type === "mcq") {
    if (typeof obj.question !== "string" || !obj.question.trim()) return false;
    if (!Array.isArray(obj.options) || obj.options.length < 2) return false;
    if (!obj.options.every((o) => typeof o === "string" && o.trim().length > 0))
      return false;
    if (
      typeof obj.correct !== "number" ||
      !Number.isInteger(obj.correct) ||
      obj.correct < 0 ||
      obj.correct >= obj.options.length
    )
      return false;
    return true;
  }

  return false;
}

function parseQuiz(raw: string): QuizData | null {
  try {
    const data = JSON.parse(raw.trim());
    if (!data || !Array.isArray(data.questions)) return null;
    const questions = data.questions.filter(isValidQuestion);
    if (questions.length === 0) return null;
    return { questions };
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

function McqCard({
  question,
  index,
  onAnswered,
}: {
  question: McqQuestion;
  index: number;
  onAnswered: (correct: boolean) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;

  const handleSelect = (i: number) => {
    if (answered) return;
    setSelected(i);
    onAnswered(i === question.correct);
  };

  return (
    <div className="rounded-xl border border-border bg-background/60 p-4">
      <p className="font-medium text-foreground mb-3 text-[15px]">
        <span className="text-primary mr-1.5">{index + 1}.</span>
        {question.question}
      </p>
      <div className="flex flex-col gap-2">
        {question.options.map((opt, i) => {
          const isCorrect = i === question.correct;
          const isSelected = i === selected;
          return (
            <button
              key={i}
              onClick={() => handleSelect(i)}
              disabled={answered}
              className={cn(
                "flex items-center justify-between gap-2 text-left px-4 py-2.5 rounded-lg border text-sm transition-all",
                !answered &&
                  "border-border bg-card hover:bg-muted hover:scale-[1.01] active:scale-[0.99] cursor-pointer",
                answered && isCorrect && "border-emerald-400 bg-emerald-50 text-emerald-900",
                answered &&
                  isSelected &&
                  !isCorrect &&
                  "border-rose-400 bg-rose-50 text-rose-900",
                answered && !isCorrect && !isSelected && "border-border bg-card opacity-60",
              )}
            >
              <span>{opt}</span>
              {answered && isCorrect && (
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              )}
              {answered && isSelected && !isCorrect && (
                <X className="w-4 h-4 shrink-0 text-rose-600" />
              )}
            </button>
          );
        })}
      </div>
      {answered && question.explanation && (
        <p className="mt-3 text-xs text-muted-foreground bg-muted/60 rounded-lg px-3 py-2 border border-border/50">
          {question.explanation}
        </p>
      )}
    </div>
  );
}

function OpenCard({
  question,
  index,
  onSubmitAnswer,
}: {
  question: OpenQuestion;
  index: number;
  onSubmitAnswer?: (question: string, answer: string) => void;
}) {
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!value.trim() || submitted) return;
    setSubmitted(true);
    onSubmitAnswer?.(question.question, value.trim());
  };

  return (
    <div className="rounded-xl border border-border bg-background/60 p-4">
      <p className="font-medium text-foreground mb-3 text-[15px]">
        <span className="text-primary mr-1.5">{index + 1}.</span>
        {question.question}
      </p>
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={submitted}
        placeholder="Type your answer here..."
        className="min-h-[90px] resize-y bg-card"
      />
      <div className="flex items-center justify-end mt-2">
        {submitted ? (
          <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Answer submitted for feedback
          </span>
        ) : (
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!value.trim()}
            className="rounded-full gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Submit answer
          </Button>
        )}
      </div>
    </div>
  );
}

export function Quiz({
  raw,
  complete,
  onSubmitAnswer,
}: {
  raw: string;
  complete: boolean;
  onSubmitAnswer?: (question: string, answer: string) => void;
}) {
  const data = useMemo(() => parseQuiz(raw), [raw]);

  const mcqCount = useMemo(
    () => (data ? data.questions.filter((q) => q.type === "mcq").length : 0),
    [data],
  );

  const [results, setResults] = useState<Record<number, boolean>>({});

  const handleAnswered = (qIndex: number, correct: boolean) => {
    setResults((prev) => {
      if (qIndex in prev) return prev;
      const next = { ...prev, [qIndex]: correct };
      if (mcqCount > 0 && Object.keys(next).length === mcqCount) {
        const correctCount = Object.values(next).filter(Boolean).length;
        if (correctCount / mcqCount >= 0.8) {
          setTimeout(fireConfetti, 250);
        }
      }
      return next;
    });
  };

  if (!data) {
    if (complete) {
      return (
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Couldn't load this practice set. Try asking for the questions again.
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        Building your practice set...
      </div>
    );
  }

  const answeredMcq = Object.keys(results).length;
  const correctMcq = Object.values(results).filter(Boolean).length;
  const allMcqAnswered = mcqCount > 0 && answeredMcq === mcqCount;

  return (
    <div className="not-prose flex flex-col gap-3 my-1">
      {data.questions.map((q, i) =>
        q.type === "mcq" ? (
          <McqCard
            key={i}
            question={q}
            index={i}
            onAnswered={(correct) => handleAnswered(i, correct)}
          />
        ) : (
          <OpenCard key={i} question={q} index={i} onSubmitAnswer={onSubmitAnswer} />
        ),
      )}

      {allMcqAnswered && (
        <div
          className={cn(
            "rounded-xl px-4 py-3 text-sm font-medium text-center border",
            correctMcq / mcqCount >= 0.8
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-muted/60 border-border text-foreground",
          )}
        >
          You scored {correctMcq}/{mcqCount} (
          {Math.round((correctMcq / mcqCount) * 100)}%)
          {correctMcq / mcqCount >= 0.8 ? " — amazing work! 🎉" : " — keep practicing!"}
        </div>
      )}
    </div>
  );
}
