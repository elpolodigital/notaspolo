// ----- Hoja de redes: UNA sola hoja con celdas de texto, parecida a Google Sheets -----
// Vive en la pestaña «Hoja Redes» del libro de Google Sheets (Nombre | Fecha | Youtube | Aviso | Facebook | Aviso | …).
// Se lee completa al abrirla y se guarda completa (sola, un momento después de escribir, y al cerrar).
const HOJA_COLUMNAS = ["Nombre", "Fecha", "Youtube", "Aviso", "Facebook", "Aviso", "Instagram", "Aviso", "TikTok", "Aviso", "Threads", "Aviso", "X", "Aviso", "Whatsapp Community"];
const HOJA_ANCHOS = [400, 240, 360, 260, 360, 260, 360, 260, 360, 260, 360, 260, 320, 260, 400];
const HOJA_ANCHO_MIN = 60;
const HOJA_ANCHO_MAX = 1200;
const HOJA_CLAVE_ANCHOS = "polo-hoja-redes-anchos"; // los anchos que eliges se recuerdan en este dispositivo (la hoja 2 usa su propia clave)
let hojaNumero = 1; // 1 = hoja principal, 2 = hoja secundaria (misma estructura)
let hojaEmpresa = null; // empresa o proyecto dueño de la hoja abierta (cada proyecto tiene sus propias hojas)
// Los anchos se recuerdan por proyecto; si ese proyecto aún no tiene los suyos se usan los de antes (clave sin proyecto)
const hojaClaveAnchosViejos = () => HOJA_CLAVE_ANCHOS + (hojaNumero === 2 ? "-2" : "");
const hojaClaveAnchos = () => HOJA_CLAVE_ANCHOS + (hojaEmpresa ? "-p" + hojaEmpresa.id : "") + (hojaNumero === 2 ? "-2" : "");
const HOJA_COL_MAX = 60; // igual a MAX_COL_REDES del Apps Script
const HOJA_NOMBRE_COL_MAX = 60; // igual a MAX_NOMBRE_COL_REDES del Apps Script
const HOJA_ANCHO_NUEVA = 260; // ancho de una columna nueva (px)
const HOJA_FILAS_MIN = 25;
const HOJA_FILAS_MAX = 2000; // igual a MAX_FILAS_REDES del Apps Script
const HOJA_CELDA_MAX = 5000; // igual a MAX_CELDA_REDES del Apps Script
const HOJA_ESPERA = 1500; // ms sin escribir antes de guardar sola
const emHoja = emEl("em-hoja");
const emHojaEstado = emEl("em-hoja-estado");
const emHojaTabla = emEl("em-hoja-tabla");
const emHojaGuardar = emEl("em-hoja-guardar");
const emHojaTitulo = emEl("em-hoja-titulo");
let hojaColumnas = HOJA_COLUMNAS.slice(); // nombres de las columnas en el orden actual (se pueden agregar y mover)
let hojaDinamico = false; // true si el Apps Script publicado sabe guardar columnas nuevas o movidas
let hojaFilas = []; // [[texto × número de columnas], …]
let hojaCargada = false; // sin una lectura buena no se guarda nada (así nunca se borra la hoja por error)
let hojaCambios = 0; // número de ediciones hechas
let hojaGuardado = 0; // número de ediciones ya guardadas
let hojaTemporizador = null;
let hojaGuardando = null;
let hojaFilaActiva = -1;
const hojaSucia = () => hojaCambios !== hojaGuardado;

// Ancho de origen de la columna i: el de la lista original si sigue siendo la misma columna; si no, el de una columna nueva
function hojaAnchoDefecto(i) {
  return i < HOJA_ANCHOS.length && HOJA_COLUMNAS[i] === hojaColumnas[i] ? HOJA_ANCHOS[i] : HOJA_ANCHO_NUEVA;
}
function hojaLeerAnchos() {
  try {
    const a = JSON.parse(localStorage.getItem(hojaClaveAnchos()) || localStorage.getItem(hojaClaveAnchosViejos()));
    if (Array.isArray(a) && a.length === hojaColumnas.length && a.every((w) => typeof w === "number" && w >= HOJA_ANCHO_MIN && w <= HOJA_ANCHO_MAX)) return a;
  } catch (e) {}
  return hojaColumnas.map((_, i) => hojaAnchoDefecto(i));
}
let hojaAnchos = hojaLeerAnchos(); // ancho actual de cada columna (px)
function hojaGuardarAnchos() {
  try { localStorage.setItem(hojaClaveAnchos(), JSON.stringify(hojaAnchos)); } catch (e) {}
}

// Aplica los anchos a la tabla (la tabla tiene el ancho exacto de la suma, así cada columna mide lo que decidas)
function hojaAplicarAnchos() {
  const cols = emHojaTabla.querySelectorAll("colgroup col");
  hojaAnchos.forEach((w, i) => { if (cols[i + 1]) cols[i + 1].style.width = w + "px"; });
  emHojaTabla.style.width = 46 + hojaAnchos.reduce((a, b) => a + b, 0) + "px";
}

// Asa para estirar o encoger una columna: arrastra el borde derecho de su encabezado (doble toque = tamaño original)
function hojaAgregarAsa(th, c) {
  const asa = document.createElement("span");
  asa.className = "em-hoja-resize";
  asa.title = "Arrastra para cambiar el ancho · doble toque: tamaño original";
  asa.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    asa.setPointerCapture(e.pointerId);
    asa.classList.add("activo");
    const x0 = e.clientX;
    const w0 = hojaAnchos[c];
    const mover = (ev) => {
      hojaAnchos[c] = Math.max(HOJA_ANCHO_MIN, Math.min(HOJA_ANCHO_MAX, Math.round(w0 + ev.clientX - x0)));
      hojaAplicarAnchos();
    };
    const soltar = () => {
      asa.classList.remove("activo");
      asa.removeEventListener("pointermove", mover);
      asa.removeEventListener("pointerup", soltar);
      asa.removeEventListener("pointercancel", soltar);
      hojaGuardarAnchos();
    };
    asa.addEventListener("pointermove", mover);
    asa.addEventListener("pointerup", soltar);
    asa.addEventListener("pointercancel", soltar);
  });
  asa.addEventListener("dblclick", () => {
    hojaAnchos[c] = hojaAnchoDefecto(c);
    hojaAplicarAnchos();
    hojaGuardarAnchos();
  });
  th.appendChild(asa);
}
const hojaFilaVacia = () => hojaColumnas.map(() => "");

// Letra de la columna: A, B, … Z, AA, AB, …
function hojaLetra(i) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function hojaDibujar() {
  if (hojaSel && (hojaSel.r2 >= hojaFilas.length || hojaSel.c2 >= hojaColumnas.length)) hojaSel = null;
  hojaSelPintadas = [];
  emHojaTabla.innerHTML = "";
  const grupo = document.createElement("colgroup");
  [46].concat(hojaAnchos).forEach((w) => {
    const col = document.createElement("col");
    col.style.width = w + "px";
    grupo.appendChild(col);
  });
  const cabeza = document.createElement("thead");
  const letras = document.createElement("tr");
  letras.className = "em-hoja-letras";
  letras.appendChild(document.createElement("th"));
  hojaColumnas.forEach((_, i) => {
    const th = document.createElement("th");
    th.textContent = hojaLetra(i);
    hojaAgregarAsa(th, i);
    letras.appendChild(th);
  });
  const nombres = document.createElement("tr");
  nombres.className = "em-hoja-nombres";
  const uno = document.createElement("th");
  uno.textContent = "0"; // la fila 0 son los nombres de las columnas; los datos empiezan en la fila 1
  nombres.appendChild(uno);
  hojaColumnas.forEach((t, i) => {
    const th = document.createElement("th");
    th.textContent = t;
    th.title = t;
    hojaAgregarAsa(th, i);
    nombres.appendChild(th);
  });
  cabeza.append(letras, nombres);
  const cuerpo = document.createElement("tbody");
  hojaFilas.forEach((_, r) => cuerpo.appendChild(hojaCrearFila(r)));
  emHojaTabla.append(grupo, cabeza, cuerpo);
  hojaAplicarAnchos();
  hojaFilaActiva = -1;
  if (hojaSel) hojaSelPintar();
}

// Link pulsable: si el texto de la celda es una dirección web, aparece un botón ↗ que la abre en otra pestaña
function hojaLinkDe(texto) {
  const t = String(texto || "").trim();
  if (!t || /\s/.test(t)) return "";
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  if (/^www\.\S+\.\S+$/i.test(t)) return "https://" + t;
  return "";
}

// Id del video si el link es de YouTube (watch, youtu.be, shorts, embed, live); si es de canal o lista, no hay miniatura
function hojaIdYoutube(texto) {
  const url = hojaLinkDe(texto);
  if (!url) return "";
  let u;
  try { u = new URL(url); } catch (e) { return ""; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = "";
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
    else {
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
      if (m) id = m[1];
    }
  }
  return /^[\w-]{11}$/.test(id) ? id : "";
}

// Varios links de YouTube en una misma celda, separados por comas: devuelve [{ id, enlace }] en el orden escrito
// (lo que no sea link de un video de YouTube se ignora y los repetidos se quitan). Con un solo link funciona igual que antes.
function hojaListaYoutube(texto) {
  const unico = hojaIdYoutube(texto);
  if (unico) return [{ id: unico, enlace: hojaLinkDe(texto) }];
  const lista = [];
  String(texto || "").split(",").forEach((parte) => {
    const enlace = hojaLinkDe(parte);
    const id = enlace ? hojaIdYoutube(enlace) : "";
    if (id && !lista.some((x) => x.id === id)) lista.push({ id, enlace });
  });
  return lista;
}

