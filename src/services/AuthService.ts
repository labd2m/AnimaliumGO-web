import { supabase } from "../integrations/supabase";
import { prisma } from "../integrations/prisma";
import { UserRepository } from "../repositories/UserRepository";

export class AuthService {
  private userRepository = new UserRepository();

  async register(nome: string, email: string, password: string, sexo: string) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (error || !data?.user) {
      throw new Error(error?.message || "Falha ao criar a conta.");
    }

    try {
      return await this.userRepository.create({
        id: data.user.id,
        nome,
        sexo,
      });
    } catch (dbError) {
      await supabase.auth.admin.deleteUser(data.user.id);
      throw dbError;
    }
  }

  async login(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    const userProfile = await prisma.usuario.findUnique({
      where: { id: data.user.id },
    });

    return {
      token: data.session.access_token,
      user: userProfile ? { ...userProfile, email: data.user.email } : userProfile,
    };
  }
}
