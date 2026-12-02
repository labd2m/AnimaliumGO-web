import { UserRepository } from "../repositories/UserRepository";
import { supabase } from "../integrations/supabase";
import { assertRequiredFields } from "../utils/validation";

export const XP_BY_ACTION = {
  captura: 20,
  pokestop: 50,
  choca: 100,
  vgiAprovado: 200,
  // Perda: um relato rejeitado tira a mesma quantidade que um aprovado daria
  vgiRejeitado: 200,
} as const;

// Únicas ações que o cliente pode informar na rota de progresso. O XP de chocar um ovo
// é dado pelo próprio servidor quando o ovo choca (OvoService).
export const CLIENT_ACTIONS = ["pokestop"] as const;
type ClientAction = (typeof CLIENT_ACTIONS)[number];

const MAX_LEVEL = 40;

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
    assertRequiredFields(data, ["nome"]);

    const safeData = {
      nome: data.nome,
    };

    return this.repository.update(id, safeData);
  }

  // O cliente informa apenas a ação, o valor de XP é decidido pelo servidor.
  async updateProgress(id: string, action: string) {
    if (!id) throw new Error("ID do usuário é obrigatório para atualização.");

    if (!CLIENT_ACTIONS.includes(action as ClientAction)) {
      throw new Error("Ação inválida.");
    }

    return this.grantXp(id, XP_BY_ACTION[action as ClientAction]);
  }

  // Soma XP e sobe de nível com a mesma regra do app (xp máximo = nivel * 1000, nível máximo 40).
  async grantXp(id: string, xpGained: number) {
    const user = await this.repository.findById(id);
    if (!user) throw new Error("Usuário não encontrado.");

    let xp = user.xp + xpGained;
    let nivel = user.nivel;

    while (nivel < MAX_LEVEL && xp >= nivel * 1000) {
      xp -= nivel * 1000;
      nivel++;
    }
    if (nivel >= MAX_LEVEL) {
      nivel = MAX_LEVEL;
      xp = Math.min(xp, MAX_LEVEL * 1000);
    }

    return this.repository.update(id, { xp, nivel });
  }

  // Tira XP e desce de nível quando necessário: inverso exato do grantXp.
  // O xp guardado é o progresso dentro do nível atual (o nível n precisa de n * 1000), então
  // ao ficar negativo o usuário volta um nível e recupera o total daquele nível.
  // Piso: nível 1 com 0 XP (não existe nível abaixo do inicial nem XP negativo).
  // Ex.: nível 10 com 100 XP perdendo 200 -> nível 9 com 8900 XP.
  async removeXp(id: string, xpPerdido: number) {
    const user = await this.repository.findById(id);
    if (!user) throw new Error("Usuário não encontrado.");

    let xp = user.xp - xpPerdido;
    let nivel = user.nivel;

    while (xp < 0 && nivel > 1) {
      nivel--;
      xp += nivel * 1000;
    }
    if (xp < 0) xp = 0;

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
