// ---------- Notas (hoja «Notas» de Google Sheets) ----------
const btnNotas = document.getElementById("btn-notas");
const panelNotas = document.getElementById("panel-notas");
const notasSinSesion = document.getElementById("notas-sin-sesion");
const notasContenido = document.getElementById("notas-contenido");
const notasTexto = document.getElementById("notas-texto");
const notasForm = document.getElementById("notas-form");
const notasNombre = document.getElementById("notas-nombre");
const notasEtiqueta = document.getElementById("notas-etiqueta");
const notasFavorita = document.getElementById("notas-favorita"); // casilla «⭐ Marcar como favorita»
const notasDestino = document.getElementById("notas-destino");
const notasColores = document.getElementById("notas-colores");
const notasGuardar = document.getElementById("notas-guardar");
const notasEstado = document.getElementById("notas-estado");
const notasEstadoLista = document.getElementById("notas-estado-lista");
const notasNuevaBtn = document.getElementById("notas-nueva-btn");
const notasCancelar = document.getElementById("notas-cancelar");
const notasTipo = document.getElementById("notas-tipo");
const notasCampoTipo = document.getElementById("notas-campo-tipo");
const migNotas = montarMigrar(notasDestino, {
  accion: "migrar_drive",
  extra: { zona: "nota" },
  obtener: () => notaEditando,
  estado: notasEstado,
  listo: () => {
    // el formulario ya no cuenta el cambio de lugar como «cambios sin guardar»
    try { const a = JSON.parse(notasSnap); a[6] = "drive"; notasSnap = JSON.stringify(a); } catch (e) {}
    dibujarNotas();
  },
});
function aplicarTipoNotas() {
  ntAplicarTipoForm(notasForm, notasTipo, notasDestino, notasNombre, notasTexto, notasGuardar, notaEditando ? "Guardar cambios" : "Guardar nota");
  migNotas.actualizar(notaEditando && notasTipo.value !== "notario" ? notaEditando : null);
}
const notasFecha = document.getElementById("notas-fecha");
const notasSubmenu = document.getElementById("notas-submenu");
const notasSubTitulo = document.getElementById("notas-sub-titulo");
const notasSubLista = document.getElementById("notas-sub-lista");
const notasSubVolver = document.getElementById("notas-sub-volver");
const notasMasColores = document.getElementById("notas-mas-colores");
const notasPaleta = document.getElementById("notas-paleta");
const notasPaletaFamilias = document.getElementById("notas-paleta-familias");
const notasColorPersonal = document.getElementById("notas-color-personal");
const notasPersonal = document.getElementById("notas-personal");
const notasLista = document.getElementById("notas-lista");
const notasIdent = document.getElementById("notas-identificador");
const notasFormTitulo = document.getElementById("notas-form-titulo");
const notasCaja = document.querySelector("#panel-notas .notas-caja");

let notaEditando = null; // nota que se está editando en el formulario (null = nota nueva)

let notas = []; // [{ id, nombre, fecha, etiqueta, texto, color, identificador, favorito }]
// «Favorito» ya no es una etiqueta: es una marca aparte (n.favorito) que cualquier nota puede tener, con la etiqueta que sea.
// Si alguna nota todavía trae la etiqueta «Favorito», pasa a ser una nota común («General»).
function normalizarNotas(lista) {
  return (Array.isArray(lista) ? lista : []).map((n) => {
    if (!n) return n;
    if (n.etiqueta === "Favorito") n.etiqueta = "General";
    n.favorito = n.favorito === true || /^(s[ií]|1|true)$/i.test(String(n.favorito === undefined ? "" : n.favorito).trim());
    return n;
  });
}
// Marca o quita la ⭐ de una nota (no cambia su etiqueta ni su zona)
async function alternarFavorito(n, boton) {
  const nuevo = !n.favorito;
  if (boton) boton.disabled = true;
  try {
    await llamarNotas("nota_favorito", { id: n.id, favorito: nuevo });
    n.favorito = nuevo;
    // Se guarda también en la copia de este dispositivo; si no, al recargar (F5) volvería a verse la marca vieja
    try {
      const c = ofLeerLista("nota_listar");
      if (c && c.j && Array.isArray(c.j.notas)) {
        const x = c.j.notas.find((y) => String(y.id) === String(n.id));
        if (x) x.favorito = nuevo;
        ofEscribirLista("nota_listar", c);
      }
    } catch (e) { /* si no se pudo, la próxima lectura de Google lo corrige */ }
    dibujarNotas(); // redibuja el panel de Notas y todas las zonas
  } catch (e) {
    if (boton) boton.disabled = false;
    window.alert("No se pudo cambiar la favorita: " + e.message);
  }
}
function crearBotonFavorito(n) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tarjeta-fav" + (n.favorito ? " activo" : "");
  const t = n.favorito ? "Quitar de favoritas" : "Marcar como favorita";
  b.title = t;
  b.setAttribute("aria-label", t);
  b.setAttribute("aria-pressed", String(!!n.favorito));
  b.textContent = n.favorito ? "★" : "☆";
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    alternarFavorito(n, b);
  });
  return b;
}
let notasCargadas = false;
let etiquetaAbierta = null; // etiqueta cuyo submenú está abierto (null = ninguno)
let etiquetaPendiente = null; // etiqueta a abrir en cuanto terminen de cargar las notas (acceso directo)
const MAX_FILA_NOTAS = 4; // notas visibles por fila; el resto va en el submenú

// Etiquetas y colores (los nombres se guardan tal cual en la hoja; deben coincidir con el Apps Script)
const ETIQUETAS_NOTA = [
  "General",
  "Tarea/Actividad",
  "Conjunto de Datos",
  "Sueños",
  "Pendiente Importante",
  "Pedidos de Yeso",
  "Actividades",
  "Trabajo",
  "Nota Importante", // zona «Notas» del menú (arriba)
  "Largo Plazo", // el botón chico «Pendientes»
  "Trabajo Yeso", // Trabajo > botón «Yeso»
  "Trabajo Programación", // Trabajo > botón «Programación»
];
// Nombre que se ve en pantalla. La etiqueta guardada en la hoja sigue siendo «Actividades» (así no se pierden tus datos):
// ahora es la «Tarea por Terminar» (todas las zonas la usan). «Largo Plazo» es la del botón chico «Pendientes».
const NOMBRES_ETIQUETA = { Actividades: "Tarea por Terminar", "Largo Plazo": "Pendiente a Largo Plazo", "Trabajo Yeso": "Trabajo · Yeso", "Trabajo Programación": "Trabajo · Programación" };
const nombreEtiqueta = (e) => NOMBRES_ETIQUETA[e] || e;
const COLORES_NOTA = [
  { nombre: "Blanco", hex: "#ffffff" },
  { nombre: "Azul", hex: "#c4e1fb" },
  { nombre: "Rosa", hex: "#fbd3e3" },
  { nombre: "Menta", hex: "#cdf1de" },
  { nombre: "Lila", hex: "#e3d7f8" },
  { nombre: "Durazno", hex: "#fddcc6" },
  { nombre: "Amarillo", hex: "#fff4bd" },
  { nombre: "Turquesa", hex: "#c8f0f0" },
];
let colorElegido = "Blanco";

