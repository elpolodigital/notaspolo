// ---------- Empresas/Proyectos (hoja «Empresas Proyectos», columnas A a H) ----------
// Mini notas con Nombre | Fecha | Link | Imagen | Descripcion/Nota | zona de links | Id | Notas (A a H).
// La imagen se sube a imgbb (igual que en Proyectos) y la zona de links lleva un link por línea.
// La columna H «Notas» guarda las notas personales de cada empresa o proyecto (se agregan desde su vista).
const emEl = (id) => document.getElementById(id);
const panelEm = emEl("panel-empresas");
const emSinSesion = emEl("em-sin-sesion");
const emContenido = emEl("em-contenido");
const emEstado = emEl("em-estado");
const emChips = emEl("em-chips");
const emForm = emEl("em-form");
const emFormTitulo = emEl("em-form-titulo");
const emVista = emEl("em-vista");
const emElegirImg = emEl("em-elegir-img");
const emQuitarImg = emEl("em-quitar-img");
const emArchivo = emEl("em-archivo");
const emNombre = emEl("em-nombre");
const emFecha = emEl("em-fecha");
const emLink = emEl("em-link");
const emLinkVista = emEl("em-link-vista");
const emDescripcion = emEl("em-descripcion");
const emLinks = emEl("em-links");
const emLinksVista = emEl("em-links-vista");
const emGuardar = emEl("em-guardar");
const emBorrar = emEl("em-borrar");
const emFormEstado = emEl("em-form-estado");

let empresas = []; // [{ id, nombre, fecha, link, imagen, descripcion, links, zona, notas: [{ id, fecha, texto }] }]

// ----- Mover proyectos: botón «Mover Proyectos» (cada recuadro muestra su número de posición: 1, 2, 3...) -----
// El orden se guarda en la hoja (columna L «Orden»); además queda una copia en este dispositivo por si el Apps Script
// publicado es una versión vieja o no hay conexión (se vuelve a intentar al actualizar).
const CLAVE_ORDEN_LOCAL_EM = "notas-polo-empresas-orden-local";
const emBtnMover = emEl("em-mover");
const emMoverAyuda = emEl("em-mover-ayuda");
let emMoviendo = false;
function emOrdenLocal() {
  try { const o = JSON.parse(localStorage.getItem(CLAVE_ORDEN_LOCAL_EM)); return o && Array.isArray(o.ids) ? o : null; } catch (e) { return null; }
}
function emGuardarOrdenLocal(ids, pendiente) {
  try { localStorage.setItem(CLAVE_ORDEN_LOCAL_EM, JSON.stringify({ ids: ids, p: !!pendiente })); } catch (e) {}
}
// Ordena «empresas» (la lista completa) por su posición; lo que no tiene posición queda al final, en el orden de la hoja
function emAplicarOrden() {
  const loc = emOrdenLocal();
  const hojaTiene = empresas.some((e) => typeof e.orden === "number" && e.orden > 0);
  let clave;
  if (loc && (loc.p || !hojaTiene)) { // hay un orden sin subir, o la hoja (Apps Script viejo) no guarda el orden
    const pos = {};
    loc.ids.forEach((id, i) => { if (!(id in pos)) pos[id] = i + 1; });
    clave = (e) => pos[e.id] || 0;
  } else {
    clave = (e) => (typeof e.orden === "number" && e.orden > 0 ? e.orden : 0);
  }
  empresas = empresas
    .map((e, i) => ({ e, i, k: clave(e) || Infinity }))
    .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k - b.k))
    .map((x) => x.e);
}
async function emSubirOrden() {
  const ids = empresas.map((d) => d.id);
  emGuardarOrdenLocal(ids, true);
  await llamarNotas("empresa_orden_guardar", { orden: ids });
  emGuardarOrdenLocal(ids, false);
}
function emPonerMover(activo) {
  emMoviendo = !!activo;
  emBtnMover.setAttribute("aria-pressed", String(emMoviendo));
  emBtnMover.textContent = emMoviendo ? "✔ Terminar de mover" : "↕ Mover Proyectos";
  emMoverAyuda.hidden = !emMoviendo;
  emChips.classList.toggle("em-moviendo", emMoviendo);
  dibujarChipsEm();
}
// Los recuadros que se ven ahora (zona, tipo y subtipo elegidos), en su orden
function emListaVisible() {
  const enProyectos = emZonaActiva === ZONAS_EM[0].nombre;
  return empresas.filter((d) => emZonaDe(d) === emZonaActiva && (!enProyectos || (emGrupoDe(d) === emGrupoActivo && emSubgrupoDe(d) === emSubgruposActivos[emGrupoActivo])));
}
function emPreguntarPosicion(d, total) {
  const desde = emListaVisible().indexOf(d);
  if (desde === -1) return;
  if (total < 2) { setEstado(emEstado, "Hace falta al menos otro recuadro para poder mover.", "error"); return; }
  const r = window.prompt("«" + d.nombre + "» está en la posición " + (desde + 1) + " de " + total + ".\n¿A qué posición lo quieres mover? (1 a " + total + ")", String(desde + 1));
  if (r === null) return;
  const n = parseInt(String(r).trim(), 10);
  if (!(n >= 1 && n <= total)) { setEstado(emEstado, "Escribe un número del 1 al " + total + ".", "error"); return; }
  emMoverA(d, n - 1);
}
async function emMoverA(d, destino) {
  const vis = emListaVisible();
  const desde = vis.indexOf(d);
  if (desde === -1 || desde === destino) return;
  const nuevaVis = vis.slice();
  nuevaVis.splice(desde, 1);
  nuevaVis.splice(destino, 0, d);
  // Los lugares que ocupaban estos recuadros dentro de la lista completa se reparten en el nuevo orden
  // (así los de otras zonas, tipos y subtipos no cambian de lugar entre ellos)
  const enVis = new Set(vis);
  const todas = empresas.slice();
  let k = 0;
  empresas.forEach((e, i) => { if (enVis.has(e)) todas[i] = nuevaVis[k++]; });
  empresas = todas;
  dibujarChipsEm();
  setEstado(emEstado, "Guardando orden…");
  try {
    await emSubirOrden();
    setEstado(emEstado, "Orden guardado ✓", "ok");
  } catch (err) {
    setEstado(emEstado, "El orden quedó guardado solo en este dispositivo (" + err.message + "). Se volverá a intentar al actualizar.", "error");
  }
}
emBtnMover.addEventListener("click", () => emPonerMover(!emMoviendo));

