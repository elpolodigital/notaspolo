// ---------- Control de versión ----------
// index.html, styles.css y app.js deben ser de la MISMA versión. Si no lo son,
// se muestra un aviso arriba de la página diciendo cuál archivo hay que volver a subir.
const VERSION = "36c7f1fd";

// «Pantallas múltiples»: las pantallas extra son esta misma página cargada en un marco (?pantalla=N) dentro de la principal.
// Las extra NO hacen las tareas de fondo (alarmas, avisos, service worker) para que no se dupliquen; las hace solo la principal.
const ES_PANTALLA_EXTRA = (() => {
  try { return window.self !== window.top && new URLSearchParams(location.search).has("pantalla"); } catch (e) { return false; }
})();

(function revisarArchivos() {
  const IDS_NECESARIOS = [
    "calendario", "cal-mes", "cal-anio", "cal-anterior", "cal-siguiente",
    "cal-hoy", "cal-actualizar", "cal-cuadricula", "cal-estado",
    "dia-popover", "pop-titulo", "pop-cerrar", "pop-secciones", "cal-desc-dia", "cal-chips", "cal-form",
    "btn-menu-lateral", "barra-lateral", "google-boton", "panel-notas",
    "notas-nueva-btn", "notas-fecha", "notas-cancelar", "notas-estado-lista",
    "notas-submenu", "notas-sub-lista", "notas-mas-colores", "notas-color-personal",
    "notas-identificador", "notas-destino", "notas-form-titulo", "panel-proyectos", "proy-form",
    "btn-juegos", "btn-pantallas", "panel-pantallas", "pt-marcos", "btn-galeria", "panel-galeria", "gal-form",
    "zona-actividades", "zona-trabajo", "btn-menu-notas", "seccion-notas", "btn-menu-ejercicio",
    "panel-ejercicio", "ej-cuadricula", "ej-dia", "ej-form",
    "btn-menu-diario", "panel-diario", "di-cuadricula", "di-dia", "di-form",
    "di-cuentas-abrir", "di-fav", "di-clase", "di-notario-zona", "di-notario-grid", "di-fecha-creada", "di-fecha-modif", "di-cuentas", "di-cu-chips", "di-cu-form", "di-cu-proyectos", "di-cu-nueva", "di-cu-prev", "di-cu-sig",
    "seccion-ejercicio", "seccion-diario", "di-ejercicios", "di-ej-detalle", "zona-pedidos-yeso", "bazar-division-yeso",
    "pop-color", "pop-colores", "pop-mas-colores", "pop-paleta", "pop-color-personal",
    "btn-menu-deudas", "seccion-deudas", "panel-deudas", "de-chips", "de-form",
    "btn-menu-informacion", "seccion-informacion", "panel-informacion", "ip-chips", "ip-form", "ip-fecha",
    "btn-menu-comandos", "seccion-comandos", "panel-comandos", "cm-chips", "cm-form", "cm-fecha",
    "btn-menu-bazar", "seccion-bazar", "panel-bazar", "bz-chips", "bz-form", "bz-informacion",
    "cuenta-nota", "cuenta-dispositivos", "disp-panel", "disp-estado", "disp-lista", "disp-todas",
    "bz-pestanas", "bz-pag-bazar", "bz-pag-yeso", "bz-pag-ventas", "bz-categoria", "bz-zona-yeso", "bz-chips-yeso", "bz-zona-ventas", "bz-chips-ventas", "bazar-division-ventas",
    "btn-menu-hoy", "seccion-hoy", "panel-hoy", "hy-grupos", "hy-detalle", "hy-detalle-fin", "hy-detalle-estado",
    "btn-menu-empresas", "seccion-empresas", "panel-empresas", "em-chips", "em-mover", "em-mover-ayuda", "em-form", "em-fecha", "em-url-img", "em-usar-url", "em-detalle", "em-det-ajustes", "em-hoja", "em-hoja-abrir", "em-hoja-abrir-2", "em-hoja-nota-esp", "em-nesp", "em-canal", "em-notas-proy-abrir", "em-npag", "em-npag-chips", "em-npag-form", "em-npag-etiqueta", "em-npag-finalizar", "actividades-actualizar", "trabajo-actualizar",
    "btn-menu-notas-imp", "btn-menu-tareas-pend", "btn-volver-menu", "seccion-notas-imp", "seccion-tareas-pend", "zona-notas-imp", "zona-notas-fav", "zona-tareas-pend", "notas-imp-actualizar", "notas-favorita", "tareas-pend-actualizar", "ej-tarea", "de-tarea", "ip-tarea", "cm-tarea", "bz-tarea",
    "ej-destino", "di-destino", "de-destino", "ip-destino", "cm-destino", "bz-destino",
    "di-cu-proy-toggle", "di-cu-proy-resumen", "di-cu-links", "di-cu-ver-claude", "di-cu-ver-personales", "di-cu-personales", "di-cu-personales-vista", "di-cu-claude", "di-cu-cl-volver", "di-cu-cl-cuenta",
    "di-cu-cl-hora", "di-cu-cl-cuando", "di-cu-cl-guardar", "di-cu-cl-quitar", "di-cu-cl-estado", "di-cu-cl-info", "di-cu-cl-registro",
  ];
  const problemas = [];

  const faltan = IDS_NECESARIOS.filter((id) => !document.getElementById(id));
  const meta = document.querySelector('meta[name="app-version"]');
  if (faltan.length || !meta || meta.content !== VERSION) problemas.push("index.html");

  const cssVersion = getComputedStyle(document.documentElement)
    .getPropertyValue("--app-version")
    .replace(/["'\s]/g, "");
  if (cssVersion !== VERSION) problemas.push("styles.css");

  if (!problemas.length) return;

  const aviso = document.createElement("div");
  aviso.style.cssText =
    "background:#fff3bf;color:#5c3d00;border-bottom:3px solid #f08c00;" +
    "padding:12px 16px;font:15px/1.4 system-ui,sans-serif;text-align:center;";
  aviso.textContent =
    "⚠️ Archivos desactualizados: " + problemas.join(" y ") +
    ". Sube de nuevo TODOS los archivos de la última versión (index.html, styles.css, " +
    "la carpeta app/ y config.js) y recarga la página con Ctrl+F5 (en Mac: Cmd+Shift+R).";
  document.body.prepend(aviso);

  // Si falta algo del HTML, el resto del código no puede funcionar: se detiene aquí.
  if (faltan.length) throw new Error("index.html desactualizado. Faltan: " + faltan.join(", "));
})();

// ---------- Menú principal ----------
const botonesMenu = document.querySelectorAll(".btn-menu");
const secciones = document.querySelectorAll(".seccion");
const mensajeInicio = document.getElementById("inicio");

// Al abrir una zona se ocultan los botones del menú principal y solo se ve esa zona; el botón «‹ Menú principal» los devuelve.
// (opciones.conservarMenu: se usa al abrir la página, para que el menú siga visible junto al calendario)
const btnVolverMenu = document.getElementById("btn-volver-menu");
function mostrarSeccion(id, opciones) {
  // Pedidos de Yeso ya no es una sección aparte: vive dentro de la página de Bazar
  const abreYeso = id === "pedidos-yeso";
  if (abreYeso) id = "seccion-bazar";
  // Si hay una nota a medias (en Notas o en una zona), se pregunta antes de salir
  if (!confirmarAbandonoEdicion()) return;
  navSec = id || "";
  navMenu = !!(opciones && opciones.conservarMenu);
  mensajeInicio.hidden = true;
  const soloZona = !!id && !(opciones && opciones.conservarMenu);
  document.body.classList.toggle("en-seccion", soloZona);
  if (btnVolverMenu) btnVolverMenu.hidden = !soloZona;
  secciones.forEach((s) => (s.hidden = s.id !== id));
  botonesMenu.forEach((b) =>
    b.classList.toggle("activo", b.dataset.seccion === id)
  );
  if (id === "calendario") irAHoy(); // siempre abre en la fecha actual
  else cerrarPopover();
  // La página de Notas se prepara al entrar (lista primero, sin formularios abiertos)
  panelNotas.hidden = id !== "seccion-notas";
  if (id === "seccion-notas") entrarNotas();
  // Ejercicio y Diario también son páginas: se preparan al entrar y se limpian al salir
  if (id === "seccion-ejercicio") entrarEjercicio();
  else cerrarEjercicio();
  if (id === "seccion-diario") entrarDiario();
  else cerrarDiario();
  // Deudas también es una página
  if (id === "seccion-deudas") entrarDeudas();
  else cerrarDeudas();
  // Información Primordial también es una página
  if (id === "seccion-informacion") entrarInformacion();
  else cerrarInformacion();
  // Comandos también es una página
  if (id === "seccion-comandos") entrarComandos();
  else cerrarComandos();
  // Bazar también es una página
  if (id === "seccion-bazar") entrarBazar(abreYeso ? "Pedidos de Yeso" : "Bazar");
  else cerrarBazar();
  // Empresas/Proyectos también es una página
  if (id === "seccion-empresas") entrarEmpresas();
  else cerrarEmpresas();
  // Día de Hoy también es una página
  if (id === "seccion-hoy") entrarHoy();
  else cerrarHoy();
  // Tareas Obligatorias Diarias también es una página
  if (id === "seccion-tareas") entrarTareas();
  // Actividades y Trabajo también muestran las notas de los proyectos que tengan su etiqueta
  if (id === "actividades" || id === "trabajo" || id === "seccion-tareas-pend" || id === "seccion-notas-imp") {
    // Las zonas de esa página (Notas tiene dos: «Mis notas» y «Favoritas») revisan la sesión y se dibujan
    zonas.filter((z) => (z.cfg.en || z.cfg.seccion) === id).forEach((z) => z.actualizar());
    dibujarZonasEtiqueta();
    asegurarEmpresasEnZonas();
  }
  // Los Notarios se leen la primera vez que se ve una zona que los tiene
  if (typeof actualizarNotarios === "function") actualizarNotarios();
  if (!soloZona) actualizarTareasInicio(); // en el menú principal se ven las tareas por terminar
  navRegistrar(); // cada página nueva queda en el historial (botón «regresar» del navegador / del celular)
}

// ---------- Historial: botón «regresar» del navegador y del celular ----------
// Cada página (sección del menú) y cada nivel de Empresas/Proyectos (Proyectos > Personales > Familiares…) se guarda
// como una entrada del historial. Así «regresar» sube un nivel dentro de la app en vez de salirse de ella;
// solo desde el menú de inicio sale a la página anterior del navegador.
var cuRetorno = null;     // si se llegó a un proyecto desde Cuentas: { id de la cuenta, página de la lista } para volver ahí
var navSec = "";          // sección abierta ("" = menú principal)
var navMenu = false;      // true cuando el menú sigue visible junto al calendario (pantalla de inicio)
var navN = 0;             // posición de la entrada actual dentro del historial de la app
var navIniciado = false;
var navClaveActual = "";
var navAplicando = false; // true mientras se restaura una entrada (para no volver a registrarla)

function navEstadoActual() {
  const s = { polo: 1, n: navN, sec: navSec, menu: navMenu };
  if (navSec === "seccion-empresas") s.em = emNavEstado();
  if (navSec === "seccion-bazar") s.bz = bzTab;
  return s;
}
function navClave(s) {
  const e = s.em ? [s.em.zona, s.em.grupo, s.em.sub].join(",") : "";
  return [s.sec, s.menu ? 1 : 0, e, s.bz || ""].join("|");
}
function navRegistrar() {
  if (navAplicando) return;
  try {
    const s = navEstadoActual();
    const k = navClave(s);
    if (!navIniciado) { // primera pantalla: se marca la entrada actual, no se agrega otra
      navIniciado = true;
      navClaveActual = k;
      navN = 0;
      s.n = 0;
      history.replaceState(s, "");
      return;
    }
    if (k === navClaveActual) return; // no cambió nada
    navClaveActual = k;
    navN++;
    s.n = navN;
    history.pushState(s, "");
  } catch (e) {}
}
// Botones «‹ Volver» de la propia página: hacen lo mismo que «regresar»; si no hay historial, usan la acción de respaldo
function navAtras(respaldo) {
  if (navN > 0) history.back();
  else if (respaldo) respaldo();
}
window.addEventListener("popstate", (ev) => {
  let s = ev.state;
  if (!s || !s.polo) return; // entrada que no es de la app
  // Entradas antiguas del historial que mostraban el calendario debajo del menú: ahora son solo el menú
  if (s.sec === "calendario" && s.menu) s = Object.assign({}, s, { sec: "", menu: false });
  const previo = navEstadoActual();
  const retornoCuenta = cuRetorno; // se guarda antes: al salir de Empresas se reinicia
  if (!confirmarAbandonoEdicion()) { // hay algo escrito sin guardar y se decidió no salir: se deja la entrada de donde estaba
    history.pushState(previo, "");
    navN = previo.n;
    navClaveActual = navClave(previo);
    return;
  }
  navAplicando = true;
  try {
    if (s.sec !== navSec || !!s.menu !== navMenu) {
      if (s.sec) mostrarSeccion(s.sec, s.menu ? { conservarMenu: true } : undefined);
      else mostrarMenuPrincipal();
    }
    if (navSec !== s.sec) { // el usuario decidió no salir (nota sin guardar): se vuelve a dejar la entrada de donde estaba
      history.pushState(previo, "");
      navN = previo.n;
      navClaveActual = navClave(previo);
      return;
    }
    if (s.sec === "seccion-empresas" && s.em) emNavAplicar(s.em);
    if (s.sec === "seccion-bazar" && s.bz) bzMostrarTab(s.bz);
    navN = s.n || 0;
    navClaveActual = navClave(s);
    if (retornoCuenta && s.sec === "seccion-diario" && navSec === "seccion-diario") cuRestaurarCuenta(retornoCuenta);
  } finally {
    navAplicando = false;
  }
});

// «‹ Menú principal»: cierra la zona abierta y vuelve a mostrar todos los botones
function mostrarMenuPrincipal() {
  mostrarSeccion(""); // cierra y limpia la zona (pregunta antes si hay una nota sin guardar)
  if (secciones.length && [...secciones].some((s) => !s.hidden)) return; // el usuario decidió no salir
  document.body.classList.remove("en-seccion");
  if (btnVolverMenu) btnVolverMenu.hidden = true;
  mensajeInicio.hidden = false;
  window.scrollTo({ top: 0 });
}
if (btnVolverMenu) btnVolverMenu.addEventListener("click", mostrarMenuPrincipal);

// Todos los botones del menú cambian de sección (Ejercicio y Diario también son páginas)
botonesMenu.forEach((b) => {
  if (b.dataset.seccion) b.addEventListener("click", () => mostrarSeccion(b.dataset.seccion));
});

// ---------- Datos (Google Sheets mediante Apps Script) ----------
// Columnas de la hoja: A Fecha | B Actividades | C Descripcion | D Anotaciones
const CAMPOS = [
  { clave: "actividades", etiqueta: "Pendientes" },
  { clave: "descripcion", etiqueta: "Descripción" },
  { clave: "anotaciones", etiqueta: "Anotaciones" },
];

const datos = {}; // { "2026-10-13": { actividades, descripcion, anotaciones } }
const estadoCal = document.getElementById("cal-estado");

function configurado() {
  return typeof CONFIG !== "undefined" && CONFIG.APPS_SCRIPT_URL && CONFIG.TOKEN;
}

function mostrarEstadoCal(texto, tipo) {
  estadoCal.textContent = texto;
  estadoCal.className = "cal-estado" + (tipo ? " " + tipo : "");
  estadoCal.hidden = !texto;
}

let calendarioCargado = false; // ya se leyeron los datos del calendario con la sesión actual

// Quita los datos del calendario de la pantalla (sin sesión nadie los ve)
function vaciarCalendario(aviso) {
  Object.keys(datos).forEach((k) => delete datos[k]);
  calendarioCargado = false;
  cerrarPopover();
  dibujarCalendario();
  mostrarEstadoCal(aviso || "");
}

// Copia del calendario para abrirlo al instante la próxima vez (comparte la base de «polo-cache» con las demás zonas)
let calCambios = 0; // sube con cada cambio guardado, para que una lectura vieja no lo pise
function calGuardarCopia() {
  calCambios++;
  try { ofEscribirLista("calendario_listar", { guardado: Date.now(), j: { ok: true, datos: JSON.parse(JSON.stringify(datos)) } }); } catch (e) {}
}

// Leer el calendario también exige iniciar sesión con la cuenta autorizada.
// Si ya se abrió antes en este dispositivo, se muestra al instante lo guardado y se actualiza en segundo plano.
async function cargarDatos() {
  if (!configurado()) {
    mostrarEstadoCal(
      "Falta conectar Google Sheets: revisa config.js y el README.",
      "error"
    );
    return;
  }
  const idToken = credencialVigente();
  if (!idToken) {
    vaciarCalendario("Inicia sesión con Google (menú ☰) para ver tu calendario.");
    return;
  }
  try { await ofListo; } catch (e) {}
  const c = ofLeerLista("calendario_listar");
  const hayCopia = !!(c && c.j && c.j.datos);
  if (hayCopia) {
    Object.keys(datos).forEach((k) => delete datos[k]);
    Object.assign(datos, JSON.parse(JSON.stringify(c.j.datos)));
    calendarioCargado = true;
    mostrarEstadoCal("");
    dibujarCalendario();
  } else {
    mostrarEstadoCal("Cargando datos…");
  }
  const cambios = calCambios;
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), 20000);
  try {
    // text/plain evita el "preflight" de CORS con Apps Script
    const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ token: CONFIG.TOKEN, idToken, accion: "calendario_listar" }),
      signal: ctl.signal,
    });
    const j = await leerJsonRespuesta(r);
    sesionRechazada(j);
    if (!j.ok) throw new Error(j.error || "Error desconocido");
    if (cambios !== calCambios) return; // mientras tanto se guardó algo: esta lectura pudo quedar vieja
    const igual = hayCopia && JSON.stringify(j.datos) === JSON.stringify(c.j.datos);
    ofEscribirLista("calendario_listar", { guardado: Date.now(), j: { ok: true, datos: JSON.parse(JSON.stringify(j.datos)) } });
    if (!igual) {
      Object.keys(datos).forEach((k) => delete datos[k]);
      Object.assign(datos, j.datos);
      calendarioCargado = true;
      mostrarEstadoCal("");
      dibujarCalendario();
    }
  } catch (e) {
    // Si ya se está viendo lo guardado (sin internet o red lenta), no se muestra error
    if (!hayCopia) mostrarEstadoCal("No se pudieron cargar los datos: " + e.message, "error");
  } finally {
    clearTimeout(reloj);
  }
}

