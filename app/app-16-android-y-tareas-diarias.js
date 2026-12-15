// ---------- App de Android (Capacitor): inicio de sesión nativo y alarmas reales del sistema ----------
// La página se abre dentro de la app «Notas Polo» (carpeta android del proyecto). Allí existe window.Capacitor y se pueden
// llamar los plugins nativos directamente. En un navegador normal nada de esto se activa (esAppNativa() es false).
function esAppNativa() {
  try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.nativePromise); } catch (e) { return false; }
}
function nativo(plugin, metodo, opciones) {
  return Capacitor.nativePromise(plugin, metodo, opciones || {});
}
function nativoMensaje(e) {
  return (e && (e.message || e.errorMessage || e.code)) || String(e);
}

// Inicio de sesión con Google del sistema (el token tiene como audiencia el mismo GOOGLE_CLIENT_ID de config.js,
// así que el Apps Script lo valida igual que el de la web)
async function loginGoogleNativo() {
  googleAviso.hidden = true;
  try {
    await nativo("SocialLogin", "initialize", { google: { webClientId: CONFIG.GOOGLE_CLIENT_ID } });
    const r = await nativo("SocialLogin", "login", { provider: "google", options: { scopes: ["email", "profile"] } });
    const idToken = r && r.result && r.result.idToken;
    if (!idToken) throw new Error("Google no entregó el token de sesión");
    await respuestaGoogle({ credential: idToken });
  } catch (e) {
    googleAviso.textContent = "No se pudo iniciar sesión con Google: " + nativoMensaje(e);
    googleAviso.hidden = false;
  }
}

// Alarmas de las tareas diarias como notificaciones programadas del sistema: suenan con la app cerrada y con la
// pantalla apagada, todos los días a su hora, y se vuelven a programar solas al reiniciar el celular.
const NATIVO_CANAL = "polo-avisos-v1"; // el sonido/importancia de un canal no se puede cambiar después: si lo cambias, usa otro nombre
const NATIVO_CANAL_VIEJO = "polo-alarmas-v1"; // canal de la versión con alarma (se borra)
const NATIVO_CLAVE_FIRMA = "polo-nativo-firma"; // resumen de lo último que se programó (evita reprogramar sin necesidad)
function nativoIdNumerico(idTexto) {
  let h = 7;
  const t = String(idTexto);
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 2147483000;
  return h + 1;
}
let nativoOcupado = false;
async function nativoPermisoNotif() {
  let p = await nativo("LocalNotifications", "checkPermissions");
  if (p.display !== "granted" && p.display !== "denied") p = await nativo("LocalNotifications", "requestPermissions");
  return p.display;
}
async function nativoCancelarPendientes(todas) {
  const p = await nativo("LocalNotifications", "getPending");
  if (p && p.notifications && p.notifications.length) {
    // Los avisos de «Claude» (zona Cuentas) se programan aparte: solo se quitan al cerrar sesión
    const claude = clIdsNativos();
    const cancelar = todas ? p.notifications : p.notifications.filter((n) => claude.indexOf(n.id) === -1 && !(n.extra && n.extra.destino === "cuentas"));
    if (cancelar.length) await nativo("LocalNotifications", "cancel", { notifications: cancelar.map((n) => ({ id: n.id })) });
  }
}
async function tdNativasSync(forzar) {
  if (!esAppNativa() || nativoOcupado || !tdCargadas || !sesionVigente()) return;
  const deseadas = tareasDiarias
    .filter((t) => TD_HORA_OK.test(t.hora || "") && (t.alarma === "celular" || t.alarma === "ambos"))
    .concat([TD_DIARIO]); // «Escribir Diario» a las 10:00 pm siempre se programa
  const firma = "v2|" + JSON.stringify(deseadas.map((t) => [t.id, t.hora, t.texto]).sort());
  let guardada = "";
  try { guardada = localStorage.getItem(NATIVO_CLAVE_FIRMA) || ""; } catch (e) {}
  if (!forzar && firma === guardada) return;
  nativoOcupado = true;
  try {
    if ((await nativoPermisoNotif()) !== "granted") return; // sin permiso no se programa nada (se reintenta después)
    await nativo("LocalNotifications", "createChannel", {
      id: NATIVO_CANAL, name: "Avisos de tareas", description: "Notificaciones diarias de Notas Polo",
      importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#7A44D6",
    });
    nativo("LocalNotifications", "deleteChannel", { id: NATIVO_CANAL_VIEJO }).catch(() => {});
    await nativoCancelarPendientes();
    if (deseadas.length) {
      await nativo("LocalNotifications", "schedule", {
        notifications: deseadas.map((t) => {
          const p = t.hora.split(":").map(Number);
          return {
            id: nativoIdNumerico(t.id),
            title: t.fijo ? "📓 Escribir Diario" : "🔔 " + t.hora + " · Notas Polo",
            body: t.fijo ? "Son las 10:00 pm. Toca para escribir tu nota de hoy." : t.texto.slice(0, 200),
            channelId: NATIVO_CANAL,
            smallIcon: "ic_stat_polo",
            largeIcon: "polo_loto", // imagen de la flor de loto (android/app/src/main/res/drawable/polo_loto.webp)
            iconColor: "#4A2685",
            autoCancel: true,
            schedule: { on: { hour: p[0], minute: p[1] }, allowWhileIdle: true },
            extra: { tarea: t.id, destino: t.fijo ? "diario" : "tareas" },
          };
        }),
      });
    }
    try { localStorage.setItem(NATIVO_CLAVE_FIRMA, firma); } catch (e) {}
  } catch (e) {
    console.warn("No se pudieron programar las alarmas del sistema:", nativoMensaje(e));
  } finally {
    nativoOcupado = false;
  }
}
function nativoAlCerrarSesion() {
  if (!esAppNativa()) return;
  try { localStorage.removeItem(NATIVO_CLAVE_FIRMA); } catch (e) {}
  try { [CL_CLAVE_ESPEJO, CL_CLAVE_AVISADAS, CL_CLAVE_NATIVAS].forEach((k) => localStorage.removeItem(k)); } catch (e) {}
  nativoCancelarPendientes(true).catch(() => {});
  nativo("SocialLogin", "logout", { provider: "google" }).catch(() => {});
}

