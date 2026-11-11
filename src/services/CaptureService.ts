import { CaptureRepository } from "../repositories/CaptureRepository";

export class CaptureService {
  private repository: CaptureRepository;

  constructor() {
    this.repository = new CaptureRepository();
  }

  async createCapture(userId: string, data: any) {
    if (!userId) throw new Error("ID do usuário é obrigatório.");

    const captureData = {
      usuarioId: userId,
      idAnimal: data.idAnimal,
      latitude: data.latitude,
      longitude: data.longitude,
      dtCaptura: new Date(),
    };

    return this.repository.create(captureData);
  }
}
