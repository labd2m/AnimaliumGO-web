import { CaptureRepository } from "../repositories/CaptureRepository";
import { getVgiDelta } from "./SpawnService";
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

    const captureData = {
      usuarioId: userId,
      idAnimal: data.idAnimal,
      latitude: data.latitude,
      longitude: data.longitude,
      dtCaptura: new Date(),
    };

    const capture = await this.repository.create(captureData);
    const user = await this.userService.grantXp(userId, XP_BY_ACTION.captura);

    return { ...capture, progresso: { xp: user.xp, nivel: user.nivel } };
  }

  async getMyCapturedAnimals(userId: string) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");
    return this.repository.findCapturedAnimalsByUser(userId);
  }
}
