// ----- Perfil del canal: se parece al perfil de un canal de YouTube. Hoja principal = Videos, hoja secundaria = Shorts -----
// Lee las filas de la hoja de redes (columna «Youtube», con el «Nombre» como título) y muestra las miniaturas en 4 columnas,
// 32 por página; si hay más se crean más páginas. El engrane abre la hoja de redes (donde se agrega la información).
const CANAL_POR_PAGINA = 32;
const emCanal = emEl("em-canal");
const canalScroll = emEl("em-canal-scroll"); // lo que se desplaza; el reproductor se abre sobre emCanal para no moverse con el scroll
const canalBanner = emEl("em-canal-banner");
const canalAvatar = emEl("em-canal-avatar");
const canalNombre = emEl("em-canal-nombre");
const canalMeta = emEl("em-canal-meta");
const canalDesc = emEl("em-canal-desc");
const canalVer = emEl("em-canal-ver");
const canalTabsEl = emEl("em-canal-tabs");
const canalEstado = emEl("em-canal-estado");
const canalGrid = emEl("em-canal-grid");
const canalPags = emEl("em-canal-pags");
let canalProyecto = null;
let canalTab = 1; // 1 = Videos (hoja principal), 2 = Shorts (hoja secundaria)
let canalPagina = 1;
let canalRed = "youtube"; // red elegida con los botones de redes (solo se ven las miniaturas de esa red)
let canalSub = ""; // sub botón elegido dentro de esa red ("" = el general, la columna con el nombre de la red)
let canalDatos = { 1: null, 2: null }; // [{ red, id (solo YouTube), enlace, nombre }] de cada hoja, ya leídos (todas las redes)
// Columnas de la hoja que corresponden a cada red (se comparan en minúsculas)
const CANAL_REDES = [
  { id: "youtube", nombre: "YouTube", cols: ["youtube"] },
  { id: "facebook", nombre: "Facebook", cols: ["facebook"] },
  { id: "instagram", nombre: "Instagram", cols: ["instagram"] },
  { id: "tiktok", nombre: "TikTok", cols: ["tiktok", "tik tok"] },
  { id: "threads", nombre: "Threads", cols: ["threads"] },
  { id: "x", nombre: "X", cols: ["x", "twitter", "x (twitter)"] },
];

// Un link de video de esa red (o null). YouTube lleva su id; las demás, solo el link
function canalVideoDeRed(red, texto) {
  // Links sueltos y secciones de la celda (varios, separados por comas): la ficha usa el primero y abre un menú con todos
  const lista = [];
  hojaPartesVideos(texto).forEach((x) => { if (x.red === red && !lista.some((y) => y.enlace === x.enlace)) lista.push(x); });
  if (!lista.length) return null;
  return red === "youtube" ? { red, id: lista[0].id, enlace: lista[0].enlace, lista } : { red, enlace: lista[0].enlace, lista };
}

// Una columna puede llevar la etiqueta de una red: «YouTube: Lives», «Facebook: Reels»… Lo que esté escrito en ella no entra en la lista
// general de esa red: aparece en un sub botón con ese nombre (dentro de la zona de la red). Devuelve { red, sub } o null.
function canalEtiquetaDeColumna(nombre) {
  const m = String(nombre === undefined || nombre === null ? "" : nombre).match(/^\s*([^:\u00B7|]+?)\s*[:\u00B7|]\s*(.+?)\s*$/);
  if (!m) return null;
  const clave = m[1].toLowerCase();
  const r = CANAL_REDES.find((x) => x.cols.includes(clave) || x.nombre.toLowerCase() === clave);
  return r ? { red: r.id, sub: m[2] } : null;
}