// Se llama cuando cambia la sesión: al entrar se leen los datos y al salir se quitan de pantalla
function actualizarCalendarioSesion() {
  if (sesionVigente()) {
    if (!calendarioCargado) cargarDatos();
  } else {
    vaciarCalendario("Inicia sesión con Google (menú ☰) para ver tu calendario.");
  }
}

async function guardarCampo(fecha, campo, valor) {
  if (!configurado()) throw new Error("Falta configurar config.js");
  // Para modificar la hoja hace falta haber iniciado sesión con Google
  const idToken = credencialVigente();
  if (!idToken) {
    abrirLateral();
    throw new Error("Inicia sesión con Google para guardar");
  }
  // text/plain evita el "preflight" de CORS con Apps Script
  const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token: CONFIG.TOKEN, idToken, fecha, campo, valor }),
  });
  const j = await leerJsonRespuesta(r);
  sesionRechazada(j);
  if (!j.ok) throw new Error(j.error || "Error al guardar");
  datos[fecha] = datos[fecha] || {};
  datos[fecha][campo] = valor;
  calGuardarCopia();
}

function tieneDatos(fecha) {
  const d = datos[fecha];
  return !!d && CAMPOS.some((c) => (d[c.clave] || "").trim() !== "");
}

// ---------- Varios elementos en una sola celda, entre paréntesis ----------
// Descripción, Actividades y Anotaciones funcionan igual. Ejemplo en la hoja:
//   (primer elemento) (segundo elemento) (tercer elemento)

