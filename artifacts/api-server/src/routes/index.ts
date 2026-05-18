import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import friendsRouter from "./friends";
import conversationsRouter from "./conversations";
import adminRouter from "./admin";
import profileRouter from "./profile";
import botRouter from "./bot";
import postsRouter from "./posts";
import notesRouter from "./notes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(friendsRouter);
router.use(conversationsRouter);
router.use(adminRouter);
router.use(profileRouter);
router.use(botRouter);
router.use(postsRouter);
router.use(notesRouter);

export default router;