// Más colores (además de los pasteles de arriba): familias de claro a oscuro.
// Estos se guardan en la hoja como código "#rrggbb"; los pasteles, por su nombre.
const PALETA_COLORES = [
  { titulo: "Más pasteles", colores: ["#e6e6fa", "#ffd6cc", "#e6f7b8", "#d6ecff", "#f3d1f4", "#f5e6cc"] },
  { titulo: "Rojos", colores: ["#fecaca", "#fca5a5", "#f87171", "#ef4444", "#dc2626", "#991b1b"] },
  { titulo: "Naranjas", colores: ["#fed7aa", "#fdba74", "#fb923c", "#f97316", "#ea580c", "#9a3412"] },
  { titulo: "Amarillos", colores: ["#fef08a", "#fde047", "#facc15", "#eab308", "#ca8a04", "#854d0e"] },
  { titulo: "Verdes", colores: ["#bbf7d0", "#86efac", "#4ade80", "#22c55e", "#16a34a", "#166534"] },
  { titulo: "Turquesas", colores: ["#a5f3fc", "#67e8f9", "#22d3ee", "#06b6d4", "#0891b2", "#155e75"] },
  { titulo: "Azules", colores: ["#bfdbfe", "#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1e40af"] },
  { titulo: "Morados", colores: ["#ddd6fe", "#c4b5fd", "#a78bfa", "#8b5cf6", "#7c3aed", "#5b21b6"] },
  { titulo: "Rosas", colores: ["#fbcfe8", "#f9a8d4", "#f472b6", "#ec4899", "#db2777", "#9d174d"] },
  { titulo: "Cafés", colores: ["#e7cfb4", "#d2a679", "#b07a4a", "#8b5a2b", "#6b4423", "#3f2a14"] },
  { titulo: "Grises", colores: ["#f1f5f9", "#cbd5e1", "#94a3b8", "#64748b", "#334155", "#111827"] },
];

// Acepta el nombre de un pastel ("Rosa") o un código "#rrggbb"
function hexDeColor(valor) {
  const v = String(valor || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  const c = COLORES_NOTA.find((x) => x.nombre === v);
  return c ? c.hex : "#ffffff";
}

// Si el color es oscuro, el texto pasa a blanco para que se pueda leer
function esColorOscuro(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return false;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.55;
}
function aplicarContraste(el, hex) {
  if (esColorOscuro(hex)) {
    el.style.setProperty("color", "#fff");
    el.style.setProperty("--nb-suave", "rgba(255, 255, 255, 0.8)");
  } else {
    el.style.removeProperty("color");
    el.style.removeProperty("--nb-suave");
  }
}

// El color elegido se ve de fondo en el formulario mientras escribes la nota
function elegirColor(valor) {
  colorElegido = valor;
  const hex = hexDeColor(valor);
  notasForm.style.setProperty("--fondo-nota", hex);
  aplicarContraste(notasForm, hex);
  let enMuestra = false;
  notasForm.querySelectorAll(".color-op").forEach((b) => {
    const activo = b.dataset.color.toLowerCase() === String(valor).toLowerCase();
    if (activo) enMuestra = true;
    b.classList.toggle("elegido", activo);
    b.setAttribute("aria-checked", activo ? "true" : "false");
  });
  notasColorPersonal.value = hex;
  notasPersonal.classList.toggle("elegido", !enMuestra);
}

function crearMuestraColor(valor, hex, titulo) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "color-op";
  b.dataset.color = valor;
  b.title = titulo;
  b.setAttribute("role", "radio");
  b.setAttribute("aria-label", titulo);
  b.style.background = hex;
  b.addEventListener("click", () => elegirColor(valor));
  return b;
}

ETIQUETAS_NOTA.forEach((e) => {
  const op = document.createElement("option");
  op.value = e;
  op.textContent = nombreEtiqueta(e);
  notasEtiqueta.appendChild(op);
});
COLORES_NOTA.forEach((c) => notasColores.appendChild(crearMuestraColor(c.nombre, c.hex, c.nombre)));
PALETA_COLORES.forEach((f) => {
  const fila = document.createElement("div");
  fila.className = "paleta-fila";
  const nombre = document.createElement("span");
  nombre.className = "paleta-nombre";
  nombre.textContent = f.titulo;
  const cont = document.createElement("div");
  cont.className = "notas-colores";
  cont.setAttribute("role", "radiogroup");
  cont.setAttribute("aria-label", f.titulo);
  f.colores.forEach((hex) => cont.appendChild(crearMuestraColor(hex, hex, f.titulo + " " + hex)));
  fila.append(nombre, cont);
  notasPaletaFamilias.appendChild(fila);
});
// Selector libre: cualquier color del espectro
notasColorPersonal.addEventListener("input", () => elegirColor(notasColorPersonal.value.toLowerCase()));
notasMasColores.addEventListener("click", () => {
  const abrir = notasPaleta.hidden;
  notasPaleta.hidden = !abrir;
  notasMasColores.setAttribute("aria-expanded", abrir ? "true" : "false");
  notasMasColores.textContent = abrir ? "Menos colores ▴" : "Más colores ▾";
});
elegirColor("Blanco");

// Lee la respuesta del Apps Script. Si Google devuelve una página HTML (en vez de JSON) se explica con claridad,
// en lugar de mostrar «Unexpected token '<'»
async function leerJsonRespuesta(r) {
  const texto = await r.text();
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error(
      "Google respondió una página en vez de datos (código " + r.status + "). Suele pasar si el Apps Script no está " +
      "implementado con su última versión, si el acceso no es «Cualquier persona», o si tardó demasiado. Intenta de nuevo."
    );
  }
}

// Llama al Apps Script para las notas (siempre con la sesión de Google)
// Llamada directa a internet (sin modo «sin internet»). limiteMs (opcional): si la red no responde en ese tiempo se corta.
async function llamarNotasRed(accion, extra, limiteMs) {
  if (!configurado()) throw new Error("Falta configurar config.js");
  const idToken = credencialVigente();
  if (!idToken) throw new Error("Inicia sesión con Google");
  // Cuenta colaboradora: solo Deudas (el Apps Script también lo rechaza; así ni se hacen las llamadas)
  if (usuario && usuario.rol === "colaborador" && !/^deuda_/.test(String(accion))) throw new Error("Esta cuenta solo puede usar Deudas");
  const ctl = limiteMs ? new AbortController() : null;
  const reloj = ctl ? setTimeout(() => ctl.abort(), limiteMs) : null;
  let j;
  try {
    // text/plain evita el "preflight" de CORS con Apps Script
    const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ token: CONFIG.TOKEN, idToken, accion }, extra || {})),
      signal: ctl ? ctl.signal : undefined,
    });
    j = await leerJsonRespuesta(r);
  } finally {
    if (reloj) clearTimeout(reloj);
  }
  sesionRechazada(j);
  if (!j.ok) throw new Error(j.error || "Error");
  return j;
}

// ---------- Modo sin internet ----------
// Todas las lecturas y guardados de las zonas pasan por llamarNotas. Aquí se agrega:
//  - Con conexión, la última lista de cada zona se guarda en este dispositivo.
//  - Sin conexión (o con una red que no responde), se muestra esa última lista más las notas nuevas que aún no se suben,
//    y los guardados NUEVOS (no las ediciones ni los borrados) se ponen en la cola «polo-offline-cola», que se sube sola
//    al volver el internet (ver subirPendientesSinInternet, al final de este archivo).
const OF_CLAVE_COLA = "polo-offline-cola"; // la misma que usa sin-internet.html
const OF_CLAVE_DATOS = "polo-offline-datos:";
// acción de lectura -> nombre de la lista dentro de la respuesta
const OF_LISTAS = {
  nota_listar: "notas", ejercicio_listar: "ejercicios", diario_listar: "diarios", deuda_listar: "deudas",
  informacion_listar: "informaciones", comando_listar: "comandosLista", bazar_listar: "bazarLista",
  empresa_listar: "empresas", cuenta_listar: "cuentas", proyecto_listar: "proyectos", notario_listar: "notarios", tarea_diaria_listar: "tareas",
};
// guardado nuevo permitido sin internet -> [lectura que lo muestra, nombre de la zona]
const OF_AGREGAR = {
  nota_agregar: ["nota_listar", "Notas"],
  ejercicio_agregar: ["ejercicio_listar", "Ejercicio"],
  diario_agregar: ["diario_listar", "Diario"],
  deuda_agregar: ["deuda_listar", "Deudas"],
  informacion_agregar: ["informacion_listar", "Información Primordial"],
  comando_agregar: ["comando_listar", "Comandos"],
  bazar_agregar: ["bazar_listar", "Bazar"],
};