// Video de Facebook o Instagram (reel, video, post con video); devuelve { red, url } o null. Perfiles y páginas no cuentan.
function hojaVideoSocial(texto) {
  const url = hojaLinkDe(texto);
  if (!url) return null;
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|web|mbasic|mobile)\./, "");
  if (host === "fb.watch" && u.pathname.length > 1) return { red: "facebook", url };
  if (host === "facebook.com" && /^\/(reel|reels|watch|video\.php|share\/[vrp]|permalink\.php|story\.php|[^/]+\/(videos|posts)|groups\/[^/]+\/(posts|permalink))(\/|$)/.test(u.pathname)) return { red: "facebook", url };
  if (host === "instagram.com" && /^\/(?:[^/]+\/)?(reel|reels|p|tv)\/[\w-]+/.test(u.pathname)) return { red: "instagram", url };
  // TikTok: video completo o link corto (vm. / vt.)
  if (host === "tiktok.com" && /^\/(@[^/]+\/video\/\d+|t\/[\w-]+|v\/\d+)/.test(u.pathname)) return { red: "tiktok", url };
  if ((host === "vm.tiktok.com" || host === "vt.tiktok.com") && u.pathname.length > 1) return { red: "tiktok", url };
  // Threads: una publicación (no un perfil)
  if ((host === "threads.net" || host === "threads.com") && /^\/@[^/]+\/post\/[\w-]+/.test(u.pathname)) return { red: "threads", url };
  // X: una publicación (no un perfil)
  if ((host === "x.com" || host === "twitter.com") && /^\/(?:[^/]+|i\/web)\/status\/\d+/.test(u.pathname)) return { red: "x", url };
  return null;
}
const HOJA_RED_ETQ = { facebook: "FB", instagram: "IG", tiktok: "TT", threads: "TH", x: "X" };
const HOJA_RED_NOMBRE = { youtube: "YouTube", facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", threads: "Threads", x: "X" };

// Miniaturas de Facebook/Instagram: las pide el Apps Script («miniatura_link») y se recuerdan en este dispositivo unas horas
const HOJA_CLAVE_MINIS = "polo-hoja-redes-minis";
const HOJA_MINIS_TTL = 10 * 3600 * 1000;
const HOJA_MINIS_MAX = 80;
const HOJA_MINIS_REINTENTO = 5 * 60 * 1000; // si una miniatura no se pudo, no se vuelve a pedir en 5 minutos
let hojaMinisCache = null;
const hojaMinisFallos = {};
const hojaMinisPend = {};
const hojaMinisCola = [];
let hojaMinisActivas = 0;
function hojaMinisLeer() {
  if (!hojaMinisCache) {
    try { hojaMinisCache = JSON.parse(localStorage.getItem(HOJA_CLAVE_MINIS)) || {}; } catch (e) { hojaMinisCache = {}; }
  }
  return hojaMinisCache;
}
function hojaMinisGuardar() {
  const c = hojaMinisLeer();
  const claves = Object.keys(c).sort((x, y) => c[y].t - c[x].t);
  claves.slice(HOJA_MINIS_MAX).forEach((k) => delete c[k]);
  try { localStorage.setItem(HOJA_CLAVE_MINIS, JSON.stringify(c)); } catch (e) {}
}
function hojaPedirMiniSocial(url, forzar, cb) {
  const c = hojaMinisLeer();
  if (!forzar && c[url] && Date.now() - c[url].t < HOJA_MINIS_TTL) { cb(c[url].src); return; }
  if (forzar) delete c[url];
  else if (hojaMinisFallos[url] && Date.now() - hojaMinisFallos[url] < HOJA_MINIS_REINTENTO) return;
  if (hojaMinisPend[url]) { hojaMinisPend[url].push(cb); return; }
  hojaMinisPend[url] = [cb];
  hojaMinisCola.push({ url, forzar: !!forzar });
  hojaMinisSiguiente();
}
function hojaMinisSiguiente() {
  while (hojaMinisActivas < 2 && hojaMinisCola.length) {
    const t = hojaMinisCola.shift();
    hojaMinisActivas++;
    llamarNotas("miniatura_link", { url: t.url, forzar: t.forzar })
      .then((j) => {
        if (!j || !j.imagen) { hojaMinisFallos[t.url] = Date.now(); return; }
        hojaMinisLeer()[t.url] = { src: j.imagen, t: Date.now() };
        hojaMinisGuardar();
        (hojaMinisPend[t.url] || []).forEach((cb) => cb(j.imagen));
      })
      .catch(() => { hojaMinisFallos[t.url] = Date.now(); })
      .finally(() => {
        delete hojaMinisPend[t.url];
        hojaMinisActivas--;
        hojaMinisSiguiente();
      });
  }
}

// Recuadro de un video de Facebook/Instagram: primero un fondo de color con el logo; al llegar la miniatura se muestra encima
function hojaMiniSocial(td, m, s, destino) {
  if (!m) {
    m = document.createElement("a");
    m.className = "em-hoja-mini em-hoja-mini-red em-hoja-mini-" + s.red;
    m.dataset.tipo = s.red;
    m.dataset.etq = HOJA_RED_ETQ[s.red] || "";
    m.target = "_blank";
    m.rel = "noopener noreferrer";
    const ins = document.createElement("span");
    ins.className = "em-hoja-mini-ins";
    ins.textContent = "\u25B6";
    const img = document.createElement("img");
    img.alt = "Miniatura del video";
    img.hidden = true;
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", () => { img.hidden = false; });
    img.addEventListener("error", () => {
      img.hidden = true;
      img.removeAttribute("src");
      // La dirección de la imagen pudo caducar: se pide una nueva una sola vez
      if (m.dataset.reint) return;
      m.dataset.reint = "1";
      const url = m.dataset.url;
      hojaPedirMiniSocial(url, true, (src) => { if (m.dataset.url === url) img.src = src; });
    });
    m.append(img, ins);
    (destino || td).appendChild(m);
  }
  m.title = "Abrir el video de " + (HOJA_RED_NOMBRE[s.red] || "la red");
  m.href = s.url;
  if (m.dataset.url !== s.url) {
    m.dataset.url = s.url;
    delete m.dataset.reint;
    const img = m.querySelector("img");
    img.hidden = true;
    img.removeAttribute("src");
    // Un momento de espera por si todavía se está escribiendo el link
    clearTimeout(m._espera);
    m._espera = setTimeout(() => {
      if (m.dataset.url !== s.url) return;
      hojaPedirMiniSocial(s.url, false, (src) => { if (m.dataset.url === s.url) img.src = src; });
    }, 700);
  }
}

// Miniatura dentro de cualquier celda cuyo contenido sea un link de video: YouTube (al tocarla se abre el reproductor),
// Facebook o Instagram (al tocarla se abre el video en otra pestaña)
function hojaActualizarMiniatura(td, inp, texto) {
  const lista = hojaListaYoutube(texto); // con varios links separados por comas solo se ve el primero
  const id = lista.length ? lista[0].id : "";
  const social = id ? null : hojaVideoSocial(texto);
  const tipo = id ? "youtube" : social ? social.red : "";
  let m = td.querySelector(".em-hoja-mini");
  if (m && m.dataset.tipo !== tipo) { m.remove(); m = null; }
  inp.classList.toggle("em-hoja-celda-mini", !!tipo);
  if (!tipo) return;
  if (social) { hojaMiniSocial(td, m, social); return; }
  if (!m) {
    m = document.createElement("a");
    m.className = "em-hoja-mini";
    m.dataset.tipo = "youtube";
    m.target = "_blank";
    m.rel = "noopener noreferrer";
    m.title = "Abrir el video";
    const img = document.createElement("img");
    img.alt = "Miniatura del video";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      m.remove();
      inp.classList.remove("em-hoja-celda-mini");
    });
    m.appendChild(img);
    td.appendChild(m);
  }
  m.href = lista[0].enlace;
  if (lista.length > 1) {
    m.dataset.multi = String(lista.length); // el recuadro muestra «▶ N» y al tocarlo se abre el menú con todos
    m.title = "Ver los " + lista.length + " videos";
  } else {
    delete m.dataset.multi;
    m.title = "Abrir el video";
  }
  const img = m.firstChild;
  const src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
  if (img.getAttribute("src") !== src) img.src = src;
}

// ----- Varios videos en una misma celda: galería de miniaturas -----
// Los links se escriben separados por comas («link , link»). Cada uno muestra su miniatura (YouTube, Facebook, Instagram, TikTok, Threads, X)
// y, en la pared externa de la miniatura, un botón ⋮ con un mini menú para modificar o borrar ese link. El texto de la celda se ve al editarla.
// Una celda es una lista de elementos separados por comas: links sueltos y secciones «[Nombre: link , link]».
// Las comas de dentro de los corchetes no separan elementos.
function hojaSepararPartes(texto) {
  const t = String(texto || "");
  const partes = [];
  let prof = 0;
  let ini = 0;
  for (let k = 0; k < t.length; k++) {
    const c = t[k];
    if (c === "[") prof++;
    else if (c === "]") prof = Math.max(0, prof - 1);
    else if (c === "," && prof === 0) { partes.push(t.slice(ini, k).trim()); ini = k + 1; }
  }
  partes.push(t.slice(ini).trim());
  return partes;
}
function hojaLimpiarNombreSeccion(n) {
  return String(n || "").replace(/:/g, "-").replace(/[\[\],\r\n]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
}
function hojaEscribirSeccion(nombre, enlaces) {
  return "[" + (hojaLimpiarNombreSeccion(nombre) || "Secci\u00F3n") + ": " + enlaces.join(" , ") + "]";
}
// { nombre, enlaces: [texto de cada link] } si la parte es una sección; si no, null
function hojaLeerSeccion(parte) {
  const m = /^\[([^:\[\]]*):([\s\S]*)\]$/.exec(String(parte || "").trim());
  if (!m) return null;
  return { nombre: m[1].trim() || "Secci\u00F3n", enlaces: m[2].split(",").map((x) => x.trim()).filter(Boolean) };
}
// { enlace, red, id } si el texto es un link de video (YouTube, Facebook, Instagram, TikTok, Threads o X); si no, null
function hojaVideoDe(parte) {
  const enlace = hojaLinkDe(parte);
  if (!enlace) return null;
  const id = hojaIdYoutube(enlace);
  if (id) return { enlace, red: "youtube", id };
  const s = hojaVideoSocial(enlace);
  return s ? { enlace, red: s.red, id: "" } : null;
}
// Elementos de la celda en el orden escrito: { i, tipo: "video", enlace, red, id } o { i, tipo: "seccion", nombre, raw, videos }
function hojaElementosCelda(texto) {
  const els = [];
  hojaSepararPartes(texto).forEach((parte, i) => {
    const sec = hojaLeerSeccion(parte);
    if (sec) {
      const videos = sec.enlaces.map(hojaVideoDe).filter(Boolean);
      if (videos.length) els.push({ i, tipo: "seccion", nombre: sec.nombre, raw: parte, videos });
      return;
    }
    const v = hojaVideoDe(parte);
    if (v) els.push(Object.assign({ i, tipo: "video" }, v));
  });
  return els;
}
// Todos los videos de la celda en una lista plana (los de una sección llevan el nombre en «seccion»)
function hojaPartesVideos(texto) {
  const lista = [];
  hojaElementosCelda(texto).forEach((e) => {
    if (e.tipo === "video") lista.push({ i: e.i, enlace: e.enlace, red: e.red, id: e.id, seccion: "" });
    else e.videos.forEach((v) => lista.push({ i: e.i, enlace: v.enlace, red: v.red, id: v.id, seccion: e.nombre }));
  });
  return lista;
}

function hojaQuitarGaleria(td) {
  const g = td.querySelector(":scope > .em-hoja-gal");
  if (!g) return;
  g.querySelectorAll(".em-hoja-mini").forEach((m) => clearTimeout(m._espera));
  g.remove();
}

function hojaCrearItemGaleria(clave, v) {
  const it = document.createElement("div");
  it.className = "em-hoja-gal-item";
  it.dataset.clave = clave;
  if (v.red === "youtube") {
    const m = document.createElement("a");
    m.className = "em-hoja-mini";
    m.dataset.tipo = "youtube";
    m.dataset.id = v.id;
    m.dataset.url = v.enlace;
    m.href = v.enlace;
    m.target = "_blank";
    m.rel = "noopener noreferrer";
    m.title = "Abrir el video";
    const img = document.createElement("img");
    img.alt = "Miniatura del video";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.src = "https://i.ytimg.com/vi/" + v.id + "/mqdefault.jpg";
    img.addEventListener("error", () => img.remove());
    m.appendChild(img);
    it.appendChild(m);
  } else {
    hojaMiniSocial(null, null, { red: v.red, url: v.enlace }, it);
  }
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-hoja-gal-menu";
  b.textContent = "\u22EE";
  b.title = "Modificar o borrar este link";
  b.setAttribute("aria-label", "Opciones de este link");
  b.setAttribute("aria-haspopup", "menu");
  it.appendChild(b);
  return it;
}

// Miniatura de un video dentro de una imagen: YouTube directo; las demás redes la piden al Apps Script (con reintento una vez)
function hojaPonerMiniatura(img, v) {
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  if (!v) { img.hidden = true; return; }
  if (v.red === "youtube") {
    img.src = "https://i.ytimg.com/vi/" + v.id + "/mqdefault.jpg";
    img.addEventListener("error", () => img.remove());
    return;
  }
  img.hidden = true;
  let reintento = false;
  img.addEventListener("load", () => { img.hidden = false; });
  img.addEventListener("error", () => {
    img.hidden = true;
    img.removeAttribute("src");
    if (reintento) return;
    reintento = true;
    hojaPedirMiniSocial(v.enlace, true, (src) => { img.src = src; });
  });
  hojaPedirMiniSocial(v.enlace, false, (src) => { img.src = src; });
}

// Recuadro de una sección: miniatura del primer video, nombre y cantidad; al tocarlo se abre la lista de sus videos
function hojaCrearItemSeccion(clave, el) {
  const it = document.createElement("div");
  it.className = "em-hoja-gal-item em-hoja-gal-seccion";
  it.dataset.clave = clave;
  it.dataset.raw = el.raw;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-hoja-gal-sec";
  b.title = "Secci\u00F3n \u00AB" + el.nombre + "\u00BB \u00B7 " + el.videos.length + (el.videos.length === 1 ? " video" : " videos");
  b.setAttribute("aria-haspopup", "menu");
  const img = document.createElement("img");
  hojaPonerMiniatura(img, el.videos[0]);
  const vel = document.createElement("span");
  vel.className = "em-hoja-gal-sec-vel";
  const nom = document.createElement("span");
  nom.className = "em-hoja-gal-sec-nombre";
  nom.textContent = "\u{1F4C1} " + el.nombre;
  const cuenta = document.createElement("span");
  cuenta.className = "em-hoja-gal-sec-cuenta";
  cuenta.textContent = "\u25B6 " + el.videos.length;
  b.append(img, vel, nom, cuenta);
  const m = document.createElement("button");
  m.type = "button";
  m.className = "em-hoja-gal-menu";
  m.textContent = "\u22EE";
  m.title = "Modificar o borrar esta secci\u00F3n";
  m.setAttribute("aria-label", "Opciones de la secci\u00F3n " + el.nombre);
  m.setAttribute("aria-haspopup", "menu");
  it.append(b, m);
  return it;
}

function hojaPintarGaleria(td, elementos) {
  let gal = td.querySelector(":scope > .em-hoja-gal");
  if (!gal) {
    gal = document.createElement("div");
    gal.className = "em-hoja-gal";
    td.appendChild(gal);
  }
  // Se reutilizan los recuadros que ya estaban (así no se vuelven a pedir las miniaturas al escribir)
  const previos = {};
  gal.querySelectorAll(":scope > .em-hoja-gal-item").forEach((el) => { previos[el.dataset.clave] = el; });
  const cuenta = {};
  const orden = [];
  elementos.forEach((e) => {
    const base = e.tipo === "seccion" ? "S|" + e.raw : e.enlace;
    const n = (cuenta[base] = (cuenta[base] || 0) + 1);
    const clave = base + "|" + n;
    let it = previos[clave];
    if (it) delete previos[clave];
    else it = e.tipo === "seccion" ? hojaCrearItemSeccion(clave, e) : hojaCrearItemGaleria(clave, e);
    it.dataset.indice = String(e.i);
    orden.push(it);
  });
  Object.keys(previos).forEach((k) => {
    previos[k].querySelectorAll(".em-hoja-mini").forEach((m) => clearTimeout(m._espera));
    previos[k].remove();
  });
  let mas = gal.querySelector(":scope > .em-hoja-gal-mas");
  if (!mas) {
    mas = document.createElement("button");
    mas.type = "button";
    mas.className = "em-hoja-gal-mas";
    mas.textContent = "+";
    mas.title = "Agregar un link o una secci\u00F3n";
    mas.setAttribute("aria-label", "Agregar un link o una secci\u00F3n a esta celda");
    mas.setAttribute("aria-haspopup", "menu");
  }
  orden.forEach((it) => gal.appendChild(it));
  gal.appendChild(mas);
}

// Cuadro para escribir o cambiar un link (window.prompt no funciona en la app instalada); devuelve el texto o "" si se cancela
function hojaPedirLink(titulo, inicial, textoBoton) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("form");
    caja.className = "em-hoja-dialogo-caja";
    const h = document.createElement("strong");
    h.textContent = titulo;
    const input = document.createElement("input");
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.maxLength = HOJA_CELDA_MAX;
    input.placeholder = "https://\u2026";
    input.value = inicial || "";
    const msg = document.createElement("p");
    msg.className = "em-hoja-dialogo-texto";
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "submit";
    ok.className = "em-hoja-guardar";
    ok.textContent = textoBoton || "Guardar";
    fila.append(cancelar, ok);
    caja.append(h, input, msg, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);
    const cerrar = (valor) => { fondo.remove(); resolve(valor); };
    caja.addEventListener("submit", (e) => {
      e.preventDefault();
      const partes = input.value.split(",").map((p) => p.trim()).filter(Boolean);
      if (!partes.length || partes.some((p) => !hojaLinkDe(p))) {
        msg.textContent = "Escribe un link completo (empieza con https://). Si pones varios, sepáralos con comas.";
        msg.style.color = "#c5221f";
        input.focus();
        return;
      }
      cerrar(partes.map((p) => hojaLinkDe(p)).join(" , "));
    });
    cancelar.addEventListener("click", () => cerrar(""));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(""); });
    setTimeout(() => { input.focus(); input.select(); }, 30);
  });
}

