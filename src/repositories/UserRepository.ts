import { prisma } from "../integrations/prisma";
import { Usuario } from "@prisma/client";

export class UserRepository {
  async findAll(): Promise<Usuario[]> {
    return prisma.usuario.findMany();
  }

  async findById(id: string): Promise<Usuario | null> {
    return prisma.usuario.findUnique({
      where: { id },
    });
  }

  async create(data: { id: string; nome: string; sexo: string }): Promise<Usuario> {
    return prisma.usuario.create({
      data,
    });
  }

  async update(id: string, data: Partial<Usuario>): Promise<Usuario> {
    return prisma.usuario.update({
      where: { id },
      data,
    });
  }

  // URLs das fotos de todos os relatos VGI do usuário (para apagá-las do Storage na exclusão da conta)
  async listarFotosDosRelatos(id: string): Promise<string[]> {
    const relatos = await prisma.reportVGI.findMany({
      where: { usuarioId: id },
      select: { fotoReal: true },
    });
    return relatos.map((r) => r.fotoReal);
  }

  async delete(id: string): Promise<Usuario> {
    await prisma.animalUsuario.deleteMany({
      where: { usuarioId: id },
    });

    await prisma.reportVGI.deleteMany({
      where: { usuarioId: id },
    });

    await prisma.ovo.deleteMany({
      where: { usuarioId: id },
    });

    return prisma.usuario.delete({
      where: { id },
    });
  }
}