// ---------- Tareas Obligatorias Diarias ----------
// Mini notas cuadradas que se quedan para siempre (hoja «Tareas Diarias»). Cada una puede tener un horario y una
// alarma. «Completar» agrega una «Tarea finalizada» al Diario con el día de hoy y la hora; la tarea NO se quita.
// ALARMAS: suenan solo mientras la app está abierta en el dispositivo (una página web no puede despertar al celular
// con la pantalla apagada). Cada tarea elige dónde suena: celular Android, PC o ambos.
const panelTd = document.getElementById("panel-tareas");
const tdSinSesion = document.getElementById("td-sin-sesion");
const tdContenido = document.getElementById("td-contenido");
const tdEstado = document.getElementById("td-estado");
const tdGrid = document.getElementById("td-grid");
const tdFijo = document.getElementById("td-fijo");
const tdNuevo = document.getElementById("td-nuevo");
const tdHoraNueva = document.getElementById("td-hora-nueva");
const tdAlarmaNueva = document.getElementById("td-alarma-nueva");
const tdAgregar = document.getElementById("td-agregar");
const tdInfo = document.getElementById("td-alarmas-info");
const CLAVE_TD_HECHAS = "polo-tareas-diarias-hechas"; // { idTarea: "AAAA-MM-DD HH:MM" } solo para mostrar «✓ Hoy»
const CLAVE_TD_SONADAS = "polo-tareas-diarias-sonadas"; // { idTarea: "AAAA-MM-DD" } ya sonó hoy en este dispositivo
const CLAVE_TD_PANTALLA = "polo-tareas-diarias-pantalla"; // "1" si se quiere mantener la pantalla encendida
const TD_ES_ANDROID = /Android/i.test(navigator.userAgent);
const TD_HORA_OK = /^([01]\d|2[0-3]):[0-5]\d$/;
const TD_ALARMAS = [
  ["", "🔕 Sin aviso"],
  ["celular", "🔔 Notificación en el celular (Android)"],
  ["pc", "🔔 Notificación en la PC"],
  ["ambos", "📱💻 En celular y PC"],
];

// Tarea obligatoria FIJA (no está en la hoja de Google: siempre existe, aparece aparte y avisa todos los días a las 10:00 pm)
const TD_DIARIO = { id: "fijo-escribir-diario", texto: "Escribir Diario", hora: "22:00", alarma: "ambos", fijo: true };
const CLAVE_TD_DIARIO = "polo-escribir-diario-hecho"; // «AAAA-MM-DD» del último día en que se guardó una nota nueva en el Diario
let tareasDiarias = [];
let tdCargadas = false;
let tdCargando = false;
let tdMostrarHechas = false; // true = se enseñan también las completadas de hoy (para editarlas o borrarlas)
const tdEnCurso = new Set(); // tareas que se están anotando ahora mismo (evita un segundo clic)

function tdLeer(clave) {
  try { return JSON.parse(localStorage.getItem(clave)) || {}; } catch (e) { return {}; }
}
function tdEscribir(clave, id, valor) {
  try {
    const h = tdLeer(clave);
    h[id] = valor;
    localStorage.setItem(clave, JSON.stringify(h));
  } catch (e) {}
}
const tdLeerHechas = () => tdLeer(CLAVE_TD_HECHAS);
const tdGuardarHecha = (id, marca) => tdEscribir(CLAVE_TD_HECHAS, id, marca);
const tdNuevoId = () => String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
const tdHoyClave = () => { const n = new Date(); return claveFecha(n.getFullYear(), n.getMonth(), n.getDate()); };

function tdLlenarSelectAlarma(sel, valor) {
  sel.innerHTML = "";
  TD_ALARMAS.forEach((o) => sel.add(new Option(o[1], o[0])));
  sel.value = valor;
}
tdLlenarSelectAlarma(tdAlarmaNueva, "celular");

// ¿Esta alarma debe sonar en ESTE dispositivo? («celular» = solo Android; «pc» = cualquier otro)
function tdSuenaAqui(t) {
  if (!t.hora || !TD_HORA_OK.test(t.hora)) return false;
  return t.alarma === "ambos" || (t.alarma === "celular" && TD_ES_ANDROID) || (t.alarma === "pc" && !TD_ES_ANDROID);
}

function tdOrdenadas() {
  return tareasDiarias.slice().sort((a, b) => {
    const ha = TD_HORA_OK.test(a.hora || "") ? a.hora : "99:99";
    const hb = TD_HORA_OK.test(b.hora || "") ? b.hora : "99:99";
    return ha < hb ? -1 : ha > hb ? 1 : 0;
  });
}

// ----- Tarea obligatoria fija «Escribir Diario» (aparece aparte de las demás) -----
const tdDiarioEscritoHoy = () => { try { return localStorage.getItem(CLAVE_TD_DIARIO) === tdHoyClave(); } catch (e) { return false; } };
// Se llama al guardar una nota NUEVA en el Diario: si es de hoy, el aviso de las 10:00 pm de hoy ya no hace falta
function tdMarcarDiarioEscrito(fecha) {
  if (fecha !== tdHoyClave()) return;
  try { localStorage.setItem(CLAVE_TD_DIARIO, fecha); } catch (e) {}
  tdDibujarFijo();
}
function tdDibujarFijo() {
  if (!tdFijo) return;
  tdFijo.innerHTML = "";
  const hecho = tdDiarioEscritoHoy();
  const caja = document.createElement("div");
  caja.className = "td-fijo-caja" + (hecho ? " td-fijo-hecho" : "");
  const info = document.createElement("div");
  const et = document.createElement("div");
  et.className = "td-fijo-etiqueta";
  et.textContent = "Tarea obligatoria fija";
  const ti = document.createElement("h3");
  ti.className = "td-fijo-titulo";
  ti.textContent = "📓 " + TD_DIARIO.texto;
  const de = document.createElement("p");
  de.className = "td-fijo-detalle";
  de.textContent = "🕙 10:00 pm · 🔔 aviso todos los días · " + (hecho ? "✓ Hoy ya escribiste" : "Aún no escribes hoy");
  info.append(et, ti, de);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "td-fijo-btn";
  btn.textContent = "✍️ Escribir ahora";
  btn.addEventListener("click", irAEscribirDiario);
  caja.append(info, btn);
  tdFijo.appendChild(caja);
}