// Posición de la parte (separada por comas) que tiene ese link; -1 si ya no está
function hojaBuscarParte(valor, indice, enlace) {
  const partes = hojaSepararPartes(valor);
  if (indice >= 0 && indice < partes.length && hojaLinkDe(partes[indice]) === enlace) return indice;
  return partes.findIndex((p) => hojaLinkDe(p) === enlace);
}

// Guarda un texto nuevo en la celda como si se hubiera escrito en ella
function hojaAplicarValorCelda(td, inp, valor) {
  if (valor.length > HOJA_CELDA_MAX) {
    hojaAviso("La celda quedaría con más de " + HOJA_CELDA_MAX + " caracteres", "error");
    return false;
  }
  inp.value = valor;
  hojaFilas[+inp.dataset.r][+inp.dataset.c] = valor;
  hojaActualizarLink(td, valor);
  hojaMarcarCambio();
  return true;
}

async function hojaModificarLink(td, enlace, indice) {
  const inp = td.querySelector(".em-hoja-celda");
  if (!inp) return;
  const nuevo = await hojaPedirLink("Modificar link", enlace, "Guardar");
  if (!nuevo || nuevo === enlace) return;
  const k = hojaBuscarParte(inp.value, indice, enlace);
  if (k < 0) { hojaAviso("Ese link ya no está en la celda", "error"); return; }
  const partes = hojaSepararPartes(inp.value);
  partes[k] = nuevo;
  hojaAplicarValorCelda(td, inp, partes.filter(Boolean).join(" , "));
}

async function hojaBorrarLink(td, enlace, indice) {
  const inp = td.querySelector(".em-hoja-celda");
  if (!inp) return;
  const corto = enlace.replace(/^https?:\/\/(www\.)?/i, "");
  const ok = await hojaConfirmar("\u00BFBorrar este link?", corto.length > 90 ? corto.slice(0, 89) + "\u2026" : corto, "Borrar link");
  if (!ok) return;
  const k = hojaBuscarParte(inp.value, indice, enlace);
  if (k < 0) return;
  const partes = hojaSepararPartes(inp.value);
  partes.splice(k, 1);
  hojaAplicarValorCelda(td, inp, partes.filter(Boolean).join(" , "));
}

async function hojaAgregarLink(td) {
  const inp = td.querySelector(".em-hoja-celda");
  if (!inp) return;
  const nuevo = await hojaPedirLink("Agregar link", "", "Agregar");
  if (!nuevo) return;
  const actual = hojaSepararPartes(inp.value).filter(Boolean);
  actual.push(nuevo);
  hojaAplicarValorCelda(td, inp, actual.join(" , "));
}

// Mini menú del botón ⋮ de una miniatura: Modificar o Borrar ese link
// Menú flotante pequeño con opciones [{ texto, accion }] junto a un botón (se cierra al tocar fuera, con Esc o al desplazar)
function hojaMenuFlotante(ancla, etiqueta, opciones) {
  hojaCerrarMenuVideos();
  const menu = document.createElement("div");
  menu.className = "em-video-menu em-link-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", etiqueta);
  opciones.forEach((o) => {
    const it = document.createElement("button");
    it.type = "button";
    it.className = "em-video-menu-item em-link-menu-item";
    it.setAttribute("role", "menuitem");
    it.textContent = o.texto;
    it.addEventListener("click", () => { hojaCerrarMenuVideos(); o.accion(); });
    menu.appendChild(it);
  });
  document.body.appendChild(menu);
  // Junto al botón (a su derecha, o a la izquierda si no cabe), sin salirse de la pantalla
  const r = ancla.getBoundingClientRect();
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  let left = r.right + 6;
  if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w - 6);
  const top = Math.min(Math.max(8, r.top), Math.max(8, window.innerHeight - h - 8));
  menu.style.left = left + "px";
  menu.style.top = top + "px";
  const fuera = (e) => { if (!menu.contains(e.target)) hojaCerrarMenuVideos(); };
  const tecla = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      hojaCerrarMenuVideos();
      if (document.contains(ancla)) ancla.focus();
    }
  };
  const mover = (e) => { if (!menu.contains(e.target)) hojaCerrarMenuVideos(); };
  document.addEventListener("pointerdown", fuera, true);
  document.addEventListener("keydown", tecla, true);
  document.addEventListener("scroll", mover, true);
  window.addEventListener("resize", hojaCerrarMenuVideos);
  hojaMenuVideosLimpiar = () => {
    document.removeEventListener("pointerdown", fuera, true);
    document.removeEventListener("keydown", tecla, true);
    document.removeEventListener("scroll", mover, true);
    window.removeEventListener("resize", hojaCerrarMenuVideos);
    menu.remove();
    hojaMenuVideosLimpiar = null;
  };
  const primero = menu.querySelector(".em-video-menu-item");
  if (primero) primero.focus();
}

// Mini menú del botón ⋮ de una miniatura: Modificar o Borrar ese link
function hojaMenuLink(ancla, td, indice, enlace) {
  hojaMenuFlotante(ancla, "Opciones del link", [
    { texto: "\u270F\uFE0F Modificar link", accion: () => hojaModificarLink(td, enlace, indice) },
    { texto: "\u2795 Agregar link", accion: () => hojaAgregarLink(td) },
    { texto: "\u{1F5D1}\uFE0F Borrar link", accion: () => hojaBorrarLink(td, enlace, indice) },
  ]);
}
// Mini menú del botón ⋮ de una sección
function hojaMenuSeccion(ancla, td, indice, raw) {
  hojaMenuFlotante(ancla, "Opciones de la secci\u00F3n", [
    { texto: "\u270F\uFE0F Agregar o quitar links", accion: () => hojaModificarSeccion(td, indice, raw) },
    { texto: "\u{1F5D1}\uFE0F Borrar secci\u00F3n", accion: () => hojaBorrarSeccion(td, indice, raw) },
  ]);
}
// Menú del botón +: agregar un link suelto o una sección con varios links
function hojaMenuMas(ancla, td) {
  hojaMenuFlotante(ancla, "Agregar a esta celda", [
    { texto: "\u{1F517} Agregar link", accion: () => hojaAgregarLink(td) },
    { texto: "\u{1F4C1} Agregar secci\u00F3n", accion: () => hojaAgregarSeccion(td) },
  ]);
}