function canalFilasDeHoja(j) {
  const cols = (Array.isArray(j.columnas) ? j.columnas : []).map((x) => String(x === undefined || x === null ? "" : x).trim().toLowerCase());
  const redCols = []; // [{ red, i }]: las columnas de la hoja que son de una red
  CANAL_REDES.forEach((r) => cols.forEach((nombre, i) => { if (r.cols.includes(nombre)) redCols.push({ red: r.id, i }); }));
  const subCols = []; // [{ red, sub, i }]: columnas con etiqueta de red («YouTube: Lives»), cada una es un sub botón
  (Array.isArray(j.columnas) ? j.columnas : []).forEach((nombre, i) => {
    const e = canalEtiquetaDeColumna(nombre);
    if (e) subCols.push({ red: e.red, sub: e.sub, i });
  });
  if (!redCols.length && !subCols.length) throw new Error("no encontré columnas de redes (Youtube, Facebook, Instagram, TikTok, Threads, X) en la hoja");
  const ni = cols.indexOf("nombre");
  const lista = [];
  (Array.isArray(j.filas) ? j.filas : []).forEach((f) => {
    if (!f) return;
    const nombre = ni >= 0 && f[ni] !== undefined && f[ni] !== null ? String(f[ni]).trim() : "";
    redCols.forEach(({ red, i }) => {
      const v = canalVideoDeRed(red, f[i]); // sin link de un video de esa red no hay miniatura
      if (v) lista.push(Object.assign(v, { nombre }));
    });
    subCols.forEach(({ red, sub, i }) => {
      const texto = f[i] === undefined || f[i] === null ? "" : String(f[i]).trim();
      if (!texto) return;
      const v = canalVideoDeRed(red, texto);
      // un video de la red lleva miniatura; cualquier otra cosa (un link, un texto) se muestra tal cual
      lista.push(v ? Object.assign(v, { nombre, sub }) : { red, sub, nombre, texto, tipo: "texto" });
    });
  });
  // Los sub botones existen desde que se crea la columna, aunque todavía no tenga nada escrito
  lista.subs = [];
  subCols.forEach(({ red, sub }) => { if (!lista.subs.some((s) => s.red === red && s.sub === sub)) lista.subs.push({ red, sub }); });
  return lista;
}

async function canalLeer(n) {
  const d = canalProyecto;
  const j = await llamarNotas("hoja_redes_listar", { hoja: n, empresa: d.id, empresaNombre: d.nombre });
  // Un Apps Script viejo no sabe de hojas por proyecto ni de la hoja 2: se rechaza para no mostrar videos de otra hoja
  if (j.empresa !== d.id) throw new Error("hay que publicar la nueva versión del Apps Script (cada proyecto tiene su propia hoja)");
  if (n === 2 && j.hoja !== 2) throw new Error("para usar la hoja secundaria hay que publicar la nueva versión del Apps Script");
  return canalFilasDeHoja(j);
}

function canalPintarTabs() {
  canalTabsEl.querySelectorAll(".em-canal-tab").forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.hoja === canalTab)));
}

function canalEnlaceRed() {
  const d = canalProyecto;
  if (!d) return "";
  return nespEnlacesDe(d).reduce((t, l) => t.concat(emLinksDeLinea(l)), []).find((h) => emRedDeLink(h).id === canalRed) || "";
}

// Botón «Ver canal» / «Ver perfil»: lleva al perfil de la red elegida (si el proyecto tiene ese enlace)
function canalPintarVer() {
  const h = canalEnlaceRed();
  canalVer.hidden = !h;
  if (!h) return;
  canalVer.href = h;
  canalVer.textContent = canalRed === "youtube" ? "\u25B6 Ver canal \u2197" : "\u2197 Ver perfil de " + (HOJA_RED_NOMBRE[canalRed] || "la red");
}

function canalPintarMeta() {
  const d = canalProyecto;
  if (!d) return;
  const cuenta = (n, uno, varios) => {
    if (!canalDatos[n]) return "\u2026 " + varios;
    const k = canalDatos[n].filter((v) => v.red === canalRed && !v.sub).length;
    return k + " " + (k === 1 ? uno : varios);
  };
  const partes = [];
  const enlace = canalEnlaceRed();
  if (enlace) {
    try {
      const m = new URL(enlace).pathname.match(/^\/(@[^/]+)/);
      if (m) partes.push(decodeURIComponent(m[1]));
    } catch (e) {}
  }
  partes.push(cuenta(1, "video", "videos"), cuenta(2, "short", "shorts"));
  canalMeta.textContent = partes.join(" \u00B7 ");
}