// Lleva directo al Diario de HOY con una nota nueva abierta para escribir
function irAEscribirDiario() {
  mostrarSeccion("seccion-diario");
  if (navSec !== "seccion-diario" || !sesionVigente()) return; // sin sesión se ve el aviso de «Iniciar sesión»
  abrirDiaDi(tdHoyClave());
  abrirFormDi(null);
  const n = new Date();
  diNombre.value = "Diario " + dos(n.getDate()) + "/" + dos(n.getMonth() + 1) + "/" + n.getFullYear();
  diDescripcion.focus();
}

// A dónde llevar al tocar un aviso: «diario» (nota nueva de hoy) o «tareas». Si la sesión aún no carga (app recién abierta
// desde la notificación), espera hasta 10 segundos.
let poloDestinoPendiente = "";
function poloAbrirDestino(destino) {
  if (destino !== "diario" && destino !== "tareas" && destino !== "cuentas") return;
  poloDestinoPendiente = destino;
  let intentos = 0;
  const probar = () => {
    if (poloDestinoPendiente !== destino) return;
    if (destino === "diario") {
      if (!sesionVigente() && intentos++ < 20) { setTimeout(probar, 500); return; }
      poloDestinoPendiente = "";
      irAEscribirDiario();
    } else if (destino === "cuentas") {
      if (!sesionVigente() && intentos++ < 20) { setTimeout(probar, 500); return; }
      poloDestinoPendiente = "";
      mostrarSeccion("seccion-diario");
      if (navSec === "seccion-diario") abrirCuentasDi();
    } else {
      poloDestinoPendiente = "";
      mostrarSeccion("seccion-tareas");
    }
  };
  probar();
}

function dibujarTareasDiarias() {
  tdDibujarFijo();
  tdGrid.innerHTML = "";
  if (!sesionVigente()) return;
  if (!tareasDiarias.length) {
    const p = document.createElement("p");
    p.className = "td-vacio";
    p.textContent = tdCargadas ? "Aún no hay tareas. ¡Agrega la primera! ✨" : "";
    tdGrid.appendChild(p);
    return;
  }
  const hoyClave = tdHoyClave();
  const hechas = tdLeerHechas();
  const marcaDe = (t) => (hechas[t.id] && hechas[t.id].slice(0, 10) === hoyClave ? hechas[t.id] : "");
  const lista = tdOrdenadas();
  const nHechas = lista.filter((t) => marcaDe(t)).length;
  // Una tarea completada hoy se oculta hasta mañana (solo se puede completar una vez al día)
  if (nHechas) {
    const barra = document.createElement("div");
    barra.className = "td-hechas-barra";
    const info = document.createElement("span");
    info.textContent = "✅ Completadas hoy: " + nHechas + " (se ocultan hasta mañana)";
    const ver = document.createElement("button");
    ver.type = "button";
    ver.className = "td-sec";
    ver.textContent = tdMostrarHechas ? "Ocultar" : "Ver";
    ver.addEventListener("click", () => { tdMostrarHechas = !tdMostrarHechas; dibujarTareasDiarias(); });
    barra.append(info, ver);
    tdGrid.appendChild(barra);
    if (nHechas === lista.length && !tdMostrarHechas) {
      const p = document.createElement("p");
      p.className = "td-vacio";
      p.textContent = "🎉 Ya completaste todas las tareas de hoy. Mañana vuelven a aparecer.";
      tdGrid.appendChild(p);
    }
  }
  lista.filter((t) => tdMostrarHechas || !marcaDe(t)).forEach((t) => {
    const marca = marcaDe(t);
    const d = document.createElement("div");
    d.className = "td-tile" + (marca ? " td-hecha" : "");
    const txt = document.createElement("p");
    txt.className = "td-texto";
    txt.textContent = t.texto;
    txt.title = t.texto;
    const horario = document.createElement("div");
    horario.className = "td-horario";
    const conHora = TD_HORA_OK.test(t.hora || "");
    const icono = t.alarma === "ambos" ? "📱💻" : t.alarma === "celular" ? "📱" : t.alarma === "pc" ? "💻" : "";
    horario.textContent = conHora ? "🕗 " + t.hora + (icono ? " · 🔔 " + icono : "") : "";
    const hora = document.createElement("div");
    hora.className = "td-hora";
    hora.textContent = marca ? "✓ Hoy a las " + marca.slice(11, 16) : "";
    const acc = document.createElement("div");
    acc.className = "td-acciones";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "td-ok";
    ok.textContent = "✅ Completar";
    ok.addEventListener("click", () => completarTareaDiaria(t, ok));
    ok.hidden = !!marca; // ya completada hoy: no se puede volver a presionar hasta mañana
    const sec = document.createElement("div");
    sec.className = "td-acciones";
    const ed = document.createElement("button");
    ed.type = "button";
    ed.className = "td-sec";
    ed.textContent = "✏️";
    ed.title = "Editar";
    ed.setAttribute("aria-label", "Editar tarea");
    ed.addEventListener("click", () => tdAbrirEdicion(t));
    const bo = document.createElement("button");
    bo.type = "button";
    bo.className = "td-sec";
    bo.textContent = "🗑";
    bo.title = "Eliminar";
    bo.setAttribute("aria-label", "Eliminar tarea");
    bo.addEventListener("click", () => borrarTareaDiaria(t));
    sec.append(ed, bo);
    if (TD_ES_ANDROID && conHora) {
      const rl = document.createElement("button");
      rl.type = "button";
      rl.className = "td-sec";
      rl.textContent = "⏰";
      rl.title = "Poner una alarma real en el Reloj del celular (una sola vez)";
      rl.setAttribute("aria-label", "Poner alarma en el Reloj del celular");
      rl.addEventListener("click", () => tdPonerEnReloj(t));
      sec.appendChild(rl);
    }
    d.append(txt, horario, hora, ok, sec);
    tdGrid.appendChild(d);
  });
}