function parentesisBalanceados(s) {
  let n = 0;
  for (const ch of s) {
    if (ch === "(") n++;
    else if (ch === ")") {
      n--;
      if (n < 0) return false;
    }
  }
  return n === 0;
}

// Si el texto trae paréntesis sueltos, se cambian por corchetes para no romper el formato
function limpiarElemento(s) {
  s = s.trim();
  return parentesisBalanceados(s) ? s : s.replace(/\(/g, "[").replace(/\)/g, "]");
}

// Convierte el contenido de una celda en una lista de elementos.
// Si la celda tiene texto antiguo sin el formato de paréntesis, se muestra como un solo elemento.
function parsearElementos(texto) {
  const t = (texto || "").trim();
  if (!t) return [];
  const elementos = [];
  let profundidad = 0;
  let actual = "";
  for (const ch of t) {
    if (profundidad === 0) {
      if (ch === "(") {
        profundidad = 1;
        actual = "";
      } else if (/\s/.test(ch)) {
        continue;
      } else {
        return [t]; // hay texto fuera de los paréntesis: es contenido antiguo
      }
    } else if (ch === "(") {
      profundidad++;
      actual += ch;
    } else if (ch === ")") {
      profundidad--;
      if (profundidad === 0) elementos.push(actual.trim());
      else actual += ch;
    } else {
      actual += ch;
    }
  }
  if (profundidad !== 0) return [t]; // paréntesis sin cerrar: contenido antiguo
  return elementos.filter((e) => e !== "");
}