function canalPintarCabecera() {
  const d = canalProyecto;
  canalBanner.innerHTML = "";
  canalAvatar.innerHTML = "";
  if (imagenValida(d.imagen)) {
    const fondo = document.createElement("img");
    fondo.alt = "";
    fondo.referrerPolicy = "no-referrer";
    fondo.addEventListener("error", () => fondo.remove());
    fondo.src = d.imagen;
    canalBanner.appendChild(fondo);
    const foto = document.createElement("img");
    foto.alt = "Imagen de " + d.nombre;
    foto.referrerPolicy = "no-referrer";
    foto.addEventListener("error", () => { canalAvatar.textContent = "\u{1F3E2}"; });
    foto.src = d.imagen;
    canalAvatar.appendChild(foto);
  } else {
    canalAvatar.textContent = "\u{1F3E2}";
  }
  canalNombre.textContent = d.nombre;
  const desc = String(d.descripcion || "").trim();
  canalDesc.textContent = desc;
  canalDesc.hidden = !desc;
  canalPintarVer();
  canalPintarMeta();
}

// Ficha de algo que no es un video de la red (un link o un texto escrito en la columna de un sub botón)
function canalCrearFichaTexto(v) {
  const enlace = hojaLinkDe(v.texto);
  const b = document.createElement(enlace ? "button" : "div");
  if (enlace) b.type = "button";
  b.className = "em-canal-ficha em-canal-ficha-texto";
  b.title = v.texto;
  const mini = document.createElement("span");
  mini.className = "em-canal-mini";
  const t = document.createElement("span");
  t.className = "em-canal-texto";
  t.textContent = (enlace ? "\u{1F517} " : "") + v.texto;
  mini.appendChild(t);
  b.appendChild(mini);
  if (v.nombre) {
    const n = document.createElement("span");
    n.className = "em-canal-titulo";
    n.textContent = v.nombre;
    b.appendChild(n);
  }
  if (enlace) {
    b.setAttribute("aria-label", "Abrir el link" + (v.nombre ? ": " + v.nombre : ""));
    b.addEventListener("click", () => { window.open(enlace, "_blank", "noopener,noreferrer"); });
  }
  return b;
}

function canalCrearFichaYoutube(v) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-canal-ficha";
  b.title = v.nombre || "Abrir el video";
  b.setAttribute("aria-label", "Abrir el video" + (v.nombre ? ": " + v.nombre : ""));
  const mini = document.createElement("span");
  mini.className = "em-canal-mini";
  const img = document.createElement("img");
  img.alt = "";
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  // Los shorts son verticales: su miniatura se recorta al centro
  img.src = "https://i.ytimg.com/vi/" + v.id + (canalTab === 2 ? "/hqdefault.jpg" : "/mqdefault.jpg");
  img.addEventListener("error", () => { img.remove(); mini.prepend(document.createTextNode("\u25B6")); });
  mini.appendChild(img);
  const varios = v.lista && v.lista.length > 1;
  if (varios) { // varios videos en la celda: se ve solo el primero con su contador, y al tocarlo se despliega el menú
    const cuenta = document.createElement("span");
    cuenta.className = "em-canal-multi";
    cuenta.setAttribute("aria-hidden", "true");
    cuenta.textContent = "\u25B6 " + v.lista.length;
    mini.appendChild(cuenta);
    b.title = (v.nombre ? v.nombre + " · " : "") + v.lista.length + " videos";
    b.setAttribute("aria-label", "Ver los " + v.lista.length + " videos" + (v.nombre ? " de " + v.nombre : ""));
    b.setAttribute("aria-haspopup", "menu");
  }
  b.appendChild(mini);
  if (v.nombre) {
    const t = document.createElement("span");
    t.className = "em-canal-titulo";
    t.textContent = v.nombre;
    b.appendChild(t);
  }
  b.addEventListener("click", () => {
    if (varios) hojaMenuVideos(v.lista, b, emCanal);
    else hojaAbrirVideo(v.id, v.enlace || "https://www.youtube.com/watch?v=" + v.id, emCanal);
  });
  return b;
}

