# APP celebra (PWA 2027)

Aplicativo oficial da **Comunidade Evangélica Luz e Esperança para o Brasil (celebra)**, integrado ao Google Sheets (`CELEBRA_DB - App 2027`) e Google Drive via Google Apps Script.

## O que está incluído
- **Identidade Visual 2027:** Paleta oficial (`#F3F1E6`, `#122645`, `#3D6E8E`), modo claro e escuro com alternância automática do logo oficial (`logo_claro_url` e `logo_escuro_url`) e tipografia (`New Spirit` / `Fraunces`, `Montserrat` e `Lora`).
- **5 Abas Principais:**
  1. **Início:** Versículo da Semana, Destaque do Mês, Atalhos Rápidos e Agenda.
  2. **Sabedoria:** Cards de *Momento de Sabedoria* com busca, filtro por categoria, alternância Card/Lista e **modal de leitura** com ajuste de fonte (`A-`/`A+`), link de PDF, vídeo e compartilhamento.
  3. **Mídia:** Galerias de **Fotos** (lidas do Google Drive via `drive_folder_id`, com lightbox) e **Vídeos** (player do YouTube integrado).
  4. **Bíblia:** Leitor completo (66 livros, tradução Almeida), busca por referência, ajuste de fonte e cópia rápida ao tocar no versículo.
  5. **Celebra:** Sub-abas **Nossa História** (linha do tempo) e **Localização** (mapa incorporado, Google Maps, Waze, Instagram, WhatsApp e cópia de endereço).
- **Endpoint Integrado:** `https://script.google.com/macros/s/AKfycbw8XKSdpnB1noLf5w1GSr14NzSoMdM1WagP8S6Xy1x0HD1ja-QE_Kd8kk6o_jjem3Sl/exec`

## Como publicar (GitHub + Vercel)
1. Extraia o ZIP e envie os arquivos da raiz (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `icon.svg`) para um repositório no GitHub.
2. Importe o repositório na **Vercel** (Framework Preset: *Other* / Static) e clique em **Deploy**.
3. No Google Apps Script da planilha `CELEBRA_DB - App 2027`, confirme se o código em `apps-script/Code.gs` está atualizado (especialmente se quiser usar o carregamento automático de fotos por pasta do Drive).