function serializarElementos(elementos) {
  return elementos.map((e) => "(" + limpiarElemento(e) + ")").join(" ");
}

// ---------- Calendario (1930 - 2100) ----------
const ANIO_MIN = 1930;
const ANIO_MAX = 2100;
const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]; // semana inicia en lunes

const selMes = document.getElementById("cal-mes");
const selAnio = document.getElementById("cal-anio");
const btnAnterior = document.getElementById("cal-anterior");
const btnSiguiente = document.getElementById("cal-siguiente");
const btnHoy = document.getElementById("cal-hoy");
const btnActualizar = document.getElementById("cal-actualizar");
const cuadricula = document.getElementById("cal-cuadricula");

let hoy = new Date();
let mesActual = hoy.getMonth();
let anioActual = hoy.getFullYear();
let seleccion = null; // fecha seleccionada "YYYY-MM-DD"

const dos = (n) => String(n).padStart(2, "0");
const claveFecha = (a, m, d) => `${a}-${dos(m + 1)}-${dos(d)}`;

MESES.forEach((nombre, i) => selMes.add(new Option(nombre, i)));
for (let a = ANIO_MIN; a <= ANIO_MAX; a++) selAnio.add(new Option(a, a));

// Color de un día (vacío = sin color): un pastel con nombre o un código #rrggbb
function colorDeDia(fecha) {
  const c = String((datos[fecha] || {}).color || "").trim();
  return c ? hexDeColor(c) : "";
}

function dibujarCalendario() {
  selMes.value = mesActual;
  selAnio.value = anioActual;
  btnAnterior.disabled = anioActual === ANIO_MIN && mesActual === 0;
  btnSiguiente.disabled = anioActual === ANIO_MAX && mesActual === 11;

  cuadricula.innerHTML = "";

  DIAS.forEach((d) => {
    const el = document.createElement("div");
    el.className = "cal-dia-semana";
    el.textContent = d;
    cuadricula.appendChild(el);
  });

  // getDay(): 0=domingo ... 6=sábado. Convertimos a lunes=0.
  const primerDia = (new Date(anioActual, mesActual, 1).getDay() + 6) % 7;
  const diasEnMes = new Date(anioActual, mesActual + 1, 0).getDate();

  for (let i = 0; i < primerDia; i++) {
    const vacio = document.createElement("div");
    vacio.className = "cal-dia vacio";
    cuadricula.appendChild(vacio);
  }

  for (let d = 1; d <= diasEnMes; d++) {
    const fecha = claveFecha(anioActual, mesActual, d);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "cal-dia";
    el.textContent = d;
    el.dataset.fecha = fecha;

    const diaSemana = (primerDia + d - 1) % 7;
    if (diaSemana >= 5) el.classList.add("finde");

    if (d === hoy.getDate() && mesActual === hoy.getMonth() && anioActual === hoy.getFullYear()) {
      el.classList.add("hoy");
    }
    if (fecha === seleccion) el.classList.add("seleccionado");
    if (tieneDatos(fecha)) el.classList.add("con-datos");
    const colorDia = colorDeDia(fecha);
    if (colorDia) {
      el.classList.add("con-color");
      el.style.background = colorDia;
      el.style.color = esColorOscuro(colorDia) ? "#fff" : "#2b2140";
    }

    el.addEventListener("click", () => abrirDia(fecha));
    cuadricula.appendChild(el);
  }
}

function cambiarMes(delta) {
  cerrarPopover();
  mesActual += delta;
  if (mesActual < 0) { mesActual = 11; anioActual--; }
  if (mesActual > 11) { mesActual = 0; anioActual++; }
  if (anioActual < ANIO_MIN) { anioActual = ANIO_MIN; mesActual = 0; }
  if (anioActual > ANIO_MAX) { anioActual = ANIO_MAX; mesActual = 11; }
  dibujarCalendario();
}

btnAnterior.addEventListener("click", () => cambiarMes(-1));
btnSiguiente.addEventListener("click", () => cambiarMes(1));
selMes.addEventListener("change", () => {
  cerrarPopover();
  mesActual = Number(selMes.value);
  dibujarCalendario();
});
selAnio.addEventListener("change", () => {
  cerrarPopover();
  anioActual = Number(selAnio.value);
  dibujarCalendario();
});
// Vuelve al mes y año de hoy (vuelve a leer la fecha por si la página lleva días abierta)
function irAHoy() {
  hoy = new Date();
  mesActual = hoy.getMonth();
  anioActual = hoy.getFullYear();
  cerrarPopover();
  dibujarCalendario();
}

