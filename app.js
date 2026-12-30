/* ==========================================================================
   APP CELEBRA — PWA 2027 (v5)
   - Integração Google Apps Script (CELEBRA_DB - App 2027)
   - 7 Abas: Início, Agenda, Sabedoria, Mídia, Bíblia (NBV offline), Formulários, Celebra
   - Correção de horários da agenda (sem "30/12/1899") e separação Próximos vs Já Passaram
   - Correção de galerias de fotos aceitando link completo ou ID da pasta do Drive
   ========================================================================== */

const API_URL = "https://script.google.com/macros/s/AKfycbw8XKSdpnB1noLf5w1GSr14NzSoMdM1WagP8S6Xy1x0HD1ja-QE_Kd8kk6o_jjem3Sl/exec";
const DEFAULT_PRAYER_URL = "https://forms.gle/N2mFzpa1ERgid4UaA";
const DEFAULT_CELL_URL = "https://forms.gle/7PwTAxKiqkyzgQEf6";
const CACHE_KEY = "celebra_db_cache_v2027_5";
const THEME_KEY = "celebra_theme_v2027";

const state = {
  db: null,
  bible: [],
  sabedoriaAudience: "Todos",
  sabedoriaCat: "Todos",
  sabedoriaView: "cards",
  galeriasCat: "Todos",
  videosCat: "Todos",
  modalFontSize: 1.02,
  bibleFontSize: 1.04,
  currentBookIdx: 19,
  currentChapter: 2,
  highlightVerse: null
};

const FALLBACK_DB = {
  config_home: {
    nome_igreja: "celebra",
    nome_completo: "Comunidade Evangélica Luz e Esperança para o Brasil",
    versiculo_semana_texto: "Eu sou o Alfa e o Ômega, o Princípio e o Fim. A quem quer que tiver sede, de graça lhe darei da fonte da água da vida.",
    versiculo_semana_ref: "Apocalipse 21:6",
    destaque_mes_titulo: "Momento de Sabedoria — Doutrinas",
    destaque_mes_subtitulo: "Janeiro de 2027",
    logo_claro_url: "",
    logo_escuro_url: "",
    oracao_url: DEFAULT_PRAYER_URL,
    celula_url: DEFAULT_CELL_URL
  },
  sabedoria: [
    {
      id: "2027-01-doutrinas",
      publico: "Adultos",
      mes_ano: "Janeiro de 2027",
      categoria: "Doutrinas",
      titulo: "Fundamentos da Sabedoria",
      referencia: "Provérbios 2:6",
      texto_resumo: "Porque o Senhor dá a sabedoria; da sua boca procedem o conhecimento e o entendimento.",
      texto_completo: "Estudo introdutório sobre as doutrinas bíblicas que sustentam a fé cristã e a caminhada diária da comunidade.",
      capa_url: "",
      pdf_url: "",
      video_url: "",
      status: "publicado"
    }
  ],
  galerias: [],
  videos: [],
  agenda: [
    {
      id: "ag-01",
      data: "Todos os domingos",
      dia_semana: "Domingo",
      horario: "10:00",
      evento: "Culto",
      local: "Templo Principal",
      descricao: "Culto dominical com louvor e ministração da Palavra.",
      status: "publicado"
    },
    {
      id: "ag-02",
      data: "Todos os domingos de Janeiro",
      dia_semana: "Domingo",
      horario: "09:00",
      evento: "Momentos de Sabedoria",
      local: "Templo Principal",
      descricao: "Início da série especial de estudos de Janeiro de 2027.",
      status: "publicado"
    },
    {
      id: "ag-03",
      data: "Todas as Quintas",
      dia_semana: "Quinta",
      horario: "19:00",
      evento: "Célula",
      local: "Casa Pastor",
      descricao: "Células semanais para adoração a Deus.",
      status: "publicado"
    }
  ],
  historia: [
    {
      ordem: 1,
      ano_periodo: "Origem",
      titulo: "O Começo da Caminhada",
      texto: "História de como nasceu a Comunidade Evangélica Luz e Esperança para o Brasil.",
      foto_url: ""
    },
    {
      ordem: 2,
      ano_periodo: "2027",
      titulo: "Nova Identidade e Expansão",
      texto: "Lançamento da identidade visual 2027 e do aplicativo oficial da celebra.",
      foto_url: ""
    }
  ],
  localizacao: {
    endereco_completo: "Rua Castelo de Leça, 499 - Jardim Soares, São Paulo - SP",
    cep: "08460-161",
    horario_cultos: "Domingos às 10:00",
    google_maps_url: "https://maps.app.goo.gl/w3S7aYJpVM1RCVF6A",
    waze_url: "https://waze.com/ul?q=Rua+Castelo+de+Leca+499+Sao+Paulo",
    maps_embed_url: "",
    instagram_url: "",
    whatsapp_url: ""
  },
  formularios: []
};

// ==================== UTILITÁRIOS ====================
function toDirectImageUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed.startsWith("http")) return "";
  const matchFile = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (matchFile && matchFile[1]) return `https://lh3.googleusercontent.com/d/${matchFile[1]}`;
  const matchOpen = trimmed.match(/drive\.google\.com\/(?:open|uc)\?.*id=([^&]+)/);
  if (matchOpen && matchOpen[1]) return `https://lh3.googleusercontent.com/d/${matchOpen[1]}`;
  return trimmed;
}

function extractDriveFolderId(input) {
  if (!input || typeof input !== "string") return "";
  const str = input.trim();
  if (!str || str.includes("COLOQUE_O_ID")) return "";
  const mFolder = str.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  if (mFolder && mFolder[1]) return mFolder[1];
  const mId = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (mId && mId[1]) return mId[1];
  return str.split("?")[0].split("#")[0].trim();
}

function extractIframeSrc(value) {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (trimmed.includes("<iframe")) {
    const match = trimmed.match(/src=["']([^"']+)["']/i);
    return match ? match[1] : "";
  }
  return trimmed.startsWith("http") ? trimmed : "";
}