async function cargarTareasDiarias() {
  if (tdCargando) return;
  tdCargando = true;
  try {
    const j = await llamarNotas("tarea_diaria_listar");
    tareasDiarias = (j.tareas || []).map((t) => ({
      id: t.id,
      texto: t.texto,
      hora: TD_HORA_OK.test(t.hora || "") ? t.hora : "",
      alarma: ["celular", "pc", "ambos"].indexOf(t.alarma) !== -1 ? t.alarma : "",
    }));
    tdCargadas = true;
    if (!panelTd.hidden) setEstado(tdEstado, "");
  } catch (e) {
    if (!panelTd.hidden) setEstado(tdEstado, "No se pudieron cargar las tareas: " + e.message, "error");
  }
  tdCargando = false;
  if (!panelTd.hidden) dibujarTareasDiarias();
  tdRevisarAlarmas();
}

async function agregarTareaDiaria() {
  const texto = tdNuevo.value.trim().slice(0, 300);
  if (!texto) { setEstado(tdEstado, "Escribe la tarea primero", "error"); return; }
  // Si no es «obligatoria diaria», es un pendiente: se guarda como nota con la etiqueta «Actividades» y sale en la barra de Pendientes
  if (!document.getElementById("td-chk-diaria").checked) { await agregarPendienteDesdeTareas(texto); return; }
  const conHora = !!document.getElementById("td-chk-hora").checked;
  const conAlarma = conHora && !!document.getElementById("td-chk-alarma").checked;
  const hora = conHora ? (tdHoraNueva.value || "") : "";
  if (conHora && !hora) { setEstado(tdEstado, "Elige el horario o desmarca «Horario»", "error"); return; }
  if (hora && !TD_HORA_OK.test(hora)) { setEstado(tdEstado, "El horario no es válido", "error"); return; }
  const alarma = hora && conAlarma ? tdAlarmaNueva.value : "";
  const id = tdNuevoId();
  tdAgregar.disabled = true;
  setEstado(tdEstado, "Guardando…");
  try {
    await llamarNotas("tarea_diaria_agregar", { id, texto, hora, alarma });
    tareasDiarias.push({ id, texto, hora, alarma });
    tdCerrarNueva();
    setEstado(tdEstado, "Tarea agregada ✓", "ok");
    dibujarTareasDiarias();
  } catch (e) {
    setEstado(tdEstado, "Error: " + e.message, "error");
  }
  tdAgregar.disabled = false;
}

// Pendiente (tarea que no es obligatoria diaria): misma hoja «Notas», etiqueta «Actividades» (la zona que antes se llamaba «Tareas por Terminar»)
async function agregarPendienteDesdeTareas(texto) {
  const nota = {
    id: String(Date.now()),
    nombre: texto.slice(0, 80),
    fecha: selloFechaHora(),
    etiqueta: "Actividades",
    texto,
    color: "Blanco",
    identificador: "",
    destino: "drive",
    favorito: false,
  };
  tdAgregar.disabled = true;
  setEstado(tdEstado, "Guardando…");
  try {
    await llamarNotas("nota_agregar", nota);
    if (notasCargadas) { notas.push(nota); dibujarNotas(); }
    tdCerrarNueva();
    setEstado(tdEstado, "Pendiente agregado ✓ (se ve en la barra de Pendientes del inicio)", "ok");
  } catch (e) {
    setEstado(tdEstado, "Error: " + e.message, "error");
  }
  tdAgregar.disabled = false;
}

// Ventana para editar una tarea (texto, horario y alarma)
function tdAbrirEdicion(t) {
  const fondo = document.createElement("div");
  fondo.className = "td-dialogo";
  const caja = document.createElement("div");
  caja.className = "td-dialogo-caja";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  const titulo = document.createElement("h3");
  titulo.textContent = "Editar tarea";
  const campo = (rotulo, el) => {
    const l = document.createElement("label");
    l.textContent = rotulo;
    l.appendChild(el);
    return l;
  };
  const iTexto = document.createElement("input");
  iTexto.type = "text";
  iTexto.maxLength = 300;
  iTexto.value = t.texto;
  const iHora = document.createElement("input");
  iHora.type = "time";
  iHora.value = t.hora || "";
  const iAlarma = document.createElement("select");
  tdLlenarSelectAlarma(iAlarma, t.alarma || "");
  const msg = document.createElement("p");
  msg.className = "notas-estado";
  const fila = document.createElement("div");
  fila.className = "td-dialogo-botones";
  const cancelar = document.createElement("button");
  cancelar.type = "button";
  cancelar.className = "notas-btn td-btn-sec";
  cancelar.textContent = "Cancelar";
  const guardar = document.createElement("button");
  guardar.type = "button";
  guardar.className = "notas-btn";
  guardar.textContent = "Guardar";
  fila.append(cancelar, guardar);
  caja.append(titulo, campo("Tarea", iTexto), campo("Horario (opcional)", iHora), campo("Alarma", iAlarma), msg, fila);
  fondo.appendChild(caja);
  document.body.appendChild(fondo);
  iTexto.focus();
  const cerrar = () => fondo.remove();
  cancelar.addEventListener("click", cerrar);
  fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrar(); });
  guardar.addEventListener("click", async () => {
    const texto = iTexto.value.trim().slice(0, 300);
    const hora = iHora.value || "";
    if (!texto) { setEstado(msg, "Escribe la tarea", "error"); return; }
    if (hora && !TD_HORA_OK.test(hora)) { setEstado(msg, "El horario no es válido", "error"); return; }
    const alarma = hora ? iAlarma.value : "";
    guardar.disabled = true;
    setEstado(msg, "Guardando…");
    try {
      await llamarNotas("tarea_diaria_editar", { id: t.id, texto, hora, alarma });
      t.texto = texto;
      t.hora = hora;
      t.alarma = alarma;
      // Si cambió el horario, la alarma de hoy puede volver a sonar
      tdEscribir(CLAVE_TD_SONADAS, t.id, "");
      cerrar();
      setEstado(tdEstado, "Tarea actualizada ✓", "ok");
      dibujarTareasDiarias();
      tdRevisarAlarmas();
    } catch (e) {
      guardar.disabled = false;
      setEstado(msg, "Error: " + e.message, "error");
    }
  });
}

