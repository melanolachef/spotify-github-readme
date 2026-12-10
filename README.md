# spotify-github-readme

Card SVG dinâmico do Spotify (**Now Playing / Last Played**) para README de perfil do GitHub, construído em TypeScript com **zero dependências de runtime** para Vercel Serverless Functions.

Visual sincronizado com o tema padrão **`shinji`** (e demais temas `dark`, `light`, `tokyonight`, `catppuccin`) de [`melanolachef/github-stats`](https://github.com/melanolachef/github-stats).

## Parâmetros de Query (`/api/spotify`)

| Parâmetro | Valores | Padrão | Descrição |
| --- | --- | --- | --- |
| `theme` | `shinji`, `dark`, `light`, `tokyonight`, `catppuccin` | `shinji` | Paleta de cores do card |
| `compact` | `true`, `false` | `false` | Variante compacta (`360x88`) ou padrão (`460x148`) |
| `progress` | `true`, `false` | `true` | Exibe ou oculta a barra de progresso no modo padrão |

## Setup Rápido

1. Crie um app no [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) e adicione a Redirect URI:
   ```text
   http://127.0.0.1:8888/callback
   ```
2. Copie `.env.example` para `.env.local` e preencha `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET`.
3. Gere o `SPOTIFY_REFRESH_TOKEN` localmente:
   ```bash
   npm run token
   ```
4. Cadastre `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` e `SPOTIFY_REFRESH_TOKEN` nas Environment Variables da Vercel e faça deploy.

## Desenvolvimento e Testes

```bash
npm test
npm run typecheck
npm run dev
```