function extractYouTubeId(url) {
  if (!url || typeof url !== "string") return "";
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : "";
}

function extractDriveFileId(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  const matchFile = trimmed.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (matchFile && matchFile[1]) return matchFile[1];
  const matchOpen = trimmed.match(/drive\.google\.com\/(?:open|uc)\?.*id=([^&]+)/);
  if (matchOpen && matchOpen[1]) return matchOpen[1];
  return "";
}

function getVideoEmbedUrl(url) {
  const ytId = extractYouTubeId(url);
  if (ytId) return `https://www.youtube.com/embed/${ytId}?autoplay=1`;
  const driveId = extractDriveFileId(url);
  if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;
  return "";
}

function isPublished(item) {
  if (!item) return false;
  if (!("status" in item) || !item.status) return true;
  const st = String(item.status).trim().toLowerCase();
  return st === "publicado";
}

function normalizeKeyValueSheet(raw) {
  if (!raw) return {};
  if (!Array.isArray(raw) && typeof raw === "object") return raw;
  const obj = {};
  raw.forEach((row) => {
    if (row && row.chave) obj[String(row.chave).trim()] = row.valor ?? "";
  });
  return obj;
}

function normalizePayload(raw) {
  const data = raw?.data || raw || {};
  return {
    config_home: {
      ...FALLBACK_DB.config_home,
      ...normalizeKeyValueSheet(data.config_home || data.config || data.home)
    },
    sabedoria: Array.isArray(data.sabedoria) ? data.sabedoria : FALLBACK_DB.sabedoria,
    galerias: Array.isArray(data.galerias) ? data.galerias : FALLBACK_DB.galerias,
    videos: Array.isArray(data.videos) ? data.videos : FALLBACK_DB.videos,
    agenda: Array.isArray(data.agenda) ? data.agenda : FALLBACK_DB.agenda,
    historia: Array.isArray(data.historia) ? data.historia : FALLBACK_DB.historia,
    localizacao: {
      ...FALLBACK_DB.localizacao,
      ...normalizeKeyValueSheet(data.localizacao)
    },
    formularios: Array.isArray(data.formularios) ? data.formularios : []
  };
}

function normalizeText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

// Limpa horários corrompidos por versão antiga do Apps Script (ex.: "30/12/1899" ou ISO 1899)
function formatAgendaHorario(raw) {
  const str = String(raw || "").trim();
  if (!str) return "--:--";
  if (str === "30/12/1899" || str === "31/12/1899") return "Horário";
  const isoMatch = str.match(/1899-12-3[01]T(\d{2}:\d{2})/);
  if (isoMatch) return isoMatch[1];
  const hhmm = str.match(/^(\d{1,2}:\d{2})/);
  if (hhmm) return hhmm[1];
  return str;
}

