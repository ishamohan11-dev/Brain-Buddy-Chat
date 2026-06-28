import { Router, type IRouter } from "express";
import { openai } from "../lib/openai";
import { appConfig } from "../lib/config";

const router: IRouter = Router();

interface ChatRequestBody {
  message?: unknown;
  previousResponseId?: unknown;
  vectorStoreIds?: unknown;
  subject?: unknown;
}

router.post("/chat", async (req, res) => {
  const body = req.body as ChatRequestBody;

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const previousResponseId =
    typeof body.previousResponseId === "string" && body.previousResponseId
      ? body.previousResponseId
      : undefined;
  const sessionVectorStoreIds = Array.isArray(body.vectorStoreIds)
    ? body.vectorStoreIds.filter((id): id is string => typeof id === "string")
    : [];
  const subject =
    typeof body.subject === "string" && body.subject.trim()
      ? body.subject.trim()
      : undefined;

  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (payload: unknown) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const vectorStoreIds = [
    appConfig.vector_store_id,
    ...sessionVectorStoreIds,
  ].filter(Boolean);

  const abortController = new AbortController();
  let clientGone = false;
  let finished = false;
  res.on("close", () => {
    if (finished) return;
    clientGone = true;
    abortController.abort();
  });

  try {
    const today = new Date().toLocaleDateString("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const subjectLine = subject
      ? `\n\nThe student is currently in their "${subject}" study session. Keep your help focused on ${subject}. If they ask about an unrelated subject, gently suggest they switch to that subject's tab.`
      : "";
    const instructions = `${appConfig.assistant_instructions}\n\nToday's date is ${today}. Use this when computing concrete dates for study plans.${subjectLine}`;

    const stream = await openai.responses.create(
      {
        model: appConfig.model,
        instructions,
        input: message,
        tools: [
          {
            type: "file_search",
            vector_store_ids: vectorStoreIds,
          },
        ],
        ...(previousResponseId
          ? { previous_response_id: previousResponseId }
          : {}),
        stream: true,
      },
      { signal: abortController.signal },
    );

    let responseId = "";
    const citations = new Map<string, { filename: string }>();

    for await (const event of stream) {
      if (clientGone) break;
      if (event.type === "response.output_text.delta") {
        send({ type: "delta", text: event.delta });
      } else if (event.type === "response.completed") {
        responseId = event.response.id;
        for (const item of event.response.output ?? []) {
          if (item.type !== "message") continue;
          for (const content of item.content ?? []) {
            if (content.type !== "output_text") continue;
            for (const ann of content.annotations ?? []) {
              if (ann.type === "file_citation") {
                const filename = ann.filename ?? "Source";
                citations.set(filename, { filename });
              }
            }
          }
        }
      }
    }

    send({
      type: "done",
      responseId,
      citations: Array.from(citations.values()),
    });
  } catch (err) {
    if (!clientGone) {
      req.log.error({ err }, "Chat streaming failed");
      send({
        type: "error",
        message:
          "Sorry, something went wrong while reaching Cookie. Please try again.",
      });
    }
  } finally {
    finished = true;
    if (!clientGone) res.end();
  }
});

export default router;
