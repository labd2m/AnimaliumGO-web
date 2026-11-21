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

describe("SpawnService.sortearAnimais — logs de debug", () => {
  const linhasDoLog = () =>
    (console.log as any).mock.calls.map((c: any[]) => String(c[0])).join("\n");

  it("sem SPAWN_LOG_DETALHADO não faz as consultas extras de rejeitados", async () => {
    habitatCom(DIURNO);
    await service.sortearAnimais(0, 0, 1, 12);

    expect(prismaMock.animal.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.reportVGI.findMany).toHaveBeenCalledTimes(1);
    expect(prismaMock.reportVGI.count).not.toHaveBeenCalled();
    expect(linhasDoLog()).toContain("Região - puxados");
  });

  it("com SPAWN_LOG_DETALHADO=true loga rejeitados de região e VGI com o motivo", async () => {
    vi.stubEnv("SPAWN_LOG_DETALHADO", "true");
    prismaMock.animal.findMany
      .mockResolvedValueOnce([DIURNO]) // dentro do habitat
      .mockResolvedValueOnce([
        { idAnimal: 7, nomePopular: "Sem Área", _count: { retangulos: 0 } },
        { idAnimal: 8, nomePopular: "Longe", _count: { retangulos: 2 } },
      ]);
    prismaMock.reportVGI.findMany
      .mockResolvedValueOnce([
        { idReport: 1, idAnimalSugerido: 1, latitude: 0, longitude: 0.01, animal: DIURNO },
      ])
      .mockResolvedValueOnce([
        { idReport: 2, status: "Pendente", animal: { nomePopular: "Tatu" } },
      ]);
    prismaMock.reportVGI.count.mockResolvedValue(5);

    await service.sortearAnimais(0, 0, 1, 12);
    vi.unstubAllEnvs();

    const log = linhasDoLog();
    expect(log).toContain("Sem Área(sem retângulo cadastrado)");
    expect(log).toContain("Longe(ponto fora dos 2 retângulo(s))");
    expect(log).toContain("relato #1 aprovado a 1.1 km");
    expect(log).toContain("Tatu(relato #2 com status=Pendente)");
    expect(log).toContain("4 relato(s) aprovado(s) fora do raio");
  });
});
