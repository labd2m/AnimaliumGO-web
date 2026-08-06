import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Inicializa as variáveis de ambiente (arquivo .env)
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Middlewares básicos
app.use(cors());
app.use(express.json());

// Rota de teste
app.get('/', (req, res) => {
    res.send('Servidor do Animálium GO rodando com sucesso!');
});

// Inicialização do servidor
app.listen(port, () => {
    console.log(`Servidor rodando na porta ${port}`);
});