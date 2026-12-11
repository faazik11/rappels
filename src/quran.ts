// Coran : mise en page de Médine (KFGQPC V4, 604 pages, 15 lignes), couleurs du tajwid.
// Les pages (glyphes et lignes) viennent des exports ouverts du Quranic Universal Library (QUL),
// construits par scripts/build_quran.py dans public/quran/. Les polices du Complexe du Roi Fahd
// sont chargées depuis le CDN du QUL (elles ne sont pas copiées dans l'appli).
import { store, TOTAL_DAY } from "./store";
import { SURAHS } from "./surahs";
import { icon } from "./icons";

type Word = [string, number, number, number]; // glyphes, sourate, verset, fin de verset
type Line = { t: "a" | "s" | "b"; c: number; s?: number; w?: Word[] };

const FONTS = "https://static-cdn.tarteel.ai/qul/fonts";
const BASE = import.meta.env.BASE_URL;
const UPEM = 2500;
const LINE_UNITS = 42501; // largeur d'une ligne pleine, en unités de la police
const SURAH_NAME_GLYPHS =
  "ﱅﱆﱇﱊﱋﱎﱏﱑﱒﱓﱕﱖﱘﱚﱛﱜﱝﱞﱡﱢﱤﭑﭒﭔﭕﭗﭘﭚﭛﭝﭞﭠﭡﭣﭤﭦﭧﭩﭪﭬﭭﭯﭰﭲﭳﭵﭶﭸﭹﭻﭼﭾﭿﮁﮂﮄﮅﮇﮈﮊﮋﮍﮎﮐﮑﮓﮔﮖﮗﮙﮚﮜﮝﮟﮠﮢﮣﮥﮦﮨﮩﮫﮬﮮﮯﮱ﮲﮴﮵﮷﮸﮺﮻﮽﮾﯀﯁ﯓﯔﯖﯗﯙﯚﯜﯝﯟﯠﯢﯣﯥﯦﯨﯩﯫ";
const BASMALAH = "ﲪﲫﲮﲴ";
const FRAME = "";
// Décalages verticaux des glyphes d'en-tête (centre de bande − centre de la police) / unités par em
const SHIFT_NAME = (449 - 710) / 2500;
const SHIFT_BASMALAH = (1418 - 710) / 2500;
const SHIFT_FRAME = (320 - 307) / 1024;
const FRAME_SCALE = LINE_UNITS / UPEM / (8240 / 1024);

// Code couleur du tajwid (entrées de la palette CPAL de la police V4)
const TAJWID: Record<number, string> = {
  0: "#1b1b1b", // lettres
  1: "#a3a3a3", 2: "#a3a3a3", 15: "#a3a3a3", // lettres non prononcées
  3: "#a1002e", // madd lâzim, 6 temps
  4: "#f08a00", // madd à l'arrêt, 2-4-6 temps
  5: "#c39200", // madd naturel, 2 temps
  6: "#0a9e48", // ghunna
  7: "#1d3f9e", // tafkhîm
  8: "#2b9fe8", // qalqala
  9: "#e0001b", // madd 4-5 temps (muttasil / munfasil)
  10: "#a8873a", 11: "#a8873a", 12: "#f6f1e3", 13: "#1f5c45", // rosace de fin de verset
  14: "transparent",
};
export const LEGEND: [string, string][] = [
  ["#a1002e", "Madd obligatoire, 6 temps"],
  ["#e0001b", "Madd de 4 à 5 temps"],
  ["#f08a00", "Madd à l'arrêt, 2, 4 ou 6 temps"],
  ["#c39200", "Madd naturel, 2 temps"],
  ["#0a9e48", "Ghunna (nasalisation)"],
  ["#1d3f9e", "Tafkhîm (lettre emphatique)"],
  ["#2b9fe8", "Qalqala"],
  ["#a3a3a3", "Lettre non prononcée"],
];

let paletteStyle: HTMLStyleElement | null = null;
const fontLoads = new Map<string, Promise<void>>();
const pageData = new Map<number, Promise<Line[]>>();

