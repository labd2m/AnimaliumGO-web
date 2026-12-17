# Animálium GO — API

API REST do **Animálium GO**, um jogo Android de exploração da fauna da Zona da Mata Mineira. A API concentra as regras de negócio do jogo e é a única porta de acesso ao banco de dados, tanto para o [aplicativo](https://github.com/labd2m/AnimaliumGo) quanto para o [painel web](https://animalium-go-web.vercel.app/), em que especialistas cadastram as espécies, validam os relatos de avistamento (VGI) e criam eventos.

## Sumário

* [Arquitetura](#arquitetura)
* [Recursos da API](#recursos-da-api)
* [Regras de negócio](#regras-de-negócio)
* [Modelo de dados](#modelo-de-dados)
* [Como executar](#como-executar)
* [Testes](#testes)

## Arquitetura

A API segue a arquitetura em camadas, no fluxo *Controller → Service → Repository*:

<div align="center">
  <img width="45%" src="docs/arquitetura_camadas.png" alt="Arquitetura em camadas">
</div>

* **Controllers** tratam as requisições HTTP.
* **Services** concentram as regras de negócio (catalogação, relatos VGI, eventos, ovos, experiência, importação de espécies).
* **Repositories** fazem o acesso ao banco pelo Prisma.
* **Supabase** fornece o PostgreSQL, a autenticação (Supabase Auth) e o armazenamento das imagens (Storage).

```
├── prisma/            Esquema do banco e histórico de migrações
├── src/
│   ├── controllers/   Tratamento das requisições HTTP
│   ├── services/      Regras de negócio
│   ├── repositories/  Acesso ao banco (Prisma)
│   ├── routes/        Mapeamento dos endpoints
│   ├── middlewares/   authMiddleware, adminMiddleware e uploadMiddleware
│   ├── integrations/  Clientes do Prisma e do Supabase
│   └── utils/         Validação de dados e compressão de imagens
├── tests/             Testes unitários e de integração
└── docs/              Diagramas
```

**Tecnologias:** Node.js 22, Express, TypeScript, Prisma, Supabase, Multer e Sharp (imagens), SheetJS (planilhas), Vitest e Supertest.

[▲ voltar ao sumário](#sumário)

## Recursos da API

Todas as rotas têm o prefixo `/api`. Há três níveis de acesso: **público** (sem login), **autenticado** (com *token* de acesso) e **administrador**.

| Recurso | Rota base | Operações | Acesso |
|---|---|---|---|
| Autenticação | `/auth` | Login, cadastro e renovação de sessão | Público |
| Usuários | `/usuarios` | Consultar, editar e excluir a própria conta, alterar a senha e informar ações que rendem experiência | Autenticado |
| | | Listar todos os usuários | Administrador |
| Espécies | `/animais` | Listar e consultar espécies | Público |
| | | Cadastrar, editar, excluir e importar por planilha | Administrador |
| *Presets* de habitat | `/presets` | Listar e consultar | Público |
| | | Criar e excluir | Administrador |
| Eventos | `/eventos` | Listar, consultar e obter os eventos ativos | Autenticado |
| | | Criar, editar e excluir | Administrador |
| Relatos VGI | `/vgi` | Enviar relato com foto, consultar os próprios e obter os aprovados | Autenticado |
| | | Listar todos e avaliar | Administrador |
| Catalogações | `/capturas` | Registrar uma catalogação ou troca e consultar as próprias | Autenticado |
| Ovos | `/ovos` | Consultar os próprios ovos, pegar, incubar e registrar a distância caminhada | Autenticado |
| Rotas | `/rotas` | Rota a pé até um animal ou UFVStop, intermediando a API Directions | Autenticado |

Antes de chegar ao *Controller*, a requisição passa pelos *middlewares*: o `authMiddleware` valida o *token* no Supabase Auth, o `adminMiddleware` verifica a permissão de administrador e o `uploadMiddleware` aceita apenas imagens de até 5 MB.

[▲ voltar ao sumário](#sumário)

## Regras de negócio

* **Experiência:** o aplicativo só informa a ação realizada, e o servidor define o XP. São 20 XP por catalogação, 50 por visita a uma UFVStop, 100 por ovo chocado e 200 por relato VGI aprovado. O jogador sobe de nível ao acumular 1000 vezes o nível atual, até o nível 40.
* **Catalogação:** só é aceita se o local estiver dentro de uma zona de habitat da espécie (ou perto de um relato VGI aprovado) e se o horário for compatível com o hábito da espécie, com tolerância de 30 minutos. Durante um evento, as espécies do evento são aceitas fora dessas condições.
* **Relatos VGI:** o jogador só pode relatar espécies que já catalogou. Relatos de jogadores no nível 10 ou acima já entram aprovados. Os demais ficam pendentes até a avaliação de um administrador. A aprovação concede 200 XP e a rejeição retira 200 XP. O administrador pode rever uma decisão, e a revisão desfaz o XP anterior e aplica o novo (400 XP).
* **Sorteio de aparições:** é feito no aplicativo. A API fornece o catálogo de espécies com as zonas de habitat, os eventos e as coordenadas dos relatos aprovados, sem foto nem autor.
* **Ovos:** o servidor soma a distância caminhada e, na eclosão, sorteia uma espécie de ave.
* **Exclusão de conta:** apaga os registros do usuário, os relatos e as fotos dos relatos no Storage.

<div align="center">
  <img width="100%" src="docs/atividade_vgi.png" alt="Diagrama de atividade do envio e da validação de um relato VGI">
</div>

[▲ voltar ao sumário](#sumário)

## Modelo de dados

O banco tem 11 entidades. `Usuario` e `Animal` são centrais, `AnimalUsuario` registra as catalogações, `ReportVGI` guarda os relatos, `Evento` e `EventoAnimal` definem os eventos, e as zonas de habitat são retângulos guardados em `RetanguloEnvolvente`, `RetanguloEvento` e `RetanguloPreset`.

<div align="center">
  <img width="100%" src="docs/diagrama_er.png" alt="Diagrama entidade-relacionamento">
</div>

[▲ voltar ao sumário](#sumário)

## Como executar

**Requisitos:** Node.js 22.12 ou superior e um projeto no Supabase.

```bash
cp .env.example .env      # preencha as variáveis abaixo
npm install
npx prisma migrate deploy # aplica as migrações no banco
npm run dev               # http://localhost:3333/api
```

| Variável | Descrição |
|---|---|
| `PORT` | Porta da API (padrão 3333) |
| `FRONTEND_URL` | Endereço do painel, liberado no CORS |
| `DATABASE_URL` e `DIRECT_URL` | Conexões do PostgreSQL do Supabase (com e sem pooler) |
| `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` | Endereço e chave de serviço do projeto Supabase |
| `GOOGLE_API_KEY` | Chave da API Directions |

Para produção: `npm run build` e `npm start`. As migrações não rodam no build, então aplique `npx prisma migrate deploy` antes de publicar uma versão que altere o banco.

[▲ voltar ao sumário](#sumário)

## Testes

Os testes usam o banco e o Supabase simulados, então não precisam de `.env`.

```bash
npm test               # 340 testes: 208 unitários e 132 de integração
npm run test:coverage  # 91% das linhas e 85% dos desvios condicionais
npm run typecheck
```

---

Desenvolvido por Pedro Henrique Barbosa Carvalho como Trabalho de Conclusão de Curso em Ciência da Computação na UFV, no laboratório LABD2M, com orientação do Prof. Lucas Francisco da Matta Vegi e coorientação da Profa. Sirlene Souza Rodrigues Sartori (Departamento de Biologia Animal).