function ofLeerCola() {
  try { return JSON.parse(localStorage.getItem(OF_CLAVE_COLA)) || []; } catch (e) { return []; }
}
function ofGuardarCola(c) {
  try { localStorage.setItem(OF_CLAVE_COLA, JSON.stringify(c)); } catch (e) { return false; }
  // Copia para la subida en segundo plano e insignia de «notas sin subir» (se definen más abajo en este archivo)
  try {
    if (window.poloEspejo) window.poloEspejo();
    if (window.poloActualizarPendientes) window.poloActualizarPendientes();
  } catch (e) {}
  return true;
}
// ---- Copia de las listas de cada zona ----
// Se guarda en IndexedDB (cabe muchísimo más que localStorage, que solo tiene ~5 MB para TODO y se llenaba con las notas)
// y se mantiene también en memoria para poder leerla al instante. Si el navegador no tiene IndexedDB, se usa localStorage como antes.
const OF_BD = "polo-cache";
const OF_ALMACEN = "listas";
const ofMemoria = {}; // acción -> { guardado, j }
const ofTemporizadoresBD = {};
let ofBD = null;

const ofListo = (async function ofIniciarCache() {
  try {
    if (!window.indexedDB) throw new Error("Sin IndexedDB");
    ofBD = await new Promise((ok, mal) => {
      const q = indexedDB.open(OF_BD, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(OF_ALMACEN);
      q.onsuccess = () => ok(q.result);
      q.onerror = () => mal(q.error);
      q.onblocked = () => mal(new Error("Base bloqueada"));
    });
    await new Promise((ok) => {
      const t = ofBD.transaction(OF_ALMACEN, "readonly");
      const cur = t.objectStore(OF_ALMACEN).openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (c) { ofMemoria[c.key] = c.value; c.continue(); }
      };
      t.oncomplete = ok; t.onerror = ok; t.onabort = ok;
    });
  } catch (e) {
    ofBD = null;
  }
  // Copias antiguas en localStorage: se pasan a la base nueva y se borran para liberar espacio
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf(OF_CLAVE_DATOS) !== 0) return;
      const accion = k.slice(OF_CLAVE_DATOS.length);
      if (!ofMemoria[accion]) {
        try { ofMemoria[accion] = JSON.parse(localStorage.getItem(k)); if (ofBD) ofGuardarBD(accion); } catch (e) {}
      }
      if (ofBD) localStorage.removeItem(k);
    });
  } catch (e) {}
})();

function ofGuardarBD(accion) {
  clearTimeout(ofTemporizadoresBD[accion]);
  // Se junta con otros guardados seguidos para no escribir la lista completa muchas veces
  ofTemporizadoresBD[accion] = setTimeout(() => {
    try {
      if (!ofBD || !ofMemoria[accion]) return;
      const t = ofBD.transaction(OF_ALMACEN, "readwrite");
      t.objectStore(OF_ALMACEN).put(ofMemoria[accion], accion);
      t.onerror = () => {};
    } catch (e) { /* sin espacio o base cerrada: se sigue sin copia */ }
  }, 300);
}

function ofLeerLista(accion) {
  return ofMemoria[accion] || null;
}
function ofEscribirLista(accion, c) {
  ofMemoria[accion] = c;
  if (ofBD) ofGuardarBD(accion);
  else { try { localStorage.setItem(OF_CLAVE_DATOS + accion, JSON.stringify(c)); } catch (e) {} }
}
// Al cerrar sesión se borran las listas guardadas en el dispositivo (la cola de notas pendientes se conserva)
function ofBorrarDatos() {
  Object.keys(ofTemporizadoresBD).forEach((k) => clearTimeout(ofTemporizadoresBD[k]));
  Object.keys(ofMemoria).forEach((k) => delete ofMemoria[k]);
  Object.keys(ofUltimaRed).forEach((k) => delete ofUltimaRed[k]);
  try {
    if (ofBD) ofBD.transaction(OF_ALMACEN, "readwrite").objectStore(OF_ALMACEN).clear();
  } catch (e) {}
  try {
    Object.keys(localStorage).forEach((k) => { if (k.indexOf(OF_CLAVE_DATOS) === 0) localStorage.removeItem(k); });
  } catch (e) {}
}

// Agrega un elemento nuevo a la copia guardada de su lista (para que no «desaparezca» si luego se abre sin internet)
function ofMezclarEnCache(accionAgregar, payload) {
  const def = OF_AGREGAR[accionAgregar];
  if (!def || !payload || !payload.id) return;
  const c = ofLeerLista(def[0]);
  const clave = OF_LISTAS[def[0]];
  if (!c || !c.j || !Array.isArray(c.j[clave])) return;
  if (c.j[clave].some((x) => String(x.id) === String(payload.id))) return;
  c.j[clave].push(payload);
  ofEscribirLista(def[0], c);
}

// Una edición o un borrado del Diario que ya salió bien en Google también se aplica a la copia guardada de su lista;
// si no, al volver a abrir el Diario se vería un momento (o, con mala señal, mucho rato) el texto anterior
function ofAplicarCambioEnCache(accion, payload) {
  if (!payload || !payload.id || (accion !== "diario_editar" && accion !== "diario_borrar")) return;
  const c = ofLeerLista("diario_listar");
  if (!c || !c.j || !Array.isArray(c.j.diarios)) return;
  const id = String(payload.id);
  if (accion === "diario_borrar") {
    c.j.diarios = c.j.diarios.filter((x) => String(x.id) !== id);
  } else {
    c.j.diarios = c.j.diarios.map((x) => {
      if (String(x.id) !== id) return x;
      const nuevo = Object.assign({}, x, {
        nombre: payload.nombre,
        fecha: payload.fecha,
        descripcion: payload.descripcion,
        destino: payload.destino,
      });
      if (payload.favorito !== undefined) nuevo.favorito = !!payload.favorito;
      if (payload.ahora) nuevo.modificaciones = diAgregarModificacion(x.modificaciones, payload.ahora);
      return nuevo;
    });
  }
  ofEscribirLista("diario_listar", c);
}

function ofSinRed(e) {
  return navigator.onLine === false || (e && e.name === "AbortError") ||
    (e instanceof TypeError && /fetch|network|load failed|conexi/i.test(String(e.message)));
}

let ofAvisoEl = null;
let ofAvisoTimer = null;
let ofAvisoMostrado = false;
function ofAviso(texto, siempre) {
  if (ofAvisoMostrado && !siempre) return;
  ofAvisoMostrado = true;
  if (!ofAvisoEl) {
    ofAvisoEl = document.createElement("div");
    ofAvisoEl.className = "aviso-flotante";
    ofAvisoEl.setAttribute("role", "status");
    document.body.appendChild(ofAvisoEl);
  }
  ofAvisoEl.textContent = texto;
  ofAvisoEl.hidden = false;
  clearTimeout(ofAvisoTimer);
  ofAvisoTimer = setTimeout(() => { ofAvisoEl.hidden = true; }, 6000);
}