// Zonas dentro de Empresas/Proyectos (columna I «Zona» de la hoja). Lo que no tenga zona cuenta como «Proyectos».
const ZONAS_EM = [
  { nombre: "Proyectos", icono: "📁", uno: "proyecto", nuevo: "Nuevo proyecto", editar: "Editar proyecto" },
  { nombre: "Canales de Contenido", icono: "📺", uno: "canal de contenido", nuevo: "Nuevo canal de contenido", editar: "Editar canal de contenido" },
  { nombre: "Aplicaciones", icono: "📱", uno: "aplicación", nuevo: "Nueva aplicación", editar: "Editar aplicación" },
];
const CLAVE_ZONA_EM = "notas-polo-empresas-zona";
// Copia local de la zona de cada elemento: respaldo por si el Apps Script publicado aún es la versión vieja (sin columna «Zona»)
const CLAVE_ZONAS_LOCAL_EM = "notas-polo-empresas-zonas-local";
function emZonasLocales() {
  try { return JSON.parse(localStorage.getItem(CLAVE_ZONAS_LOCAL_EM)) || {}; } catch (e) { return {}; }
}
// p = pendiente: la hoja todavía no confirmó que guardó esa zona (se quita solo cuando la hoja devuelve lo mismo)
function emGuardarZonaLocal(id, zona, grupo) {
  try { const m = emZonasLocales(); m[id] = { z: zona, g: grupo, p: true }; localStorage.setItem(CLAVE_ZONAS_LOCAL_EM, JSON.stringify(m)); } catch (e) {}
}
function emEscribirZonasLocales(m) {
  try { localStorage.setItem(CLAVE_ZONAS_LOCAL_EM, JSON.stringify(m)); } catch (e) {}
}
let emBackendSinZona = false; // true si la hoja/Apps Script no devuelve la zona (hay que publicar la versión nueva)
let emVersionScript = ""; // versión del Apps Script que respondió la última lectura (vacía si es una versión vieja que no la informa)
const emAvisoZona = () => "⚠ La hoja no está guardando la zona ni el tipo (Personales/Ajenos): por ahora solo se recuerdan en este dispositivo. " +
  "Versión del Apps Script que responde: " + (emVersionScript || "ninguna indicada (es una versión vieja o distinta)") +
  ". Debe decir «drive-y-hoja-redes-7-zonas»: publica una nueva versión de esa implementación.";