// Cuadro para crear o modificar una sección: barra para el link + botón Agregar, barra del nombre, y debajo la lista de links
// (con números para mover cada link a otra posición, y flechas ▲ ▼). Devuelve { nombre, enlaces } o null si se cancela.
function hojaPedirSeccion(inicial) {
  return new Promise((resolve) => {
    const enlaces = inicial ? inicial.enlaces.slice() : [];
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("form");
    caja.className = "em-hoja-dialogo-caja em-hoja-seccion-caja";
    const h = document.createElement("strong");
    h.textContent = inicial ? "Modificar secci\u00F3n" : "Agregar secci\u00F3n";
    const filaLink = document.createElement("div");
    filaLink.className = "em-hoja-seccion-fila";
    const inLink = document.createElement("input");
    inLink.type = "text";
    inLink.autocomplete = "off";
    inLink.spellcheck = false;
    inLink.placeholder = "Pega un link de video\u2026";
    inLink.setAttribute("aria-label", "Link de video");
    const btnAgregar = document.createElement("button");
    btnAgregar.type = "button";
    btnAgregar.className = "em-hoja-guardar";
    btnAgregar.textContent = "Agregar";
    filaLink.append(inLink, btnAgregar);
    const inNombre = document.createElement("input");
    inNombre.type = "text";
    inNombre.autocomplete = "off";
    inNombre.maxLength = 40;
    inNombre.placeholder = "Nombre de la secci\u00F3n";
    inNombre.setAttribute("aria-label", "Nombre de la secci\u00F3n");
    inNombre.value = inicial ? inicial.nombre : "";
    const msg = document.createElement("p");
    msg.className = "em-hoja-dialogo-texto";
    const lista = document.createElement("ol");
    lista.className = "em-hoja-seccion-lista";
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "submit";
    ok.className = "em-hoja-guardar";
    ok.textContent = inicial ? "Guardar secci\u00F3n" : "Crear secci\u00F3n";
    fila.append(cancelar, ok);
    caja.append(h, filaLink, inNombre, msg, lista, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);

    const decir = (t, error) => { msg.textContent = t || ""; msg.classList.toggle("error", !!error); };
    const boton = (txt, aria, tipo, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "em-hoja-seccion-btn";
      b.textContent = txt;
      b.title = aria;
      b.setAttribute("aria-label", aria);
      b.dataset.t = tipo;
      b.addEventListener("click", fn);
      return b;
    };
    const mover = (de, a, tipo) => {
      if (a >= 0 && a < enlaces.length && a !== de) {
        const x = enlaces.splice(de, 1)[0];
        enlaces.splice(a, 0, x);
      }
      pintar();
      const el = lista.querySelector("li:nth-child(" + (a + 1) + ") [data-t=\"" + tipo + "\"]");
      if (el && !el.disabled) el.focus();
      else { const p = lista.querySelector("li:nth-child(" + (a + 1) + ") [data-t=\"pos\"]"); if (p) p.focus(); }
    };
    const pintar = () => {
      lista.innerHTML = "";
      if (!enlaces.length) {
        const v = document.createElement("li");
        v.className = "em-hoja-seccion-vacia";
        v.textContent = "A\u00FAn no hay links en esta secci\u00F3n";
        lista.appendChild(v);
        return;
      }
      enlaces.forEach((enl, k) => {
        const li = document.createElement("li");
        li.className = "em-hoja-seccion-item";
        const pos = document.createElement("select");
        pos.className = "em-hoja-seccion-pos";
        pos.dataset.t = "pos";
        pos.title = "Mover este link a otra posici\u00F3n";
        pos.setAttribute("aria-label", "Posici\u00F3n del link " + (k + 1));
        for (let n = 1; n <= enlaces.length; n++) pos.add(new Option(String(n), String(n)));
        pos.value = String(k + 1);
        pos.addEventListener("change", () => mover(k, +pos.value - 1, "pos"));
        const vid = hojaVideoDe(enl);
        const col = document.createElement("span");
        col.className = "em-hoja-seccion-col";
        const mini = document.createElement("span");
        mini.className = "em-hoja-seccion-mini em-video-menu-mini-red" + (vid ? " em-video-menu-mini-" + vid.red : "");
        mini.dataset.etq = vid ? (vid.red === "youtube" ? "YT" : HOJA_RED_ETQ[vid.red] || "") : "";
        const ins = document.createElement("span");
        ins.textContent = "\u25B6";
        mini.appendChild(ins);
        const img = document.createElement("img");
        hojaPonerMiniatura(img, vid);
        mini.appendChild(img);
        const txt = document.createElement("span");
        txt.className = "em-hoja-seccion-txt";
        txt.textContent = enl.replace(/^https?:\/\/(www\.)?/i, "");
        txt.title = enl;
        col.append(mini, txt);
        const sube = boton("\u25B2", "Subir una posici\u00F3n", "sube", () => mover(k, k - 1, "sube"));
        sube.disabled = k === 0;
        const baja = boton("\u25BC", "Bajar una posici\u00F3n", "baja", () => mover(k, k + 1, "baja"));
        baja.disabled = k === enlaces.length - 1;
        const quita = boton("\u00D7", "Quitar este link de la secci\u00F3n", "quita", () => { enlaces.splice(k, 1); pintar(); });
        li.append(pos, col, sube, baja, quita);
        lista.appendChild(li);
      });
    };

    // Agrega a la lista lo que haya en la barra del link (se aceptan varios separados por comas). Devuelve false si algo no sirvió.
    const agregar = () => {
      const partes = inLink.value.split(",").map((p) => p.trim()).filter(Boolean);
      if (!partes.length) { decir("Pega un link de video primero", true); inLink.focus(); return false; }
      const malos = [];
      let repetidos = 0;
      partes.forEach((p) => {
        const v = hojaVideoDe(p);
        if (!v) { malos.push(p); return; }
        if (enlaces.includes(v.enlace)) { repetidos++; return; }
        enlaces.push(v.enlace);
      });
      inLink.value = malos.join(" , ");
      pintar();
      lista.scrollTop = lista.scrollHeight;
      if (malos.length) { decir("Eso no es un link de video (YouTube, Facebook, Instagram, TikTok, Threads o X). Revisa que empiece con https://", true); inLink.focus(); return false; }
      decir(repetidos ? "Ese link ya estaba en la lista" : "", false);
      inLink.focus();
      return true;
    };
    btnAgregar.addEventListener("click", agregar);
    inLink.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); agregar(); } });

    const tecla = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(null); } };
    const cerrar = (valor) => { document.removeEventListener("keydown", tecla, true); fondo.remove(); resolve(valor); };
    document.addEventListener("keydown", tecla, true);
    caja.addEventListener("submit", (e) => {
      e.preventDefault();
      if (inLink.value.trim() && !agregar()) return; // un link escrito que no se pulsó en Agregar se suma solo
      if (!enlaces.length) { decir("Agrega al menos un link a la secci\u00F3n", true); inLink.focus(); return; }
      cerrar({ nombre: hojaLimpiarNombreSeccion(inNombre.value) || "Secci\u00F3n", enlaces: enlaces.slice() });
    });
    cancelar.addEventListener("click", () => cerrar(null));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(null); });
    pintar();
    setTimeout(() => inLink.focus(), 30);
  });
}

async function hojaAgregarSeccion(td) {
  const inp = td.querySelector(".em-hoja-celda");
  if (!inp) return;
  const r = await hojaPedirSeccion(null);
  if (!r) return;
  const actual = hojaSepararPartes(inp.value).filter(Boolean);
  actual.push(hojaEscribirSeccion(r.nombre, r.enlaces));
  hojaAplicarValorCelda(td, inp, actual.join(" , "));
}

function hojaBuscarSeccion(valor, indice, raw) {
  const partes = hojaSepararPartes(valor);
  if (indice >= 0 && indice < partes.length && partes[indice] === raw) return indice;
  return partes.indexOf(raw);
}

async function hojaModificarSeccion(td, indice, raw) {
  const inp = td.querySelector(".em-hoja-celda");
  const sec = hojaLeerSeccion(raw);
  if (!inp || !sec) return;
  const r = await hojaPedirSeccion({ nombre: sec.nombre, enlaces: sec.enlaces.map((e) => hojaLinkDe(e)).filter(Boolean) });
  if (!r) return;
  const k = hojaBuscarSeccion(inp.value, indice, raw);
  if (k < 0) { hojaAviso("Esa secci\u00F3n ya no est\u00E1 en la celda", "error"); return; }
  const partes = hojaSepararPartes(inp.value);
  partes[k] = hojaEscribirSeccion(r.nombre, r.enlaces);
  hojaAplicarValorCelda(td, inp, partes.filter(Boolean).join(" , "));
}

async function hojaBorrarSeccion(td, indice, raw) {
  const inp = td.querySelector(".em-hoja-celda");
  const sec = hojaLeerSeccion(raw);
  if (!inp || !sec) return;
  const n = sec.enlaces.length;
  const ok = await hojaConfirmar("\u00BFBorrar la secci\u00F3n \u00AB" + sec.nombre + "\u00BB?", "Se quitar\u00E1n tambi\u00E9n sus " + n + (n === 1 ? " link." : " links."), "Borrar secci\u00F3n");
  if (!ok) return;
  const k = hojaBuscarSeccion(inp.value, indice, raw);
  if (k < 0) return;
  const partes = hojaSepararPartes(inp.value);
  partes.splice(k, 1);
  hojaAplicarValorCelda(td, inp, partes.filter(Boolean).join(" , "));
}


// Toques dentro de la galería de una celda
function hojaClickGaleria(e, gal) {
  const td = gal.parentElement;
  const inp = td.querySelector(".em-hoja-celda");
  const boton = e.target.closest(".em-hoja-gal-menu");
  if (boton) {
    e.preventDefault();
    const it = boton.closest(".em-hoja-gal-item");
    if (it.classList.contains("em-hoja-gal-seccion")) { hojaMenuSeccion(boton, td, +it.dataset.indice, it.dataset.raw); return; }
    const m = it.querySelector(".em-hoja-mini");
    hojaMenuLink(boton, td, +it.dataset.indice, m ? m.dataset.url : "");
    return;
  }
  const mas = e.target.closest(".em-hoja-gal-mas");
  if (mas) {
    e.preventDefault();
    hojaMenuMas(mas, td);
    return;
  }
  const sec = e.target.closest(".em-hoja-gal-sec");
  if (sec) {
    e.preventDefault();
    const it = sec.closest(".em-hoja-gal-item");
    const el = inp ? hojaElementosCelda(inp.value).find((x) => x.tipo === "seccion" && x.i === +it.dataset.indice) : null;
    if (el) {
      hojaMenuVideos(
        el.videos.map((v) => ({ enlace: v.enlace, red: v.red, id: v.id })), sec, emHoja,
        "\u{1F4C1} " + el.nombre + " \u00B7 " + el.videos.length + (el.videos.length === 1 ? " video" : " videos"),
        [{ texto: "\u270F\uFE0F Agregar o quitar links", accion: () => hojaModificarSeccion(td, el.i, el.raw) }]
      );
    }
    return;
  }
  const mini = e.target.closest(".em-hoja-mini");
  if (mini) {
    // Se abre un panel con el video (o los videos) de los links de la celda; arriba de cada uno va su link para abrirlo en otra pantalla
    const it = mini.closest(".em-hoja-gal-item");
    const videos = inp ? hojaPartesVideos(inp.value) : [];
    if (videos.length) {
      e.preventDefault();
      const i = it ? videos.findIndex((v) => v.i === +it.dataset.indice && !v.seccion) : -1;
      hojaAbrirPanelVideos(videos, i < 0 ? 0 : i, emHoja);
    } else if (mini.dataset.tipo === "youtube") {
      e.preventDefault();
      hojaAbrirVideo(mini.dataset.id, mini.getAttribute("href"));
    }
    return;
  }
  if (inp) inp.focus(); // espacio vacío: se edita el texto de la celda
}

function hojaActualizarLink(td, texto) {
  const inp = td.querySelector(".em-hoja-celda");
  let a = td.querySelector(".em-hoja-link");
  // Links de video en la celda (uno, o varios separados por comas): una miniatura por cada uno, con su botón de opciones en vez del texto largo
  const elementos = hojaElementosCelda(texto);
  const partesLlenas = hojaSepararPartes(texto).filter((p) => p).length;
  if (inp && (elementos.length > 1 || (elementos.length === 1 && (elementos[0].tipo === "seccion" || partesLlenas === 1)))) {
    const suelta = td.querySelector(":scope > .em-hoja-mini");
    if (suelta) suelta.remove();
    if (a) a.remove();
    inp.classList.remove("em-hoja-celda-mini", "em-hoja-celda-link");
    inp.classList.add("em-hoja-celda-gal");
    hojaPintarGaleria(td, elementos);
    return;
  }
  if (inp) {
    inp.classList.remove("em-hoja-celda-gal");
    hojaQuitarGaleria(td);
  }
  const listaYt = hojaListaYoutube(texto);
  const url = hojaLinkDe(texto) || (listaYt.length ? listaYt[0].enlace : "");
  if (inp) {
    inp.classList.toggle("em-hoja-celda-link", !!url);
    hojaActualizarMiniatura(td, inp, texto);
  }
  if (!url) {
    if (a) a.remove();
    return;
  }
  if (!a) {
    a = document.createElement("a");
    a.className = "em-hoja-link";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "\u2197";
    a.title = "Abrir el link";
    a.setAttribute("aria-label", "Abrir el link de esta celda");
    td.appendChild(a);
  }
  a.href = url;
}