// Ficha de un video de Facebook, Instagram, TikTok, Threads o X: fondo de color con el logo; al llegar la miniatura
// (la pide el Apps Script con «miniatura_link») se muestra encima. Al tocarla se abre el video en otra pestaña.
function canalCrearFicha(v) {
  if (v.tipo === "texto") return canalCrearFichaTexto(v);
  if (v.red === "youtube") return canalCrearFichaYoutube(v);
  const nombreRed = HOJA_RED_NOMBRE[v.red] || "la red";
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-canal-ficha";
  b.title = v.nombre || "Abrir el video de " + nombreRed;
  b.setAttribute("aria-label", "Abrir el video de " + nombreRed + (v.nombre ? ": " + v.nombre : ""));
  const mini = document.createElement("span");
  mini.className = "em-canal-mini em-canal-mini-red em-canal-mini-" + v.red;
  const def = REDES_EM.find((x) => x.id === v.red);
  mini.appendChild(emIconoRed(v.red, def ? def.glifo : ""));
  const img = document.createElement("img");
  img.alt = "";
  img.hidden = true;
  img.referrerPolicy = "no-referrer";
  let reintento = false;
  img.addEventListener("load", () => { img.hidden = false; });
  img.addEventListener("error", () => {
    img.hidden = true;
    img.removeAttribute("src");
    if (reintento) return; // la dirección de la imagen pudo caducar: se pide una nueva una sola vez
    reintento = true;
    hojaPedirMiniSocial(v.enlace, true, (src) => { img.src = src; });
  });
  mini.appendChild(img);
  const varios = v.lista && v.lista.length > 1;
  if (varios) { // varios videos en la celda: se ve solo el primero con su contador, y al tocarlo se despliega el menú con todos
    const cuenta = document.createElement("span");
    cuenta.className = "em-canal-multi";
    cuenta.setAttribute("aria-hidden", "true");
    cuenta.textContent = "\u25B6 " + v.lista.length;
    mini.appendChild(cuenta);
    b.title = (v.nombre ? v.nombre + " \u00B7 " : "") + v.lista.length + " videos";
    b.setAttribute("aria-label", "Ver los " + v.lista.length + " videos" + (v.nombre ? " de " + v.nombre : ""));
    b.setAttribute("aria-haspopup", "menu");
  }
  b.appendChild(mini);
  if (v.nombre) {
    const t = document.createElement("span");
    t.className = "em-canal-titulo";
    t.textContent = v.nombre;
    b.appendChild(t);
  }
  hojaPedirMiniSocial(v.enlace, false, (src) => { img.src = src; });
  b.addEventListener("click", () => {
    if (varios) hojaMenuVideos(v.lista, b, emCanal);
    else hojaAbrirVideoSocial(v.red, v.enlace, emCanal);
  });
  return b;
}

function canalDibujarPags(total) {
  canalPags.innerHTML = "";
  canalPags.hidden = total <= 1;
  if (total <= 1) return;
  const boton = (txt, pagina, extra) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "em-canal-pag" + (extra ? " " + extra : "");
    b.textContent = txt;
    if (pagina === canalPagina && !extra) b.setAttribute("aria-current", "page");
    if (!pagina || pagina < 1 || pagina > total || (pagina === canalPagina && extra)) b.disabled = true;
    else b.addEventListener("click", () => canalIrAPagina(pagina));
    return b;
  };
  canalPags.appendChild(boton("‹", canalPagina - 1, "em-canal-pag-flecha"));
  const nums = [...new Set([1, total, canalPagina - 1, canalPagina, canalPagina + 1])].filter((n) => n >= 1 && n <= total).sort((x, y) => x - y);
  let ultimo = 0;
  nums.forEach((n) => {
    if (n - ultimo > 1) {
      const p = document.createElement("span");
      p.className = "em-canal-pag-puntos";
      p.textContent = "…";
      canalPags.appendChild(p);
    }
    canalPags.appendChild(boton(String(n), n));
    ultimo = n;
  });
  canalPags.appendChild(boton("›", canalPagina + 1, "em-canal-pag-flecha"));
}

