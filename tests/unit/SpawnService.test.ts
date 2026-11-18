import { describe, expect, it, vi } from "vitest";
import { SpawnService } from "../../src/services/SpawnService";
import { prismaMock } from "../mocks";

const service = new SpawnService();

const animal = (idAnimal: number, habito: string) => ({
  idAnimal,
  nomePopular: `Animal ${idAnimal}`,
  habito,
});

const DIURNO = animal(1, "Diurno");
const NOTURNO = animal(2, "Noturno");
const CREPUSCULAR = animal(3, "Crepuscular");

const habitatCom = (...animais: any[]) => {
  prismaMock.animal.findMany.mockResolvedValue(animais);
  prismaMock.reportVGI.findMany.mockResolvedValue([]);
};

describe("SpawnService.sortearAnimais — filtro por período", () => {
  it.each([
    [12, DIURNO],
    [6, CREPUSCULAR],
    [18, CREPUSCULAR],
    [22, NOTURNO],
  ])("hora %i sorteia apenas o hábito do período", async (hora, esperado) => {
    habitatCom(DIURNO, NOTURNO, CREPUSCULAR);
    const result = await service.sortearAnimais(-20, -42, 10, hora);

    expect(result).toHaveLength(10);
    expect(result.every((a) => a.idAnimal === esperado.idAnimal)).toBe(true);
  });

  it("compara hábito sem diferenciar maiúsculas e acentos", async () => {
    habitatCom(animal(10, "diurno/noturno"), animal(11, "CREPÚSCULAR"));

    expect((await service.sortearAnimais(0, 0, 1, 12))[0]?.idAnimal).toBe(10);
    expect((await service.sortearAnimais(0, 0, 1, 22))[0]?.idAnimal).toBe(10);
    expect((await service.sortearAnimais(0, 0, 1, 6))[0]?.idAnimal).toBe(11);
  });

  it("retorna [] quando a urna fica vazia", async () => {
    habitatCom(NOTURNO);
    expect(await service.sortearAnimais(0, 0, 5, 12)).toEqual([]);
  });

  it("respeita a quantidade pedida (sorteio com reposição)", async () => {
    habitatCom(DIURNO);
    expect(await service.sortearAnimais(0, 0, 3, 12)).toHaveLength(3);
  });
});

describe("SpawnService.sortearAnimais — peso do VGI", () => {
  it("cada relato aprovado soma um ticket, inclusive para animal fora do habitat", async () => {
    const SO_VGI = animal(20, "Diurno");
    prismaMock.animal.findMany.mockResolvedValue([DIURNO]); // 1 ticket
    prismaMock.reportVGI.findMany.mockResolvedValue([
      { idAnimalSugerido: 20, animal: SO_VGI },
      { idAnimalSugerido: 20, animal: SO_VGI },
      { idAnimalSugerido: 20, animal: SO_VGI },
    ]); // 3 tickets → total 4

    // r = 0.9 * 4 = 3.6 → cai no animal do VGI
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    expect((await service.sortearAnimais(0, 0, 1, 12))[0]?.idAnimal).toBe(20);

    // r = 0.1 * 4 = 0.4 → cai no animal do habitat
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    expect((await service.sortearAnimais(0, 0, 1, 12))[0]?.idAnimal).toBe(1);
  });
});