function hojaCrearFila(r) {
  const tr = document.createElement("tr");
  const num = document.createElement("th");
  num.className = "em-hoja-num";
  num.textContent = String(r + 1); // la fila 0 es el encabezado (nombres de las columnas)
  num.title = "Seleccionar esta fila";
  num.addEventListener("click", () => {
    hojaActivarFila(r);
    hojaEnfocar(r, 0);
  });
  tr.appendChild(num);
  hojaColumnas.forEach((nombre, c) => {
    const td = document.createElement("td");
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "em-hoja-celda";
    inp.maxLength = HOJA_CELDA_MAX;
    inp.value = hojaFilas[r][c];
    inp.dataset.r = String(r);
    inp.dataset.c = String(c);
    inp.autocomplete = "off";
    inp.spellcheck = false;
    inp.setAttribute("aria-label", nombre + ", fila " + (r + 1));
    td.appendChild(inp);
    hojaActualizarLink(td, inp.value);
    tr.appendChild(td);
  });
  return tr;
}

function hojaActivarFila(r) {
  if (r === hojaFilaActiva) return;
  const filas = emHojaTabla.tBodies[0] ? emHojaTabla.tBodies[0].rows : [];
  if (filas[hojaFilaActiva]) filas[hojaFilaActiva].classList.remove("em-hoja-fila-activa");
  hojaFilaActiva = r;
  if (filas[r]) filas[r].classList.add("em-hoja-fila-activa");
}

function hojaEnfocar(r, c) {
  const el = emHojaTabla.querySelector('input[data-r="' + r + '"][data-c="' + c + '"]');
  if (!el) return false;
  el.focus();
  el.select();
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

function hojaAgregarFilas(n) {
  const cuerpo = emHojaTabla.tBodies[0];
  if (!cuerpo) return false;
  if (hojaFilas.length + n > HOJA_FILAS_MAX) {
    setEstado(emHojaEstado, "Máximo " + HOJA_FILAS_MAX + " filas", "error");
    return false;
  }
  for (let i = 0; i < n; i++) {
    hojaFilas.push(hojaFilaVacia());
    cuerpo.appendChild(hojaCrearFila(hojaFilas.length - 1));
  }
  return true;
}

let hojaTocada = false; // se editó algo desde que se abrió la hoja (el perfil del canal vuelve a leer los videos al regresar)
function hojaMarcarCambio() {
  hojaCambios++;
  hojaTocada = true;
  setEstado(emHojaEstado, "Sin guardar…");
  clearTimeout(hojaTemporizador);
  hojaTemporizador = setTimeout(guardarHoja, HOJA_ESPERA);
}

// Guarda la hoja completa. Devuelve true si quedó guardada.
async function guardarHoja() {
  clearTimeout(hojaTemporizador);
  hojaTemporizador = null;
  if (!hojaCargada) return false;
  while (hojaGuardando) await hojaGuardando.catch(() => {}); // si ya hay un guardado en curso, se espera
  if (!hojaSucia()) return true;
  const marca = hojaCambios;
  const filas = hojaFilas.map((f) => f.slice());
  while (filas.length && filas[filas.length - 1].every((x) => !String(x).trim())) filas.pop(); // sin filas vacías al final
  setEstado(emHojaEstado, "Guardando…");
  emHojaGuardar.disabled = true;
  const emp = hojaEmpresa;
  hojaGuardando = llamarNotas("hoja_redes_guardar", { hoja: hojaNumero, empresa: emp.id, empresaNombre: emp.nombre, filas, columnas: hojaColumnas.slice() });
  try {
    await hojaGuardando;
    hojaGuardado = marca;
    if (hojaSucia()) {
      // se siguió escribiendo mientras se guardaba
      setEstado(emHojaEstado, "Sin guardar…");
      hojaTemporizador = setTimeout(guardarHoja, HOJA_ESPERA);
    } else {
      const n = new Date();
      setEstado(emHojaEstado, "Guardado ✓ " + dos(n.getHours()) + ":" + dos(n.getMinutes()), "ok");
    }
    return true;
  } catch (err) {
    setEstado(emHojaEstado, "No se pudo guardar: " + err.message + " (se reintenta)", "error");
    hojaTemporizador = setTimeout(guardarHoja, 8000);
    return false;
  } finally {
    hojaGuardando = null;
    emHojaGuardar.disabled = !hojaCargada;
  }
}

async function cargarHoja() {
  hojaSalirModoQuitar();
  hojaCargada = false;
  hojaSel = null;
  hojaSelAncla = null;
  clearTimeout(hojaTemporizador);
  hojaTemporizador = null;
  emHojaGuardar.disabled = true;
  emHojaTabla.innerHTML = "";
  setEstado(emHojaEstado, "Cargando…");
  try {
    const j = await llamarNotas("hoja_redes_listar", { hoja: hojaNumero, empresa: hojaEmpresa.id, empresaNombre: hojaEmpresa.nombre });
    // Un Apps Script viejo no sabe de hojas por proyecto y devolvería la hoja de todos: se rechaza para no mezclar ni guardar encima
    if (j.empresa !== hojaEmpresa.id) throw new Error("hay que publicar la nueva versión del Apps Script (cada proyecto tiene su propia hoja)");
    // Un Apps Script viejo no sabe de la hoja 2 y devolvería la hoja 1: se rechaza para no mezclarlas ni guardar encima
    if (hojaNumero === 2 && j.hoja !== 2) throw new Error("para usar la hoja secundaria hay que publicar la nueva versión del Apps Script");
    hojaDinamico = j.dinamico === true;
    const nombres = Array.isArray(j.columnas) ? j.columnas.map((x) => (x === undefined || x === null ? "" : String(x))) : [];
    hojaColumnas = nombres.length ? nombres : HOJA_COLUMNAS.slice();
    hojaAnchos = hojaLeerAnchos();
    const filas = Array.isArray(j.filas) ? j.filas : [];
    hojaFilas = filas.map((f) => hojaColumnas.map((_, c) => (f && f[c] !== undefined && f[c] !== null ? String(f[c]) : "")));
    while (hojaFilas.length < HOJA_FILAS_MIN) hojaFilas.push(hojaFilaVacia());
    hojaCargada = true;
    hojaCambios = 0;
    hojaGuardado = 0;
    hojaDibujar();
    emHojaGuardar.disabled = false;
    setEstado(emHojaEstado, "");
    return true;
  } catch (err) {
    hojaAviso("Error: " + err.message + " · usa ↻ para reintentar", "error");
    return false;
  }
}

// Marca en el selector 1 / 2 cuál hoja está abierta
function hojaPintarSelector() {
  emHoja.querySelectorAll(".em-hoja-sel-btn").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.hoja === hojaNumero)));
  const nom = hojaEmpresa && hojaEmpresa.nombre ? String(hojaEmpresa.nombre) : "";
  emHojaTitulo.textContent = "\u{1F4CA} Hoja de redes" + (nom ? " · " + (nom.length > 22 ? nom.slice(0, 21) + "…" : nom) : "");
  emHojaTitulo.title = nom;
}

async function abrirHoja(n) {
  if (!emDetActual) return;
  hojaEmpresa = emDetActual; // la hoja es de ESTE proyecto
  hojaNumero = n === 2 ? 2 : 1;
  hojaTocada = false;
  hojaPintarSelector();
  emHoja.hidden = false;
  await cargarHoja();
}

// Cambia entre la hoja 1 y la 2 (antes guarda la que estaba abierta)
let hojaCambiando = false;
async function hojaCambiar(n) {
  if (n === hojaNumero || hojaCambiando) return;
  hojaCambiando = true;
  emHoja.querySelectorAll(".em-hoja-sel-btn").forEach((b) => { b.disabled = true; });
  try {
    hojaCerrarVideo();
    if (hojaCargada && hojaSucia()) {
      const ok = await guardarHoja();
      if (!ok && !window.confirm("No se pudo guardar esta hoja. ¿Cambiar de todos modos y perder los últimos cambios?")) return;
    }
    clearTimeout(hojaTemporizador);
    hojaTemporizador = null;
    hojaNumero = n;
    hojaPintarSelector();
    await cargarHoja();
  } finally {
    hojaCambiando = false;
    emHoja.querySelectorAll(".em-hoja-sel-btn").forEach((b) => { b.disabled = false; });
  }
}

// Al cerrar se guarda antes; si no se puede, se pregunta
async function cerrarHoja() {
  if (hojaCargada && hojaSucia()) {
    const ok = await guardarHoja();
    if (!ok && !window.confirm("No se pudo guardar la hoja. ¿Cerrar de todos modos y perder los últimos cambios?")) return;
  }
  hojaCerrarVideo();
  hojaSalirModoQuitar();
  emHoja.hidden = true;
  canalAlVolverDeHoja(hojaTocada || hojaGuardado > 0);
}

// «Hoja principal» y «Hoja secundaria» abren primero el perfil del canal; la hoja de redes se abre con su engrane
emEl("em-hoja-abrir").addEventListener("click", () => abrirCanal(1));
emEl("em-hoja-abrir-2").addEventListener("click", () => abrirCanal(2));
emHoja.querySelectorAll(".em-hoja-sel-btn").forEach((b) => b.addEventListener("click", () => hojaCambiar(+b.dataset.hoja)));
emEl("em-hoja-volver").addEventListener("click", cerrarHoja);
emHojaGuardar.addEventListener("click", guardarHoja);
emEl("em-hoja-recargar").addEventListener("click", async () => {
  if (hojaCargada && hojaSucia() && !window.confirm("Hay cambios sin guardar que se perderán al volver a leer la hoja. ¿Continuar?")) return;
  await cargarHoja();
});
emEl("em-hoja-fila-mas").addEventListener("click", () => {
  if (!hojaCargada) return;
  if (hojaAgregarFilas(1)) hojaEnfocar(hojaFilas.length - 1, 0);
});
emEl("em-hoja-filas-mas").addEventListener("click", () => {
  if (!hojaCargada) return;
  hojaAgregarFilas(10);
});
emEl("em-hoja-fila-quitar").addEventListener("click", () => {
  if (!hojaCargada) return;
  if (hojaFilaActiva < 0 || hojaFilaActiva >= hojaFilas.length) {
    setEstado(emHojaEstado, "Toca una celda de la fila que quieres quitar", "error");
    return;
  }
  const r = hojaFilaActiva;
  if (hojaFilas[r].some((x) => String(x).trim()) && !window.confirm("¿Quitar la fila " + (r + 1) + " con todo lo que tiene escrito?")) return;
  hojaSel = null;
  hojaFilas.splice(r, 1);
  while (hojaFilas.length < HOJA_FILAS_MIN) hojaFilas.push(hojaFilaVacia());
  hojaDibujar();
  hojaMarcarCambio();
});

// Escribir en una celda
emHojaTabla.addEventListener("input", (e) => {
  const t = e.target;
  if (!t.classList || !t.classList.contains("em-hoja-celda")) return;
  hojaFilas[+t.dataset.r][+t.dataset.c] = t.value;
  hojaActualizarLink(t.parentElement, t.value);
  hojaMarcarCambio();
});
emHojaTabla.addEventListener("focusin", (e) => {
  const t = e.target;
  if (t.classList && t.classList.contains("em-hoja-celda")) {
    hojaActivarFila(+t.dataset.r);
    if (hojaSel) hojaSelLimpiar();
    hojaSelAncla = { r: +t.dataset.r, c: +t.dataset.c };
  }
});