const emZonaInfo = (nombre) => ZONAS_EM.find((z) => z.nombre === nombre) || ZONAS_EM[0];
const emZonaDe = (d) => emZonaInfo(d && d.zona).nombre;
// Dentro de «Proyectos» hay dos grupos: Personales y Ajenos (columna J «Grupo»; lo vacío cuenta como Personales)
const GRUPOS_EM = ["Personales", "Ajenos"];
const CLAVE_GRUPO_EM = "notas-polo-empresas-grupo";
const emGrupoDe = (d) => (d && GRUPOS_EM.indexOf(d.grupo) !== -1 ? d.grupo : GRUPOS_EM[0]);
// Cada grupo se divide en dos subtipos (columna K «Subgrupo»; lo vacío cuenta como el primero)
const SUBGRUPOS_EM = {
  Personales: [{ nombre: "Míos", icono: "⭐" }, { nombre: "Familiares", icono: "👨‍👩‍👧" }],
  Ajenos: [{ nombre: "Amigos", icono: "🧑‍🤝‍🧑" }, { nombre: "Clientes", icono: "💼" }],
};
const CLAVE_SUBGRUPO_EM = "notas-polo-empresas-subgrupo"; // el subgrupo que estás viendo en cada grupo
const CLAVE_SUBGRUPOS_LOCAL_EM = "notas-polo-empresas-subgrupos-local"; // respaldo por si el Apps Script publicado es una versión vieja sin la columna K
const emSubgruposDe = (grupo) => (SUBGRUPOS_EM[grupo] || SUBGRUPOS_EM[GRUPOS_EM[0]]).map((x) => x.nombre);
const emSubgrupoValido = (grupo, s) => (emSubgruposDe(grupo).indexOf(s) !== -1 ? s : emSubgruposDe(grupo)[0]);
const emSubgrupoDe = (d) => emSubgrupoValido(emGrupoDe(d), d && d.subgrupo);
function emSubgruposLocales() {
  try { return JSON.parse(localStorage.getItem(CLAVE_SUBGRUPOS_LOCAL_EM)) || {}; } catch (e) { return {}; }
}
function emGuardarSubgrupoLocal(id, subgrupo) {
  try { const m = emSubgruposLocales(); m[id] = subgrupo; localStorage.setItem(CLAVE_SUBGRUPOS_LOCAL_EM, JSON.stringify(m)); } catch (e) {}
}
let emSubgruposActivos = (() => {
  let o = {};
  try { o = JSON.parse(localStorage.getItem(CLAVE_SUBGRUPO_EM)) || {}; } catch (e) {}
  return { Personales: emSubgrupoValido("Personales", o.Personales), Ajenos: emSubgrupoValido("Ajenos", o.Ajenos) };
})();
const emSubgruposCaja = emEl("em-subgrupos");
function emElegirSubgrupo(nombre) {
  emSubgruposActivos[emGrupoActivo] = emSubgrupoValido(emGrupoActivo, nombre);
  try { localStorage.setItem(CLAVE_SUBGRUPO_EM, JSON.stringify(emSubgruposActivos)); } catch (e) {}
  dibujarChipsEm();
  navRegistrar();
}
function emDibujarSubgrupos() {
  emSubgruposCaja.innerHTML = "";
  emSubgruposCaja.setAttribute("aria-label", "Subtipo de proyectos " + emGrupoActivo.toLowerCase());
  SUBGRUPOS_EM[emGrupoActivo].forEach((x) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "em-zona-btn em-subgrupo-btn";
    b.setAttribute("role", "tab");
    b.dataset.subgrupo = x.nombre;
    b.setAttribute("aria-selected", String(x.nombre === emSubgruposActivos[emGrupoActivo]));
    b.textContent = x.icono + " " + x.nombre;
    b.addEventListener("click", () => emElegirSubgrupo(x.nombre));
    emSubgruposCaja.appendChild(b);
  });
}
let emGrupoActivo = (() => {
  try { const g = localStorage.getItem(CLAVE_GRUPO_EM); return GRUPOS_EM.indexOf(g) !== -1 ? g : GRUPOS_EM[0]; } catch (e) { return GRUPOS_EM[0]; }
})();
const emGruposCaja = emEl("em-grupos");
const emGruposBtns = Array.from(document.querySelectorAll("#em-grupos .em-grupo-btn"));
const emGrupoSelect = emEl("em-grupo");
const emGrupoCampo = emEl("em-grupo-campo");
const emSubgrupoSelect = emEl("em-subgrupo");
const emSubgrupoCampo = emEl("em-subgrupo-campo");
function emElegirGrupo(nombre) {
  emGrupoActivo = GRUPOS_EM.indexOf(nombre) !== -1 ? nombre : GRUPOS_EM[0];
  try { localStorage.setItem(CLAVE_GRUPO_EM, emGrupoActivo); } catch (e) {}
  dibujarChipsEm();
  navRegistrar();
}
emGruposBtns.forEach((b) => b.addEventListener("click", () => emElegirGrupo(b.dataset.grupo)));
let emZonaActiva = (() => {
  try { return emZonaInfo(localStorage.getItem(CLAVE_ZONA_EM)).nombre; } catch (e) { return ZONAS_EM[0].nombre; }
})();
const emZonasBtns = Array.from(document.querySelectorAll("#em-zonas .em-zona-btn"));
const emZonaSelect = emEl("em-zona");
function emElegirZona(nombre, grupo, subgrupo) {
  emZonaActiva = emZonaInfo(nombre).nombre;
  if (grupo && GRUPOS_EM.indexOf(grupo) !== -1) {
    emGrupoActivo = grupo;
    if (subgrupo) {
      emSubgruposActivos[grupo] = emSubgrupoValido(grupo, subgrupo);
      try { localStorage.setItem(CLAVE_SUBGRUPO_EM, JSON.stringify(emSubgruposActivos)); } catch (e) {}
    }
    try { localStorage.setItem(CLAVE_GRUPO_EM, emGrupoActivo); } catch (e) {}
  }
  try { localStorage.setItem(CLAVE_ZONA_EM, emZonaActiva); } catch (e) {}
  emZonasBtns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.zona === emZonaActiva)));
  dibujarChipsEm();
  navRegistrar();
}
emZonasBtns.forEach((b) => b.addEventListener("click", () => emElegirZona(b.dataset.zona)));