function loadFont(family: string, url: string, palette: boolean): Promise<void> {
  let p = fontLoads.get(family);
  if (!p) {
    const face = new FontFace(family, `url(${url})`, { display: "block" });
    document.fonts.add(face);
    p = face.load().then(() => {
      if (!palette) return;
      paletteStyle ??= document.head.appendChild(document.createElement("style"));
      const colors = Object.entries(TAJWID).map(([k, v]) => `${k} ${v}`).join(",");
      const plain = Object.entries(TAJWID)
        .map(([k, v]) => `${k} ${["1", "2", "15", "3", "4", "5", "6", "7", "8", "9"].includes(k) ? TAJWID[0] : v}`)
        .join(",");
      paletteStyle.append(
        `@font-palette-values --tj-${family}{font-family:"${family}";base-palette:0;override-colors:${colors}}\n` +
          `@font-palette-values --nb-${family}{font-family:"${family}";base-palette:0;override-colors:${plain}}\n`
      );
    });
    p.catch(() => fontLoads.delete(family));
    fontLoads.set(family, p);
  }
  return p;
}
const pageFamily = (n: number) => `qpage${n}`;
const loadPageFont = (n: number) => {
  const fmt = n === 328 ? "woff" : "woff2";
  return loadFont(pageFamily(n), `${FONTS}/quran_fonts/v4-tajweed/${fmt}/p${n}.${fmt}?v=3.1`, true);
};
const loadHeaderFonts = () =>
  Promise.all([
    loadFont("qsurah", `${FONTS}/surah_names_v4/surah_names.woff2`, false),
    loadFont("qcommon", `${FONTS}/common/quran-common.woff2`, false),
  ]);
function loadPage(n: number): Promise<Line[]> {
  let p = pageData.get(n);
  if (!p) {
    p = fetch(`${BASE}quran/p/${n}.json`).then((r) => {
      if (!r.ok) throw new Error("page " + n);
      return r.json().then((j) => j.l as Line[]);
    });
    p.catch(() => pageData.delete(n));
    pageData.set(n, p);
  }
  return p;
}

// ------------------------------------------------------------ Révisions
const revKey = (n: number) => "q:" + n;
const lastKey = (n: number) => "qd:" + n;
const EPOCH = Date.UTC(2000, 0, 1);
const dayNum = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5);
export const revisions = (n: number) => store.value(TOTAL_DAY, revKey(n));
export const lastRevision = (n: number) => store.value(TOTAL_DAY, lastKey(n));
function revisedShort(n: number): string {
  const count = revisions(n);
  if (!count) return "";
  const ago = dayNum() - lastRevision(n);
  const when = ago <= 0 ? "aujourd'hui" : ago === 1 ? "hier" : `il y a ${ago} j`;
  return count > 1 ? `${count} fois · ${when}` : when;
}
export const revisedLabel = (n: number) => (revisions(n) ? "Révisée " + (revisions(n) > 1 ? "" : "") + revisedShort(n) : "");
export function markRevised(n: number, delta: 1 | -1, prevLast?: number) {
  const count = Math.max(0, revisions(n) + delta);
  store.setValues(TOTAL_DAY, { [revKey(n)]: count, [lastKey(n)]: delta > 0 ? dayNum() : prevLast ?? 0 });
}

// ------------------------------------------------------------ Page
const surahOfPage = (n: number) => {
  let s = SURAHS[0];
  for (const x of SURAHS) if (x[5] <= n) s = x;
  return s;
};
export const juzOfPage = (n: number) => Math.min(30, Math.max(1, Math.floor((n - 2) / 20) + 1));

function glyph(text: string, family: string, size: number, lh: number, shift: number) {
  return `<span class="qg" style="font-family:'${family}';font-size:${size}px;line-height:${lh}px;${shift ? `transform:translateY(${shift}em)` : ""}">${text}</span>`;
}

