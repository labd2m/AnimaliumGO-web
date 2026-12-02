import { Ovo } from "@prisma/client";
import { OvoRepository } from "../repositories/OvoRepository";
import { UserService, XP_BY_ACTION } from "./UserService";

// Regras dos ovos. Todos os ovos são iguais: a cor é só estética, todos chocam com a mesma
// distância e sorteiam do mesmo grupo de espécies. Quem decide a eclosão é o servidor:
// o app só informa quantos km o jogador andou (POST /api/ovos/caminhada).
export const MAX_OVOS = 9;
export const MAX_INCUBADOS = 3;
export const KM_PARA_CHOCAR = 3;
// Envio acima disso é recusado (trapaça óbvia ou erro de medição no app)
export const KM_MAX_POR_ENVIO = 50;
export const CORES_OVO = ["verde", "laranja", "azul", "vermelho"] as const;

export class OvoError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

type EspecieDoOvo = { idAnimal: number; nomePopular: string };

// Sorteio uniforme entre as espécies possíveis. null se não houver nenhuma cadastrada.
export const sortearEspecieDoOvo = <T extends EspecieDoOvo>(
  especies: T[],
): T | null =>
  especies.length === 0
    ? null
    : especies[Math.floor(Math.random() * especies.length)]!;

const numeroOuZero = (valor: unknown) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

export class OvoService {
  private repository = new OvoRepository();
  private userService = new UserService();

  async listarMeus(userId: string) {
    const ovos = await this.repository.findAtivosDoUsuario(userId);
    return { ovos, kmParaChocar: KM_PARA_CHOCAR };
  }

  // Chamado pelo app depois da interação com uma UFVStop
  async pegarOvo(userId: string): Promise<Ovo> {
    const ovos = await this.repository.findAtivosDoUsuario(userId);
    if (ovos.length >= MAX_OVOS) {
      throw new OvoError("Inventário de ovos cheio.", 409);
    }
    const cor = CORES_OVO[Math.floor(Math.random() * CORES_OVO.length)]!;
    return this.repository.create(userId, cor);
  }

  async incubar(userId: string, idOvo: number): Promise<Ovo> {
    if (isNaN(idOvo)) throw new OvoError("ID do ovo inválido.", 400);

    const ovo = await this.repository.findById(idOvo);
    // Ovo de outro jogador é tratado como inexistente
    if (!ovo || ovo.usuarioId !== userId || ovo.chocado) {
      throw new OvoError("Ovo não encontrado.", 404);
    }
    if (ovo.incubado) return ovo;

    const ovos = await this.repository.findAtivosDoUsuario(userId);
    if (ovos.filter((o) => o.incubado).length >= MAX_INCUBADOS) {
      throw new OvoError("Suas incubadoras estão ocupadas.", 409);
    }
    return this.repository.incubar(idOvo);
  }

  // Soma a distância caminhada nos ovos incubados. Cada ovo que chegar a KM_PARA_CHOCAR choca:
  // a espécie é sorteada, registrada no Diário do jogador e ele ganha o XP de chocar.
  async registrarCaminhada(
    userId: string,
    km: unknown,
    latitude: unknown,
    longitude: unknown,
  ) {
    const distancia = Number(km);
    if (
      !Number.isFinite(distancia) ||
      distancia < 0 ||
      distancia > KM_MAX_POR_ENVIO
    ) {
      throw new OvoError(
        `Distância inválida (use de 0 a ${KM_MAX_POR_ENVIO} km).`,
        400,
      );
    }
    const lat = numeroOuZero(latitude);
    const lng = numeroOuZero(longitude);

    const incubados = (
      await this.repository.findAtivosDoUsuario(userId)
    ).filter((o) => o.incubado);

    let especies: EspecieDoOvo[] | null = null;
    const chocados: EspecieDoOvo[] = [];

    for (const ovo of incubados) {
      const kmAndado = ovo.kmAndado + distancia;

      if (kmAndado < KM_PARA_CHOCAR) {
        if (distancia > 0)
          await this.repository.atualizarKm(ovo.idOvo, kmAndado);
        continue;
      }

      especies ??= await this.repository.findEspeciesParaOvo();
      const especie = sortearEspecieDoOvo(especies);
      if (!especie) {
        // Nenhuma espécie cadastrada: o ovo guarda a distância e espera
        await this.repository.atualizarKm(ovo.idOvo, kmAndado);
        continue;
      }

      await this.repository.chocar(ovo, kmAndado, especie.idAnimal, lat, lng);
      chocados.push(especie);
    }

    let progresso: { xp: number; nivel: number } | undefined;
    if (chocados.length > 0) {
      const user = await this.userService.grantXp(
        userId,
        XP_BY_ACTION.choca * chocados.length,
      );
      progresso = { xp: user.xp, nivel: user.nivel };
    }

    const ovos = await this.repository.findAtivosDoUsuario(userId);
    return { ovos, kmParaChocar: KM_PARA_CHOCAR, chocados, progresso };
  }
}