// Moverse con el teclado como en una hoja de cálculo: Enter baja, Shift+Enter sube, flechas arriba/abajo,
// y las flechas izquierda/derecha saltan de celda cuando el cursor está en el borde del texto
emHojaTabla.addEventListener("keydown", (e) => {
  const t = e.target;
  if (!t.classList || !t.classList.contains("em-hoja-celda") || e.isComposing) return;
  const r = +t.dataset.r;
  const c = +t.dataset.c;
  const ultimaCol = hojaColumnas.length - 1;
  const alInicio = t.selectionStart === 0 && t.selectionEnd === 0;
  const alFinal = t.selectionStart === t.value.length && t.selectionEnd === t.value.length;
  if (e.key === "Enter" || e.key === "ArrowDown") {
    e.preventDefault();
    if (e.shiftKey && e.key === "Enter") {
      if (r > 0) hojaEnfocar(r - 1, c);
    } else {
      if (r + 1 >= hojaFilas.length) hojaAgregarFilas(1);
      hojaEnfocar(r + 1, c);
    }
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (r > 0) hojaEnfocar(r - 1, c);
  } else if (e.key === "ArrowLeft" && alInicio && c > 0) {
    e.preventDefault();
    hojaEnfocar(r, c - 1);
  } else if (e.key === "ArrowRight" && alFinal && c < ultimaCol) {
    e.preventDefault();
    hojaEnfocar(r, c + 1);
  }
});

// Pegar varias celdas copiadas de Google Sheets o Excel (vienen separadas por tabulaciones y saltos de línea)
emHojaTabla.addEventListener("paste", (e) => {
  const t = e.target;
  if (!t.classList || !t.classList.contains("em-hoja-celda")) return;
  const texto = String((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\r\n?/g, "\n").replace(/\n$/, "");
  if (texto.indexOf("\t") === -1 && texto.indexOf("\n") === -1) return; // un solo valor: pegado normal
  e.preventDefault();
  const bloque = texto.split("\n").map((l) => l.split("\t"));
  const r0 = +t.dataset.r;
  const c0 = +t.dataset.c;
  if (r0 + bloque.length > HOJA_FILAS_MAX) {
    setEstado(emHojaEstado, "No cabe: el máximo es " + HOJA_FILAS_MAX + " filas", "error");
    return;
  }
  while (hojaFilas.length < r0 + bloque.length) hojaFilas.push(hojaFilaVacia());
  bloque.forEach((fila, i) =>
    fila.forEach((v, j) => {
      if (c0 + j < hojaColumnas.length) hojaFilas[r0 + i][c0 + j] = v.slice(0, HOJA_CELDA_MAX);
    })
  );
  hojaDibujar();
  hojaEnfocar(r0, c0);
  hojaMarcarCambio();
});

// ----- Seleccionar celdas con el mouse, copiar/pegar, mover y agregar columnas -----
// · Arrastra sobre las celdas (o Shift+clic) para seleccionar un rango; toca la letra de una columna para seleccionarla entera
//   (arrastra sobre las letras para varias, Shift+clic para extender; la esquina de la izquierda selecciona todo).
// · Ctrl+C copia el rango como celdas (con tabulaciones, igual que Google Sheets), Ctrl+X corta, Supr borra y Ctrl+V pega con la
//   esquina de arriba a la izquierda del texto copiado en la primera celda seleccionada.
// · Arrastra el nombre de una columna (o su letra, si ya está seleccionada) para moverla; si hay varias seleccionadas, se mueven juntas.
// · «+ Columna» agrega una columna al final con el nombre que escribas.
let hojaSel = null; // { r1, c1, r2, c2, cols } rango seleccionado (cols = columnas enteras)
let hojaSelAncla = null; // { r, c } celda donde empezó la selección
let hojaSelPintadas = [];
const emHojaScroll = emEl("em-hoja-scroll");
// Cuadro de texto escondido: con varias celdas seleccionadas recibe el foco para que Ctrl+C, Ctrl+X y Ctrl+V funcionen
const emHojaPortapapeles = document.createElement("textarea");
emHojaPortapapeles.className = "em-hoja-portapapeles";
emHojaPortapapeles.tabIndex = -1;
emHojaPortapapeles.setAttribute("inputmode", "none");
emHojaPortapapeles.setAttribute("aria-label", "Celdas seleccionadas");
emHoja.appendChild(emHojaPortapapeles);

function hojaSelPintar() {
  hojaSelPintadas.forEach((el) => el.classList.remove("em-hoja-sel"));
  hojaSelPintadas = [];
  emHojaTabla.querySelectorAll(".em-hoja-th-sel").forEach((el) => el.classList.remove("em-hoja-th-sel"));
  if (!hojaSel || !emHojaTabla.tBodies[0]) return;
  const filas = emHojaTabla.tBodies[0].rows;
  for (let r = hojaSel.r1; r <= hojaSel.r2; r++) {
    const tr = filas[r];
    if (!tr) continue;
    for (let c = hojaSel.c1; c <= hojaSel.c2; c++) {
      const td = tr.cells[c + 1];
      if (td) {
        td.classList.add("em-hoja-sel");
        hojaSelPintadas.push(td);
      }
    }
  }
  if (emHojaTabla.tHead) {
    Array.prototype.forEach.call(emHojaTabla.tHead.rows, (tr) => {
      for (let c = hojaSel.c1; c <= hojaSel.c2; c++) if (tr.cells[c + 1]) tr.cells[c + 1].classList.add("em-hoja-th-sel");
    });
  }
}

// a y b son { r, c }: dos esquinas del rango (en cualquier orden)
function hojaSelMarcar(a, b, cols) {
  const nuevo = { r1: Math.min(a.r, b.r), c1: Math.min(a.c, b.c), r2: Math.max(a.r, b.r), c2: Math.max(a.c, b.c), cols: !!cols };
  if (hojaSel && Object.keys(nuevo).every((k) => hojaSel[k] === nuevo[k])) return;
  hojaSel = nuevo;
  hojaSelPintar();
}

function hojaSelLimpiar() {
  hojaSel = null;
  hojaSelPintar();
  emHojaPortapapeles.value = "";
}

// Texto del rango, con tabulaciones entre columnas y saltos de línea entre filas (así lo entiende Google Sheets)
function hojaSelTexto() {
  if (!hojaSel) return "";
  const { r1, c1, c2, cols } = hojaSel;
  let r2 = hojaSel.r2;
  if (cols) while (r2 > r1 && hojaFilas[r2].slice(c1, c2 + 1).every((x) => !String(x).trim())) r2--; // sin filas vacías al final
  const lineas = [];
  for (let r = r1; r <= r2; r++) {
    lineas.push(hojaFilas[r].slice(c1, c2 + 1).map((v) => String(v).replace(/[\t\r\n]+/g, " ")).join("\t"));
  }
  return lineas.join("\n");
}

// Termina la selección: el cuadro escondido se llena con las celdas y toma el foco
function hojaSelTerminar() {
  if (!hojaSel) return;
  emHojaPortapapeles.value = hojaSelTexto();
  emHojaPortapapeles.focus({ preventScroll: true });
  emHojaPortapapeles.select();
}

function hojaSelBorrar() {
  if (!hojaSel) return;
  for (let r = hojaSel.r1; r <= hojaSel.r2; r++) {
    for (let c = hojaSel.c1; c <= hojaSel.c2; c++) hojaFilas[r][c] = "";
  }
  hojaDibujar();
  hojaMarcarCambio();
  hojaSelTerminar();
}

emHojaPortapapeles.addEventListener("copy", (e) => {
  if (!hojaSel) return;
  e.preventDefault();
  e.clipboardData.setData("text/plain", hojaSelTexto());
});
emHojaPortapapeles.addEventListener("cut", (e) => {
  if (!hojaSel) return;
  e.preventDefault();
  e.clipboardData.setData("text/plain", hojaSelTexto());
  hojaSelBorrar();
});
// Pegar con varias celdas seleccionadas: el texto copiado entra desde la primera celda del rango (un solo valor llena todo el rango)
emHojaPortapapeles.addEventListener("paste", (e) => {
  if (!hojaSel) return;
  e.preventDefault();
  const texto = String((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\r\n?/g, "\n").replace(/\n$/, "");
  let bloque = texto.split("\n").map((l) => l.split("\t"));
  const { r1, c1, r2, c2 } = hojaSel;
  if (bloque.length === 1 && bloque[0].length === 1 && (r2 > r1 || c2 > c1)) {
    bloque = Array.from({ length: r2 - r1 + 1 }, () => Array(c2 - c1 + 1).fill(bloque[0][0]));
  }
  if (r1 + bloque.length > HOJA_FILAS_MAX) {
    setEstado(emHojaEstado, "No cabe: el máximo es " + HOJA_FILAS_MAX + " filas", "error");
    return;
  }
  while (hojaFilas.length < r1 + bloque.length) hojaFilas.push(hojaFilaVacia());
  let anchoMax = 1;
  bloque.forEach((fila, i) => {
    anchoMax = Math.max(anchoMax, fila.length);
    fila.forEach((v, j) => {
      if (c1 + j < hojaColumnas.length) hojaFilas[r1 + i][c1 + j] = v.slice(0, HOJA_CELDA_MAX);
    });
  });
  hojaDibujar();
  hojaMarcarCambio();
  hojaSelAncla = { r: r1, c: c1 };
  hojaSelMarcar({ r: r1, c: c1 }, { r: r1 + bloque.length - 1, c: Math.min(c1 + anchoMax - 1, hojaColumnas.length - 1) }, false);
  hojaSelTerminar();
});
emHojaPortapapeles.addEventListener("keydown", (e) => {
  if (!hojaSel || e.isComposing) return;
  if (e.key === "Escape") {
    e.preventDefault();
    hojaSelLimpiar();
  } else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    hojaSelBorrar();
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    // Empezar a escribir: la letra cae en la primera celda del rango
    const el = emHojaTabla.querySelector('input[data-r="' + hojaSel.r1 + '"][data-c="' + hojaSel.c1 + '"]');
    hojaSelLimpiar();
    if (el) {
      el.focus();
      el.select();
    }
  }
});
emHojaTabla.addEventListener("selectstart", (e) => {
  if (emHojaTabla.classList.contains("em-hoja-seleccionando") || emHojaTabla.classList.contains("em-hoja-moviendo")) e.preventDefault();
});

// Celda que está bajo el puntero (o null)
function hojaCeldaBajo(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const td = el && el.closest ? el.closest("td") : null;
  const inp = td && emHojaTabla.contains(td) ? td.querySelector(".em-hoja-celda") : null;
  return inp ? { r: +inp.dataset.r, c: +inp.dataset.c } : null;
}

// Columna sobre la que está el puntero, según su posición horizontal
function hojaColumnaEnX(clientX) {
  let x = clientX - emHojaScroll.getBoundingClientRect().left + emHojaScroll.scrollLeft - 46;
  for (let i = 0; i < hojaAnchos.length; i++) {
    if (x < hojaAnchos[i]) return i;
    x -= hojaAnchos[i];
  }
  return hojaAnchos.length - 1;
}

// Borde entre columnas más cercano al puntero: 0 = antes de la primera, n = después de la última
function hojaBordeEnX(clientX) {
  let x = clientX - emHojaScroll.getBoundingClientRect().left + emHojaScroll.scrollLeft - 46;
  for (let i = 0; i < hojaAnchos.length; i++) {
    if (x < hojaAnchos[i] / 2) return i;
    x -= hojaAnchos[i];
  }
  return hojaAnchos.length;
}

// Si arrastras cerca de un borde de la hoja, se desplaza sola
function hojaAutoDesplazar(e) {
  const rc = emHojaScroll.getBoundingClientRect();
  if (e.clientX > rc.right - 30) emHojaScroll.scrollLeft += 20;
  else if (e.clientX < rc.left + 76) emHojaScroll.scrollLeft -= 20;
  if (e.clientY > rc.bottom - 30) emHojaScroll.scrollTop += 20;
  else if (e.clientY < rc.top + 82) emHojaScroll.scrollTop -= 20;
}

// Selecciona un rango arrastrando el mouse desde la celda ini
function hojaArrastrarCeldas(ini) {
  let activo = false;
  const mover = (e) => {
    const p = hojaCeldaBajo(e);
    if (!p) return;
    if (!activo) {
      if (p.r === ini.r && p.c === ini.c) return; // sigue dentro de la misma celda: es texto normal
      activo = true;
      emHojaTabla.classList.add("em-hoja-seleccionando");
      const f = document.activeElement;
      if (f && f.blur) f.blur();
      const sel = window.getSelection && window.getSelection();
      if (sel) sel.removeAllRanges();
    }
    hojaAutoDesplazar(e);
    hojaSelMarcar(ini, p, false);
  };
  const fin = () => {
    document.removeEventListener("pointermove", mover);
    document.removeEventListener("pointerup", fin);
    document.removeEventListener("pointercancel", fin);
    emHojaTabla.classList.remove("em-hoja-seleccionando");
    if (activo) hojaSelTerminar();
  };
  document.addEventListener("pointermove", mover);
  document.addEventListener("pointerup", fin);
  document.addEventListener("pointercancel", fin);
}

// Selecciona columnas enteras arrastrando sobre sus letras
function hojaArrastrarSeleccionColumnas(ancla) {
  const u = hojaFilas.length - 1;
  hojaSelAncla = { r: 0, c: ancla };
  hojaSelMarcar({ r: 0, c: ancla }, { r: u, c: ancla }, true);
  const mover = (e) => {
    hojaAutoDesplazar(e);
    hojaSelMarcar({ r: 0, c: ancla }, { r: u, c: hojaColumnaEnX(e.clientX) }, true);
  };
  const fin = () => {
    document.removeEventListener("pointermove", mover);
    document.removeEventListener("pointerup", fin);
    document.removeEventListener("pointercancel", fin);
    hojaSelTerminar();
  };
  document.addEventListener("pointermove", mover);
  document.addEventListener("pointerup", fin);
  document.addEventListener("pointercancel", fin);
}

// Mueve las columnas a..b (con sus datos y su ancho) para que queden antes de la columna «destino» (0..n, contando como estaban antes).
// Devuelve la posición nueva de la primera columna, o -1 si quedaría igual.
function hojaMoverColumnas(a, b, destino) {
  if (destino >= a && destino <= b + 1) return -1;
  const n = b - a + 1;
  const nuevo = destino > b ? destino - n : destino;
  const mover = (arr) => {
    const bloque = arr.splice(a, n);
    arr.splice(nuevo, 0, ...bloque);
  };
  mover(hojaColumnas);
  mover(hojaAnchos);
  hojaFilas.forEach(mover);
  hojaGuardarAnchos();
  hojaDibujar();
  hojaMarcarCambio();
  return nuevo;
}

// Arrastra una columna (o el grupo seleccionado) para cambiarla de lugar; un toque sin arrastrar solo la selecciona
function hojaArrastrarColumnas(e0, idx, bloque) {
  const x0 = e0.clientX;
  const y0 = e0.clientY;
  const u = hojaFilas.length - 1;
  let activo = false;
  let bloqueado = false;
  let destino = -1;
  const guia = document.createElement("div");
  guia.className = "em-hoja-guia";
  const mover = (e) => {
    if (!activo) {
      if (Math.abs(e.clientX - x0) < 6 && Math.abs(e.clientY - y0) < 6) return;
      activo = true;
      if (!hojaDinamico) {
        bloqueado = true;
        hojaAviso("Para mover columnas hay que publicar la nueva versión del Apps Script", "error");
        return;
      }
      hojaSelAncla = { r: 0, c: bloque[0] };
      hojaSelMarcar({ r: 0, c: bloque[0] }, { r: u, c: bloque[1] }, true);
      emHojaScroll.appendChild(guia);
      emHojaTabla.classList.add("em-hoja-moviendo");
    }
    if (bloqueado) return;
    hojaAutoDesplazar(e);
    destino = hojaBordeEnX(e.clientX);
    let x = 46;
    for (let i = 0; i < destino; i++) x += hojaAnchos[i];
    guia.style.left = x + "px";
    guia.style.height = emHojaTabla.offsetHeight + "px";
  };
  const fin = (e) => {
    document.removeEventListener("pointermove", mover);
    document.removeEventListener("pointerup", fin);
    document.removeEventListener("pointercancel", fin);
    guia.remove();
    emHojaTabla.classList.remove("em-hoja-moviendo");
    if (!activo) {
      hojaSelAncla = { r: 0, c: idx };
      hojaSelMarcar({ r: 0, c: idx }, { r: u, c: idx }, true);
      hojaSelTerminar();
      return;
    }
    if (bloqueado || destino < 0 || e.type === "pointercancel") return;
    const nuevo = hojaMoverColumnas(bloque[0], bloque[1], destino);
    if (nuevo >= 0) {
      hojaSelAncla = { r: 0, c: nuevo };
      hojaSelMarcar({ r: 0, c: nuevo }, { r: u, c: nuevo + bloque[1] - bloque[0] }, true);
    }
    hojaSelTerminar();
  };
  document.addEventListener("pointermove", mover);
  document.addEventListener("pointerup", fin);
  document.addEventListener("pointercancel", fin);
}

// Clic en las filas de encabezado: letras = seleccionar columnas; nombres = arrastrar para mover
function hojaCabeceraAbajo(e, th) {
  e.preventDefault();
  const enLetras = th.parentElement.classList.contains("em-hoja-letras");
  const idx = th.cellIndex - 1; // -1 = la esquina de la izquierda
  const u = hojaFilas.length - 1;
  if (idx < 0) {
    if (enLetras) {
      hojaSelAncla = { r: 0, c: 0 };
      hojaSelMarcar({ r: 0, c: 0 }, { r: u, c: hojaColumnas.length - 1 }, true);
      hojaSelTerminar();
    }
    return;
  }
  if (e.shiftKey && hojaSelAncla) {
    hojaSelMarcar({ r: 0, c: hojaSelAncla.c }, { r: u, c: idx }, true);
    hojaSelTerminar();
    return;
  }
  const dentro = !!hojaSel && hojaSel.cols && idx >= hojaSel.c1 && idx <= hojaSel.c2;
  if (enLetras && !dentro) hojaArrastrarSeleccionColumnas(idx);
  else hojaArrastrarColumnas(e, idx, dentro ? [hojaSel.c1, hojaSel.c2] : [idx, idx]);
}

emHojaTabla.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !e.target.closest) return;
  const th = e.target.closest("thead th");
  if (th) {
    hojaCabeceraAbajo(e, th);
    return;
  }
  // Seleccionar celdas con el mouse (con el dedo la hoja se desplaza como siempre)
  if (e.pointerType !== "mouse" || !e.target.classList.contains("em-hoja-celda")) return;
  const r = +e.target.dataset.r;
  const c = +e.target.dataset.c;
  if (e.shiftKey && hojaSelAncla) {
    e.preventDefault();
    hojaSelMarcar(hojaSelAncla, { r, c }, false);
    hojaSelTerminar();
    return;
  }
  hojaSelAncla = { r, c };
  hojaArrastrarCeldas({ r, c });
});

