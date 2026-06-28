import { Router, type IRouter } from "express";
import healthRouter from "./health";
import configRouter from "./config";
import chatRouter from "./chat";
import uploadRouter from "./upload";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(chatRouter);
router.use(uploadRouter);

export default router;