async function renderPage(el: HTMLElement, n: number, width: number, tajwid: boolean) {
  const fs = (width * UPEM) / LINE_UNITS;
  const lh = Math.round(fs * 1.86);
  const [lines] = await Promise.all([loadPage(n), loadPageFont(n)]);
  let headers = true;
  if (lines.some((l) => l.t !== "a")) await loadHeaderFonts().catch(() => (headers = false));
  const fam = pageFamily(n);
  const pal = `--${tajwid ? "tj" : "nb"}-${fam}`;
  el.innerHTML = lines
    .map((l) => {
      if (l.t !== "a" && !headers) return `<div class="ql qh" style="height:${lh}px"></div>`;
      if (l.t === "s")
        return `<div class="ql qh" style="height:${lh}px">${glyph(FRAME, "qcommon", fs * FRAME_SCALE, lh, SHIFT_FRAME)}${glyph(SURAH_NAME_GLYPHS[l.s! - 1], "qsurah", fs, lh, SHIFT_NAME)}</div>`;
      if (l.t === "b") return `<div class="ql qh" style="height:${lh}px">${glyph(BASMALAH, "qsurah", fs, lh, SHIFT_BASMALAH)}</div>`;
      return `<div class="ql qa ${l.c ? "c" : ""}" style="height:${lh}px;font-family:'${fam}';font-size:${fs}px;line-height:${lh}px;font-palette:${pal}">${l
        .w!.map((w) => `<span data-a="${w[1]}:${w[2]}">${w[0]}</span>`)
        .join("")}</div>`;
    })
    .join("");
  el.style.setProperty("--qlh", lh + "px");
  // Une ligne trop longue est réduite pour tenir dans la largeur
  el.querySelectorAll<HTMLElement>(".qa").forEach((row) => {
    let sum = 0;
    row.querySelectorAll("span").forEach((s) => (sum += s.getBoundingClientRect().width));
    if (sum > width) row.style.fontSize = (fs * width) / sum - 0.05 + "px";
  });
}