// Aviso visible dentro de la hoja (la barra de estado de arriba se queda sin espacio en el celular)
let hojaAvisoTimer = null;
function hojaAviso(texto, tipo) {
  setEstado(emHojaEstado, texto, tipo);
  let el = emHoja.querySelector(".em-hoja-aviso");
  if (!el) {
    el = document.createElement("div");
    el.className = "em-hoja-aviso";
    el.setAttribute("role", "alert");
    emHoja.appendChild(el);
  }
  el.textContent = texto;
  el.classList.toggle("error", tipo === "error");
  el.hidden = false;
  clearTimeout(hojaAvisoTimer);
  hojaAvisoTimer = setTimeout(() => { el.hidden = true; }, 6000);
}

// Pide un nombre con un cuadro propio (window.prompt no funciona en la app instalada ni en varios navegadores del celular)
function hojaPedirNombre(titulo, ayuda) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("form");
    caja.className = "em-hoja-dialogo-caja";
    const h = document.createElement("strong");
    h.textContent = titulo;
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = HOJA_NOMBRE_COL_MAX;
    input.autocomplete = "off";
    input.placeholder = ayuda || "";
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "submit";
    ok.className = "em-hoja-guardar";
    ok.textContent = "Agregar";
    fila.append(cancelar, ok);
    caja.append(h, input, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);
    const cerrar = (valor) => { fondo.remove(); resolve(valor); };
    caja.addEventListener("submit", (e) => { e.preventDefault(); cerrar(input.value.trim().slice(0, HOJA_NOMBRE_COL_MAX)); });
    cancelar.addEventListener("click", () => cerrar(""));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(""); });
    setTimeout(() => input.focus(), 30);
  });
}

// Diálogo de «Agregar columna»: nombre y, si se quiere, la etiqueta de una red (YouTube, Facebook…).
// Con etiqueta, la columna se llama «YouTube: nombre» y en el perfil del canal aparece como un sub botón dentro de esa red.
function hojaPedirColumna() {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("form");
    caja.className = "em-hoja-dialogo-caja";
    const h = document.createElement("strong");
    h.textContent = "Nueva columna";
    const input = document.createElement("input");
    input.type = "text";
    input.autocomplete = "off";
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", "Etiqueta de red social");
    sel.add(new Option("Sin etiqueta de red", ""));
    CANAL_REDES.forEach((r) => sel.add(new Option("Etiqueta: " + r.nombre, r.nombre)));
    const ayuda = document.createElement("p");
    ayuda.className = "em-hoja-dialogo-texto";
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "submit";
    ok.className = "em-hoja-guardar";
    ok.textContent = "Agregar";
    fila.append(cancelar, ok);
    caja.append(h, input, sel, ayuda, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);
    const actualizar = () => {
      const red = sel.value;
      input.maxLength = HOJA_NOMBRE_COL_MAX - (red ? red.length + 2 : 0);
      input.placeholder = red ? "Nombre del sub bot\u00F3n (ej. Lives)" : "Nombre de la columna (ej. Pinterest)";
      ayuda.textContent = red
        ? "Se crea la columna \u00AB" + red + ": \u2026\u00BB y lo que escribas en ella aparece como un sub bot\u00F3n dentro de " + red + ", en el perfil del canal."
        : "Una columna normal de la hoja.";
      if (input.value.length > input.maxLength) input.value = input.value.slice(0, input.maxLength);
    };
    sel.addEventListener("change", actualizar);
    actualizar();
    const cerrar = (valor) => { fondo.remove(); resolve(valor); };
    caja.addEventListener("submit", (e) => {
      e.preventDefault();
      const nombre = input.value.trim();
      if (!nombre) { input.focus(); return; }
      cerrar((sel.value ? sel.value + ": " + nombre : nombre).slice(0, HOJA_NOMBRE_COL_MAX));
    });
    cancelar.addEventListener("click", () => cerrar(""));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(""); });
    setTimeout(() => input.focus(), 30);
  });
}

const emHojaColMas = emEl("em-hoja-col-mas");
if (emHojaColMas) {
  emHojaColMas.addEventListener("click", async () => {
    if (!hojaCargada) {
      hojaAviso("La hoja todavía no carga: espera a que termine o usa ↻", "error");
      return;
    }
    if (!hojaDinamico) {
      hojaAviso("Para agregar columnas hay que publicar la nueva versión del Apps Script (Implementar → Administrar implementaciones → Nueva versión)", "error");
      return;
    }
    if (hojaColumnas.length >= HOJA_COL_MAX) {
      hojaAviso("Máximo " + HOJA_COL_MAX + " columnas", "error");
      return;
    }
    const nombre = await hojaPedirColumna();
    if (!nombre) return;
    hojaColumnas.push(nombre);
    hojaAnchos.push(HOJA_ANCHO_NUEVA);
    hojaFilas.forEach((f) => f.push(""));
    hojaGuardarAnchos();
    hojaDibujar();
    hojaMarcarCambio();
    emHojaScroll.scrollLeft = emHojaScroll.scrollWidth;
    hojaEnfocar(0, hojaColumnas.length - 1);
  });
}

