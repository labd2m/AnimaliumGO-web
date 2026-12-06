import { supabase } from "../integrations/supabase";
import { comprimirImagem } from "../utils/imagem";

// Fotos VGI: lado maior suficiente para o validador identificar a espécie
const MAX_LADO_UPLOAD = 1280;

export class UploadService {
  async uploadImage(
    file: Express.Multer.File,
    bucketName: string,
  ): Promise<string> {
    if (!file) {
      throw new Error("Nenhum arquivo fornecido.");
    }

    // Rede de segurança: o app já comprime, mas versões antigas (ou outros clientes) não
    const imagemLeve = await comprimirImagem(file.buffer, MAX_LADO_UPLOAD);

    const nomeBase = file.originalname.replace(/\.[^.]*$/, "").replace(/\s+/g, "_");
    const uniqueFileName = `${Date.now()}-${nomeBase}.jpg`;

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(uniqueFileName, imagemLeve, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (error) {
      throw new Error(`Erro ao fazer upload para o Supabase: ${error.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(uniqueFileName);

    return publicUrlData.publicUrl;
  }
}