btnHoy.addEventListener("click", irAHoy);
btnActualizar.addEventListener("click", () => {
  cerrarPopover();
  cargarDatos();
});

// ---------- Página del día (igual que la del Diario) ----------
// Al tocar un día, el calendario se cambia por una página con: el botón largo «Descripción del día»
// (texto corto: Día de bazar, Día de descanso…), un recuadro por cada Actividad y Anotación del día y un
// recuadro «+ Añadir». Los datos son los mismos de siempre (columnas B, C y D de la primera hoja).
const seccionCal = document.getElementById("calendario");
const popover = document.getElementById("dia-popover"); // la página del día
const popTitulo = document.getElementById("pop-titulo");
const popCerrar = document.getElementById("pop-cerrar"); // botón «‹ Volver»
const calDescBtn = document.getElementById("cal-desc-dia");
const calDescTexto = document.getElementById("cal-desc-texto");
const calDiaEstado = document.getElementById("cal-dia-estado");
const calChips = document.getElementById("cal-chips");
const calForm = document.getElementById("cal-form");
const calFormTitulo = document.getElementById("cal-form-titulo");
const calTipoCampo = document.getElementById("cal-tipo-campo");
const calTipo = document.getElementById("cal-tipo");
const calTambienCampo = document.getElementById("cal-tambien-campo");
const calTambien = document.getElementById("cal-tambien");
const calTextoEtiqueta = document.getElementById("cal-texto-etiqueta");
const calTexto = document.getElementById("cal-texto");
const calGuardar = document.getElementById("cal-guardar");
const calBorrar = document.getElementById("cal-borrar");
const calFormEstado = document.getElementById("cal-form-estado");

// Tipos de recuadro que se dibujan en la página del día (la descripción va en su propio botón)
const CAL_TIPOS = {
  actividades: { icono: "🎯", nombre: "Pendiente", confirmar: "¿Eliminar este pendiente?" },
  anotaciones: { icono: "📝", nombre: "Anotación", confirmar: "¿Eliminar esta anotación?" },
};

function setEstado(el, texto, tipo) {
  el.textContent = texto;
  el.classList.remove("ok", "error");
  if (tipo) el.classList.add(tipo);
}

function actualizarMarca(fecha) {
  const celda = cuadricula.querySelector(`[data-fecha="${fecha}"]`);
  if (celda) celda.classList.toggle("con-datos", tieneDatos(fecha));
}

function elementosDe(fecha, campo) {
  return parsearElementos((datos[fecha] || {})[campo]);
}

// Fecha y hora del momento de guardar, con el formato: 14/10/2026 21:35
function selloFechaHora() {
  const n = new Date();
  return `${dos(n.getDate())}/${dos(n.getMonth() + 1)}/${n.getFullYear()} ` +
    `${dos(n.getHours())}:${dos(n.getMinutes())}`;
}

// Los textos de Actividades y Anotaciones empiezan con una línea «dd/mm/aaaa hh:mm»: se separa del texto
function partirSello(t) {
  const m = /^(\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2})[ \t]*\r?\n([\s\S]*)$/.exec(String(t || "").trim());
  return m ? { sello: m[1], texto: m[2].trim() } : { sello: "", texto: String(t || "").trim() };
}

// ----- Botón «Descripción del día» -----
// La descripción es una sola por día (si en la hoja había varias, se unen en un solo texto)
const textoDescripcionDia = (fecha) => elementosDe(fecha, "descripcion").join("\n\n");

function dibujarDescDia(fecha) {
  const t = textoDescripcionDia(fecha);
  calDescTexto.textContent = t || "Toca para escribir…";
  calDescBtn.classList.toggle("vacia", !t);
  calDescBtn.title = t || "Descripción del día";
}