// ----- Etiquetar una columna que ya existe: la convierte en sub botón de una red («Facebook: Reels») o le quita la etiqueta -----
// Lo que esté escrito en una columna etiquetada aparece, en el perfil del canal, como un sub botón dentro de esa red.
function hojaColumnaReservada(nombre) {
  return ["nombre", "fecha", "aviso"].includes(String(nombre === undefined || nombre === null ? "" : nombre).trim().toLowerCase());
}
function hojaPedirEtiqueta(idxInicial) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("form");
    caja.className = "em-hoja-dialogo-caja";
    const h = document.createElement("strong");
    h.textContent = "Etiquetar columna";
    const selCol = document.createElement("select");
    selCol.setAttribute("aria-label", "Columna");
    hojaColumnas.forEach((n, i) => {
      if (hojaColumnaReservada(n)) return;
      selCol.add(new Option(hojaLetra(i) + " \u00B7 " + (String(n).trim() || "(sin nombre)"), String(i)));
    });
    const selRed = document.createElement("select");
    selRed.setAttribute("aria-label", "Etiqueta de red social");
    selRed.add(new Option("Sin etiqueta de red", ""));
    CANAL_REDES.forEach((r) => selRed.add(new Option("Etiqueta: " + r.nombre, r.nombre)));
    const input = document.createElement("input");
    input.type = "text";
    input.autocomplete = "off";
    const ayuda = document.createElement("p");
    ayuda.className = "em-hoja-dialogo-texto";
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "submit";
    ok.className = "em-hoja-guardar";
    ok.textContent = "Aplicar";
    fila.append(cancelar, ok);
    caja.append(h, selCol, selRed, input, ayuda, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);
    if (idxInicial !== undefined && selCol.querySelector('option[value="' + idxInicial + '"]')) selCol.value = String(idxInicial);
    const ajustar = () => {
      const red = selRed.value;
      input.maxLength = HOJA_NOMBRE_COL_MAX - (red ? red.length + 2 : 0);
      input.placeholder = red ? "Nombre del sub bot\u00F3n (ej. Reels)" : "Nombre de la columna";
      if (input.value.length > input.maxLength) input.value = input.value.slice(0, input.maxLength);
      ayuda.textContent = red
        ? "La columna se llamar\u00E1 \u00AB" + red + ": " + (input.value.trim() || "\u2026") + "\u00BB y lo que haya en ella aparecer\u00E1 como un sub bot\u00F3n dentro de " + red + ", en el perfil del canal."
        : "Sin etiqueta: es una columna normal con el nombre que escribas.";
    };
    // Al elegir una columna se carga su etiqueta y nombre actuales
    const cargar = () => {
      const nombre = String(hojaColumnas[+selCol.value] === undefined ? "" : hojaColumnas[+selCol.value]).trim();
      const e = canalEtiquetaDeColumna(nombre);
      if (e) {
        selRed.value = (CANAL_REDES.find((r) => r.id === e.red) || {}).nombre || "";
        input.value = e.sub;
      } else {
        selRed.value = "";
        // «Facebook», «Instagram»… (la columna general de la red) no se usa como nombre del sub bot\u00F3n
        input.value = CANAL_REDES.some((r) => r.cols.includes(nombre.toLowerCase())) ? "" : nombre;
      }
      ajustar();
    };
    selCol.addEventListener("change", cargar);
    selRed.addEventListener("change", ajustar);
    input.addEventListener("input", ajustar);
    cargar();
    const cerrar = (valor) => { fondo.remove(); resolve(valor); };
    caja.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!selCol.options.length) { cerrar(null); return; }
      const idx = +selCol.value;
      const nombre = input.value.trim();
      if (!nombre) { input.focus(); return; }
      const nuevo = (selRed.value ? selRed.value + ": " + nombre : nombre).slice(0, HOJA_NOMBRE_COL_MAX);
      if (hojaColumnas.some((c, i) => i !== idx && String(c).trim().toLowerCase() === nuevo.toLowerCase())) {
        ayuda.textContent = "Ya existe una columna llamada \u00AB" + nuevo + "\u00BB: elige otro nombre.";
        ayuda.style.color = "#c5221f";
        input.focus();
        return;
      }
      cerrar({ idx, nuevo });
    });
    cancelar.addEventListener("click", () => cerrar(null));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(null); });
    setTimeout(() => input.focus(), 30);
  });
}

const emHojaColEtiq = emEl("em-hoja-col-etiq");
if (emHojaColEtiq) {
  emHojaColEtiq.addEventListener("click", async () => {
    if (!hojaCargada) {
      hojaAviso("La hoja todav\u00EDa no carga: espera a que termine o usa \u21BB", "error");
      return;
    }
    if (!hojaDinamico) {
      hojaAviso("Para etiquetar columnas hay que publicar la nueva versi\u00F3n del Apps Script (Implementar \u2192 Administrar implementaciones \u2192 Nueva versi\u00F3n)", "error");
      return;
    }
    const celda = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("em-hoja-celda") ? +document.activeElement.dataset.c : undefined;
    const r = await hojaPedirEtiqueta(celda);
    if (!r) return;
    const antes = hojaColumnas[r.idx];
    if (r.nuevo === antes) return;
    hojaColumnas[r.idx] = r.nuevo;
    hojaDibujar();
    hojaMarcarCambio();
    hojaAviso("Columna \u00AB" + antes + "\u00BB ahora es \u00AB" + r.nuevo + "\u00BB", "ok");
  });
}

// ----- Quitar una columna: el botón activa un modo en el que solo se puede tocar la columna que se quiere quitar -----
// Se pide confirmación antes de borrarla (con todo lo que tenga escrito). Las demás columnas no se tocan.
const emHojaColQuitar = emEl("em-hoja-col-quitar");
let hojaModoQuitar = false;
let hojaConfirmando = false; // hay un cuadro de confirmación abierto
let hojaColResaltada = -1;
let hojaModoAviso = null;

// Cuadro de confirmación propio (window.confirm no siempre funciona en la app instalada); devuelve true si se acepta
function hojaConfirmar(titulo, texto, textoBoton) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "em-hoja-dialogo";
    const caja = document.createElement("div");
    caja.className = "em-hoja-dialogo-caja";
    caja.setAttribute("role", "alertdialog");
    caja.setAttribute("aria-modal", "true");
    const h = document.createElement("strong");
    h.textContent = titulo;
    const p = document.createElement("p");
    p.className = "em-hoja-dialogo-texto";
    p.textContent = texto;
    const fila = document.createElement("div");
    fila.className = "em-hoja-dialogo-botones";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "em-hoja-herr-btn";
    cancelar.textContent = "Cancelar";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "em-hoja-guardar em-hoja-guardar-peligro";
    ok.textContent = textoBoton || "Aceptar";
    fila.append(cancelar, ok);
    caja.append(h, p, fila);
    fondo.appendChild(caja);
    emHoja.appendChild(fondo);
    const tecla = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation(); // Esc cierra solo este cuadro
      cerrar(false);
    };
    const cerrar = (valor) => {
      document.removeEventListener("keydown", tecla, true);
      fondo.remove();
      resolve(valor);
    };
    document.addEventListener("keydown", tecla, true);
    ok.addEventListener("click", () => cerrar(true));
    cancelar.addEventListener("click", () => cerrar(false));
    fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) cerrar(false); });
    setTimeout(() => cancelar.focus(), 30); // el foco empieza en «Cancelar» para no borrar sin querer
  });
}

// Índice de la columna (0 = la primera de datos) bajo un evento de la tabla; -1 si no es una columna
function hojaColDeEvento(e) {
  const cel = e.target && e.target.closest ? e.target.closest("td, th") : null;
  if (!cel || !emHojaTabla.contains(cel)) return -1;
  return cel.cellIndex - 1;
}

function hojaResaltarColumna(idx) {
  if (idx === hojaColResaltada) return;
  const marcar = (i, on) => {
    if (i < 0) return;
    Array.prototype.forEach.call(emHojaTabla.rows, (tr) => {
      const c = tr.cells[i + 1];
      if (c) c.classList.toggle("em-hoja-col-quitar", on);
    });
  };
  marcar(hojaColResaltada, false);
  marcar(idx, true);
  hojaColResaltada = idx;
}

function hojaEntrarModoQuitar() {
  hojaModoQuitar = true;
  emHoja.classList.add("em-hoja-quitando");
  emHojaColQuitar.classList.add("activo");
  emHojaColQuitar.textContent = "\u2715 Cancelar";
  if (!hojaModoAviso) {
    hojaModoAviso = document.createElement("div");
    hojaModoAviso.className = "em-hoja-modo-aviso";
    hojaModoAviso.setAttribute("role", "status");
    const t = document.createElement("span");
    t.textContent = "Toca la columna que quieres quitar";
    const x = document.createElement("button");
    x.type = "button";
    x.className = "em-hoja-herr-btn";
    x.textContent = "Cancelar";
    x.addEventListener("click", hojaSalirModoQuitar);
    hojaModoAviso.append(t, x);
    emHoja.appendChild(hojaModoAviso);
  }
}

function hojaSalirModoQuitar() {
  if (!hojaModoQuitar) return;
  hojaModoQuitar = false;
  hojaConfirmando = false;
  emHoja.classList.remove("em-hoja-quitando");
  emHojaColQuitar.classList.remove("activo");
  emHojaColQuitar.textContent = "\u{1F5D1} Quitar columna";
  hojaResaltarColumna(-1);
  if (hojaModoAviso) { hojaModoAviso.remove(); hojaModoAviso = null; }
}

if (emHojaColQuitar) {
  emHojaColQuitar.addEventListener("click", () => {
    if (hojaModoQuitar) { hojaSalirModoQuitar(); return; }
    if (!hojaCargada) {
      hojaAviso("La hoja todav\u00EDa no carga: espera a que termine o usa \u21BB", "error");
      return;
    }
    if (!hojaDinamico) {
      hojaAviso("Para quitar columnas hay que publicar la nueva versi\u00F3n del Apps Script (Implementar \u2192 Administrar implementaciones \u2192 Nueva versi\u00F3n)", "error");
      return;
    }
    if (hojaColumnas.length <= 1) {
      hojaAviso("La hoja necesita al menos una columna", "error");
      return;
    }
    hojaEntrarModoQuitar();
  });

  // En este modo la tabla no se edita ni se arrastra: lo \u00FAnico que hace un toque es elegir la columna
  emHojaTabla.addEventListener("pointerdown", (e) => { if (hojaModoQuitar) e.stopPropagation(); }, true);
  emHojaTabla.addEventListener("mouseover", (e) => {
    if (hojaModoQuitar && !hojaConfirmando) hojaResaltarColumna(hojaColDeEvento(e));
  });
  emHojaTabla.addEventListener("click", async (e) => {
    if (!hojaModoQuitar) return;
    e.preventDefault();
    e.stopPropagation();
    if (hojaConfirmando) return;
    const idx = hojaColDeEvento(e);
    if (idx < 0 || idx >= hojaColumnas.length) return;
    hojaConfirmando = true;
    hojaResaltarColumna(idx);
    const nombre = hojaColumnas[idx];
    const conDatos = hojaFilas.filter((f) => String(f[idx]).trim()).length;
    const esRed = CANAL_REDES.some((r) => r.cols.includes(String(nombre).trim().toLowerCase()));
    const texto = (conDatos
      ? "Se borrar\u00E1 la columna con sus " + conDatos + (conDatos === 1 ? " celda con datos" : " celdas con datos") + ". "
      : "La columna est\u00E1 vac\u00EDa. ") +
      (esRed ? "El perfil del canal dejar\u00E1 de mostrar esta red hasta que vuelvas a agregar la columna. " : "") +
      "Esto no se puede deshacer.";
    const ok = await hojaConfirmar("\u00BFEliminar la columna \u00AB" + nombre + "\u00BB (" + hojaLetra(idx) + ")?", texto, "Eliminar columna");
    hojaConfirmando = false;
    if (!hojaModoQuitar) return; // se cancel\u00F3 el modo mientras se preguntaba
    if (!ok) { hojaResaltarColumna(-1); return; } // sigue en el modo por si quer\u00EDa elegir otra
    hojaSalirModoQuitar();
    hojaSel = null;
    hojaSelAncla = null;
    hojaColumnas.splice(idx, 1);
    hojaAnchos.splice(idx, 1);
    hojaFilas.forEach((f) => f.splice(idx, 1));
    hojaGuardarAnchos();
    hojaDibujar();
    hojaMarcarCambio();
    hojaAviso("Columna \u00AB" + nombre + "\u00BB eliminada", "ok");
  }, true);
}