// ------------------------------------------------------------ Lecteur
let readerOpen = false;
export function openReader(start: number, opts: { surah?: number; onToast: (html: string, action?: { label: string; run: () => void }) => void }) {
  if (readerOpen) return;
  readerOpen = true;
  let page = Math.min(604, Math.max(1, start));
  let tajwid = localStorage.getItem("rappels:tajwid") !== "0";
  const root = document.createElement("div");
  root.className = "reader";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Coran");
  root.innerHTML = `
    <header class="rd-top">
      <button class="rd-btn" data-act="close" aria-label="Fermer">${icon("close", 20, 2.2)}</button>
      <div class="rd-title"><b></b><small></small></div>
      <button class="rd-btn" data-act="legend" aria-label="Couleurs du tajwid">${icon("palette", 20, 2)}</button>
    </header>
    <div class="rd-stage"><div class="rd-page"><div class="rd-lines" aria-live="polite"></div><div class="rd-load"><div class="spinner"></div></div></div></div>
    <footer class="rd-bot">
      <button class="rd-nav" data-act="next" aria-label="Page suivante">${icon("chevL", 22, 2.2)}</button>
      <button class="rd-mark" data-act="mark"></button>
      <button class="rd-nav" data-act="prev" aria-label="Page précédente">${icon("chevR", 22, 2.2)}</button>
    </footer>
    <div class="rd-legend" hidden>
      <div class="rd-legend-card">
        <h3>Couleurs du tajwid</h3>
        <ul>${LEGEND.map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join("")}</ul>
        <label class="rd-switch"><input type="checkbox" ${tajwid ? "checked" : ""}/> Afficher les couleurs</label>
        <p class="rd-credit">Mise en page de Médine (Complexe du Roi Fahd). Données et polices : Quranic Universal Library (qul.tarteel.ai).</p>
        <button class="btn" data-act="legend-close">OK</button>
      </div>
    </div>`;
  document.body.appendChild(root);
  document.documentElement.classList.add("reading");
  requestAnimationFrame(() => root.classList.add("open"));
  const lines = root.querySelector<HTMLElement>(".rd-lines")!;
  const pageEl = root.querySelector<HTMLElement>(".rd-page")!;
  const load = root.querySelector<HTMLElement>(".rd-load")!;
  const title = root.querySelector<HTMLElement>(".rd-title")!;
  const mark = root.querySelector<HTMLButtonElement>(".rd-mark")!;
  const legend = root.querySelector<HTMLElement>(".rd-legend")!;
  let target = opts.surah ?? surahOfPage(page)[0];
  let token = 0;

  const width = () => Math.min(pageEl.clientWidth - 20, 560);
  const updateMark = () => {
    const s = SURAHS[target - 1];
    const label = revisedShort(target);
    mark.innerHTML = `${icon("check", 18, 2.4)}<span><b>Sourate révisée</b><small>${s[1]}${label ? " · " + label : ""}</small></span>`;
    mark.classList.toggle("done", lastRevision(target) === dayNum() && revisions(target) > 0);
  };
  async function show(n: number, dir = 0) {
    page = Math.min(604, Math.max(1, n));
    localStorage.setItem("rappels:qpage", String(page));
    const sel = opts.surah;
    target = sel && page >= SURAHS[sel - 1][5] && page <= (SURAHS[sel]?.[5] ?? 604) ? sel : surahOfPage(page)[0];
    title.querySelector("b")!.textContent = SURAHS[target - 1][1];
    title.querySelector("small")!.textContent = `Page ${page} · Juz ${juzOfPage(page)}`;
    updateMark();
    const my = ++token;
    load.hidden = false;
    lines.classList.add("wait");
    try {
      await renderPage(lines, page, width(), tajwid);
      if (my !== token) return;
      lines.classList.remove("wait");
      if (dir) {
        lines.classList.remove("in-l", "in-r");
        void lines.offsetWidth;
        lines.classList.add(dir > 0 ? "in-l" : "in-r");
      }
      load.hidden = true;
      // Pages voisines en avance
      for (const k of [page + 1, page - 1]) if (k >= 1 && k <= 604) { loadPage(k).catch(() => {}); loadPageFont(k).catch(() => {}); }
    } catch {
      if (my !== token) return;
      load.hidden = true;
      lines.classList.remove("wait");
      lines.innerHTML = `<p class="rd-err">Impossible de charger la page ${page}. Vérifie ta connexion puis réessaie.</p><button class="btn" data-act="retry">Réessayer</button>`;
    }
  }
  const unsub = store.subscribe(() => readerOpen && updateMark());
  const close = () => {
    unsub();
    readerOpen = false;
    root.classList.remove("open");
    document.documentElement.classList.remove("reading");
    removeEventListener("keydown", onKey);
    removeEventListener("resize", onResize);
    setTimeout(() => root.remove(), 260);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") legend.hidden ? close() : (legend.hidden = true);
    if (e.key === "ArrowLeft") show(page + 1, 1);
    if (e.key === "ArrowRight") show(page - 1, -1);
  };
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = window.setTimeout(() => show(page), 150); };
  addEventListener("keydown", onKey);
  addEventListener("resize", onResize);

  root.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") close();
    else if (act === "next") show(page + 1, 1);
    else if (act === "prev") show(page - 1, -1);
    else if (act === "retry") show(page);
    else if (act === "legend") legend.hidden = false;
    else if (act === "legend-close" || (e.target as HTMLElement) === legend) legend.hidden = true;
    else if (act === "mark") {
      const s = target;
      const prev = lastRevision(s);
      markRevised(s, 1);
      updateMark();
      navigator.vibrate?.(15);
      opts.onToast(`${SURAHS[s - 1][1]} : révision notée`, { label: "Annuler", run: () => { markRevised(s, -1, prev); updateMark(); } });
    }
  });
  legend.querySelector("input")!.addEventListener("change", (e) => {
    tajwid = (e.target as HTMLInputElement).checked;
    localStorage.setItem("rappels:tajwid", tajwid ? "1" : "0");
    show(page);
  });
  // Glisser : vers la droite = page suivante (lecture de droite à gauche)
  let x0 = 0, y0 = 0, t0 = 0;
  const stage = root.querySelector<HTMLElement>(".rd-stage")!;
  stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - t0 < 700) dx > 0 ? show(page + 1, 1) : show(page - 1, -1);
  }, { passive: true });
  show(page);
}

// ------------------------------------------------------------ Liste des sourates
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ'’\s-]/g, "").toLowerCase();
export function quranListHTML(filter: string): string {
  const f = norm(filter);
  const list = SURAHS.filter((s) => !f || String(s[0]) === f || norm(s[1]).includes(f) || norm(s[2]).includes(f));
  if (!list.length) return `<p class="empty">Aucune sourate trouvée.</p>`;
  return list
    .map((s) => {
      const label = revisedLabel(s[0]);
      return `<button class="sr ${label ? "rev" : ""}" data-s="${s[0]}">
        <span class="sr-n">${s[0]}</span>
        <span class="sr-body"><b>${s[1]}</b><small>${s[2]} · ${s[4]} versets · p. ${s[5]}</small>${label ? `<em>${icon("check", 14, 2.6)} ${label}</em>` : ""}</span>
        <span class="sr-ar" lang="ar" dir="rtl">${s[3]}</span>
      </button>`;
    })
    .join("");
}
export const lastPage = () => Number(localStorage.getItem("rappels:qpage")) || 0;
export { SURAHS, surahOfPage };