// ----- Recuadros de Actividades y Anotaciones -----
function dibujarChipsCal(fecha) {
  calChips.innerHTML = "";
  Object.keys(CAL_TIPOS).forEach((campo) => {
    const tipo = CAL_TIPOS[campo];
    elementosDe(fecha, campo).forEach((crudo, indice) => {
      const { sello, texto } = partirSello(crudo);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ej-chip ej-chip-resumen";
      b.title = tipo.nombre + (sello ? " (" + sello + ")" : "");
      b.setAttribute("aria-label", "Ver o editar la " + tipo.nombre.toLowerCase());
      const n = document.createElement("span");
      n.className = "ej-chip-nombre";
      n.textContent = tipo.icono + " " + tipo.nombre;
      const d = document.createElement("span");
      d.className = "ej-chip-desc";
      d.textContent = resumenCorto(texto, 70);
      if (sello) {
        const f = document.createElement("span");
        f.className = "ej-chip-fecha";
        f.textContent = sello.split(" ")[1] || sello; // solo la hora; la fecha ya es el día abierto
        b.append(n, f, d);
      } else {
        b.append(n, d);
      }
      b.addEventListener("click", () => abrirFormCal(campo, indice));
      calChips.appendChild(b);
    });
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir un pendiente o anotación");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormCal("nuevo", null));
  calChips.appendChild(nuevo);
}

// ----- Ventana para escribir / editar -----
// calEditando = { campo: "descripcion" | "actividades" | "anotaciones" | "nuevo", indice }
let calEditando = null;

function abrirFormCal(campo, indice) {
  const fecha = seleccion;
  if (!fecha) return;
  calEditando = { campo, indice };
  let texto = "";
  let hayGuardado = false;
  calTipoCampo.hidden = campo !== "nuevo";
  calTambienCampo.hidden = campo !== "nuevo"; // «Anotar también en» solo al crear
  calTambien.value = "";
  if (campo === "descripcion") {
    texto = textoDescripcionDia(fecha);
    hayGuardado = !!texto;
    calFormTitulo.textContent = "Descripción del día";
    calTextoEtiqueta.textContent = "Descripción del día";
    calTexto.placeholder = "Ej. Día de bazar, día de descanso, día de compras…";
  } else if (campo === "nuevo") {
    calFormTitulo.textContent = "Nueva nota del día";
    calTextoEtiqueta.textContent = "Texto";
    calTexto.placeholder = "Escribe aquí…";
    calTipo.value = "actividades";
  } else {
    const crudo = elementosDe(fecha, campo)[indice];
    if (crudo === undefined) return;
    texto = partirSello(crudo).texto;
    hayGuardado = true;
    calFormTitulo.textContent = "Editar " + CAL_TIPOS[campo].nombre.toLowerCase();
    calTextoEtiqueta.textContent = "Texto";
    calTexto.placeholder = "Escribe aquí…";
  }
  calTexto.value = texto;
  calBorrar.hidden = !hayGuardado;
  calBorrar.disabled = false;
  calGuardar.disabled = false;
  setEstado(calFormEstado, "");
  calForm.hidden = false;
  calTexto.focus();
}

function cerrarFormCal() {
  calForm.hidden = true;
  calEditando = null;
}

async function guardarFormCal() {
  const fecha = seleccion;
  const edit = calEditando;
  if (!fecha || !edit) return;
  const texto = calTexto.value.trim();
  if (!texto) {
    setEstado(calFormEstado, edit.campo === "descripcion" ? "Escribe la descripción (o usa Eliminar)" : "Escribe algo primero", "error");
    return;
  }
  let campo = edit.campo;
  let elementos;
  if (campo === "descripcion") {
    elementos = [limpiarElemento(texto)]; // la descripción es una sola
  } else if (campo === "nuevo") {
    campo = calTipo.value === "anotaciones" ? "anotaciones" : "actividades";
    // La fecha y hora van al inicio del recuadro, en su propia línea, antes del texto
    elementos = elementosDe(fecha, campo).concat(limpiarElemento(selloFechaHora() + "\n" + texto));
  } else {
    elementos = elementosDe(fecha, campo);
    if (edit.indice >= elementos.length) {
      setEstado(calFormEstado, "Ese texto ya no existe. Vuelve a abrir el día.", "error");
      return;
    }
    const { sello } = partirSello(elementos[edit.indice]);
    elementos[edit.indice] = limpiarElemento(sello ? sello + "\n" + texto : texto); // se conserva su fecha y hora
  }
  calGuardar.disabled = true;
  setEstado(calFormEstado, "Guardando…");
  try {
    await guardarCampo(fecha, campo, serializarElementos(elementos));
    // Si se pidió, además se crea como Actividad o Trabajo (en la hoja «Notas», con la fecha de este día)
    let avisoAct = "";
    const tambien = edit.campo === "nuevo" ? calTambien.value : "";
    if (tambien) {
      try {
        await crearActividadDeRecuerdo({
          idRecuerdo: String(Date.now() * 1000 + Math.floor(Math.random() * 1000)),
          nombre: nombreCortoDeTexto(texto),
          dia: fecha,
          texto,
          tipo: tambien,
        });
      } catch (err2) {
        avisoAct = "Se guardó en el calendario, pero no se pudo crear en " + (tambien === "trabajo" ? "Trabajo" : "Tareas por Terminar") + ": " + err2.message;
      }
    }
    if (seleccion === fecha) {
      cerrarFormCal();
      dibujarDescDia(fecha);
      dibujarChipsCal(fecha);
      setEstado(calDiaEstado, avisoAct || "Guardado ✓", avisoAct ? "error" : "ok");
    }
    actualizarMarca(fecha);
  } catch (e) {
    setEstado(calFormEstado, "Error: " + e.message, "error");
  } finally {
    calGuardar.disabled = false;
  }
}

async function borrarFormCal() {
  const fecha = seleccion;
  const edit = calEditando;
  if (!fecha || !edit || edit.campo === "nuevo") return;
  const aviso = edit.campo === "descripcion" ? "¿Eliminar la descripción del día?" : CAL_TIPOS[edit.campo].confirmar;
  if (!window.confirm(aviso)) return;
  const elementos = edit.campo === "descripcion" ? [] : elementosDe(fecha, edit.campo);
  if (edit.campo !== "descripcion") elementos.splice(edit.indice, 1);
  calBorrar.disabled = true;
  setEstado(calFormEstado, "Eliminando…");
  try {
    await guardarCampo(fecha, edit.campo, serializarElementos(elementos));
    if (seleccion === fecha) {
      cerrarFormCal();
      dibujarDescDia(fecha);
      dibujarChipsCal(fecha);
      setEstado(calDiaEstado, "Eliminado", "ok");
    }
    actualizarMarca(fecha);
  } catch (e) {
    calBorrar.disabled = false;
    setEstado(calFormEstado, "Error: " + e.message, "error");
  }
}

calDescBtn.addEventListener("click", () => abrirFormCal("descripcion", 0));
calGuardar.addEventListener("click", guardarFormCal);
calBorrar.addEventListener("click", borrarFormCal);
document.getElementById("cal-cancelar").addEventListener("click", cerrarFormCal);

function textoFecha(fecha) {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function abrirDia(fecha) {
  seleccion = fecha;
  dibujarCalendario();

  popTitulo.textContent = textoFecha(fecha);
  cerrarFormCal();
  setEstado(calDiaEstado, "");
  dibujarDescDia(fecha);
  dibujarChipsCal(fecha);

  pintarPanelDia((datos[fecha] || {}).color);
  setEstado(popColorEstado, "");
  plegarPaletaDia();

  // El calendario se cambia por la página del día (como en el Diario); «‹ Volver» lo trae de vuelta
  seccionCal.classList.add("con-dia-abierto");
  popover.hidden = false;
  popover.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function cerrarPopover() {
  if (popover.hidden && !seleccion) return;
  cerrarFormCal();
  popover.hidden = true;
  seleccion = null;
  seccionCal.classList.remove("con-dia-abierto");
  cuadricula
    .querySelectorAll(".seleccionado")
    .forEach((e) => e.classList.remove("seleccionado"));
}

popCerrar.addEventListener("click", cerrarPopover);
// Esc cierra primero la ventana de escritura y después la página del día
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || popover.hidden) return;
  if (!calForm.hidden) cerrarFormCal();
  else cerrarPopover();
});

// ---------- Barra lateral e inicio de sesión con Google ----------
const btnLateral = document.getElementById("btn-menu-lateral");
const barraLateral = document.getElementById("barra-lateral");
const fondoLateral = document.getElementById("fondo-lateral");
const btnCerrarLateral = document.getElementById("lateral-cerrar");

function abrirLateral() {
  barraLateral.classList.add("abierta");
  barraLateral.setAttribute("aria-hidden", "false");
  fondoLateral.hidden = false;
  btnLateral.setAttribute("aria-expanded", "true");
}

function cerrarLateral() {
  barraLateral.classList.remove("abierta");
  barraLateral.setAttribute("aria-hidden", "true");
  fondoLateral.hidden = true;
  btnLateral.setAttribute("aria-expanded", "false");
}

btnLateral.addEventListener("click", () =>
  barraLateral.classList.contains("abierta") ? cerrarLateral() : abrirLateral()
);
btnCerrarLateral.addEventListener("click", cerrarLateral);
fondoLateral.addEventListener("click", cerrarLateral);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cerrarLateral();
});