// Interpreta uma data específica ("DD/MM/YYYY" ou "YYYY-MM-DD") para classificar Próximo vs Passado
function parseSpecificDate(str) {
  if (!str) return null;
  const s = String(str).trim();
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) {
    const d = new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function classifyAgendaItem(item) {
  const st = normalizeText(item.status || "publicado");
  if (st === "passado" || st === "encerrado" || st === "realizado") {
    return { bucket: "past", isFixed: false, dateObj: parseSpecificDate(item.data) };
  }
  const parsed = parseSpecificDate(item.data);
  if (!parsed) {
    // Texto recorrente/fixo (ex.: "Todos os domingos", "Todas as Quintas")
    return { bucket: "upcoming", isFixed: true, dateObj: null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (parsed < today) {
    return { bucket: "past", isFixed: false, dateObj: parsed };
  }
  return { bucket: "upcoming", isFixed: false, dateObj: parsed };
}

function getStudyAudience(item) {
  const explicit = normalizeText(item.publico || item.faixa || "");
  if (explicit) {
    if (/(kid|infantil|pequeno|crianca|criancas)/.test(explicit)) return "Kids";
    if (/(adulto|geral|jovem)/.test(explicit)) return "Adultos";
  }
  const combined = normalizeText(`${item.categoria || ""} ${item.titulo || ""} ${item.id || ""}`);
  if (/(kid|infantil|pequeno|crianca|criancas)/.test(combined)) return "Kids";
  return "Adultos";
}

// ==================== TEMA & LOGO OFICIAL ====================
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(current === "dark" ? "light" : "dark");
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  document.getElementById("iconSun").classList.toggle("hidden", theme !== "dark");
  document.getElementById("iconMoon").classList.toggle("hidden", theme === "dark");
  document.querySelector('meta[name="theme-color"]').setAttribute(
    "content",
    theme === "dark" ? "#122645" : "#F3F1E6"
  );
  updateHeaderLogo();
}

function updateHeaderLogo() {
  const cfg = state.db?.config_home || FALLBACK_DB.config_home;
  const theme = document.documentElement.getAttribute("data-theme") || "light";
  const rawUrl = theme === "dark" ? cfg.logo_escuro_url : cfg.logo_claro_url;
  const directUrl = toDirectImageUrl(rawUrl);

  const img = document.getElementById("brandLogoImg");
  const fallback = document.getElementById("brandLogoFallback");

  if (directUrl) {
    img.src = directUrl;
    img.onload = () => {
      img.classList.remove("hidden");
      fallback.classList.add("hidden");
    };
    img.onerror = () => {
      img.classList.add("hidden");
      fallback.classList.remove("hidden");
    };
  } else {
    img.classList.add("hidden");
    fallback.classList.remove("hidden");
  }
}

// ==================== NAVEGAÇÃO ====================
function switchTab(tabName) {
  document.querySelectorAll(".tab-view").forEach((el) => el.classList.remove("active"));
  document.getElementById(`tab-${tabName}`)?.classList.add("active");
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setAgendaSubtab(sub) {
  document.getElementById("segAgendaProximos").classList.toggle("active", sub === "proximos");
  document.getElementById("segAgendaPassados").classList.toggle("active", sub === "passados");
  document.getElementById("agendaProximosView").classList.toggle("hidden", sub !== "proximos");
  document.getElementById("agendaPassadosView").classList.toggle("hidden", sub !== "passados");
}

function setMidiaSubtab(sub) {
  document.getElementById("segFotos").classList.toggle("active", sub === "fotos");
  document.getElementById("segVideos").classList.toggle("active", sub === "videos");
  document.getElementById("midiaFotosView").classList.toggle("hidden", sub !== "fotos");
  document.getElementById("midiaVideosView").classList.toggle("hidden", sub !== "videos");
}

function openMediaSubtab(sub) {
  switchTab("midia");
  setMidiaSubtab(sub);
}

function setCelebraSubtab(sub) {
  document.getElementById("segHistoria").classList.toggle("active", sub === "historia");
  document.getElementById("segLocalizacao").classList.toggle("active", sub === "localizacao");
  document.getElementById("celebraHistoriaView").classList.toggle("hidden", sub !== "historia");
  document.getElementById("celebraLocalizacaoView").classList.toggle("hidden", sub !== "localizacao");
}

function openCelebraSubtab(sub) {
  switchTab("celebra");
  setCelebraSubtab(sub);
}

// ==================== SINCRONIZAÇÃO COM GOOGLE APPS SCRIPT ====================
async function syncData(manual = false) {
  const refreshBtn = document.getElementById("refreshBtn");
  const banner = document.getElementById("syncBanner");
  refreshBtn.classList.add("spinning");
  if (manual) banner.classList.remove("hidden");

  try {
    const res = await fetch(`${API_URL}?action=all&t=${Date.now()}`, {
      method: "GET",
      redirect: "follow"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    state.db = normalizePayload(json);
    localStorage.setItem(CACHE_KEY, JSON.stringify(state.db));
    renderAll();
    if (manual) showToast("Conteúdo atualizado!");
  } catch (err) {
    console.warn("Falha ao sincronizar com Apps Script:", err);
    if (manual) showToast("Usando dados em cache (sem conexão).");
  } finally {
    refreshBtn.classList.remove("spinning");
    banner.classList.add("hidden");
  }
}

// ==================== RENDERIZAÇÃO GERAL ====================
function renderAll() {
  updateHeaderLogo();
  renderHome();
  renderAgendaTab();
  renderSabedoria();
  renderGalerias();
  renderVideos();
  renderFormularios();
  renderHistoria();
  renderLocalizacao();
}

function getPartitionedAgenda() {
  const all = (state.db.agenda || []).filter((item) => {
    if (!item) return false;
    const st = normalizeText(item.status || "publicado");
    return st === "publicado" || st === "passado" || st === "encerrado" || st === "realizado";
  });

  const upcoming = [];
  const past = [];

  all.forEach((item) => {
    const info = classifyAgendaItem(item);
    const enriched = { ...item, _meta: info };
    if (info.bucket === "past") past.push(enriched);
    else upcoming.push(enriched);
  });

  // Próximos: datas específicas mais próximas primeiro, seguidas pelos fixos (ou mantendo ordem natural dos fixos)
  upcoming.sort((a, b) => {
    if (a._meta.dateObj && b._meta.dateObj) return a._meta.dateObj - b._meta.dateObj;
    if (a._meta.dateObj && !b._meta.dateObj) return -1;
    if (!a._meta.dateObj && b._meta.dateObj) return 1;
    return 0;
  });

  // Passados: mais recentes primeiro
  past.sort((a, b) => {
    if (a._meta.dateObj && b._meta.dateObj) return b._meta.dateObj - a._meta.dateObj;
    return 0;
  });

  return { upcoming, past };
}

function renderAgendaCard(item, isPast = false) {
  const horario = formatAgendaHorario(item.horario);
  const badgeHtml = isPast
    ? `<span class="badge-past">Realizado</span>`
    : (item._meta?.isFixed ? `<span class="badge-fixed">Fixo</span>` : `<span class="badge-petrol">Em breve</span>`);

  return `
    <div class="agenda-item ${isPast ? "is-past" : ""}">
      <div class="agenda-time-box">
        <span class="agenda-hour">${escapeHtml(horario)}</span>
        <span class="agenda-day">${escapeHtml(item.dia_semana || "")}</span>
      </div>
      <div class="agenda-info">
        <div class="agenda-title-row">
          <h4>${escapeHtml(item.evento)}</h4>
          ${badgeHtml}
        </div>
        <div class="agenda-meta">${escapeHtml(item.data)}${item.local ? " · " + escapeHtml(item.local) : ""}</div>
        ${item.descricao ? `<p>${escapeHtml(item.descricao)}</p>` : ""}
      </div>
    </div>
  `;
}

function renderHome() {
  const cfg = state.db.config_home;
  document.getElementById("homeInstitution").textContent = cfg.nome_completo || FALLBACK_DB.config_home.nome_completo;
  document.getElementById("celebraInstitutionalSub").textContent = cfg.nome_completo || FALLBACK_DB.config_home.nome_completo;
  document.getElementById("homeVerseText").textContent = `"${cfg.versiculo_semana_texto || ""}"`;
  document.getElementById("homeVerseRef").textContent = cfg.versiculo_semana_ref || "";
  document.getElementById("homeHighlightTitle").textContent = cfg.destaque_mes_titulo || "Momentos de Sabedoria";
  document.getElementById("homeHighlightSub").textContent = cfg.destaque_mes_subtitulo || "";

  const { upcoming } = getPartitionedAgenda();
  const container = document.getElementById("homeAgendaList");
  if (!upcoming.length) {
    container.innerHTML = `<div class="empty-state">Nenhum culto ou evento futuro programado no momento.</div>`;
    return;
  }

  container.innerHTML = upcoming.map((item) => renderAgendaCard(item, false)).join("");
}

function renderAgendaTab() {
  const { upcoming, past } = getPartitionedAgenda();

  const proxEl = document.getElementById("agendaProximosList");
  proxEl.innerHTML = upcoming.length
    ? upcoming.map((item) => renderAgendaCard(item, false)).join("")
    : `<div class="empty-state">Nenhum culto ou evento próximo cadastrado.</div>`;

  const passEl = document.getElementById("agendaPassadosList");
  passEl.innerHTML = past.length
    ? past.map((item) => renderAgendaCard(item, true)).join("")
    : `<div class="empty-state">Nenhum evento anterior registrado ainda. Eventos com data específica (ex.: 15/01/2027) aparecerão aqui automaticamente após a data passar.</div>`;
}

function shareVerseHome() {
  const cfg = state.db.config_home;
  const text = `"${cfg.versiculo_semana_texto}" — ${cfg.versiculo_semana_ref} | celebra`;
  if (navigator.share) {
    navigator.share({ title: "Versículo da Semana — celebra", text }).catch(() => {});
  } else {
    navigator.clipboard.writeText(text).then(() => showToast("Versículo copiado!"));
  }
}

// ==================== ABA FORMULÁRIOS ====================
function renderFormularios() {
  const cfg = state.db.config_home || {};
  const prayerUrl = (cfg.oracao_url && String(cfg.oracao_url).startsWith("http")) ? cfg.oracao_url : DEFAULT_PRAYER_URL;
  const cellUrl = (cfg.celula_url && String(cfg.celula_url).startsWith("http")) ? cfg.celula_url : DEFAULT_CELL_URL;

  const sheetForms = (state.db.formularios || []).filter(isPublished);

  const defaultForms = [
    {
      id: "form-oracao",
      icone: "🙏",
      categoria: "Intercessão",
      titulo: "Pedido de Oração",
      descricao: "Compartilhe seu pedido de oração ou motivo de gratidão. Nossa equipe pastoral e de intercessão estará orando por você e sua família.",
      url: prayerUrl,
      cta: "Enviar Pedido de Oração ↗"
    },
    {
      id: "form-celula",
      icone: "🏠",
      categoria: "Comunhão",
      titulo: "Pedido de Célula",
      descricao: "Quer participar de uma célula, receber uma visita ou abrir sua casa para um encontro semanal? Preencha o formulário para conectarmos você.",
      url: cellUrl,
      cta: "Preencher Pedido de Célula ↗"
    }
  ];

  // Se houver aba `formularios` preenchida na planilha, usa os itens publicados dela; senão usa os dois oficiais
  const formsList = sheetForms.length
    ? sheetForms.map((f) => ({
        id: f.id || f.titulo,
        icone: f.icone || "📝",
        categoria: f.categoria || "Formulário",
        titulo: f.titulo || "Formulário",
        descricao: f.descricao || "",
        url: f.url || "",
        cta: "Abrir Formulário ↗"
      }))
    : defaultForms;

  const grid = document.getElementById("formulariosGrid");
  grid.innerHTML = formsList.map((f) => `
    <article class="form-card">
      <div class="form-card-head">
        <span class="badge-petrol">${escapeHtml(f.categoria)}</span>
        <span class="form-card-icon" aria-hidden="true">${escapeHtml(f.icone)}</span>
      </div>
      <h2 class="form-card-title">${escapeHtml(f.titulo)}</h2>
      <p class="form-card-desc">${escapeHtml(f.descricao)}</p>
      <div class="form-card-actions">
        <a class="btn-primary" href="${escapeHtml(f.url)}" target="_blank" rel="noopener">${escapeHtml(f.cta)}</a>
      </div>
    </article>
  `).join("");
}

// ==================== MOMENTOS DE SABEDORIA (ADULTOS E KIDS) ====================
function selectSabedoriaAudience(audience) {
  state.sabedoriaAudience = audience;
  state.sabedoriaCat = "Todos";
  document.getElementById("audTodos").classList.toggle("active", audience === "Todos");
  document.getElementById("audAdultos").classList.toggle("active", audience === "Adultos");
  document.getElementById("audKids").classList.toggle("active", audience === "Kids");
  renderSabedoria();
}

function setSabedoriaView(mode) {
  state.sabedoriaView = mode;
  document.getElementById("btnViewCards").classList.toggle("active", mode === "cards");
  document.getElementById("btnViewList").classList.toggle("active", mode === "list");
  document.getElementById("sabedoriaGrid").classList.toggle("list-mode", mode === "list");
}

function renderSabedoria() {
  const allPublished = (state.db.sabedoria || []).filter(isPublished);

  const audienceItems = allPublished.filter((item) => {
    if (state.sabedoriaAudience === "Todos") return true;
    return getStudyAudience(item) === state.sabedoriaAudience;
  });

  const categories = ["Todos", ...new Set(audienceItems.map((i) => i.categoria).filter(Boolean))];
  if (!categories.includes(state.sabedoriaCat)) state.sabedoriaCat = "Todos";

  const catEl = document.getElementById("sabedoriaCategories");
  catEl.innerHTML = categories.map((cat) => `
    <button class="chip ${state.sabedoriaCat === cat ? "active" : ""}" onclick="selectSabedoriaCat('${escapeHtml(cat)}')">${escapeHtml(cat)}</button>
  `).join("");

  const q = normalizeText(document.getElementById("sabedoriaSearch")?.value || "");
  const filtered = audienceItems.filter((item) => {
    const matchCat = state.sabedoriaCat === "Todos" || item.categoria === state.sabedoriaCat;
    const hay = normalizeText(`${item.titulo} ${item.referencia} ${item.mes_ano} ${item.categoria} ${item.texto_resumo} ${getStudyAudience(item)}`);
    return matchCat && (!q || hay.includes(q));
  });

  const grid = document.getElementById("sabedoriaGrid");
  grid.classList.toggle("list-mode", state.sabedoriaView === "list");

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">Nenhum estudo encontrado para <strong>${escapeHtml(state.sabedoriaAudience)}</strong> neste filtro.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((item) => {
    const cover = toDirectImageUrl(item.capa_url);
    const audience = getStudyAudience(item);
    return `
      <article class="content-card" onclick="openStudyModal('${escapeHtml(item.id)}')">
        ${cover ? `<img class="card-cover" src="${cover}" alt="${escapeHtml(item.titulo)}" loading="lazy" />` : ""}
        <div class="card-body">
          <div class="card-meta-row">
            <div class="badge-group">
              <span class="badge-petrol">${escapeHtml(item.categoria || "Estudo")}</span>
              <span class="badge-kids">${escapeHtml(audience)}</span>
            </div>
            <span class="card-date">${escapeHtml(item.mes_ano || "")}</span>
          </div>
          <h3 class="card-title">${escapeHtml(item.titulo)}</h3>
          ${item.referencia ? `<p class="card-ref">${escapeHtml(item.referencia)}</p>` : ""}
          <p class="card-excerpt">${escapeHtml(item.texto_resumo || "")}</p>
          <span class="card-cta">Ler estudo completo →</span>
        </div>
      </article>
    `;
  }).join("");
}

function selectSabedoriaCat(cat) {
  state.sabedoriaCat = cat;
  renderSabedoria();
}

function openStudyModal(id) {
  const item = (state.db.sabedoria || []).find((s) => String(s.id) === String(id));
  if (!item) return;

  const audience = getStudyAudience(item);
  document.getElementById("studyModalMeta").textContent = [audience, item.mes_ano, item.categoria].filter(Boolean).join(" · ");
  document.getElementById("studyModalTitle").textContent = item.titulo || "";
  document.getElementById("studyModalRef").textContent = item.referencia || "";

  const summaryEl = document.getElementById("studyModalSummary");
  if (item.texto_resumo) {
    summaryEl.textContent = item.texto_resumo;
    summaryEl.classList.remove("hidden");
  } else {
    summaryEl.classList.add("hidden");
  }

  const coverEl = document.getElementById("studyModalCover");
  const coverUrl = toDirectImageUrl(item.capa_url);
  if (coverUrl) {
    coverEl.src = coverUrl;
    coverEl.classList.remove("hidden");
  } else {
    coverEl.classList.add("hidden");
  }

  const bodyEl = document.getElementById("studyModalBody");
  const paragraphs = String(item.texto_completo || item.texto_resumo || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  bodyEl.innerHTML = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  bodyEl.style.fontSize = `${state.modalFontSize}rem`;

  const actions = [];
  if (item.pdf_url && String(item.pdf_url).startsWith("http")) {
    actions.push(`<a class="btn-primary" href="${escapeHtml(item.pdf_url)}" target="_blank" rel="noopener">Abrir Material (PDF)</a>`);
  }
  if (item.video_url && String(item.video_url).startsWith("http")) {
    if (getVideoEmbedUrl(item.video_url)) {
      actions.push(`<button class="btn-secondary" onclick="openStudyVideo('${escapeHtml(item.id)}')">Assistir Vídeo ▶</button>`);
    } else {
      actions.push(`<a class="btn-secondary" href="${escapeHtml(item.video_url)}" target="_blank" rel="noopener">Assistir Vídeo</a>`);
    }
  }
  actions.push(`<button class="btn-outline" onclick="shareStudy('${escapeHtml(item.id)}')">Compartilhar</button>`);
  document.getElementById("studyModalLinks").innerHTML = actions.join("");

  document.getElementById("studyModal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function adjustModalFont(delta) {
  state.modalFontSize = Math.min(1.45, Math.max(0.86, +(state.modalFontSize + delta * 0.08).toFixed(2)));
  document.getElementById("studyModalBody").style.fontSize = `${state.modalFontSize}rem`;
}

function shareStudy(id) {
  const item = (state.db.sabedoria || []).find((s) => String(s.id) === String(id));
  if (!item) return;
  const text = `${item.titulo} (${item.referencia || "Momento de Sabedoria"})

${item.texto_resumo || ""}
— celebra`;
  if (navigator.share) {
    navigator.share({ title: item.titulo, text }).catch(() => {});
  } else {
    navigator.clipboard.writeText(text).then(() => showToast("Resumo do estudo copiado!"));
  }
}

// ==================== MÍDIA: GALERIAS & VÍDEOS ====================
function renderGalerias() {
  const items = (state.db.galerias || []).filter(isPublished);
  const categories = ["Todos", ...new Set(items.map((i) => i.categoria).filter(Boolean))];

  document.getElementById("galeriasCategories").innerHTML = categories.map((cat) => `
    <button class="chip ${state.galeriasCat === cat ? "active" : ""}" onclick="state.galeriasCat='${escapeHtml(cat)}'; renderGalerias();">${escapeHtml(cat)}</button>
  `).join("");

  const filtered = items.filter((i) => state.galeriasCat === "Todos" || i.categoria === state.galeriasCat);
  const grid = document.getElementById("galeriasGrid");

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">Nenhuma galeria publicada no momento.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((alb) => {
    const cover = toDirectImageUrl(alb.capa_url);
    return `
      <article class="content-card" onclick="openAlbumModal('${escapeHtml(alb.id)}')">
        ${cover
          ? `<img class="card-cover" src="${cover}" alt="${escapeHtml(alb.nome_album)}" loading="lazy" />`
          : `<div class="card-cover-placeholder">celebra · fotos</div>`
        }
        <div class="card-body">
          <div class="card-meta-row">
            <span class="badge-petrol">${escapeHtml(alb.categoria || "Galeria")}</span>
            <span class="card-date">${escapeHtml(alb.data_evento || "")}</span>
          </div>
          <h3 class="card-title">${escapeHtml(alb.nome_album)}</h3>
          <p class="card-excerpt">${escapeHtml(alb.descricao || "")}</p>
          <span class="card-cta">Ver fotos →</span>
        </div>
      </article>
    `;
  }).join("");
}

async function openAlbumModal(id) {
  const alb = (state.db.galerias || []).find((g) => String(g.id) === String(id));
  if (!alb) return;

  document.getElementById("albumModalTitle").textContent = alb.nome_album || "Galeria";
  document.getElementById("albumModalSub").textContent = alb.data_evento || "";
  const grid = document.getElementById("albumPhotosGrid");
  grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Carregando fotos do álbum...</div>`;

  document.getElementById("albumModal").classList.remove("hidden");
  document.body.style.overflow = "hidden";

  // Extrai o ID limpo mesmo que o usuário tenha colado a URL completa da pasta na planilha
  const folderId = extractDriveFolderId(alb.drive_folder_id || "");
  if (!folderId) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Pasta de fotos ainda não vinculada na planilha (coluna <strong>drive_folder_id</strong>).</div>`;
    return;
  }

  try {
    const res = await fetch(`${API_URL}?action=album&folderId=${encodeURIComponent(folderId)}&t=${Date.now()}`);
    const json = await res.json();
    const photos = json.photos || json.files || [];
    if (!photos.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Nenhuma foto encontrada nesta pasta do Drive. Verifique se a pasta está compartilhada como "Qualquer pessoa com o link" e se o Apps Script foi atualizado.</div>`;
      return;
    }
    grid.innerHTML = photos.map((p) => {
      const fullUrl = toDirectImageUrl(p.url || `https://drive.google.com/file/d/${p.id}/view`);
      const thumbUrl = p.thumbUrl || `https://drive.google.com/thumbnail?id=${p.id}&sz=w800`;
      return `<img class="photo-thumb" src="${thumbUrl}" alt="${escapeHtml(p.name || "Foto")}" loading="lazy" onerror="if(this.src!=='${fullUrl}')this.src='${fullUrl}'" onclick="openLightbox('${fullUrl}')" />`;
    }).join("");
  } catch (err) {
    grid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Não foi possível carregar as fotos agora. Verifique se a pasta do Drive está pública para leitura.</div>`;
  }
}

function renderVideos() {
  const items = (state.db.videos || []).filter(isPublished);
  const categories = ["Todos", ...new Set(items.map((i) => i.categoria).filter(Boolean))];

  document.getElementById("videosCategories").innerHTML = categories.map((cat) => `
    <button class="chip ${state.videosCat === cat ? "active" : ""}" onclick="state.videosCat='${escapeHtml(cat)}'; renderVideos();">${escapeHtml(cat)}</button>
  `).join("");

  const filtered = items.filter((i) => state.videosCat === "Todos" || i.categoria === state.videosCat);
  const grid = document.getElementById("videosGrid");

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">Nenhum vídeo publicado no momento.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((v) => {
    const rawVideoUrl = v.youtube_url || v.video_url || "";
    const ytId = extractYouTubeId(rawVideoUrl);
    const driveId = extractDriveFileId(rawVideoUrl);
    const thumb =
      toDirectImageUrl(v.thumbnail_url) ||
      (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : "") ||
      (driveId ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w800` : "");

    return `
      <article class="content-card" onclick="openVideoModal('${escapeHtml(v.id)}')">
        ${thumb
          ? `<img class="card-cover" src="${thumb}" alt="${escapeHtml(v.titulo)}" loading="lazy" onerror="this.outerHTML='<div class=\'card-cover-placeholder\'>▶ Vídeo</div>'" />`
          : `<div class="card-cover-placeholder">▶ Vídeo</div>`
        }
        <div class="card-body">
          <div class="card-meta-row">
            <span class="badge-petrol">${escapeHtml(v.categoria || "Vídeo")}</span>
            <span class="card-date">${escapeHtml(v.data_publicacao || "")}</span>
          </div>
          <h3 class="card-title">${escapeHtml(v.titulo)}</h3>
          <p class="card-excerpt">${escapeHtml(v.descricao || "")}</p>
          <span class="card-cta">Assistir vídeo ▶</span>
        </div>
      </article>
    `;
  }).join("");
}