async function borrarTareaDiaria(t) {
  if (!window.confirm("¿Eliminar para siempre la tarea «" + t.texto + "»? (Lo ya anotado en el Diario se queda.)")) return;
  setEstado(tdEstado, "Eliminando…");
  try {
    await llamarNotas("tarea_diaria_borrar", { id: t.id });
    tareasDiarias = tareasDiarias.filter((x) => x.id !== t.id);
    setEstado(tdEstado, "Tarea eliminada", "ok");
    dibujarTareasDiarias();
  } catch (e) {
    setEstado(tdEstado, "Error: " + e.message, "error");
  }
}

// Minimenú de «Completar»: pregunta si se archiva en el Diario y deja escribir una nota.
// Devuelve { archivar, nota } o null si se cancela (la tarea no se completa).
function tdPreguntarArchivo(t) {
  return new Promise((resolver) => {
    const fondo = document.createElement("div");
    fondo.className = "td-dialogo";
    const caja = document.createElement("div");
    caja.className = "td-dialogo-caja";
    caja.setAttribute("role", "dialog");
    caja.setAttribute("aria-modal", "true");
    const titulo = document.createElement("h3");
    titulo.textContent = "¿Archivar en el Diario? 📒";
    const tarea = document.createElement("p");
    tarea.className = "td-dialogo-tarea";
    tarea.textContent = "✅ " + t.texto;
    const lab = document.createElement("label");
    lab.textContent = "Nota (opcional): se escribe en el Notario Principal de hoy";
    const ta = document.createElement("textarea");
    ta.rows = 3;
    ta.maxLength = 2000;
    ta.placeholder = "Ej. Me costó, pero quedó listo…";
    lab.appendChild(ta);
    const fila = document.createElement("div");
    fila.className = "td-dialogo-botones td-dialogo-botones-ancho";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "notas-btn td-btn-sec";
    cancelar.textContent = "Cancelar";
    const solo = document.createElement("button");
    solo.type = "button";
    solo.className = "notas-btn td-btn-sec";
    solo.textContent = "Solo completar";
    const archivar = document.createElement("button");
    archivar.type = "button";
    archivar.className = "notas-btn";
    archivar.textContent = "📒 Archivar";
    fila.append(cancelar, solo, archivar);
    caja.append(titulo, tarea, lab, fila);
    fondo.appendChild(caja);
    document.body.appendChild(fondo);
    ta.focus();
    const cerrar = (valor) => {
      document.removeEventListener("keydown", alEscape, true);
      fondo.remove();
      resolver(valor);
    };
    const alEscape = (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(null); } };
    document.addEventListener("keydown", alEscape, true);
    cancelar.addEventListener("click", () => cerrar(null));
    fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrar(null); });
    solo.addEventListener("click", () => cerrar({ archivar: false, nota: "" }));
    archivar.addEventListener("click", () => cerrar({ archivar: true, nota: ta.value.trim() }));
  });
}

// «Completar»: pregunta si se archiva. Si se archiva, la anotación (con la hora y la nota que escribas) llega como una
// nota suelta al «Notario Principal» del Diario de hoy. La tarea NO se quita y solo se completa una vez al día.
async function completarTareaDiaria(t, boton) {
  // Solo una vez al día: si ya se completó hoy (o se está anotando), no se hace nada
  const previa = tdLeerHechas()[t.id];
  if (tdEnCurso.has(t.id) || (previa && previa.slice(0, 10) === tdHoyClave())) {
    dibujarTareasDiarias();
    return;
  }
  tdEnCurso.add(t.id);
  try {
    const decision = await tdPreguntarArchivo(t);
    if (!decision) return; // cancelado: la tarea sigue pendiente
    const ahora = new Date();
    const fecha = claveFecha(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const hora = dos(ahora.getHours()) + ":" + dos(ahora.getMinutes());
    boton.disabled = true;
    if (decision.archivar) {
      const titulo = "✅ " + t.texto;
      const texto =
        "Tarea obligatoria completada a las " + hora + ".\n" + t.texto + (decision.nota ? "\n\n📝 " + decision.nota : "");
      setEstado(tdEstado, "Anotando en el Notario Principal…");
      try {
        await npAnotar(fecha, titulo, texto);
      } catch (e) {
        boton.disabled = false;
        setEstado(tdEstado, "Error: " + e.message + " — puedes volver a intentarlo", "error");
        return;
      }
      try { hyCargadas = false; } catch (e) {} // la página «Hoy» se vuelve a leer al entrar
    }
    tdGuardarHecha(t.id, fecha + " " + hora);
    if (tdSonando && tdSonando.id === t.id) tdParar();
    setEstado(
      tdEstado,
      decision.archivar ? "Completada ✓ (archivada en el Notario Principal, hoy a las " + hora + ")" : "Completada ✓ (hoy a las " + hora + ")",
      "ok"
    );
    dibujarTareasDiarias();
  } finally {
    tdEnCurso.delete(t.id);
  }
}

// ----- Alarma real del Reloj de Android (solo se puede crear de una vez; no se repite sola cada día) -----
function tdPonerEnReloj(t) {
  const p = t.hora.split(":").map(Number);
  window.location.href =
    "intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=" + p[0] +
    ";i.android.intent.extra.alarm.MINUTES=" + p[1] +
    ";S.android.intent.extra.alarm.MESSAGE=" + encodeURIComponent(t.texto.slice(0, 60)) +
    ";B.android.intent.extra.alarm.SKIP_UI=true;end";
  setEstado(tdEstado, "Se pidió la alarma al Reloj del celular. Revisa en la app Reloj que haya quedado (suena solo una vez).", "ok");
}

// ----- Alarma dentro de la app (suena mientras la app esté abierta) -----
let tdAudio = null;
let tdSonando = null; // la tarea que está sonando
let tdTimerSonido = null;
let tdTimerAviso = null;
let tdPospuestas = {}; // idTarea -> momento (ms) en que vuelve a sonar
let tdWake = null;

// Los navegadores solo dejan sonar después de que la persona toca la pantalla al menos una vez
function tdDesbloquearAudio() {
  try {
    if (!tdAudio) tdAudio = new (window.AudioContext || window.webkitAudioContext)();
    if (tdAudio.state === "suspended") tdAudio.resume();
  } catch (e) {}
}
["pointerdown", "touchstart", "keydown"].forEach((ev) => document.addEventListener(ev, tdDesbloquearAudio, { passive: true }));

function tdPitido() {
  if (!tdAudio || tdAudio.state !== "running") return;
  const t0 = tdAudio.currentTime;
  for (let i = 0; i < 3; i++) {
    const o = tdAudio.createOscillator();
    const g = tdAudio.createGain();
    const ini = t0 + i * 0.22;
    o.type = "square";
    o.frequency.value = i % 2 ? 988 : 880;
    g.gain.setValueAtTime(0.0001, ini);
    g.gain.exponentialRampToValueAtTime(0.6, ini + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ini + 0.18);
    o.connect(g);
    g.connect(tdAudio.destination);
    o.start(ini);
    o.stop(ini + 0.2);
  }
}

function tdVibrar() {
  try { if (navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 300]); } catch (e) {}
}

