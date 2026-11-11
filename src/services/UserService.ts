import { UserRepository } from "../repositories/UserRepository";
import { supabase } from "../integrations/supabase";

export class UserService {
  private repository: UserRepository;

  constructor() {
    this.repository = new UserRepository();
  }

  async getAllUsers() {
    return this.repository.findAll();
  }

  async getUserById(id: string) {
    if (!id) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findById(id);
  }

  async updateUser(id: string, data: any) {
    if (!id) throw new Error("ID do usuário é obrigatório para atualização.");

    const safeData = {
      nome: data.nome,
    };

    return this.repository.update(id, safeData);
  }

  async updateProgress(id: string, data: { xp: number; nivel: number }) {
    if (!id) throw new Error("ID do usuário é obrigatório para atualização.");

    const { xp, nivel } = data;

    if (!Number.isInteger(xp) || xp < 0) {
      throw new Error("XP inválido. Deve ser um inteiro maior ou igual a 0.");
    }
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > 40) {
      throw new Error("Nível inválido. Deve ser um inteiro entre 1 e 40.");
    }

    return this.repository.update(id, { xp, nivel });
  }

  async updatePassword(id: string, senhaAtual: string, novaSenha: string) {
    const { data: authData, error: authError } =
      await supabase.auth.admin.getUserById(id);

    if (authError || !authData?.user?.email) {
      throw new Error("Usuário não encontrado no sistema de autenticação.");
    }

    const email = authData.user.email;

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password: senhaAtual,
    });

    if (loginError) {
      throw new Error("A senha atual está incorreta.");
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      id,
      {
        password: novaSenha,
      },
    );

    if (updateError) {
      throw new Error(
        `Falha ao atualizar a credencial: ${updateError.message}`,
      );
    }
  }

  async deleteUser(id: string) {
    if (!id) throw new Error("ID do usuário é obrigatório para deleção.");

    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error) throw new Error(`Erro no Auth: ${error.message}`);

    return this.repository.delete(id);
  }
}