function openVideoPlayer({ title, url, description }) {
  const embedUrl = getVideoEmbedUrl(url);
  document.getElementById("videoModalTitle").textContent = title || "Vídeo";
  document.getElementById("videoModalDesc").textContent = description || "";
  const wrap = document.getElementById("videoFrameWrap");

  if (embedUrl) {
    wrap.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" allowfullscreen allow="autoplay; encrypted-media; fullscreen"></iframe>`;
  } else if (url) {
    wrap.innerHTML = `<div class="empty-state" style="height:100%;display:flex;align-items:center;justify-content:center;"><a class="btn-primary" href="${escapeHtml(url)}" target="_blank" rel="noopener">Abrir link do vídeo</a></div>`;
  } else {
    wrap.innerHTML = `<div class="empty-state">Link de vídeo não configurado.</div>`;
  }

  document.getElementById("videoModal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function openVideoModal(id) {
  const v = (state.db.videos || []).find((item) => String(item.id) === String(id));
  if (!v) return;
  openVideoPlayer({
    title: v.titulo,
    url: v.youtube_url || v.video_url || "",
    description: v.descricao
  });
}

function openStudyVideo(id) {
  const item = (state.db.sabedoria || []).find((s) => String(s.id) === String(id));
  if (!item || !item.video_url) return;
  openVideoPlayer({
    title: item.titulo,
    url: item.video_url,
    description: item.referencia || ""
  });
}

function closeVideoModal() {
  document.getElementById("videoFrameWrap").innerHTML = "";
  document.getElementById("videoModal").classList.add("hidden");
  const studyOpen = !document.getElementById("studyModal").classList.contains("hidden");
  if (!studyOpen) {
    document.body.style.overflow = "";
  }
}

// ==================== HISTÓRIA & LOCALIZAÇÃO ====================
function renderHistoria() {
  const items = [...(state.db.historia || [])].sort((a, b) => Number(a.ordem || 0) - Number(b.ordem || 0));
  const container = document.getElementById("historiaTimeline");
  if (!items.length) {
    container.innerHTML = `<div class="empty-state">Nenhum marco histórico cadastrado ainda.</div>`;
    return;
  }

  container.innerHTML = items.map((h) => {
    const photo = toDirectImageUrl(h.foto_url);
    return `
      <div class="timeline-item">
        <span class="timeline-dot"></span>
        <span class="badge-petrol">${escapeHtml(h.ano_periodo || "")}</span>
        <h3>${escapeHtml(h.titulo || "")}</h3>
        <p>${escapeHtml(h.texto || "")}</p>
        ${photo ? `<img class="timeline-photo" src="${photo}" alt="${escapeHtml(h.titulo)}" loading="lazy" onclick="openLightbox('${photo}')" />` : ""}
      </div>
    `;
  }).join("");
}

function renderLocalizacao() {
  const loc = state.db.localizacao || FALLBACK_DB.localizacao;
  document.getElementById("locHorarios").textContent = loc.horario_cultos || "Domingos às 10:00";
  document.getElementById("locEndereco").textContent = loc.endereco_completo || "";
  document.getElementById("locCep").textContent = loc.cep ? `CEP: ${loc.cep}` : "";

  const mapsBtn = document.getElementById("btnGoogleMaps");
  mapsBtn.href = loc.google_maps_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc.endereco_completo || "")}`;

  const wazeBtn = document.getElementById("btnWaze");
  wazeBtn.href = loc.waze_url || `https://waze.com/ul?q=${encodeURIComponent(loc.endereco_completo || "")}`;

  const embedSrc = extractIframeSrc(loc.maps_embed_url);
  const mapWrap = document.getElementById("locationMapWrap");
  if (embedSrc) {
    mapWrap.innerHTML = `<iframe src="${escapeHtml(embedSrc)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
    mapWrap.classList.remove("hidden");
  } else {
    mapWrap.classList.add("hidden");
  }

  const ig = document.getElementById("btnInstagram");
  if (loc.instagram_url && String(loc.instagram_url).startsWith("http")) {
    ig.href = loc.instagram_url;
    ig.classList.remove("hidden");
  } else {
    ig.classList.add("hidden");
  }

  const wa = document.getElementById("btnWhatsapp");
  if (loc.whatsapp_url && String(loc.whatsapp_url).startsWith("http")) {
    wa.href = loc.whatsapp_url;
    wa.classList.remove("hidden");
  } else {
    wa.classList.add("hidden");
  }
}

function copyAddress() {
  const loc = state.db.localizacao || FALLBACK_DB.localizacao;
  const full = `${loc.endereco_completo}${loc.cep ? " — CEP " + loc.cep : ""}`;
  navigator.clipboard.writeText(full).then(() => showToast("Endereço copiado!"));
}

// ==================== LEITOR DA BÍBLIA (JSON LOCAL: ./pt_nbv.json) ====================
async function initBible() {
  const statusEl = document.getElementById("bibleStatusLabel");
  const versesEl = document.getElementById("bibleVerses");
  versesEl.innerHTML = `<p class="muted-label">Carregando Bíblia NBV...</p>`;

  try {
    const res = await fetch("./pt_nbv.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) throw new Error("Formato JSON inválido");
    state.bible = data;

    const provIdx = state.bible.findIndex((b) => normalizeText(b.abbrev) === "pv" || normalizeText(b.name).startsWith("proverbios"));
    state.currentBookIdx = provIdx >= 0 ? provIdx : 0;
    state.currentChapter = provIdx >= 0 ? 2 : 1;

    const bookSelect = document.getElementById("bibleBook");
    bookSelect.innerHTML = state.bible.map((b, idx) => `<option value="${idx}">${escapeHtml(b.name)}</option>`).join("");
    bookSelect.value = String(state.currentBookIdx);

    statusEl.textContent = `NBV · ${state.bible.length} livros (offline)`;
    populateBibleChapters();
    loadBibleChapter();
  } catch (err) {
    console.error("Erro ao carregar pt_nbv.json:", err);
    statusEl.textContent = "Erro ao carregar pt_nbv.json";
    versesEl.innerHTML = `<div class="empty-state">Não foi possível carregar o arquivo <strong>pt_nbv.json</strong>. Abra o app por um servidor local (Live Server) ou publicado na Vercel.</div>`;
  }
}

function populateBibleChapters() {
  const book = state.bible[state.currentBookIdx];
  if (!book) return;
  const total = book.chapters.length;
  const chapSelect = document.getElementById("bibleChapter");
  chapSelect.innerHTML = Array.from({ length: total }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("");
  if (state.currentChapter > total) state.currentChapter = 1;
  chapSelect.value = String(state.currentChapter);
}

function onBibleBookChange() {
  state.currentBookIdx = Number(document.getElementById("bibleBook").value);
  state.currentChapter = 1;
  state.highlightVerse = null;
  populateBibleChapters();
  loadBibleChapter();
}

function stepBibleChapter(delta) {
  if (!state.bible.length) return;
  const total = state.bible[state.currentBookIdx].chapters.length;
  let next = state.currentChapter + delta;
  state.highlightVerse = null;

  if (next < 1) {
    if (state.currentBookIdx > 0) {
      state.currentBookIdx -= 1;
      state.currentChapter = state.bible[state.currentBookIdx].chapters.length;
      document.getElementById("bibleBook").value = String(state.currentBookIdx);
      populateBibleChapters();
    }
  } else if (next > total) {
    if (state.currentBookIdx < state.bible.length - 1) {
      state.currentBookIdx += 1;
      state.currentChapter = 1;
      document.getElementById("bibleBook").value = String(state.currentBookIdx);
      populateBibleChapters();
    }
  } else {
    state.currentChapter = next;
    document.getElementById("bibleChapter").value = String(state.currentChapter);
  }
  loadBibleChapter();
}

function loadBibleChapter() {
  const book = state.bible[state.currentBookIdx];
  if (!book) return;

  const chap = Number(document.getElementById("bibleChapter").value || state.currentChapter);
  state.currentChapter = chap;
  const verses = book.chapters[chap - 1] || [];

  const title = `${book.name} ${chap}`;
  document.getElementById("biblePassageTitle").textContent = title;

  const versesEl = document.getElementById("bibleVerses");
  versesEl.innerHTML = verses.map((text, idx) => {
    const vNum = idx + 1;
    const isHL = state.highlightVerse === vNum;
    return `
      <p class="verse-line ${isHL ? "verse-highlight" : ""}" id="bible-v-${vNum}" onclick="copyBibleVerse('${escapeHtml(title)}:${vNum}', this)">
        <span class="verse-num">${vNum}</span>${escapeHtml(text)}
      </p>
    `;
  }).join("");
  versesEl.style.fontSize = `${state.bibleFontSize}rem`;

  if (state.highlightVerse) {
    const target = document.getElementById(`bible-v-${state.highlightVerse}`);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function jumpToBibleVerse(bookIdx, chapNum, verseNum = null) {
  state.currentBookIdx = bookIdx;
  state.currentChapter = chapNum;
  state.highlightVerse = verseNum;
  document.getElementById("bibleBook").value = String(bookIdx);
  populateBibleChapters();
  document.getElementById("bibleChapter").value = String(chapNum);
  document.getElementById("bibleSearchResults").classList.add("hidden");
  loadBibleChapter();
}

function searchBible() {
  if (!state.bible.length) return;
  const rawInput = document.getElementById("bibleQuickRef").value.trim();
  const resultsBox = document.getElementById("bibleSearchResults");

  if (!rawInput) {
    resultsBox.classList.add("hidden");
    return;
  }

  const refMatch = rawInput.match(/^([1-3]?\s*[a-zA-ZÀ-ÿ]+)\s+(\d+)(?:\s*[:.,]\s*(\d+))?$/);
  if (refMatch) {
    const bookQuery = normalizeText(refMatch[1]).replace(/\s+/g, " ");
    const chapNum = parseInt(refMatch[2], 10);
    const verseNum = refMatch[3] ? parseInt(refMatch[3], 10) : null;

    const bookIdx = state.bible.findIndex((b) => {
      const nName = normalizeText(b.name);
      const nAbbrev = normalizeText(b.abbrev);
      return nAbbrev === bookQuery || nName === bookQuery || nName.startsWith(bookQuery);
    });

    if (bookIdx >= 0) {
      const maxChap = state.bible[bookIdx].chapters.length;
      const safeChap = Math.min(Math.max(1, chapNum), maxChap);
      jumpToBibleVerse(bookIdx, safeChap, verseNum);
      showToast(`Abrindo ${state.bible[bookIdx].name} ${safeChap}${verseNum ? ":" + verseNum : ""}`);
      return;
    }
  }

  const qNorm = normalizeText(rawInput);
  if (qNorm.length < 3) {
    showToast("Digite uma referência (ex: João 3:16) ou ao menos 3 letras.");
    return;
  }

  const matches = [];
  for (let b = 0; b < state.bible.length && matches.length < 40; b++) {
    const book = state.bible[b];
    for (let c = 0; c < book.chapters.length && matches.length < 40; c++) {
      const verses = book.chapters[c];
      for (let v = 0; v < verses.length && matches.length < 40; v++) {
        if (normalizeText(verses[v]).includes(qNorm)) {
          matches.push({
            bookIdx: b,
            bookName: book.name,
            chap: c + 1,
            verse: v + 1,
            text: verses[v]
          });
        }
      }
    }
  }

  if (!matches.length) {
    resultsBox.innerHTML = `
      <div class="bible-search-head">
        <h3>Nenhum versículo encontrado para "${escapeHtml(rawInput)}"</h3>
        <button class="btn-outline-xs" onclick="document.getElementById('bibleSearchResults').classList.add('hidden')">Fechar</button>
      </div>
    `;
    resultsBox.classList.remove("hidden");
    return;
  }

  resultsBox.innerHTML = `
    <div class="bible-search-head">
      <h3>${matches.length}${matches.length === 40 ? "+" : ""} resultados para "${escapeHtml(rawInput)}"</h3>
      <button class="btn-outline-xs" onclick="document.getElementById('bibleSearchResults').classList.add('hidden')">Fechar</button>
    </div>
    <div class="bible-result-list">
      ${matches.map((m) => `
        <button class="bible-result-item" onclick="jumpToBibleVerse(${m.bookIdx}, ${m.chap}, ${m.verse})">
          <strong>${escapeHtml(m.bookName)} ${m.chap}:${m.verse}</strong>
          <span>${escapeHtml(m.text)}</span>
        </button>
      `).join("")}
    </div>
  `;
  resultsBox.classList.remove("hidden");
}

function adjustBibleFont(delta) {
  state.bibleFontSize = Math.min(1.5, Math.max(0.86, +(state.bibleFontSize + delta * 0.08).toFixed(2)));
  document.getElementById("bibleVerses").style.fontSize = `${state.bibleFontSize}rem`;
}

function copyBibleVerse(ref, el) {
  const text = `"${el.textContent.replace(/^\d+\s*/, "").trim()}" (${ref} — NBV)`;
  navigator.clipboard.writeText(text).then(() => showToast(`Copiado: ${ref}`));
}

// ==================== MODAIS & LIGHTBOX ====================
function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
  document.body.style.overflow = "";
}

function closeModalOnBackdrop(event, id) {
  if (event.target.id === id) {
    if (id === "videoModal") closeVideoModal();
    else closeModal(id);
  }
}

function openLightbox(src) {
  document.getElementById("lightboxImg").src = src;
  document.getElementById("lightbox").classList.remove("hidden");
}

function closeLightbox() {
  document.getElementById("lightbox").classList.add("hidden");
  document.getElementById("lightboxImg").src = "";
}

// ==================== INICIALIZAÇÃO ====================
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    state.db = cached ? normalizePayload(JSON.parse(cached)) : FALLBACK_DB;
  } catch {
    state.db = FALLBACK_DB;
  }
  renderAll();
  initBible();
  syncData(false);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