// Historial de Empresas/Proyectos: estado actual y cómo restaurarlo al usar «regresar»
function emNavEstado() {
  return { zona: emZonaActiva, grupo: emGrupoActivo, sub: emSubgruposActivos[emGrupoActivo] };
}
function emNavAplicar(e) {
  cerrarFormEm();
  cerrarDetalleEm();
  if (emMoviendo) emPonerMover(false);
  emZonaActiva = emZonaInfo(e.zona).nombre;
  emGrupoActivo = GRUPOS_EM.indexOf(e.grupo) !== -1 ? e.grupo : GRUPOS_EM[0];
  emSubgruposActivos[emGrupoActivo] = emSubgrupoValido(emGrupoActivo, e.sub);
  dibujarChipsEm();
}
let emCargadas = false;
let emEditando = null; // empresa abierta en la ventana (null = nueva)
let emImagenUrl = ""; // imagen actual (URL de imgbb)
let emImagenNueva = null; // { base64, vista } cuando se eligió una imagen que aún no se sube

// Dibuja uno o varios links (como enlaces si son direcciones web) dentro de un contenedor
function emDibujarEnlaces(contenedor, lista) {
  contenedor.innerHTML = "";
  lista.forEach((l) => {
    const href = hrefSeguro(l);
    const el = document.createElement(href ? "a" : "span");
    if (href) {
      el.href = href;
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    }
    el.textContent = l;
    contenedor.appendChild(el);
  });
}
emLink.addEventListener("input", () => emDibujarEnlaces(emLinkVista, enlacesDeTexto(emLink.value.slice(0, 2000)).slice(0, 1)));
emLinks.addEventListener("input", () => emDibujarEnlaces(emLinksVista, enlacesDeTexto(emLinks.value)));

// ----- Imagen -----
function emDibujarVistaImagen() {
  emVista.innerHTML = "";
  const src = emImagenNueva ? emImagenNueva.vista : emImagenUrl;
  if (src && (emImagenNueva || imagenValida(src))) {
    const img = document.createElement("img");
    img.alt = "Imagen de la empresa o proyecto";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      emVista.textContent = "No se pudo cargar la imagen. Revisa el link.";
    });
    img.src = src;
    emVista.appendChild(img);
  } else {
    emVista.textContent = "Sin imagen";
  }
  emQuitarImg.hidden = !(emImagenNueva || emImagenUrl);
  emElegirImg.textContent = emImagenNueva || emImagenUrl ? "Cambiar imagen" : "Elegir imagen";
}
emElegirImg.addEventListener("click", () => emArchivo.click());