// Aviso del sistema (cuando la app está en segundo plano). En Android hay que mostrarlo desde el service worker.
async function tdNotificar(t) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    await reg.showNotification(t.fijo ? "📓 Escribir Diario" : "🔔 " + t.hora + " · " + t.texto, {
      body: t.fijo ? "Son las 10:00 pm. Toca para escribir tu nota de hoy." : "Toca para abrir Notas Polo",
      icon: new URL("imagenes/perfil.webp", document.baseURI).href, // la flor de loto
      tag: "polo-alarma-" + t.id,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { destino: t.fijo ? "diario" : "tareas" },
    });
  } catch (e) {}
}
async function tdQuitarNotificaciones() {
  if (esAppNativa()) nativo("LocalNotifications", "removeAllDeliveredNotifications").catch(() => {});
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    (await reg.getNotifications()).forEach((n) => { if (n.tag && n.tag.indexOf("polo-alarma-") === 0) n.close(); });
  } catch (e) {}
}

function tdVentanaAlarma() {
  let v = document.getElementById("td-alarma");
  if (v) return v;
  v = document.createElement("div");
  v.id = "td-alarma";
  v.className = "td-alarma";
  v.setAttribute("role", "alertdialog");
  v.setAttribute("aria-modal", "true");
  const caja = document.createElement("div");
  caja.className = "td-alarma-caja";
  const ic = document.createElement("div");
  ic.className = "td-alarma-icono";
  ic.textContent = "⏰";
  const h = document.createElement("h3");
  h.id = "td-alarma-hora";
  const p = document.createElement("p");
  p.id = "td-alarma-texto";
  const aviso = document.createElement("p");
  aviso.id = "td-alarma-aviso";
  aviso.className = "td-alarma-aviso";
  aviso.textContent = "🔇 El navegador bloqueó el sonido: toca cualquier parte de la pantalla para activarlo.";
  aviso.hidden = true;
  const parar = document.createElement("button");
  parar.type = "button";
  parar.className = "td-alarma-parar";
  parar.textContent = "⏹ Desactivar";
  parar.addEventListener("click", tdParar);
  const pos = document.createElement("button");
  pos.type = "button";
  pos.textContent = "💤 Posponer 5 min";
  pos.addEventListener("click", tdPosponer);
  const ok = document.createElement("button");
  ok.type = "button";
  ok.id = "td-alarma-ok";
  ok.textContent = "✅ Completar";
  ok.addEventListener("click", () => { if (tdSonando) completarTareaDiaria(tdSonando, ok); });
  caja.append(ic, h, p, aviso, parar, pos, ok);
  v.appendChild(caja);
  document.body.appendChild(v);
  return v;
}

// Aviso suave (notificación, sin sonido de alarma): marca que ya avisó hoy, manda la notificación del sistema
// (en la app de Android ya la manda el sistema solo) y muestra un cartelito dentro de la app que lleva al destino.
let tdToast = null;
let tdToastTimer = null;
function tdAvisar(t) {
  tdEscribir(CLAVE_TD_SONADAS, t.id, tdHoyClave());
  if (!esAppNativa()) tdNotificar(t);
  if (!tdToast) {
    tdToast = document.createElement("div");
    tdToast.className = "aviso-flotante td-toast";
    tdToast.setAttribute("role", "status");
    tdToast.style.cursor = "pointer";
    document.body.appendChild(tdToast);
  }
  tdToast.textContent = t.fijo ? "📓 Son las 10:00 pm: toca aquí para escribir tu Diario" : "🔔 " + t.hora + " · " + t.texto;
  tdToast.onclick = () => { tdToast.hidden = true; poloAbrirDestino(t.fijo ? "diario" : "tareas"); };
  tdToast.hidden = false;
  clearTimeout(tdToastTimer);
  tdToastTimer = setTimeout(() => { tdToast.hidden = true; }, 20000);
}

