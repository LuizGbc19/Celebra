# APP celebra (PWA 2027 — v3)

Aplicativo oficial da **Comunidade Evangélica Luz e Esperança para o Brasil (celebra)**, integrado ao Google Sheets (`CELEBRA_DB - App 2027`) e Google Drive via Google Apps Script.

## Novidades desta versão (v3)
- **Ícone Oficial (`CelebraCruz`):** Ícones PWA gerados diretamente da arte oficial (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` e `favicon.png`).
- **Bíblia Offline em JSON (`pt_nbv.json`):** Leitor completo da **Nova Bíblia Viva (NBV)** com os 66 livros funcionando 100% offline, busca por referência (ex.: `João 3:16`, `pv 2:6`) e busca por palavra-chave em todos os versículos. Para trocar ou atualizar a tradução no futuro, basta substituir o arquivo `pt_nbv.json` mantendo a mesma estrutura JSON.
- **Pedidos de Oração:** Integrado ao formulário `https://forms.gle/N2mFzpa1ERgid4UaA` no atalho rápido da Home, no card dedicado de Intercessão e na aba Celebra > Localização (também aceita a chave opcional `oracao_url` em `config_home` caso deseje mudar o link pela planilha).
- **Filtro Adultos e Kids em Momentos de Sabedoria:** Seletor **Todos | Adultos | Kids** combinado com busca e categorias.
  - **Na planilha `sabedoria`:** você pode adicionar uma coluna opcional chamada `publico` com os valores `Adultos` ou `Kids`. Mesmo sem essa coluna, o app classifica automaticamente como **Kids** qualquer item cuja `categoria`, `titulo` ou `id` contenha *Kids*, *Infantil*, *Pequenos* ou *Crianças*.

## Como publicar (GitHub + Vercel)
1. Extraia o ZIP e envie os arquivos da raiz (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `pt_nbv.json`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon.png`) para o repositório no GitHub.
2. Na **Vercel**, o deploy será atualizado automaticamente (ou importe o repositório como projeto estático).

## Novidades da v3
- **Player de Vídeo para Google Drive e YouTube:** Basta colar o link do Google Drive (compartilhado como *Qualquer pessoa com o link*) ou do YouTube na aba `videos` (`youtube_url`) ou na aba `sabedoria` (`video_url`). O vídeo reproduz diretamente dentro da página e a miniatura do Drive é carregada automaticamente quando `thumbnail_url` estiver vazio.
- **Ajuste na aba Celebra → Localização:** Removido o botão *Pedidos de Oração* da barra de ações do endereço, mantendo apenas *Abrir no Google Maps*, *Abrir no Waze* e *Copiar endereço* (os Pedidos de Oração continuam em destaque na tela inicial).

## Novidades da v4
- **Pasta de Vídeos do Google Drive (Lista Direta):** Na aba `videos` da planilha, basta colar o link de uma pasta do Google Drive (`https://drive.google.com/drive/folders/...`) na coluna `youtube_url`. O novo `apps-script/Code.gs` lê automaticamente todos os vídeos da pasta (do mais recente para o mais antigo), usa o nome do arquivo como título, carrega a miniatura e reproduz direto na página.

## Novidades da v5
- **Correção da Agenda (`30/12/1899`):** `Code.gs` agora usa `getDisplayValues()` para preservar exatamente os horários (`10:00`, `09:00`, `19:00`) e textos da planilha.
- **Correção das Galerias de Fotos:** `app.js` e `Code.gs` agora extraem automaticamente o ID da pasta do Google Drive mesmo quando o link completo (`https://drive.google.com/drive/folders/...`) é colado na coluna `drive_folder_id`.
- **Nova Aba Agenda:** Divide automaticamente os eventos em **Próximos** (incluindo cultos fixos recorrentes com tag `Fixo`) e **Já Passaram** (eventos com data anterior a hoje ou status `passado`/`encerrado`). A Home exibe apenas os próximos e fixos.
- **Nova Aba Formulários:** Reúne **Pedido de Oração** (https://forms.gle/N2mFzpa1ERgid4UaA) e **Pedido de Célula** (https://forms.gle/7PwTAxKiqkyzgQEf6), com suporte opcional à aba `formularios` na planilha.