// Poner la imagen pegando su link (por ejemplo el «Enlace directo» de imgbb): no se sube nada, solo se usa la dirección
const emUrlImg = emEl("em-url-img");
const emUsarUrl = emEl("em-usar-url");
function emUsarLinkImagen() {
  const u = emUrlImg.value.trim();
  if (!u) {
    setEstado(emFormEstado, "Pega primero el link de la imagen", "error");
    return false;
  }
  if (!imagenValida(u) || u.length > 2000) {
    setEstado(emFormEstado, "El link debe empezar con http:// o https://", "error");
    return false;
  }
  if (/^https?:\/\/(www\.)?ibb\.co\//i.test(u)) {
    setEstado(emFormEstado, "Ese es el link de la página de imgbb. Copia el «Enlace directo» (empieza con https://i.ibb.co/…)", "error");
    return false;
  }
  emImagenUrl = u;
  emImagenNueva = null; // el link reemplaza a cualquier archivo elegido antes
  emArchivo.value = "";
  emUrlImg.value = "";
  emDibujarVistaImagen();
  setEstado(emFormEstado, "");
  return true;
}
emUsarUrl.addEventListener("click", emUsarLinkImagen);
emUrlImg.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    emUsarLinkImagen();
  }
});

emQuitarImg.addEventListener("click", () => {
  emImagenNueva = null;
  emImagenUrl = "";
  emArchivo.value = "";
  emDibujarVistaImagen();
});
emArchivo.addEventListener("change", async () => {
  const archivo = emArchivo.files && emArchivo.files[0];
  if (!archivo) return;
  setEstado(emFormEstado, "Preparando imagen…");
  try {
    emImagenNueva = await leerImagenReducida(archivo);
    emDibujarVistaImagen();
    setEstado(emFormEstado, "");
  } catch (err) {
    setEstado(emFormEstado, "Error: " + err.message, "error");
  }
  emArchivo.value = "";
});

// ----- Vista del proyecto (al tocar un recuadro): imagen, nombre y fecha, descripción y botones de redes -----
const emDetalle = emEl("em-detalle");
const emDetImagen = emEl("em-det-imagen");
const emDetNombre = emEl("em-det-nombre");
const emDetFecha = emEl("em-det-fecha");
const emDetDesc = emEl("em-det-desc");
const emDetLinksZona = emEl("em-det-links-zona");
const emDetLinks = emEl("em-det-links");
let emDetActual = null; // empresa o proyecto que se está viendo (null = ninguno)

// Redes conocidas: se reconocen por el dominio del link. Lo que no esté aquí sale como «Enlace».
const REDES_EM = [
  { id: "youtube", nombre: "YouTube", glifo: "▶", hosts: ["youtube.com", "youtu.be", "youtube-nocookie.com"] },
  { id: "facebook", nombre: "Facebook", glifo: "f", hosts: ["facebook.com", "fb.com", "fb.me", "fb.watch"] },
  { id: "x", nombre: "X (Twitter)", glifo: "X", hosts: ["twitter.com", "x.com", "t.co"] },
  { id: "instagram", nombre: "Instagram", glifo: "◎", hosts: ["instagram.com", "instagr.am"] },
  { id: "threads", nombre: "Threads", glifo: "@", hosts: ["threads.net", "threads.com"] },
  { id: "tiktok", nombre: "TikTok", glifo: "♪", hosts: ["tiktok.com"] },
  { id: "whatsapp", nombre: "WhatsApp", glifo: "✆", hosts: ["whatsapp.com", "wa.me"] },
  { id: "telegram", nombre: "Telegram", glifo: "➤", hosts: ["t.me", "telegram.me", "telegram.org"] },
  { id: "linkedin", nombre: "LinkedIn", glifo: "in", hosts: ["linkedin.com"] },
  { id: "github", nombre: "GitHub", glifo: "</>", hosts: ["github.com", "github.io"] },
  { id: "twitch", nombre: "Twitch", glifo: "T", hosts: ["twitch.tv"] },
  { id: "spotify", nombre: "Spotify", glifo: "♫", hosts: ["spotify.com", "spotify.link"] },
  { id: "pinterest", nombre: "Pinterest", glifo: "P", hosts: ["pinterest.com", "pin.it"] },
  { id: "reddit", nombre: "Reddit", glifo: "r/", hosts: ["reddit.com", "redd.it"] },
  { id: "discord", nombre: "Discord", glifo: "D", hosts: ["discord.com", "discord.gg"] },
  { id: "drive", nombre: "Google Drive", glifo: "▲", hosts: ["drive.google.com", "docs.google.com"] },
];

