-- Remove campos herdados do Pokémon GO Clone que nada mais usa e acrescenta o atributo de chuva.

-- Evolução de criaturas (desativada no Animálium GO)
ALTER TABLE "Animal" DROP CONSTRAINT "Animal_idAnimalBase_fkey";

-- A sessão é controlada pelos tokens; o app guarda a sua própria marcação localmente
ALTER TABLE "Usuario" DROP COLUMN "temSessao";

-- "mapa" nunca foi preenchido e "fonte"/"origem" da planilha não são usados pelo jogo.
-- "favorecidoPelaChuva" dobra os bilhetes da espécie no sorteio quando chove
ALTER TABLE "Animal" DROP COLUMN "idAnimalBase",
DROP COLUMN "mapa",
DROP COLUMN "fonte",
DROP COLUMN "origem",
ADD COLUMN     "favorecidoPelaChuva" BOOLEAN NOT NULL DEFAULT false;

-- Bloqueio de registro nunca foi usado
ALTER TABLE "AnimalUsuario" DROP COLUMN "estaBloqueado";