function canalIrAPagina(n) {
  canalPagina = n;
  canalDibujar();
  canalScroll.scrollTo({ top: Math.max(0, canalTabsEl.offsetTop - 70), behavior: "smooth" });
}

// Sub botones de la red elegida: «General» (la columna con el nombre de la red) y uno por cada columna con su etiqueta
function canalPintarSubs() {
  const todos = canalDatos[canalTab] || [];
  const subs = (todos.subs || []).filter((s) => s.red === canalRed);
  if (canalSub && !subs.some((s) => s.sub === canalSub)) canalSub = "";
  canalSubsEl.innerHTML = "";
  canalSubsEl.hidden = !subs.length;
  if (!subs.length) return;
  const nombreRed = HOJA_RED_NOMBRE[canalRed] || "la red";
  canalSubsEl.setAttribute("aria-label", "Secciones de " + nombreRed);
  [{ sub: "", texto: "General" }].concat(subs.map((s) => ({ sub: s.sub, texto: s.sub }))).forEach((s) => {
    const k = todos.filter((v) => v.red === canalRed && (v.sub || "") === s.sub).length;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "em-canal-sub";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(s.sub === canalSub));
    const t = document.createElement("span");
    t.textContent = s.texto;
    const c = document.createElement("small");
    c.textContent = String(k);
    b.append(t, c);
    b.addEventListener("click", () => {
      if (s.sub === canalSub) return;
      canalSub = s.sub;
      canalPagina = 1;
      hojaCerrarVideo();
      canalDibujar();
    });
    canalSubsEl.appendChild(b);
  });
}

function canalDibujar() {
  canalPintarSubs();
  const lista = (canalDatos[canalTab] || []).filter((v) => v.red === canalRed && (v.sub || "") === canalSub);
  const paginas = Math.max(1, Math.ceil(lista.length / CANAL_POR_PAGINA));
  if (canalPagina > paginas) canalPagina = paginas;
  canalGrid.innerHTML = "";
  canalGrid.classList.toggle("em-canal-grid-shorts", canalTab === 2);
  if (!lista.length) {
    const p = document.createElement("p");
    p.className = "em-canal-vacio";
    p.textContent = canalSub
      ? "A\u00FAn no hay nada en \u00AB" + canalSub + "\u00BB. Agr\u00E9galo en la columna \u00AB" + (HOJA_RED_NOMBRE[canalRed] || "") + ": " + canalSub + "\u00BB con el engrane \u2699."
      : "A\u00FAn no hay links de " + (canalTab === 1 ? "videos" : "shorts") + " de " + (HOJA_RED_NOMBRE[canalRed] || "la red") +
        " en la hoja " + (canalTab === 1 ? "principal" : "secundaria") + ". Agr\u00E9galos con el engrane \u2699.";
    canalGrid.appendChild(p);
    canalDibujarPags(1);
    return;
  }
  lista.slice((canalPagina - 1) * CANAL_POR_PAGINA, canalPagina * CANAL_POR_PAGINA).forEach((v) => canalGrid.appendChild(canalCrearFicha(v)));
  canalDibujarPags(paginas);
}

