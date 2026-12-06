import { Request, Response } from "express";
import { UserService } from "../services/UserService";
import { AuthenticatedRequest } from "../middlewares/authMiddleware";
import { supabase } from "../integrations/supabase";
import { validatePassword } from "../utils/validation";

const userService = new UserService();

export class UserController {
  async getAll(req: Request, res: Response): Promise<void> {
    try {
      const users = await userService.getAllUsers();
      res.status(200).json(users);
    } catch (error: any) {
      res
        .status(500)
        .json({ error: "Erro ao buscar usuários.", details: error.message });
    }
  }

  async getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;
      const user = await userService.getUserById(userId);

      if (!user) {
        res.status(404).json({ error: "Usuário não encontrado." });
        return;
      }

      const { data: authData } = await supabase.auth.admin.getUserById(userId);
      res.status(200).json({ ...user, email: authData?.user?.email ?? null });
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao buscar perfil.", details: error.message });
    }
  }

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;
      const updatedUser = await userService.updateUser(userId, req.body);
      res.status(200).json(updatedUser);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao atualizar usuário.", details: error.message });
    }
  }

  async updateProgress(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;
      const updatedUser = await userService.updateProgress(
        userId,
        req.body.acao,
      );
      res.status(200).json(updatedUser);
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao atualizar progresso.", details: error.message });
    }
  }

  async updatePassword(
    req: AuthenticatedRequest,
    res: Response,
  ): Promise<void> {
    try {
      const userId = req.userId as string;
      const { senhaAtual, novaSenha } = req.body;

      if (!senhaAtual || !novaSenha) {
        res
          .status(400)
          .json({ error: "Dados incompletos para a alteração de senha." });
        return;
      }

      const senhaInvalida = validatePassword(novaSenha);
      if (senhaInvalida) {
        res.status(400).json({ error: senhaInvalida });
        return;
      }

      await userService.updatePassword(userId, senhaAtual, novaSenha);
      res.status(200).json({ message: "Senha atualizada com sucesso." });
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao atualizar a senha.", details: error.message });
    }
  }

  async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId as string;
      await userService.deleteUser(userId);
      res.status(204).send();
    } catch (error: any) {
      res
        .status(400)
        .json({ error: "Erro ao deletar conta.", details: error.message });
    }
  }
}