// Iconos de las redes (SVG propios y sencillos; usan el color del texto). Si una red no tiene icono se usa el glifo de texto.
const EM_SVG_BASE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const EM_TXT = (t, tam) => '<text x="12" y="17.5" text-anchor="middle" font-size="' + tam + '" font-weight="800" fill="currentColor" stroke="none" font-family="Arial,sans-serif">' + t + '</text>';
const EM_ICONOS_SVG = {
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" stroke="none"/>',
  facebook: '<path d="M14.2 8H16.5V4.8h-2.7c-2.6 0-3.8 1.6-3.8 3.9V10H7.7v3.2H10V20h3.3v-6.8h2.5l.5-3.2h-3v-1c0-.7.3-1 .9-1z" fill="currentColor" stroke="none"/>',
  x: '<path d="M5 4l14 16M19 4L5 20"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1" fill="currentColor" stroke="none"/>',
  threads: EM_TXT("@", 17),
  tiktok: '<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5M14 4c.4 2.3 2 3.8 4.5 4"/>',
  whatsapp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.3 18.7z"/><path d="M9.3 8.6c0 3.3 2.8 6.1 6.1 6.1l1-1.4-2-1-.9.8c-1-.4-1.9-1.3-2.3-2.3l.8-.9-1-2z" fill="currentColor" stroke="none"/>',
  telegram: '<path d="M21 4L3 11l6 2 2 6 3-4 4 3z" stroke-width="1.8"/><path d="M9 13l12-9"/>',
  linkedin: EM_TXT("in", 14),
  github: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  twitch: '<path d="M5 3h15v10l-4 4h-4l-3 3v-3H5z"/><path d="M11 7v4M15 7v4"/>',
  spotify: '<circle cx="12" cy="12" r="9"/><path d="M7 9.5c3.5-1 7-.7 10 1M7.5 12.5c3-.8 6-.5 8.5 1M8 15.3c2.5-.6 5-.4 7 .8"/>',
  pinterest: EM_TXT("P", 17),
  reddit: EM_TXT("r/", 13),
  discord: '<path d="M5 7.5c2-1.3 4-2 7-2s5 .7 7 2c1 2.5 1.6 5.5 1.5 9-1.5 1.2-3 1.8-4.5 2l-1-2c-1 .3-2 .4-3 .4s-2-.1-3-.4l-1 2c-1.5-.2-3-.8-4.5-2-.1-3.5.5-6.5 1.5-9z" stroke-width="1.8"/><circle cx="9.2" cy="12.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.5" r="1.2" fill="currentColor" stroke="none"/>',
  drive: '<path d="M9 4h6l6 10-3 5H6l-3-5z" stroke-width="1.8"/><path d="M9 4l6 10h6M15 4L9 14H3M6 19l3-5h9"/>',
  enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
// Devuelve el icono de una red como elemento <span>; si no hay SVG, usa el glifo de texto
function emIconoRed(redId, glifo) {
  const span = document.createElement("span");
  span.className = "em-red-ico";
  span.setAttribute("aria-hidden", "true");
  if (EM_ICONOS_SVG[redId]) span.innerHTML = EM_SVG_BASE + EM_ICONOS_SVG[redId] + "</svg>"; // contenido fijo del código, sin datos del usuario
  else span.textContent = glifo;
  return span;
}

// Devuelve la red de un link (o una «Enlace» genérico) y un texto corto para mostrar debajo del nombre
function emRedDeLink(href) {
  let host = "";
  let resto = "";
  try {
    const u = new URL(href);
    host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
    resto = (u.pathname + u.search).replace(/\/$/, "");
  } catch (e) {}
  const red = REDES_EM.find((r) => r.hosts.some((h) => host === h || host.endsWith("." + h)));
  // Si no coincidió exacto, se busca el nombre de la red dentro del dominio (p. ej. «youtube.com.mx»)
  const redAprox = red || REDES_EM.find((r) => r.hosts.some((h) => h.split(".")[0].length > 3 && host.includes(h.split(".")[0])));
  let corto = host + (resto && resto !== "/" ? resto : "");
  if (corto.length > 38) corto = corto.slice(0, 37) + "…";
  return {
    id: redAprox ? redAprox.id : "enlace",
    nombre: redAprox ? redAprox.nombre : "Enlace",
    glifo: redAprox ? redAprox.glifo : "🔗",
    corto: corto || href,
  };
}

function emFechaLarga(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || "");
  if (!m) return "";
  try {
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  } catch (e) {
    return ipFechaCorta(f);
  }
}