// Muestra Videos (1) o Shorts (2): lee esa hoja si todavía no se había leído
async function canalMostrar(n) {
  const d = canalProyecto;
  if (!d) return;
  canalTab = n === 2 ? 2 : 1;
  canalPagina = 1;
  canalPintarTabs();
  hojaCerrarVideo();
  if (canalDatos[canalTab]) {
    setEstado(canalEstado, "");
    canalDibujar();
    return;
  }
  const leyendo = canalTab;
  setEstado(canalEstado, "Cargando…");
  canalSubsEl.hidden = true;
  canalGrid.innerHTML = "";
  canalPags.hidden = true;
  try {
    const lista = await canalLeer(leyendo);
    if (canalProyecto !== d) return;
    canalDatos[leyendo] = lista;
  } catch (err) {
    if (canalProyecto === d && canalTab === leyendo) setEstado(canalEstado, "Error: " + err.message + " · usa ↻ para reintentar", "error");
    return;
  }
  canalPintarMeta();
  if (canalTab === leyendo) {
    setEstado(canalEstado, "");
    canalDibujar();
  }
  // La otra hoja se lee en segundo plano, solo para poner cuántos hay de cada uno
  const otra = leyendo === 1 ? 2 : 1;
  if (!canalDatos[otra]) {
    canalLeer(otra).then((l) => {
      if (canalProyecto !== d) return;
      canalDatos[otra] = l;
      canalPintarMeta();
    }).catch(() => {});
  }
}

function abrirCanal(n) {
  if (!emDetActual) return;
  hojaCerrarVideo();
  canalProyecto = emDetActual;
  canalDatos = { 1: null, 2: null };
  canalRed = "youtube"; // al abrir siempre empieza en YouTube
  canalSub = "";
  canalPintarRedes();
  canalPintarCabecera();
  emCanal.hidden = false;
  canalScroll.scrollTop = 0;
  canalMostrar(n);
}

function cerrarCanal() {
  hojaCerrarVideo();
  emCanal.hidden = true;
  canalProyecto = null;
}

// Al cerrar la hoja de redes (que se abre con el engrane) el perfil sigue abierto: si se editó algo, vuelve a leer los videos
function canalAlVolverDeHoja(huboCambios) {
  if (emCanal.hidden || !canalProyecto) return;
  if (huboCambios) canalDatos = { 1: null, 2: null };
  canalMostrar(hojaNumero);
}

canalTabsEl.querySelectorAll(".em-canal-tab").forEach((b) => b.addEventListener("click", () => canalMostrar(+b.dataset.hoja)));

// Botones de redes: YouTube, Facebook, Instagram, TikTok, Threads y X (solo se ven las miniaturas de la red elegida)
const canalRedesEl = emEl("em-canal-redes");
const canalSubsEl = emEl("em-canal-subs");
function canalPintarRedes() {
  canalRedesEl.querySelectorAll(".em-canal-red").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.red === canalRed)));
}
function canalElegirRed(id) {
  if (id === canalRed) return;
  canalRed = id;
  canalSub = "";
  canalPagina = 1;
  canalPintarRedes();
  canalPintarVer();
  canalPintarMeta();
  hojaCerrarVideo();
  if (canalDatos[canalTab]) {
    setEstado(canalEstado, "");
    canalDibujar();
  } else {
    canalMostrar(canalTab);
  }
}
CANAL_REDES.forEach((r) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-canal-red";
  b.dataset.red = r.id;
  b.setAttribute("aria-pressed", String(r.id === canalRed));
  const def = REDES_EM.find((x) => x.id === r.id);
  const t = document.createElement("span");
  t.textContent = r.nombre;
  b.append(emIconoRed(r.id, def ? def.glifo : ""), t);
  b.addEventListener("click", () => canalElegirRed(r.id));
  canalRedesEl.appendChild(b);
});
emEl("em-canal-volver").addEventListener("click", cerrarCanal);
emEl("em-canal-ajustes").addEventListener("click", () => abrirHoja(canalTab));
emEl("em-canal-recargar").addEventListener("click", () => {
  canalDatos = { 1: null, 2: null };
  canalPintarMeta();
  canalMostrar(canalTab);
});