// (Sonido de alarma de la versión anterior: ya no se usa; se conserva por si algún día se quiere volver a activar)
function tdSonar(t) {
  if (tdSonando) return;
  tdSonando = t;
  tdEscribir(CLAVE_TD_SONADAS, t.id, tdHoyClave());
  const v = tdVentanaAlarma();
  document.getElementById("td-alarma-hora").textContent = t.hora;
  document.getElementById("td-alarma-texto").textContent = t.texto;
  document.getElementById("td-alarma-ok").disabled = false;
  v.hidden = false;
  try { if (window.poloEscritorio) window.poloEscritorio.alarmaSonando(t.hora + " · " + t.texto); } catch (e) {} // app de Windows: trae la ventana al frente
  const ciclo = () => {
    tdPitido();
    tdVibrar();
    document.getElementById("td-alarma-aviso").hidden = !!tdAudio && tdAudio.state === "running";
  };
  ciclo();
  tdTimerSonido = setInterval(ciclo, 1100);
  tdNotificar(t);
  tdTimerAviso = setInterval(() => { if (document.hidden) tdNotificar(t); }, 20000); // si sigue sin atenderse, se vuelve a avisar
}

function tdParar() {
  clearInterval(tdTimerSonido);
  clearInterval(tdTimerAviso);
  tdTimerSonido = tdTimerAviso = null;
  try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {}
  const v = document.getElementById("td-alarma");
  if (v) v.hidden = true;
  tdSonando = null;
  try { if (window.poloEscritorio) window.poloEscritorio.alarmaTerminada(); } catch (e) {}
  tdQuitarNotificaciones();
}
function tdPosponer() {
  if (!tdSonando) return;
  tdPospuestas[tdSonando.id] = Date.now() + 5 * 60 * 1000;
  tdParar();
  setEstado(tdEstado, "Alarma pospuesta 5 minutos 💤", "ok");
}

// Revisa si toca alguna alarma: la de hoy que no haya sonado ni esté completada (se acepta hasta 15 minutos de retraso)
function tdRevisarAlarmas() {
  if (ES_PANTALLA_EXTRA) return; // las alarmas solo las revisa la pantalla principal
  tdNativasSync(); // app de Android: mantiene las alarmas del sistema al día con la lista de tareas
  if (!sesionVigente() || tdSonando) return;
  const ahora = new Date();
  const hoy = tdHoyClave();
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const sonadas = tdLeer(CLAVE_TD_SONADAS);
  const hechas = tdLeerHechas();
  const ordenadas = tdOrdenadas().concat([TD_DIARIO]); // la tarea fija «Escribir Diario» siempre se revisa
  for (let i = 0; i < ordenadas.length; i++) {
    const t = ordenadas[i];
    if (!tdSuenaAqui(t)) continue;
    if (t.fijo && tdDiarioEscritoHoy()) continue; // ya escribiste en el Diario hoy: no hace falta avisar
    if (hechas[t.id] && hechas[t.id].slice(0, 10) === hoy) continue;
    if (tdPospuestas[t.id]) {
      if (Date.now() >= tdPospuestas[t.id]) { delete tdPospuestas[t.id]; tdAvisar(t); return; }
      continue;
    }
    if (sonadas[t.id] === hoy) continue;
    const p = t.hora.split(":").map(Number);
    const tmin = p[0] * 60 + p[1];
    // Las tareas avisan hasta 15 minutos después de su hora; el Diario, hasta el fin del día (por si abres la app tarde)
    const tope = t.fijo ? 24 * 60 - 1 : tmin + 15;
    if (min >= tmin && min <= tope) { tdAvisar(t); return; }
  }
}
if (!ES_PANTALLA_EXTRA) setInterval(tdRevisarAlarmas, 15000);

// Mantener la pantalla encendida mientras la app está abierta (opcional; gasta batería)
async function tdAplicarPantalla() {
  try {
    if (!("wakeLock" in navigator)) return;
    const quiere = localStorage.getItem(CLAVE_TD_PANTALLA) === "1";
    if (quiere && !tdWake && document.visibilityState === "visible") {
      tdWake = await navigator.wakeLock.request("screen");
      tdWake.addEventListener("release", () => { tdWake = null; });
    } else if (!quiere && tdWake) {
      await tdWake.release();
      tdWake = null;
    }
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => {
  tdAplicarPantalla();
  if (document.visibilityState === "visible") tdRevisarAlarmas();
});

// Botón «Activar alarmas en este dispositivo»: desbloquea el sonido y pide permiso para avisos
document.getElementById("td-activar").addEventListener("click", async () => {
  let permiso = "no disponible";
  try { if ("Notification" in window) permiso = await Notification.requestPermission(); } catch (e) {}
  if (esAppNativa()) {
    try { permiso = await nativoPermisoNotif(); } catch (e) {}
    await tdNativasSync(true);
  }
  tdInfo.textContent = esAppNativa()
    ? (permiso === "granted"
      ? "🔔 Avisos programados en el sistema: llegan todos los días a su hora (Escribir Diario a las 10:00 pm) aunque la app esté cerrada. Si alguno no llega, en Ajustes del celular → Apps → Notas Polo → Batería, elige «Sin restricciones»."
      : "⚠️ Falta el permiso de notificaciones: actívalo en Ajustes del celular → Apps → Notas Polo → Notificaciones.")
    :
    "🔔 Avisos listos en este " + (TD_ES_ANDROID ? "celular Android" : "dispositivo") + ". Notificaciones: " +
    (permiso === "granted" ? "permitidas (te mandé una de prueba)" : "no permitidas (" + permiso + ")") +
    ". En el navegador llegan mientras Notas Polo esté abierta o en segundo plano; con la app cerrada del todo solo la app de Android puede avisar.";
  if (!esAppNativa() && permiso === "granted") tdNotificar({ id: "prueba", hora: "", texto: "Así se verán tus avisos 🪷" });
});
const tdPantalla = document.getElementById("td-pantalla");
tdPantalla.checked = localStorage.getItem(CLAVE_TD_PANTALLA) === "1";
tdPantalla.addEventListener("change", () => {
  try { localStorage.setItem(CLAVE_TD_PANTALLA, tdPantalla.checked ? "1" : "0"); } catch (e) {}
  tdAplicarPantalla();
});
tdAplicarPantalla();

// ----- Al tocar un aviso se abre el destino correcto -----
function nativoEscuchar(plugin, evento, fn) {
  try {
    const p = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins[plugin];
    if (p && p.addListener) { p.addListener(evento, fn); return true; }
  } catch (e) {}
  try { if (Capacitor.addListener) { Capacitor.addListener(plugin, evento, fn); return true; } } catch (e) {}
  try { if (Capacitor.nativeCallback) { Capacitor.nativeCallback(plugin, "addListener", { eventName: evento }, fn); return true; } } catch (e) {}
  return false;
}
if (esAppNativa()) {
  nativoEscuchar("LocalNotifications", "localNotificationActionPerformed", (accion) => {
    const ex = (accion && accion.notification && accion.notification.extra) || {};
    poloAbrirDestino(ex.destino || (ex.tarea === TD_DIARIO.id ? "diario" : "tareas"));
    tdQuitarNotificaciones();
  });
}
if ("serviceWorker" in navigator && !ES_PANTALLA_EXTRA) {
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data && e.data.tipo === "polo-abrir") poloAbrirDestino(e.data.destino);
  });
}
// La notificación del navegador abre «index.html?abrir=diario» cuando la app estaba cerrada
try {
  const abrir = new URLSearchParams(location.search).get("abrir");
  if (abrir === "diario" || abrir === "tareas" || abrir === "cuentas") {
    history.replaceState(history.state, "", location.pathname + location.hash);
    poloAbrirDestino(abrir);
  }
} catch (e) {}
// App instalada en la PC: un atajo del icono (clic derecho) con la app ya abierta llega por aquí, sin recargar
try {
  if ("launchQueue" in window && window.launchQueue && window.launchQueue.setConsumer) {
    window.launchQueue.setConsumer((p) => {
      try {
        const destino = new URL(p.targetURL).searchParams.get("abrir");
        if (destino) poloAbrirDestino(destino);
      } catch (e) {}
    });
  }
} catch (e) {}

