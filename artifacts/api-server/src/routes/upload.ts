import { Router, type IRouter } from "express";
import multer from "multer";
import { toFile } from "openai";
import { openai } from "../lib/openai";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

router.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  try {
    const uploaded = await openai.files.create({
      file: await toFile(req.file.buffer, req.file.originalname),
      purpose: "assistants",
    });

    const vectorStore = await openai.vectorStores.create({
      name: `brainbuddy-upload-${Date.now()}`,
      file_ids: [uploaded.id],
    });

    // Wait until the uploaded file has been processed into the vector store.
    let store = vectorStore;
    const startedAt = Date.now();
    while (
      store.file_counts.in_progress > 0 &&
      Date.now() - startedAt < 60_000
    ) {
      await sleep(1000);
      store = await openai.vectorStores.retrieve(vectorStore.id);
    }

    if (store.file_counts.completed === 0) {
      // Nothing finished indexing — either it failed or it timed out. The store
      // is unusable for retrieval, so clean it up and report back.
      await openai.vectorStores
        .delete(vectorStore.id)
        .catch((err) =>
          req.log.warn({ err }, "Failed to clean up unusable vector store"),
        );

      const stillIndexing = store.file_counts.in_progress > 0;
      res.status(stillIndexing ? 504 : 422).json({
        error: stillIndexing
          ? "That file is taking too long to process. Please try a smaller document."
          : "We couldn't read that file. Try a text document like PDF, txt, docx, or md.",
      });
      return;
    }

    res.json({
      vectorStoreId: vectorStore.id,
      filename: req.file.originalname,
    });
  } catch (err) {
    req.log.error({ err }, "File upload failed");
    res.status(500).json({ error: "Failed to process the uploaded file." });
  }
});

export default router;
