import { supabase } from "../integrations/supabase";

export class UploadService {
  async uploadImage(
    file: Express.Multer.File,
    bucketName: string,
  ): Promise<string> {
    if (!file) {
      throw new Error("Nenhum arquivo fornecido.");
    }

    const uniqueFileName = `${Date.now()}-${file.originalname.replace(/\s+/g, "_")}`;

    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(uniqueFileName, file.buffer, {
        contentType: file.mimetype,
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