// ---- Mostrar primero lo guardado y actualizar en segundo plano ----
// Si una zona ya se abrió antes en este dispositivo, su lista se muestra al instante desde la copia guardada, y mientras tanto
// se pide la lista nueva a Google. Si algo cambió, la zona se vuelve a dibujar sola.
const OF_FRESCO_MS = 1500; // una lista leída hace menos de esto se considera al día (antes 8 s: la PC podía tardar en ver lo del celular)
const ofUltimaRed = {}; // acción -> hora de la última lectura buena desde internet
const ofRevalidando = {};
let ofCambios = 0; // sube con cada guardado/edición/borrado que sale bien (para que una lectura vieja no los pise)

// Vuelve a pedirle a cada zona que se dibuje (solo si ya estaba cargada)
function ofRecargar(accion) {
  try {
    switch (accion) {
      case "nota_listar": if (notasCargadas) cargarNotasZonas(); break;
      case "ejercicio_listar": if (ejCargados) cargarEjercicios(); break;
      case "diario_listar": if (diCargados) cargarDiarios(); break;
      case "deuda_listar": if (deCargadas) cargarDeudas(); break;
      case "informacion_listar": if (ipCargadas) cargarInformaciones(); break;
      case "comando_listar": if (cmCargadas) cargarComandos(); break;
      case "bazar_listar": if (bzCargadas) cargarBazar(); break;
      case "empresa_listar": if (emCargadas) cargarEmpresas(); break;
      case "cuenta_listar": if (cuCargadas) cargarCuentas(); break;
      case "proyecto_listar": if (proyectosCargados) cargarProyectos(); break;
      case "tarea_diaria_listar": if (tdCargadas) cargarTareasDiarias(); break;
      case "notario_listar": if (typeof NT !== "undefined" && NT && NT.cargados) ntCargar(); break;
    }
  } catch (e) { /* si una zona no se pudo redibujar, se queda como estaba */ }
}

// A una lista (guardada o traída de internet) se le suman las notas hechas sin internet que todavía no se suben
function ofConPendientes(accion, base) {
  const j = Object.assign({}, base);
  const clave = OF_LISTAS[accion];
  j[clave] = Array.isArray(j[clave]) ? j[clave].slice() : [];
  const cola = ofLeerCola();
  Object.keys(OF_AGREGAR).forEach((acc) => {
    if (OF_AGREGAR[acc][0] !== accion) return;
    cola.forEach((x) => {
      if (x.accion === acc && x.payload && !j[clave].some((y) => String(y.id) === String(x.payload.id))) j[clave].push(x.payload);
    });
  });
  return j;
}

async function ofRevalidar(accion, extra, base) {
  if (ofRevalidando[accion]) return;
  ofRevalidando[accion] = true;
  const cambios = ofCambios;
  try {
    const j = await llamarNotasRed(accion, extra, 20000);
    ofUltimaRed[accion] = Date.now();
    ofAvisoMostrado = false;
    // Si mientras tanto se guardó algo, esta lectura pudo quedar vieja: se descarta (la próxima vez se corrige sola)
    if (cambios !== ofCambios) return;
    const igual = JSON.stringify(j) === JSON.stringify(base);
    ofEscribirLista(accion, { guardado: Date.now(), j });
    if (!igual) ofRecargar(accion);
  } catch (e) {
    if (ofSinRed(e) && credencialVigente()) {
      ofAviso("📴 Sin internet: se muestra lo último guardado en este dispositivo. Lo nuevo que anotes se subirá solo al volver la conexión.");
    }
    // Con cualquier otro error se queda lo que ya se ve
  } finally {
    ofRevalidando[accion] = false;
  }
}

// Guardado nuevo: PRIMERO se anota en este dispositivo (cola «polo-offline-cola») y ENSEGUIDA se intenta subir.
// Así nada se pierde aunque se cierre la página o se corte la señal a la mitad, y nunca se dice «Guardada ✓»
// sin que la nota esté, al menos, guardada en el teléfono. Si no se pudo subir, queda marcada «⏳ sin subir»
// y se vuelve a intentar sola cada pocos segundos y apenas vuelve el internet (ver subirPendientesSinInternet).
async function ofGuardarYSubir(accion, extra, def) {
  if (!credencialVigente()) throw new Error("Inicia sesión con Google");
  const cola = ofLeerCola();
  if (!cola.some((x) => x.payload && String(x.payload.id) === String(extra.id))) {
    const zona = extra.categoria === "Ventas" ? "Ventas" : def[1];
    cola.push({ zona, accion, payload: extra, creado: Date.now() });
    if (!ofGuardarCola(cola)) throw new Error("No cupo en el dispositivo para guardar esto.");
  }
  let j = null;
  if (window.poloSubirYa) j = await window.poloSubirYa(extra.id); // lanza el error si Google rechazó la nota
  if (j) {
    ofAvisoMostrado = false;
    ofCambios++;
    ofMezclarEnCache(accion, extra);
    return j;
  }
  ofAviso("⏳ Guardada en este teléfono. Se sube sola apenas haya internet.", true);
  return { ok: true, offline: true, pendiente: true };
}

async function llamarNotas(accion, extra) {
  const esLista = OF_LISTAS[accion];
  const esAgregar = OF_AGREGAR[accion];

  if (esAgregar && extra && extra.id) return ofGuardarYSubir(accion, extra, esAgregar);

  if (esLista) {
    await ofListo;
    const c = ofLeerLista(accion);
    if (c && c.j && Array.isArray(c.j[esLista]) && credencialVigente()) {
      if (Date.now() - (ofUltimaRed[accion] || 0) > OF_FRESCO_MS) ofRevalidar(accion, extra, c.j);
      return ofConPendientes(accion, Object.assign({}, c.j, { cache: true }));
    }
  }

  try {
    const j = await llamarNotasRed(accion, extra, esLista ? 20000 : esAgregar ? 30000 : 0);
    ofAvisoMostrado = false; // hubo conexión: la próxima vez que falle se vuelve a avisar
    if (esLista) {
      ofUltimaRed[accion] = Date.now();
      ofEscribirLista(accion, { guardado: Date.now(), j });
    } else {
      ofCambios++;
      if (esAgregar) ofMezclarEnCache(accion, extra);
      else ofAplicarCambioEnCache(accion, extra);
    }
    return j;
  } catch (e) {
    // Solo se usa el modo sin internet si de verdad es un problema de conexión y hay una sesión vigente
    if (!ofSinRed(e) || !credencialVigente()) throw e;

    if (esLista) {
      const c = ofLeerLista(accion);
      if (!c || !c.j) throw new Error("Sin internet, y esta zona todavía no se había abierto con conexión en este dispositivo.");
      ofAviso("📴 Sin internet: se muestra lo último guardado en este dispositivo. Lo nuevo que anotes se subirá solo al volver la conexión.");
      return ofConPendientes(accion, Object.assign({}, c.j, { offline: true }));
    }

    if (esAgregar && extra && extra.id) {
      const cola = ofLeerCola();
      if (!cola.some((x) => x.payload && String(x.payload.id) === String(extra.id))) {
        const zona = extra.categoria === "Ventas" ? "Ventas" : esAgregar[1];
        cola.push({ zona, accion, payload: extra, creado: Date.now() });
        if (!ofGuardarCola(cola)) throw new Error("No cupo en el dispositivo para guardar esto sin internet.");
      }
      ofAviso("📴 Sin internet: guardado en este dispositivo ✓ Se subirá solo al volver la conexión.", true);
      return { ok: true, offline: true };
    }

    throw new Error("Sin internet: esto necesita conexión. Sin internet solo se pueden agregar elementos nuevos (notas, diario, ejercicio, deudas, información, comandos y bazar).");
  }
}

