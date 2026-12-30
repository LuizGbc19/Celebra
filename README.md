# APP celebra (PWA 2027 — v2)

Aplicativo oficial da **Comunidade Evangélica Luz e Esperança para o Brasil (celebra)**, integrado ao Google Sheets (`CELEBRA_DB - App 2027`) e Google Drive via Google Apps Script.

## Novidades desta versão (v2)
- **Ícone Oficial (`CelebraCruz`):** Ícones PWA gerados diretamente da arte oficial (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` e `favicon.png`).
- **Bíblia Offline em JSON (`pt_nbv.json`):** Leitor completo da **Nova Bíblia Viva (NBV)** com os 66 livros funcionando 100% offline, busca por referência (ex.: `João 3:16`, `pv 2:6`) e busca por palavra-chave em todos os versículos. Para trocar ou atualizar a tradução no futuro, basta substituir o arquivo `pt_nbv.json` mantendo a mesma estrutura JSON.
- **Pedidos de Oração:** Integrado ao formulário `https://forms.gle/N2mFzpa1ERgid4UaA` no atalho rápido da Home, no card dedicado de Intercessão e na aba Celebra > Localização (também aceita a chave opcional `oracao_url` em `config_home` caso deseje mudar o link pela planilha).
- **Filtro Adultos e Kids em Momentos de Sabedoria:** Seletor **Todos | Adultos | Kids** combinado com busca e categorias.
  - **Na planilha `sabedoria`:** você pode adicionar uma coluna opcional chamada `publico` com os valores `Adultos` ou `Kids`. Mesmo sem essa coluna, o app classifica automaticamente como **Kids** qualquer item cuja `categoria`, `titulo` ou `id` contenha *Kids*, *Infantil*, *Pequenos* ou *Crianças*.

## Como publicar (GitHub + Vercel)
1. Extraia o ZIP e envie os arquivos da raiz (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `pt_nbv.json`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon.png`) para o repositório no GitHub.
2. Na **Vercel**, o deploy será atualizado automaticamente (ou importe o repositório como projeto estático).
