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

    // Ovo: REGRA TEMPORÁRIA "qualquer animal pode sair do ovo" — a área de ocorrência
    // não se aplica, e o XP de chocar já vem da ação "choca" (PATCH /usuarios/me/progresso).
    const doOvo = data.origem === "ovo";

    // Evento dinâmico libera local e horário das espécies dele (mesma regra do spawn).
    // Tolerância no fim do evento: quem viu o animal pouco antes do encerramento ainda captura.
    const agora = new Date();
    const doEvento =
      !doOvo &&
      (await this.repository.isAnimalEmEventoAtivoNoPonto(
        data.idAnimal,
        data.latitude,
        data.longitude,
        agora,
        new Date(agora.getTime() - TOLERANCIA_CAPTURA_MINUTOS * 60 * 1000),
      ));

    if (!doOvo && !doEvento) {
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
    };

    const capture = await this.repository.create(captureData);
    if (doOvo) return capture;

    const user = await this.userService.grantXp(userId, XP_BY_ACTION.captura);

    return { ...capture, progresso: { xp: user.xp, nivel: user.nivel } };
  }

  async getMyCapturedAnimals(userId: string) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findCapturedAnimalsByUser(userId);
  }
}
