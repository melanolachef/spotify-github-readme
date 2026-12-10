#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const HOST = '127.0.0.1';
const PORT = 8888;
const REDIRECT_URI = `http://${HOST}:${PORT}/callback`;
const SCOPES = ['user-read-currently-playing', 'user-read-recently-played'].join(' ');

function loadEnvFile(filename) {
  const filePath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const separator = trimmed.indexOf('=');
    if (separator === -1) {
      continue;
    }
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function resolveCredentials() {
  loadEnvFile('.env.local');
  loadEnvFile('.env');

  let clientId = process.env.SPOTIFY_CLIENT_ID?.trim() ?? '';
  let clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim() ?? '';

  if (!clientId || !clientSecret) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!clientId) {
        clientId = (await rl.question('SPOTIFY_CLIENT_ID: ')).trim();
      }
      if (!clientSecret) {
        clientSecret = (await rl.question('SPOTIFY_CLIENT_SECRET: ')).trim();
      }
    } finally {
      rl.close();
    }
  }

  if (!clientId || !clientSecret) {
    console.error('\nErro: SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET são obrigatórios.');
    process.exit(1);
  }

  return { clientId, clientSecret };
}

function htmlPage(title, body) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      background: #0e0d11; color: #f3eee6;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    }
    .card {
      max-width: 520px; padding: 28px; border-radius: 10px;
      border: 1px solid #3a3122; background: #15131a;
      box-shadow: 0 12px 32px rgba(0,0,0,0.4);
    }
    h1 { margin: 0 0 12px; color: #f2c249; font-size: 20px; }
    p { margin: 0; color: #a1988e; line-height: 1.5; }
    code { color: #e04754; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${body}</p>
  </div>
</body>
</html>`;
}

async function exchangeCodeForTokens({ clientId, clientSecret, code }) {
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
    }),
  });

  const payload = await response.json();
  if (!response.ok || !payload.refresh_token) {
    throw new Error(`Falha ao trocar código pelo refresh token (${response.status}): ${JSON.stringify(payload)}`);
  }

  return payload;
}

async function main() {
  const { clientId, clientSecret } = await resolveCredentials();
  const state = crypto.randomBytes(16).toString('hex');

  const authUrl = new URL('https://accounts.spotify.com/authorize');
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('scope', SCOPES);
  authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('show_dialog', 'true');

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
    if (reqUrl.pathname !== '/callback') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const error = reqUrl.searchParams.get('error');
    const code = reqUrl.searchParams.get('code');
    const returnedState = reqUrl.searchParams.get('state');

    if (error) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(htmlPage('Autorização cancelada', `O Spotify retornou: <code>${error}</code>.`));
      server.close(() => process.exit(1));
      return;
    }

    if (!code || returnedState !== state) {
      res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(htmlPage('Estado inválido', 'Parâmetro <code>state</code> ou <code>code</code> inválido. Tente novamente.'));
      server.close(() => process.exit(1));
      return;
    }

    try {
      const tokens = await exchangeCodeForTokens({ clientId, clientSecret, code });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(
        htmlPage(
          'Refresh Token gerado!',
          'Você já pode fechar esta aba e copiar o <code>SPOTIFY_REFRESH_TOKEN</code> exibido no terminal.',
        ),
      );

      console.log('\n==============================================================');
      console.log('SPOTIFY_REFRESH_TOKEN gerado com sucesso:\n');
      console.log(`SPOTIFY_REFRESH_TOKEN=${tokens.refresh_token}`);
      console.log('==============================================================\n');

      server.close(() => process.exit(0));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(htmlPage('Erro na troca do token', 'Verifique os logs no terminal.'));
      console.error(`\nErro: ${msg}`);
      server.close(() => process.exit(1));
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`\nServidor OAuth local aguardando em ${REDIRECT_URI}`);
    console.log('\n1. Certifique-se de que essa Redirect URI está cadastrada no Spotify Developer Dashboard.');
    console.log('2. Abra a URL abaixo no navegador e autorize sua conta:\n');
    console.log(authUrl.toString());
    console.log('');
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