// ----- Botón «☁ Migrar a Drive» -----
// Aparece dentro de la edición de una nota cuyo texto todavía vive en Google Sheets. El Apps Script pasa el texto a un
// archivo .txt de la carpeta notaslargas y lo quita de la celda de la hoja (la fila se queda como índice de la página).
//  cfg.obtener()  -> el registro que se está editando (o null)
//  cfg.accion / cfg.extra -> acción del Apps Script (se manda con el id del registro); o cfg.ejecutar(it) si hace falta otra cosa
//  cfg.estado     -> elemento donde se muestra el resultado; cfg.listo(it) -> se llama al terminar bien
//  cfg.siempre    -> true si el registro no tiene un texto propio que revisar (notarios)
function montarMigrar(selDestino, cfg) {
  const campo = selDestino.closest("label");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "notas-btn notas-btn-sec btn-migrar-drive";
  btn.textContent = "☁ Migrar a Drive";
  btn.title = "Pasa el texto de Google Sheets a un archivo de Google Drive y lo quita de la hoja";
  btn.hidden = true;
  campo.insertAdjacentElement("afterend", btn);
  const aviso = (t, tipo) => {
    if (cfg.estado) setEstado(cfg.estado, t, tipo);
    else if (tipo === "error") window.alert(t);
  };
  btn.addEventListener("click", async () => {
    const it = cfg.obtener();
    if (!it) return;
    const nombre = String(it.nombre || "").trim() || "este registro";
    if (!window.confirm("¿Migrar «" + nombre + "» a Google Drive?\n\nSu texto se guardará en un archivo .txt de la carpeta notaslargas y se quitará de la hoja de Google Sheets.")) return;
    btn.disabled = true;
    btn.textContent = "Migrando…";
    try {
      if (cfg.ejecutar) await cfg.ejecutar(it);
      else await llamarNotas(cfg.accion, Object.assign({ id: it.id }, cfg.extra || {}));
      it.destino = "drive";
      selDestino.value = "drive";
      btn.hidden = true;
      if (cfg.listo) cfg.listo(it);
      aviso("Migrada a Drive ✓", "ok");
    } catch (err) {
      aviso("Error al migrar: " + err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "☁ Migrar a Drive";
    }
  });
  return {
    // Muestra el botón solo si el registro existe, sigue en Sheets y tiene texto
    actualizar(it) {
      const hayTexto = cfg.siempre || (it && String(it.texto || it.descripcion || it.informacion || "").trim() !== "");
      btn.hidden = !(it && it.destino !== "drive" && hayTexto);
    },
  };
}

// ----- Fechas de las notas: se guardan como "dd/mm/aaaa hh:mm" -----
// "dd/mm/aaaa hh:mm" -> "aaaa-mm-ddThh:mm" (formato del campo de fecha y hora); "" si no se entiende
function fechaAInput(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})/.exec(String(s || "").trim());
  if (!m) return "";
  return `${m[3]}-${dos(m[2])}-${dos(m[1])}T${dos(m[4])}:${m[5]}`;
}
// "aaaa-mm-ddThh:mm" -> "dd/mm/aaaa hh:mm"; "" si el campo está vacío
function inputAFecha(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || "");
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : "";
}
function fechaActualInput() {
  const n = new Date();
  return `${n.getFullYear()}-${dos(n.getMonth() + 1)}-${dos(n.getDate())}` +
    `T${dos(n.getHours())}:${dos(n.getMinutes())}`;
}
function marcaTiempo(s) {
  const v = fechaAInput(s);
  return v ? Date.parse(v) : NaN;
}

// Muestra u oculta las opciones para crear una nota (el botón "Nueva nota" hace lo contrario)
function mostrarFormNota(mostrar) {
  salirModoEdicion();
  notasForm.hidden = !mostrar;
  notasNuevaBtn.hidden = mostrar;
  notasCampoTipo.hidden = false;
  notasTipo.value = "nota";
  aplicarTipoNotas();
  if (mostrar) {
    notasFecha.value = fechaActualInput();
    setEstado(notasEstado, "");
    notasNombre.focus();
    notasSnap = notasValores();
  }
}

// Vacía el formulario (deja los valores de una nota nueva)
function limpiarFormNota() {
  notasTexto.value = "";
  notasNombre.value = "";
  notasIdent.value = "";
  notasEtiqueta.selectedIndex = 0;
  notasFavorita.checked = false;
  notasDestino.value = "drive";
  notasTipo.value = "nota";
  aplicarTipoNotas();
  elegirColor("Blanco");
  notasFecha.value = fechaActualInput();
}

// Vuelve el formulario a su lugar normal (arriba de la lista) y a modo "Nueva nota"
function salirModoEdicion() {
  if (!notaEditando) return;
  notaEditando = null;
  notasForm.classList.remove("modo-editar");
  notasContenido.insertBefore(notasForm, notasLista);
  notasFormTitulo.textContent = "Nueva nota";
  notasGuardar.textContent = "Guardar nota";
  notasCampoTipo.hidden = false;
}

// Abre la edición de una nota: el mismo formulario, con sus datos, como ventana encima del panel
function abrirEdicionNota(n) {
  if (notaFormSucio() && !window.confirm("Tienes una nota sin guardar. ¿Descartarla para editar esta?")) return;

  salirModoEdicion();
  notaEditando = n;
  notasNombre.value = n.nombre === "Sin nombre" ? "" : n.nombre || "";
  notasEtiqueta.value = ETIQUETAS_NOTA.includes(n.etiqueta) ? n.etiqueta : "General";
  notasFavorita.checked = !!n.favorito;
  const c = String(n.color || "").trim();
  const colorValido = /^#[0-9a-fA-F]{6}$/.test(c) || COLORES_NOTA.some((x) => x.nombre === c);
  elegirColor(colorValido ? (c.startsWith("#") ? c.toLowerCase() : c) : "Blanco");
  notasFecha.value = fechaAInput(n.fecha) || fechaActualInput();
  notasIdent.value = n.identificador || "";
  notasDestino.value = n.destino === "drive" ? "drive" : "sheets";
  notasTexto.value = n.texto || "";
  notasFormTitulo.textContent = "Editar nota";
  notasTipo.value = "nota";
  notasCampoTipo.hidden = true; // al editar una nota no se cambia el tipo
  aplicarTipoNotas();
  notasGuardar.textContent = "Guardar cambios";
  setEstado(notasEstado, "");

  notasForm.hidden = false;
  notasForm.classList.add("modo-editar");
  notasCaja.appendChild(notasForm); // al final de la caja: queda por encima de la lista y del submenú
  notasForm.scrollTop = 0;
  notasSnap = notasValores();
  notasNombre.focus();
}

// Cierra la edición sin guardar
function cancelarEdicionNota() {
  limpiarFormNota();
  mostrarFormNota(false);
}

// ----- Cambios sin guardar: se pregunta antes de abandonar la edición de una nota -----
const MENSAJE_ABANDONAR = "Tienes cambios sin guardar. ¿Seguro que quieres abandonar la edición actual?";
let notasSnap = ""; // valores del formulario de Notas al abrirlo (para saber si se cambió algo)