function actualizarPanelTareas() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    tdCargadas = false;
    tareasDiarias = [];
    if (tdSonando) tdParar();
  } else if (!tdCargadas && !tdCargando) {
    cargarTareasDiarias(); // también en segundo plano, para que las alarmas funcionen sin abrir esta página
  }
  if (panelTd.hidden) return;
  const dentro = sesionVigente();
  tdSinSesion.hidden = dentro;
  tdContenido.hidden = !dentro;
  dibujarTareasDiarias();
}

// Se llama al entrar a la página (desde mostrarSeccion); siempre vuelve a leer por si cambió en otro dispositivo
function entrarTareas() {
  panelTd.hidden = false;
  tdCargadas = false;
  dibujarTareasDiarias();
  actualizarPanelTareas();
  if (sesionVigente() && !tdCargando) cargarTareasDiarias();
}

// Las tareas se vuelven a leer cada 10 minutos (por si se cambiaron desde otro dispositivo)
setInterval(() => { if (sesionVigente() && !tdCargando && !tdSonando) cargarTareasDiarias(); }, 10 * 60 * 1000);

// La tarea nueva se escribe en un cuadro que se abre con «+ Nueva tarea»; horario y notificación son opciones que se activan ahí
const tdFormNueva = document.getElementById("td-nueva");
const tdChkHora = document.getElementById("td-chk-hora");
const tdChkAlarma = document.getElementById("td-chk-alarma");
const tdChkDiaria = document.getElementById("td-chk-diaria");
function tdAplicarOpciones() {
  if (tdChkAlarma.checked && !tdChkHora.checked) tdChkHora.checked = true; // la notificación necesita horario
  const diaria = tdChkDiaria.checked; // horario y notificación solo son para las obligatorias diarias
  tdChkHora.closest(".td-opciones").hidden = !diaria;
  tdHoraNueva.hidden = !diaria || !tdChkHora.checked;
  tdAlarmaNueva.hidden = !diaria || !(tdChkHora.checked && tdChkAlarma.checked);
}
function tdCerrarNueva() {
  tdNuevo.value = "";
  tdHoraNueva.value = "";
  tdChkHora.checked = false;
  tdChkAlarma.checked = false;
  tdChkDiaria.checked = true;
  tdAplicarOpciones();
  tdFormNueva.hidden = true;
  document.getElementById("td-abrir-nueva").hidden = false;
}
document.getElementById("td-abrir-nueva").addEventListener("click", () => {
  tdFormNueva.hidden = false;
  document.getElementById("td-abrir-nueva").hidden = true;
  tdNuevo.focus();
});
document.getElementById("td-cancelar-nueva").addEventListener("click", tdCerrarNueva);
tdChkHora.addEventListener("change", () => {
  if (!tdChkHora.checked) tdChkAlarma.checked = false;
  tdAplicarOpciones();
});
tdChkAlarma.addEventListener("change", tdAplicarOpciones);
tdChkDiaria.addEventListener("change", tdAplicarOpciones);
// «Crear nota»: abre la zona de Notas con su formulario de nueva nota
document.getElementById("td-crear-nota").addEventListener("click", () => {
  if (!sesionVigente()) { abrirLateral(); return; }
  mostrarSeccion("seccion-notas-imp");
  const zn = zonas.find((x) => x.cfg.seccion === "notas-imp");
  if (zn) zn.nuevoBtn.click();
});
// «Ver pendientes»: la lista de pendientes (con su botón de finalizar)
document.getElementById("td-ver-pend").addEventListener("click", () => mostrarSeccion("seccion-tareas-pend"));
// Engrane de arriba a la derecha: avisos en este dispositivo y pantalla encendida
const tdBtnConfig = document.getElementById("td-config");
const tdPanelConfig = document.getElementById("td-config-panel");
tdBtnConfig.addEventListener("click", () => {
  tdPanelConfig.hidden = !tdPanelConfig.hidden;
  tdBtnConfig.setAttribute("aria-expanded", tdPanelConfig.hidden ? "false" : "true");
});
tdAgregar.addEventListener("click", agregarTareaDiaria);
tdNuevo.addEventListener("keydown", (e) => { if (e.key === "Enter") agregarTareaDiaria(); });
document.getElementById("td-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarTareasDiarias().then(() => dibujarTareasDiarias());
  else actualizarPanelTareas();
});
document.getElementById("td-ir-login").addEventListener("click", abrirLateral);