function dibujarDetalleEm() {
  const d = emDetActual;
  if (!d) return;
  // Imagen
  emDetImagen.innerHTML = "";
  const vacio = () => {
    emDetImagen.innerHTML = "";
    const v = document.createElement("span");
    v.className = "em-det-hero-vacio";
    v.setAttribute("aria-hidden", "true");
    v.textContent = "🏢";
    emDetImagen.appendChild(v);
  };
  const quitarClic = () => {
    emDetImagen.classList.remove("em-det-hero-click");
    emDetImagen.removeAttribute("role");
    emDetImagen.removeAttribute("tabindex");
    emDetImagen.removeAttribute("aria-label");
  };
  quitarClic();
  if (imagenValida(d.imagen)) {
    const img = document.createElement("img");
    img.alt = "Imagen de " + d.nombre;
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { vacio(); quitarClic(); });
    img.src = d.imagen;
    emDetImagen.appendChild(img);
    // Al presionar el banner se abre la imagen completa
    emDetImagen.classList.add("em-det-hero-click");
    emDetImagen.setAttribute("role", "button");
    emDetImagen.setAttribute("tabindex", "0");
    emDetImagen.setAttribute("aria-label", "Ver la imagen de " + d.nombre + " en grande");
  } else {
    vacio();
  }
  // Nombre y fecha (en la misma línea)
  emDetNombre.textContent = d.nombre;
  emDetFecha.textContent = emFechaLarga(d.fecha);
  // Descripción
  const desc = String(d.descripcion || "").trim();
  emDetDesc.textContent = desc || "Sin descripción todavía. Puedes añadirla desde los ajustes (⚙).";
  emDetDesc.classList.toggle("vacia", !desc);
  // Botones de enlaces: se detectan los links del principal y de la zona de links (aunque la línea tenga más texto), sin repetir
  const lista = [];
  [d.link].concat(enlacesDeTexto(d.links)).forEach((l) => {
    emLinksDeLinea(l).forEach((h) => { if (!lista.includes(h)) lista.push(h); });
  });
  emDetLinks.innerHTML = "";
  lista.forEach((href) => {
    const red = emRedDeLink(href);
    // Cada recuadro es un botón: al presionarlo se abre el submenú de esa red (el enlace se abre desde ahí)
    const el = document.createElement("button");
    el.type = "button";
    el.className = "em-red";
    el.dataset.red = red.id;
    el.title = href;
    el.setAttribute("aria-label", "Abrir el submenú de " + red.nombre);
    el.setAttribute("aria-haspopup", "dialog");
    const txt = document.createElement("span");
    txt.className = "em-red-txt";
    const b = document.createElement("b");
    b.textContent = red.nombre;
    const sm = document.createElement("small");
    sm.textContent = red.corto;
    txt.append(b, sm);
    el.append(emIconoRed(red.id, red.glifo), txt);
    el.addEventListener("click", () => abrirSubRed(red, href, href, el));
    emDetLinks.appendChild(el);
  });
  emDetLinksZona.hidden = lista.length === 0;
  dibujarNotasEm();
}