const CLAVE_SESION = "notas-polo-sesion";
const cuentaSin = document.getElementById("cuenta-sin-sesion");
const cuentaCon = document.getElementById("cuenta-con-sesion");
const googleBoton = document.getElementById("google-boton");
const googleAviso = document.getElementById("google-aviso");
const cuentaFoto = document.getElementById("cuenta-foto");
const cuentaNombre = document.getElementById("cuenta-nombre");
const cuentaCorreo = document.getElementById("cuenta-correo");
const btnSalir = document.getElementById("cuenta-salir");
const cuentaNota = document.getElementById("cuenta-nota");
const btnDispositivos = document.getElementById("cuenta-dispositivos");
const panelDispositivos = document.getElementById("disp-panel");
const dispEstado = document.getElementById("disp-estado");
const dispLista = document.getElementById("disp-lista");
const dispTodas = document.getElementById("disp-todas");

let usuario = null; // { nombre, correo, foto, credencial, exp, tipo }  (tipo: "dispositivo" o "google")
try {
  usuario = JSON.parse(localStorage.getItem(CLAVE_SESION));
} catch (e) {
  usuario = null;
}

// Cómo dura la sesión:
//  - "dispositivo": al iniciar sesión con Google, el Apps Script le da a ESTE dispositivo un pase propio de
//    larga duración (365 días) que se renueva solo cada vez que abres la página. Así la sesión casi nunca
//    se cierra. Se puede cerrar desde la barra lateral (Dispositivos).
//  - "google": respaldo si el Apps Script no entregó el pase: la credencial de Google dura cerca de 1 hora
//    y pasado ese tiempo hay que volver a entrar.
function sesionVigente() {
  return !!(usuario && usuario.credencial && usuario.exp * 1000 > Date.now() + 15000);
}

function credencialVigente() {
  return sesionVigente() ? usuario.credencial : null;
}

let sesionCaducada = false; // había una sesión guardada pero ya venció
if (usuario && !sesionVigente()) {
  usuario = null;
  sesionCaducada = true;
  try {
    localStorage.removeItem(CLAVE_SESION); try { if (window.poloEspejo) window.poloEspejo(); } catch (e2) {}
  } catch (e) {}
}

function guardarUsuario() {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
  } catch (e) {}
  try { if (window.poloEspejo) window.poloEspejo(); } catch (e) {}
}

let temporizadorSesion = null;
function programarCaducidad() {
  clearTimeout(temporizadorSesion);
  if (!usuario) return;
  // setTimeout no admite esperas de más de ~24 días: se programa por tramos
  const ms = Math.min(Math.max(usuario.exp * 1000 - Date.now() - 15000, 0), 2000000000);
  temporizadorSesion = setTimeout(expirarSesion, ms);
}

// Vence la credencial: se cierra la sesión en pantalla y se intenta volver a entrar sola
function expirarSesion() {
  // Si la sesión se renovó mientras tanto (o el tramo del temporizador no era el final), no se cierra
  if (sesionVigente()) {
    programarCaducidad();
    return;
  }
  clearTimeout(temporizadorSesion);
  usuario = null;
  try {
    localStorage.removeItem(CLAVE_SESION); try { if (window.poloEspejo) window.poloEspejo(); } catch (e2) {}
  } catch (e) {}
  dibujarCuenta();
  actualizarPanelNotas();
  if (window.google && google.accounts && google.accounts.id) google.accounts.id.prompt();
}

// El Apps Script avisa con «sesionInvalida» cuando el pase de este dispositivo ya no sirve
// (se cerró desde otro dispositivo, venció, etc.): se cierra la sesión en pantalla
function sesionRechazada(j) {
  if (j && j.sesionInvalida && usuario && usuario.tipo === "dispositivo") {
    usuario.exp = 0;
    expirarSesion();
  }
}

// Llamada directa al Apps Script para las acciones de sesión
async function llamarSesion(accion, credencial, extra) {
  const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(Object.assign({ token: CONFIG.TOKEN, idToken: credencial, accion }, extra || {})),
  });
  return leerJsonRespuesta(r);
}

// Nombre corto del dispositivo, para reconocerlo en la lista («Chrome en Android»…)
function nombreDispositivo() {
  if (esAppNativa()) return "App Notas Polo en Android";
  const ua = navigator.userAgent || "";
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const so = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iPhone/iPad" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "otro sistema";
  return nav + " en " + so;
}

// Con el token de Google recién emitido, pide al Apps Script el pase de este dispositivo.
// Si falla (por ejemplo, el Apps Script aún es una versión vieja), se sigue con la credencial de Google.
async function crearSesionDispositivo(credencialGoogle) {
  if (!configurado()) return null;
  try {
    const j = await llamarSesion("sesion_crear", credencialGoogle, { dispositivo: nombreDispositivo() });
    if (j.ok && j.token && j.exp) return { token: j.token, exp: j.exp, rol: j.rol || "admin" };
  } catch (e) {
    /* se usa la credencial de Google */
  }
  return null;
}

// Renueva el pase de este dispositivo (se llama al abrir la página y cada cierto tiempo)
async function renovarSesionDispositivo() {
  if (!usuario || usuario.tipo !== "dispositivo" || !sesionVigente() || !configurado()) return;
  try {
    const j = await llamarSesion("sesion_renovar", usuario.credencial);
    sesionRechazada(j);
    if (j.ok && j.exp && usuario && usuario.tipo === "dispositivo") {
      usuario.exp = j.exp;
      if (j.rol) usuario.rol = j.rol;
      guardarUsuario();
      programarCaducidad();
    }
  } catch (e) {
    /* sin conexión: se reintenta la próxima vez */
  }
}
setInterval(renovarSesionDispositivo, 6 * 60 * 60 * 1000);

