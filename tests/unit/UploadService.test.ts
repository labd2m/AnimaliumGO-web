import { describe, expect, it } from "vitest";
import { UploadService } from "../../src/services/UploadService";
import { storageBucket, supabaseMock, PUBLIC_URL } from "../mocks";

const service = new UploadService();

const file = {
  originalname: "minha foto linda.png",
  buffer: Buffer.from("img"),
  mimetype: "image/png",
} as Express.Multer.File;

describe("UploadService.uploadImage", () => {
  it("envia ao bucket com nome sem espaços e retorna a URL pública", async () => {
    const url = await service.uploadImage(file, "vgi-fotos");

    expect(url).toBe(PUBLIC_URL);
    expect(supabaseMock.storage.from).toHaveBeenCalledWith("vgi-fotos");
    const [fileName, , options] = storageBucket.upload.mock.calls[0]!;
    expect(fileName).toMatch(/^\d+-minha_foto_linda\.jpg$/);
    expect(options).toMatchObject({ contentType: "image/jpeg", upsert: false });
  });

  it("propaga erro do storage", async () => {
    storageBucket.upload.mockResolvedValue({ data: null, error: { message: "quota" } });
    await expect(service.uploadImage(file, "vgi-fotos")).rejects.toThrow(
      "Erro ao fazer upload para o Supabase: quota",
    );
  });
});