// ----- Visor de imagen: se abre al presionar el banner del proyecto -----
let emVisor = null;
function cerrarVisorEm() {
  if (!emVisor) return;
  emVisor.hidden = true;
  emVisor.querySelector("img").removeAttribute("src");
  if (emDetImagen.classList.contains("em-det-hero-click")) emDetImagen.focus({ preventScroll: true });
}
function abrirVisorEm() {
  const d = emDetActual;
  if (!d || !imagenValida(d.imagen)) return;
  if (!emVisor) {
    emVisor = document.createElement("div");
    emVisor.className = "em-visor";
    emVisor.hidden = true;
    emVisor.setAttribute("role", "dialog");
    emVisor.setAttribute("aria-modal", "true");
    emVisor.setAttribute("aria-label", "Imagen del proyecto");
    const im = document.createElement("img");
    im.referrerPolicy = "no-referrer";
    const x = document.createElement("button");
    x.type = "button";
    x.className = "em-visor-cerrar";
    x.setAttribute("aria-label", "Cerrar la imagen");
    x.textContent = "×";
    emVisor.append(im, x);
    emVisor.addEventListener("click", cerrarVisorEm); // tocar en cualquier parte lo cierra
    document.body.appendChild(emVisor);
    // Esc cierra solo el visor (sin cerrar el proyecto que está detrás)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && emVisor && !emVisor.hidden) {
        e.stopImmediatePropagation();
        e.preventDefault();
        cerrarVisorEm();
      }
    }, true);
  }
  const im = emVisor.querySelector("img");
  im.alt = "Imagen de " + d.nombre;
  im.src = d.imagen;
  emVisor.hidden = false;
  emVisor.querySelector("button").focus({ preventScroll: true });
}
emDetImagen.addEventListener("click", abrirVisorEm);
emDetImagen.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && emDetImagen.classList.contains("em-det-hero-click")) {
    e.preventDefault();
    abrirVisorEm();
  }
});

// ----- Submenú de una red (se abre al presionar un recuadro de enlace). De momento está vacío: aquí irán sus opciones -----
const emRedSub = emEl("em-red-sub");
const emRedSubCab = emEl("em-red-sub-cab");
const emRedSubIco = emEl("em-red-sub-ico");
const emRedSubNombre = emEl("em-red-sub-nombre");
const emRedSubLink = emEl("em-red-sub-link");
const emRedSubAbrir = emEl("em-red-sub-abrir");
const emRedSubCuerpo = emEl("em-red-sub-cuerpo"); // zona libre para el contenido futuro
let emSubActual = null; // { red, href, texto, empresa } del submenú abierto (null = cerrado)
let emSubBoton = null; // recuadro que lo abrió (para devolver el foco al cerrar)

function abrirSubRed(red, href, texto, boton) {
  emSubActual = { red, href, texto, empresa: emDetActual };
  emSubBoton = boton || null;
  // Mismo color de fondo que tenía el recuadro
  const fondo = boton ? getComputedStyle(boton).getPropertyValue("--red-fondo").trim() : "";
  if (fondo) emRedSubCab.style.setProperty("--red-fondo", fondo);
  else emRedSubCab.style.removeProperty("--red-fondo");
  emRedSubCab.dataset.red = red.id;
  emRedSubIco.innerHTML = "";
  emRedSubIco.appendChild(emIconoRed(red.id, red.glifo));
  emRedSubNombre.textContent = red.nombre;
  emRedSubLink.textContent = href || texto;
  if (href) {
    emRedSubAbrir.href = href;
    emRedSubAbrir.hidden = false;
  } else {
    emRedSubAbrir.removeAttribute("href");
    emRedSubAbrir.hidden = true;
  }
  emRedSub.hidden = false;
  emRedSub.scrollTop = 0;
  emEl("em-red-sub-volver").focus();
}
function cerrarSubRed() {
  if (emRedSub.hidden) return;
  emRedSub.hidden = true;
  emSubActual = null;
  if (emSubBoton && document.contains(emSubBoton)) emSubBoton.focus();
  emSubBoton = null;
}
emEl("em-red-sub-volver").addEventListener("click", cerrarSubRed);

function abrirDetalleEm(d) {
  cerrarNotasProy();
  emRedSub.hidden = true;
  emSubActual = null;
  emDetActual = d;
  emNotaReiniciarForm();
  setEstado(emNotaEstado, "");
  dibujarDetalleEm();
  emDetalle.hidden = false;
  emDetalle.scrollTop = 0;
  emEl("em-det-volver").focus();
}
function cerrarDetalleEm() {
  cerrarNotasProy();
  emRedSub.hidden = true;
  emSubActual = null;
  emSubBoton = null;
  emDetalle.hidden = true;
  cuRetorno = null;
  emHoja.hidden = true;
  const nesp = document.getElementById("em-nesp");
  if (nesp) nesp.hidden = true;
  const canal = document.getElementById("em-canal");
  if (canal) canal.hidden = true;
  emDetActual = null;
}
emEl("em-det-volver").addEventListener("click", volverDeProyecto);
// El engrane abre la zona de ajustes (el formulario de editar) de este proyecto
emEl("em-det-ajustes").addEventListener("click", () => {
  if (emDetActual) abrirFormEm(emDetActual);
});

