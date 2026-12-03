import { CaptureRepository } from "../repositories/CaptureRepository";
import {
  getVgiDelta,
  habitosPermitidosNaCaptura,
  temHabito,
  TOLERANCIA_CAPTURA_MINUTOS,
} from "./regrasAparicao";
import { UserService, XP_BY_ACTION } from "./UserService";

export class CaptureService {
  private repository: CaptureRepository;
  private userService: UserService;

  constructor() {
    this.repository = new CaptureRepository();
    this.userService = new UserService();
  }

  async createCapture(userId: string, data: any) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");

    // Troca por Bluetooth: a espécie vem de outro jogador, então área e horário não se
    // aplicam e não há XP. Só vale se o parceiro for outro usuário e já tiver a espécie;
    // sem isso, qualquer cliente poderia "receber por troca" qualquer espécie.
    const daTroca = data.origem === "troca";
    if (daTroca) {
      const parceiro = data.idUsuarioParceiro;
      if (!parceiro || parceiro === userId) {
        throw new Error("Troca inválida: informe outro jogador como parceiro.");
      }
      const parceiroTem = await this.repository.usuarioTemEspecie(parceiro, data.idAnimal);
      if (!parceiroTem) {
        throw new Error("Troca inválida: o parceiro não possui esta espécie.");
      }
    }

    // Evento dinâmico libera local e horário das espécies dele (mesma regra do spawn).
    // Tolerância no fim do evento: quem viu o animal pouco antes do encerramento ainda captura.
    const agora = new Date();
    const doEvento =
      !daTroca &&
      (await this.repository.isAnimalEmEventoAtivoNoPonto(
        data.idAnimal,
        data.latitude,
        data.longitude,
        agora,
        new Date(agora.getTime() - TOLERANCIA_CAPTURA_MINUTOS * 60 * 1000),
      ));

    if (!daTroca && !doEvento) {
      const { dLat, dLng } = getVgiDelta(data.latitude);
      const isValidLocation = await this.repository.isWithinAnimalArea(
        data.idAnimal,
        data.latitude,
        data.longitude,
        dLat,
        dLng,
      );
      if (!isValidLocation) {
        throw new Error("Localização fora da área de ocorrência deste animal.");
      }

      // Mesma regra de hábito/horário do spawn (com tolerância na virada do período):
      // sem isto, pela API daria para capturar um animal diurno à noite.
      const animal = await this.repository.findHabito(data.idAnimal);
      if (!animal) throw new Error("Animal não encontrado.");

      const permitidos = habitosPermitidosNaCaptura(data.longitude, new Date());
      if (!permitidos.some((habito) => temHabito(animal.habito, habito))) {
        throw new Error("Este animal não está ativo neste horário.");
      }
    }

    const captureData = {
      usuarioId: userId,
      idAnimal: data.idAnimal,
      latitude: data.latitude,
      longitude: data.longitude,
      dtCaptura: new Date(),
      origem: daTroca ? "troca" : "catalogacao",
    };

    const capture = await this.repository.create(captureData);
    if (daTroca) return capture;

    const user = await this.userService.grantXp(userId, XP_BY_ACTION.captura);

    return { ...capture, progresso: { xp: user.xp, nivel: user.nivel } };
  }

  async getMyCapturedAnimals(userId: string) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findCapturedAnimalsByUser(userId);
  }

  // Mapa do Diário no app: onde e quando cada espécie foi obtida, e por qual origem
  async getMeusRegistros(userId: string) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findRegistrosDoUsuario(userId);
  }
}
