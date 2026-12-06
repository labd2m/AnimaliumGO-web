import { Response, NextFunction } from "express";
import { AuthenticatedRequest } from "./authMiddleware";
import { UserRepository } from "../repositories/UserRepository";

const userRepository = new UserRepository();

// Deve ser usado sempre depois do authMiddleware (depende de req.userId).
export const adminMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = req.userId ? await userRepository.findById(req.userId) : null;

  if (!user?.isAdmin) {
    res.status(403).json({ error: "Acesso restrito a administradores." });
    return;
  }

  next();
};
