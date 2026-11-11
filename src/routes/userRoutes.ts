import { Router } from "express";
import { UserController } from "../controllers/UserController";
import { authMiddleware } from "../middlewares/authMiddleware";

export const userRoutes = Router();
const userController = new UserController();

userRoutes.get("/", authMiddleware, userController.getAll.bind(userController));

userRoutes.get(
  "/me",
  authMiddleware,
  userController.getMe.bind(userController),
);
userRoutes.put(
  "/me",
  authMiddleware,
  userController.update.bind(userController),
);
userRoutes.patch(
  "/me/progresso",
  authMiddleware,
  userController.updateProgress.bind(userController),
);
userRoutes.put(
  "/me/password",
  authMiddleware,
  userController.updatePassword.bind(userController),
);
userRoutes.delete(
  "/me",
  authMiddleware,
  userController.delete.bind(userController),
);