// El token de Google (JWT) trae los datos de la cuenta en su parte central, en base64
function decodificarJWT(token) {
  const base = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = decodeURIComponent(
    atob(base)
      .split("")
      .map((ch) => "%" + ("00" + ch.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
  return JSON.parse(json);
}

function dibujarCuenta() {
  cuentaSin.hidden = !!usuario;
  cuentaCon.hidden = !usuario;
  try { if (window.poloAplicarRol) window.poloAplicarRol(); } catch (e) {} // cuenta colaboradora: solo se ve «Deudas»
  if (!usuario) {
    cerrarDispositivos();
    return;
  }
  cuentaNombre.textContent = usuario.nombre || "";
  cuentaCorreo.textContent = usuario.correo || "";
  const fotoValida = typeof usuario.foto === "string" && usuario.foto.startsWith("https://");
  cuentaFoto.hidden = !fotoValida;
  if (fotoValida) cuentaFoto.src = usuario.foto;
  // «Dispositivos» solo tiene sentido con el pase de dispositivo
  btnDispositivos.hidden = usuario.tipo !== "dispositivo";
  cuentaNota.textContent =
    usuario.tipo === "dispositivo"
      ? "Sesión guardada en este dispositivo."
      : "Sesión temporal (dura cerca de 1 hora).";
}

async function respuestaGoogle(resp) {
  try {
    const p = decodificarJWT(resp.credential);
    googleAviso.hidden = true;
    // Primero se intenta el pase de larga duración de este dispositivo; si no, se usa el token de Google
    const pase = await crearSesionDispositivo(resp.credential);
    // «rol»: «admin» (todo) o «colaborador» (solo Deudas). Si no hubo pase de dispositivo, se le pregunta al Apps Script con el token de Google
    let rol = pase ? pase.rol : "";
    if (!rol && configurado()) {
      try { const r = await llamarSesion("sesion_renovar", resp.credential); if (r && r.ok) rol = r.rol || "admin"; } catch (e) { /* sin conexión: se asume el rol normal */ }
    }
    usuario = {
      rol: rol || "admin",
      nombre: p.name || "",
      correo: p.email || "",
      foto: p.picture || "",
      credencial: pase ? pase.token : resp.credential,
      exp: pase ? pase.exp : p.exp,
      tipo: pase ? "dispositivo" : "google",
    };
    guardarUsuario();
    dibujarCuenta();
    programarCaducidad();
    actualizarPanelNotas();
  } catch (e) {
    googleAviso.textContent = "No se pudo iniciar sesión: " + e.message;
    googleAviso.hidden = false;
  }
}

function cerrarSesion() {
  clearTimeout(temporizadorSesion);
  ofBorrarDatos(); // las listas guardadas para usar sin internet se borran del dispositivo
  nativoAlCerrarSesion(); // app de Android: se cancelan las alarmas del sistema y se sale de Google
  // Se cierra también en el Apps Script el pase de este dispositivo (si lo hay)
  if (usuario && usuario.tipo === "dispositivo" && usuario.credencial && configurado()) {
    llamarSesion("sesion_cerrar", usuario.credencial).catch(() => {});
  }
  usuario = null;
  try {
    localStorage.removeItem(CLAVE_SESION); try { if (window.poloEspejo) window.poloEspejo(); } catch (e2) {}
  } catch (e) {}
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.disableAutoSelect();
  }
  dibujarCuenta();
  actualizarPanelNotas();
}
btnSalir.addEventListener("click", cerrarSesion);

// ----- Dispositivos con sesión guardada (barra lateral) -----
function fechaHoraCorta(ms) {
  if (!ms) return "—";
  const d = new Date(ms);
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

function cerrarDispositivos() {
  if (typeof panelDispositivos !== "undefined") panelDispositivos.hidden = true;
}

async function cargarDispositivos() {
  if (!usuario || usuario.tipo !== "dispositivo") return;
  dispEstado.textContent = "Cargando…";
  try {
    const j = await llamarSesion("sesion_listar", usuario.credencial);
    sesionRechazada(j);
    if (!j.ok) throw new Error(j.error || "Error");
    dispEstado.textContent = j.sesiones.length ? "" : "No hay dispositivos guardados.";
    dispLista.innerHTML = "";
    j.sesiones.forEach((x) => {
      const li = document.createElement("li");
      li.className = "disp-item";
      const txt = document.createElement("div");
      txt.className = "disp-texto";
      const n = document.createElement("strong");
      n.textContent = x.dispositivo + (x.actual ? " (este dispositivo)" : "");
      const f = document.createElement("span");
      f.textContent = "Último uso: " + fechaHoraCorta(x.ultimo);
      txt.append(n, f);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "disp-cerrar";
      b.textContent = x.actual ? "Salir" : "Cerrar";
      b.addEventListener("click", async () => {
        if (!window.confirm("¿Cerrar la sesión de «" + x.dispositivo + "»?")) return;
        b.disabled = true;
        if (x.actual) {
          cerrarSesion();
          return;
        }
        try {
          const r = await llamarSesion("sesion_revocar", usuario.credencial, { id: x.id });
          if (!r.ok) throw new Error(r.error || "Error");
          cargarDispositivos();
        } catch (err) {
          dispEstado.textContent = "Error: " + err.message;
          b.disabled = false;
        }
      });
      li.append(txt, b);
      dispLista.appendChild(li);
    });
  } catch (err) {
    dispEstado.textContent = "Error: " + err.message;
  }
}

btnDispositivos.addEventListener("click", () => {
  panelDispositivos.hidden = !panelDispositivos.hidden;
  if (!panelDispositivos.hidden) cargarDispositivos();
});
dispTodas.addEventListener("click", async () => {
  if (!window.confirm("¿Cerrar la sesión en TODOS los dispositivos, incluido este?")) return;
  try {
    await llamarSesion("sesion_revocar", usuario.credencial, { todas: true });
  } catch (err) {
    /* aun así se cierra la de este dispositivo */
  }
  cerrarSesion();
});

function iniciarGoogle() {
  if (typeof CONFIG === "undefined" || !CONFIG.GOOGLE_CLIENT_ID) {
    googleAviso.textContent =
      "Falta configurar GOOGLE_CLIENT_ID en config.js (revisa el README).";
    googleAviso.hidden = false;
    return;
  }
  // App de Android (Capacitor): el botón de Google de la web no funciona dentro de la app; se usa el inicio de sesión nativo
  if (esAppNativa()) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Iniciar sesión con Google";
    b.style.cssText = "padding:12px 20px;font:inherit;font-weight:700;color:#fff;background:#1a1a1a;border:1px solid #5f6368;border-radius:999px;cursor:pointer";
    b.addEventListener("click", loginGoogleNativo);
    googleBoton.innerHTML = "";
    googleBoton.appendChild(b);
    return;
  }
  const s = document.createElement("script");
  s.src = "https://accounts.google.com/gsi/client";
  s.async = true;
  s.defer = true;
  s.onload = () => {
    google.accounts.id.initialize({
      client_id: CONFIG.GOOGLE_CLIENT_ID,
      callback: respuestaGoogle,
      auto_select: true,
    });
    google.accounts.id.renderButton(googleBoton, {
      theme: "filled_black",
      size: "large",
      text: "signin_with",
      locale: "es",
    });
    // Si había una sesión que ya venció, intenta entrar de nuevo sin pedirte nada
    if (sesionCaducada) google.accounts.id.prompt();
  };
  s.onerror = () => {
    googleAviso.textContent = "No se pudo cargar el servicio de Google. Revisa tu conexión.";
    googleAviso.hidden = false;
  };
  document.head.appendChild(s);
}

