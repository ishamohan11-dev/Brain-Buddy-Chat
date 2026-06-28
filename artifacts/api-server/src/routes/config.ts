import { Router, type IRouter } from "express";
import { appConfig } from "../lib/config";

const router: IRouter = Router();

router.get("/config", (_req, res) => {
  res.json({
    assistantName: appConfig.assistant_name,
    welcomeMessage: appConfig.welcome_message,
    suggestedPrompts: appConfig.suggested_prompts,
  });
});

export default router;
