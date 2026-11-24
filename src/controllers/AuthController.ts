import { Request, Response } from "express";
import { AuthService } from "../services/AuthService";
import { validatePassword } from "../utils/validation";

const authService = new AuthService();

export class AuthController {
  async register(req: Request, res: Response): Promise<void> {
    try {
      const { nome, email, password, sexo } = req.body;

      if (!nome || !email || !password || !sexo) {
        res.status(400).json({ error: "Nome, e-mail, senha e sexo são obrigatórios." });
        return;
      }

      if (sexo !== "M" && sexo !== "F") {
        res.status(400).json({ error: "Sexo inválido. Use M ou F." });
        return;
      }

      const senhaInvalida = validatePassword(password);
      if (senhaInvalida) {
        res.status(400).json({ error: senhaInvalida });
        return;
      }

      const user = await authService.register(nome.trim(), email.trim(), password, sexo);

      res.status(201).json({ message: "Conta criada com sucesso.", user });
    } catch (error: any) {
      const alreadyExists = /already|registered|exists/i.test(error.message);
      res.status(alreadyExists ? 409 : 500).json({
        error: alreadyExists
          ? "Já existe uma conta com este e-mail."
          : "Erro ao criar a conta.",
        details: error.message,
      });
    }
  }

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({ error: "Email e senha são obrigatórios." });
        return;
      }

      const result = await authService.login(email, password);

      res.status(200).json(result);
    } catch (error: any) {
      res.status(401).json({
        error: "Credenciais inválidas ou erro no servidor.",
        details: error.message,
      });
    }
  }

  async refresh(req: Request, res: Response): Promise<void> {
    const { refreshToken } = req.body ?? {};

    if (!refreshToken || typeof refreshToken !== "string") {
      res.status(400).json({ error: "refreshToken é obrigatório." });
      return;
    }

    try {
      const session = await authService.refresh(refreshToken);
      res.status(200).json(session);
    } catch (error: any) {
      // Caso o refresh token inválido, expirado ou já usado, o app deve pedir login de novo
      res.status(401).json({
        error: "Sessão expirada. Faça login novamente.",
        details: error.message,
      });
    }
  }
}