function notasValores() {
  return JSON.stringify([
    notasNombre.value, notasEtiqueta.value, colorElegido, notasFecha.value, notasIdent.value, notasTexto.value, notasDestino.value, notasTipo.value, notasFavorita.checked,
  ]);
}
// El formulario de Notas está abierto y se cambió algo desde que se abrió
function notaFormSucio() {
  return !notasForm.hidden && notasValores() !== notasSnap;
}
function confirmarAbandonoNota() {
  return !notaFormSucio() || window.confirm(MENSAJE_ABANDONAR);
}
function hayEdicionSinGuardar() {
  return notaFormSucio() || zonas.some((z) => z.sucio()) || formulariosEscritos().length > 0;
}
// Pregunta si hay algo sin guardar; si se acepta, el borrador se descarta
function confirmarAbandonoEdicion() {
  if (!hayEdicionSinGuardar()) return true;
  if (!window.confirm(MENSAJE_ABANDONAR)) return false;
  if (notaFormSucio()) {
    limpiarFormNota();
    mostrarFormNota(false);
  }
  zonas.forEach((z) => {
    if (z.sucio()) z.cancelar();
  });
  descartarFormulariosEscritos();
  return true;
}
// Cerrar o recargar la página con una nota a medias también avisa
window.addEventListener("beforeunload", (e) => {
  if (hayEdicionSinGuardar()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

// ---------- Aviso general: texto escrito sin guardar (en todas las zonas) ----------
// Cualquier formulario o ventana donde se haya escrito algo (Día de Hoy, Bazar, Deudas, Diario, Empresas…) avisa antes de
// perderse: al tocar fuera de la ventana, al cerrar con la «×», al presionar Esc, al cambiar de página o con «regresar».
// Además, seleccionar texto con el mouse y soltar fuera de la ventana ya no la cierra.
const formsEscritos = new Set(); // formularios / ventanas donde el usuario ya escribió
const CONT_ESCRITURA = ".notas-nueva, .td-dialogo-caja, .em-hoja-dialogo-caja, .nt-caja";
document.addEventListener("input", (e) => {
  const c = e.target && e.target.closest ? e.target.closest(CONT_ESCRITURA) : null;
  if (c) formsEscritos.add(c);
}, true);
// Cuando un formulario (o lo que lo contiene) se oculta o se quita, empieza de cero la próxima vez que se abra
new MutationObserver(() => {
  formsEscritos.forEach((c) => {
    if (!c.isConnected || c.closest("[hidden]")) formsEscritos.delete(c);
  });
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
function contenedorConTexto(c) {
  return Array.from(c.querySelectorAll("input, textarea")).some((el) => {
    const t = (el.type || "").toLowerCase();
    if (["hidden", "file", "checkbox", "radio", "button", "submit"].indexOf(t) !== -1) return false;
    return el.value.trim() !== "";
  });
}
// Formularios o ventanas visibles con texto escrito (solo los de «raiz» si se indica)
function formulariosEscritos(raiz) {
  return Array.from(formsEscritos).filter(
    (c) => c.isConnected && (!raiz || raiz.contains(c)) && !c.closest("[hidden]") && contenedorConTexto(c)
  );
}
// Si se acepta abandonar, los formularios de página se vacían y se cierran
function descartarFormulariosEscritos() {
  formulariosEscritos().forEach((c) => {
    if (!c.classList.contains("notas-nueva")) return;
    c.querySelectorAll("input, textarea").forEach((el) => {
      const t = (el.type || "").toLowerCase();
      if (["hidden", "file", "checkbox", "radio", "button", "submit"].indexOf(t) === -1) el.value = "";
    });
    formsEscritos.delete(c);
    c.hidden = true;
  });
}
let bajoEn = null; // dónde se presionó el mouse (para distinguir «tocar fuera» de «seleccionar texto y soltar fuera»)
document.addEventListener("pointerdown", (e) => { bajoEn = e.target; }, true);
const FONDO_CLIC = ".td-dialogo, .panel-notas, .nt-modal";   // se cierran con un clic en el fondo
const FONDO_BAJAR = ".em-hoja-dialogo";                       // se cierran al presionar en el fondo
function guardiaFondo(e) {
  const t = e.target;
  if (!t || !t.matches) return;
  const porClic = e.type === "click" && t.matches(FONDO_CLIC);
  const porBajar = e.type === "pointerdown" && t.matches(FONDO_BAJAR);
  if (!porClic && !porBajar) return;
  if (porClic && bajoEn !== t) { e.stopPropagation(); return; } // el clic empezó dentro de la ventana: no es «tocar fuera»
  if (t.matches(".nt-modal-nota")) return; // el editor de notarios ya pregunta por su cuenta
  const hay = t.matches(".panel-notas") ? hayEdicionSinGuardar() : formulariosEscritos(t).length > 0;
  if (hay && !window.confirm(MENSAJE_ABANDONAR)) {
    e.stopPropagation();
    e.preventDefault();
  }
}
document.addEventListener("click", guardiaFondo, true);
document.addEventListener("pointerdown", guardiaFondo, true);
// El editor de notarios ya pregunta por su cuenta, pero seleccionar texto y soltar fuera tampoco debe cerrarlo
document.addEventListener("click", (e) => {
  if (e.target && e.target.matches && e.target.matches(".nt-modal-nota") && bajoEn !== e.target) e.stopPropagation();
}, true);
// Botón «×» de cada página: avisa si hay algo escrito sin guardar
document.addEventListener("click", (e) => {
  const b = e.target && e.target.closest ? e.target.closest(".notas-cabecera .notas-btn-icono[id$='-cerrar']") : null;
  if (!b || !b.closest(".panel-notas")) return;
  if (hayEdicionSinGuardar() && !window.confirm(MENSAJE_ABANDONAR)) {
    e.stopPropagation();
    e.preventDefault();
  }
}, true);
// Esc dentro de una ventana con texto escrito: pregunta primero
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const abiertas = Array.from(document.querySelectorAll(".td-dialogo, .em-hoja-dialogo, .nt-modal:not(.nt-modal-nota)")).filter((m) => !m.hidden);
  const m = abiertas[abiertas.length - 1];
  if (!m || !formulariosEscritos(m).length) return;
  if (!window.confirm(MENSAJE_ABANDONAR)) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
}, true);

// Fecha de una tarjeta: texto + lápiz para cambiarla
function dibujarFechaNota(cont, n) {
  cont.innerHTML = "";
  const txt = document.createElement("span");
  txt.textContent = n.fecha;
  const editar = document.createElement("button");
  editar.type = "button";
  editar.className = "tarjeta-editar-fecha";
  editar.title = "Cambiar fecha y hora";
  editar.setAttribute("aria-label", "Cambiar fecha y hora de la nota");
  editar.textContent = "✎";
  editar.addEventListener("click", () => editarFechaNota(cont, n));
  cont.append(txt, editar);
}

function editarFechaNota(cont, n) {
  cont.innerHTML = "";
  const inp = document.createElement("input");
  inp.type = "datetime-local";
  inp.className = "tarjeta-fecha-input";
  inp.value = fechaAInput(n.fecha) || fechaActualInput();
  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "tarjeta-fecha-ok";
  ok.textContent = "Guardar";
  const no = document.createElement("button");
  no.type = "button";
  no.className = "tarjeta-fecha-no";
  no.textContent = "Cancelar";
  ok.addEventListener("click", () => guardarFechaNota(n, inp.value, ok));
  no.addEventListener("click", () => dibujarFechaNota(cont, n));
  cont.append(inp, ok, no);
  inp.focus();
}

async function guardarFechaNota(n, valor, boton) {
  const fecha = inputAFecha(valor);
  if (!fecha) {
    setEstado(notasEstadoLista, "Elige una fecha y hora", "error");
    return;
  }
  boton.disabled = true;
  setEstado(notasEstadoLista, "Guardando fecha…");
  try {
    await llamarNotas("nota_fecha", { id: n.id, fecha });
    n.fecha = fecha;
    dibujarNotas();
    setEstado(notasEstadoLista, "Fecha actualizada ✓", "ok");
  } catch (e) {
    boton.disabled = false;
    setEstado(notasEstadoLista, "Error: " + e.message, "error");
  }
}

// Clave de orden del identificador: 0 = número, 1 = palabra, 2 = sin identificador
function claveIdent(s) {
  const v = String(s || "").trim();
  if (!v) return { tipo: 2 };
  if (/^-?\d+([.,]\d+)?$/.test(v)) return { tipo: 0, num: parseFloat(v.replace(",", ".")) };
  return { tipo: 1, txt: v };
}

// Orden de las notas: primero las que tienen identificador numérico (1, 2, 3…), luego las de
// palabra (A a Z) y al final las que no tienen. Con el mismo identificador (o sin él),
// la más reciente según su fecha va primero (si la fecha es igual, la última guardada).
function notasOrdenadas() {
  const orden = notas.map((n, i) => ({ n, i, t: marcaTiempo(n.fecha), k: claveIdent(n.identificador) }));
  orden.sort((x, y) => {
    if (x.k.tipo !== y.k.tipo) return x.k.tipo - y.k.tipo;
    if (x.k.tipo === 0 && x.k.num !== y.k.num) return x.k.num - y.k.num;
    if (x.k.tipo === 1) {
      const c = x.k.txt.localeCompare(y.k.txt, "es", { sensitivity: "base", numeric: true });
      if (c) return c;
    }
    const tx = isNaN(x.t) ? -Infinity : x.t;
    const ty = isNaN(y.t) ? -Infinity : y.t;
    return tx === ty ? y.i - x.i : ty - tx;
  });
  return orden.map((o) => o.n);
}

// Agrupa por etiqueta: primero las etiquetas conocidas (en su orden) y luego cualquier otra.
// Las etiquetas sin notas no se muestran.
function notasPorEtiqueta(lista) {
  const mapa = new Map();
  ETIQUETAS_NOTA.forEach((e) => mapa.set(e, []));
  lista.forEach((n) => {
    const e = n.etiqueta || "General";
    if (!mapa.has(e)) mapa.set(e, []);
    mapa.get(e).push(n);
  });
  return [...mapa].filter(([, l]) => l.length);
}

function crearTarjetaNota(n) {
  const hex = hexDeColor(n.color);
  const tarjeta = document.createElement("div");
  tarjeta.className = "tarjeta-nota";
  tarjeta.style.setProperty("--fondo", hex);
  aplicarContraste(tarjeta, hex);
  const nombre = document.createElement("div");
  nombre.className = "tarjeta-nombre";
  nombre.textContent = n.nombre || "Sin nombre";
  const etiqueta = document.createElement("span");
  etiqueta.className = "tarjeta-etiqueta";
  etiqueta.textContent = nombreEtiqueta(n.etiqueta || "General");
  const meta = document.createElement("div");
  meta.className = "tarjeta-meta";
  meta.appendChild(etiqueta);
  if (n.identificador) {
    const ident = document.createElement("span");
    ident.className = "tarjeta-ident";
    ident.title = "Identificador";
    ident.textContent = "#" + n.identificador;
    meta.appendChild(ident);
  }
  const fecha = document.createElement("div");
  fecha.className = "tarjeta-fecha";
  dibujarFechaNota(fecha, n);
  const texto = document.createElement("p");
  texto.className = "tarjeta-texto";
  texto.textContent = n.texto;
  const borrar = document.createElement("button");
  borrar.type = "button";
  borrar.className = "tarjeta-borrar";
  borrar.setAttribute("aria-label", "Eliminar nota");
  borrar.textContent = "×";
  borrar.addEventListener("click", (e) => {
    e.stopPropagation();
    borrarNota(n.id);
  });
  tarjeta.append(nombre, meta, fecha, texto, borrar, crearBotonFavorito(n));

  // Tocar la tarjeta en cualquier zona abre su edición (los botones ✎ y × siguen con su función)
  tarjeta.tabIndex = 0;
  tarjeta.setAttribute("role", "button");
  tarjeta.setAttribute("aria-label", "Abrir la nota " + (n.nombre || "Sin nombre"));
  tarjeta.addEventListener("click", (e) => {
    if (e.target.closest("button, input")) return;
    if (String(window.getSelection()).length) return; // si estaba seleccionando texto, no se abre
    abrirVisorDeNota(n, () => abrirEdicionNota(n));
  });
  tarjeta.addEventListener("keydown", (e) => {
    if (e.target === tarjeta && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      abrirVisorDeNota(n, () => abrirEdicionNota(n));
    }
  });
  return tarjeta;
}

function dibujarNotas() {
  notasLista.innerHTML = "";
  if (!notas.length) {
    cerrarSubmenu();
    dibujarZonasEtiqueta(); // Actividades y Trabajo usan las mismas notas
    return;
  }
  notasPorEtiqueta(notasOrdenadas()).forEach(([etiqueta, lista]) => {
    const seccion = document.createElement("section");
    seccion.className = "notas-grupo";

    const titulo = document.createElement("h3");
    titulo.className = "notas-grupo-titulo";
    const nombreEt = document.createElement("span");
    nombreEt.textContent = nombreEtiqueta(etiqueta);
    const cuenta = document.createElement("span");
    cuenta.className = "notas-grupo-cuenta";
    cuenta.textContent = String(lista.length);
    titulo.append(nombreEt, cuenta);

    // Fila: las primeras 4 notas una al lado de la otra y, si hay más, el botón a la derecha
    const fila = document.createElement("div");
    fila.className = "notas-grupo-fila";
    const tarjetas = document.createElement("div");
    tarjetas.className = "notas-grupo-cards";
    lista.slice(0, MAX_FILA_NOTAS).forEach((n) => tarjetas.appendChild(crearTarjetaNota(n)));
    fila.appendChild(tarjetas);
    if (lista.length > MAX_FILA_NOTAS) {
      const mas = document.createElement("button");
      mas.type = "button";
      mas.className = "notas-grupo-mas";
      mas.setAttribute("aria-label", "Ver las " + lista.length + " notas de " + etiqueta);
      mas.innerHTML =
        '<span>Ver todas</span><span class="notas-grupo-num"></span>' +
        '<span class="flecha-mas" aria-hidden="true">›</span>';
      mas.querySelector(".notas-grupo-num").textContent = "(" + lista.length + ")";
      mas.addEventListener("click", () => abrirSubmenu(etiqueta));
      fila.appendChild(mas);
    }

    seccion.append(titulo, fila);
    notasLista.appendChild(seccion);
  });
  dibujarSubmenu(); // si hay un submenú abierto, se actualiza también
  dibujarZonasEtiqueta(); // Actividades y Trabajo usan las mismas notas
}

// Submenú: todas las notas de una etiqueta
function abrirSubmenu(etiqueta) {
  etiquetaAbierta = etiqueta;
  notasSubmenu.hidden = false;
  dibujarSubmenu();
  notasSubVolver.focus();
}
function cerrarSubmenu() {
  etiquetaAbierta = null;
  notasSubmenu.hidden = true;
  notasSubLista.innerHTML = "";
}
function dibujarSubmenu() {
  if (etiquetaAbierta === null) return;
  const lista = notasOrdenadas().filter((n) => (n.etiqueta || "General") === etiquetaAbierta);
  if (!lista.length) {
    cerrarSubmenu();
    return;
  }
  notasSubTitulo.textContent = nombreEtiqueta(etiquetaAbierta) + " (" + lista.length + ")";
  notasSubLista.innerHTML = "";
  lista.forEach((n) => notasSubLista.appendChild(crearTarjetaNota(n)));
}

async function cargarNotas() {
  setEstado(notasEstadoLista, "Cargando…");
  try {
    const j = await llamarNotas("nota_listar");
    notas = normalizarNotas(j.notas);
    notasCargadas = true;
    dibujarNotas();
    setEstado(notasEstadoLista, "");
    if (etiquetaPendiente) irAEtiquetaNotas(etiquetaPendiente);
  } catch (e) {
    etiquetaPendiente = null;
    setEstado(notasEstadoLista, "Error: " + e.message, "error");
  }
}

async function agregarNota() {
  // Tipo «Notario»: se crea un notario (nombre + descripción) en vez de una nota
  if (notasTipo.value === "notario") {
    const nuevo = await ntCrearDesdeFormulario("notas", notasNombre.value, notasTexto.value, notasDestino.value, notasGuardar, notasEstado);
    if (nuevo) {
      limpiarFormNota();
      mostrarFormNota(false);
      setEstado(notasEstadoLista, "Notario creado ✓", "ok");
      ntAbrir(nuevo); // se abre para agregarle notas de una vez
    }
    return;
  }
  const texto = notasTexto.value.trim();
  if (!texto) {
    setEstado(notasEstado, "Escribe algo primero", "error");
    return;
  }
  const nota = {
    id: String(Date.now()),
    nombre: notasNombre.value.trim() || "Sin nombre",
    // La fecha se puede cambiar en el formulario; si queda vacía se usa la actual
    fecha: inputAFecha(notasFecha.value) || selloFechaHora(),
    etiqueta: notasEtiqueta.value,
    texto,
    color: colorElegido,
    identificador: notasIdent.value.trim(),
    destino: notasDestino.value,
    favorito: notasFavorita.checked,
  };
  notasGuardar.disabled = true;
  setEstado(notasEstado, "Guardando…");
  try {
    await llamarNotas("nota_agregar", nota);
    notas.push(nota);
    limpiarFormNota();
    dibujarNotas();
    setEstado(notasEstado, "");
    mostrarFormNota(false);
    setEstado(notasEstadoLista, "Guardada ✓", "ok");
  } catch (e) {
    setEstado(notasEstado, "Error: " + e.message, "error");
  } finally {
    notasGuardar.disabled = false;
  }
}

async function editarNota() {
  const n = notaEditando;
  if (!n) return;
  const texto = notasTexto.value.trim();
  if (!texto) {
    setEstado(notasEstado, "Escribe algo primero", "error");
    return;
  }
  const cambios = {
    nombre: notasNombre.value.trim() || "Sin nombre",
    fecha: inputAFecha(notasFecha.value) || n.fecha || selloFechaHora(),
    etiqueta: notasEtiqueta.value,
    texto,
    color: colorElegido,
    identificador: notasIdent.value.trim(),
    destino: notasDestino.value,
    favorito: notasFavorita.checked,
  };
  notasGuardar.disabled = true;
  setEstado(notasEstado, "Guardando…");
  try {
    await llamarNotas("nota_editar", Object.assign({ id: n.id }, cambios));
    Object.assign(n, cambios);
    limpiarFormNota();
    mostrarFormNota(false);
    dibujarNotas();
    setEstado(notasEstadoLista, "Cambios guardados ✓", "ok");
  } catch (e) {
    setEstado(notasEstado, "Error: " + e.message, "error");
  } finally {
    notasGuardar.disabled = false;
  }
}

async function borrarNota(id) {
  if (!window.confirm("¿Eliminar esta nota?")) return;
  setEstado(notasEstadoLista, "Eliminando…");
  try {
    await llamarNotas("nota_borrar", { id });
    notas = notas.filter((n) => n.id !== id);
    dibujarNotas();
    setEstado(notasEstadoLista, "Eliminada", "ok");
  } catch (e) {
    setEstado(notasEstadoLista, "Error: " + e.message, "error");
  }
}

// Muestra el aviso de inicio de sesión o el contenido, según la sesión
function actualizarPanelNotas() {
  actualizarPanelProyectos(); // la sesión también afecta a los paneles de Proyectos y Galería
  actualizarPanelGaleria();
  actualizarPanelEjercicio(); // y al de Ejercicio
  actualizarPanelDiario(); // y al de Diario
  actualizarPanelDeudas(); // y al de Deudas
  actualizarPanelInformacion(); // y al de Información Primordial
  actualizarPanelComandos(); // y al de Comandos
  actualizarPanelBazar(); // y al de Bazar
  actualizarPanelEmpresas(); // y al de Empresas/Proyectos
  actualizarPanelHoy(); // y al de Día de Hoy
  actualizarPanelTareas(); // y al de Tareas Obligatorias Diarias
  actualizarZonasEtiqueta(); // y a las zonas de Actividades y Trabajo
  if (typeof actualizarNotarios === "function") actualizarNotarios(); // y a los Notarios de todas las zonas
  actualizarCalendarioSesion(); // y a los datos del calendario
  if (panelNotas.hidden) return;
  const dentro = sesionVigente();
  notasSinSesion.hidden = dentro;
  notasContenido.hidden = !dentro;
  if (dentro) {
    if (!notasCargadas) cargarNotas();
  } else {
    notasCargadas = false;
    notas = [];
  }
}

// Se llama al entrar a la página de Notas (desde mostrarSeccion)
function entrarNotas() {
  panelNotas.hidden = false;
  mostrarFormNota(false); // al abrir, primero se ve la lista de notas
  cerrarSubmenu();
  actualizarPanelNotas();
}

// Desde la barra lateral o el acceso directo: cierra la barra y cambia a la página de Notas
function abrirNotas() {
  etiquetaPendiente = null;
  cerrarLateral();
  mostrarSeccion("seccion-notas");
}

// Notas ya es una página: aquí solo se sale de la edición o del submenú (se cambia de página con el menú)
function cerrarNotas() {
  if (notaEditando) cancelarEdicionNota();
  cerrarSubmenu();
}

if (btnNotas) btnNotas.addEventListener("click", abrirNotas); // el botón ya no está en la barra lateral
// El botón «Notas» del menú principal (data-seccion="seccion-notas") cambia de página como los demás botones
// El botón «Ejercicio» del menú principal (btn-menu-ejercicio) abre su propio calendario (más abajo)
document.getElementById("notas-cerrar").addEventListener("click", cerrarNotas);
document.getElementById("notas-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarNotas();
  else actualizarPanelNotas();
});
document.getElementById("notas-ir-login").addEventListener("click", () => {
  cerrarNotas();
  abrirLateral();
});
notasGuardar.addEventListener("click", () => (notaEditando ? editarNota() : agregarNota()));
notasNuevaBtn.addEventListener("click", () => mostrarFormNota(true));
// Al cambiar de Nota a Notario (y al revés) se ajusta el formulario y el lugar sugerido para guardar
notasTipo.addEventListener("change", () => {
  notasDestino.value = "drive";
  aplicarTipoNotas();
});
notasCancelar.addEventListener("click", () => {
  if (!confirmarAbandonoNota()) return;
  if (notaEditando) cancelarEdicionNota();
  else {
    limpiarFormNota(); // si había algo escrito y se aceptó abandonarlo, se descarta
    mostrarFormNota(false);
  }
});
notasSubVolver.addEventListener("click", cerrarSubmenu);
// Tocar el fondo oscuro (fuera de la caja) cierra el panel; Esc también
panelNotas.addEventListener("click", (e) => {
  if (e.target === panelNotas) cerrarNotas();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !panelNotas.hidden) {
    // Esc cierra primero la edición, luego el submenú y, si no hay, el panel de notas
    if (notaEditando) {
      if (confirmarAbandonoNota()) cancelarEdicionNota();
    } else if (etiquetaAbierta !== null) cerrarSubmenu();
    else cerrarNotas();
  }
});

