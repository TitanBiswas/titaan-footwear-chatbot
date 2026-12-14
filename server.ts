// Production server (Render or any Node host): serves dist/ and the /api functions.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chat from './api/chat';
import identify from './api/identify';
import transcribe from './api/transcribe';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const app = express();

app.all('/api/chat', (req, res) => void chat(req, res));
app.all('/api/identify', (req, res) => void identify(req, res));
app.all('/api/transcribe', (req, res) => void transcribe(req, res));

app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Listening on ${port}`));
