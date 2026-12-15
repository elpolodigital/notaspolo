// ---------- Deudas (hoja «Diario», columnas H a K) ----------
// Notas aparte (independientes de las anotaciones del Diario, columnas A a E): cada una guarda
// Nombre | Fecha (de creación) | Descripcion | Id en las columnas H, I, J y K de la hoja «Diario».
// Al marcar una deuda como finalizada se quita de aquí y pasa al Diario con la fecha de ese día.
const deEl = (id) => document.getElementById(id);
const panelDe = deEl("panel-deudas");
const deSinSesion = deEl("de-sin-sesion");
const deContenido = deEl("de-contenido");
const deEstado = deEl("de-estado");
const deChips = deEl("de-chips");
const deForm = deEl("de-form");
const deFormTitulo = deEl("de-form-titulo");
const deNombre = deEl("de-nombre");
const deCreada = deEl("de-creada");
const deFecha = deEl("de-fecha");
const deOrdenBtn = deEl("de-orden");
const deFinalizar = deEl("de-finalizar");
const deDescripcion = deEl("de-descripcion");
const deDestino = deEl("de-destino");
const deGuardar = deEl("de-guardar");
const deBorrar = deEl("de-borrar");
const deFormEstado = deEl("de-form-estado");

let deudas = []; // [{ id, nombre, fecha, descripcion, destino, autor, propia }]  (fecha = día de creación, aaaa-mm-dd; autor = correo del colaborador que la añadió)
// Cuenta colaboradora (por ejemplo tu mamá): solo puede ver Deudas, añadir deudas y modificar las que ella añadió
const deEsColab = () => !!(usuario && usuario.rol === "colaborador");
// Quién añadió una deuda, para mostrarlo en su recuadro ("" si la añadió un administrador)
function deAutorTexto(d) {
  if (!d.autor) return deEsColab() ? "Añadida por el dueño" : "";
  if (deEsColab()) return d.propia ? "La añadiste tú" : "Añadida por " + d.autor.split("@")[0];
  const c = deColabLista.find((x) => String(x.correo).toLowerCase() === String(d.autor).toLowerCase());
  return "Añadida por " + ((c && c.nombre) || d.autor.split("@")[0]);
}
let deCargadas = false;
let deEditando = null; // deuda abierta en la ventana (null = deuda nueva)

// Orden de la lista: "orden" = como se añadieron; "antiguas" = la deuda más vieja primero; "recientes" = la más nueva primero.
// Las deudas sin fecha de creación van al final en los dos órdenes por fecha.
let deOrden = "orden";
const DE_ORDENES = {
  orden: "⇅ Orden: como las añadí",
  antiguas: "⇅ Fecha: más antigua primero",
  recientes: "⇅ Fecha: más reciente primero",
};
function deudasOrdenadas() {
  if (deOrden === "orden") return deudas;
  const dir = deOrden === "antiguas" ? 1 : -1;
  return deudas
    .map((d, i) => ({ d, i }))
    .sort((a, b) => {
      if (!a.d.fecha && !b.d.fecha) return a.i - b.i;
      if (!a.d.fecha) return 1;
      if (!b.d.fecha) return -1;
      if (a.d.fecha === b.d.fecha) return a.i - b.i;
      return a.d.fecha < b.d.fecha ? -dir : dir;
    })
    .map((x) => x.d);
}
deOrdenBtn.addEventListener("click", () => {
  const claves = Object.keys(DE_ORDENES);
  deOrden = claves[(claves.indexOf(deOrden) + 1) % claves.length];
  dibujarChipsDe();
});

function dibujarChipsDe() {
  deOrdenBtn.textContent = DE_ORDENES[deOrden];
  deChips.innerHTML = "";
  deudasOrdenadas().forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-resumen";
    b.title = d.nombre;
    b.setAttribute("aria-label", "Ver o editar la deuda " + d.nombre);
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = "💸 " + d.nombre;
    const t = document.createElement("span");
    t.className = "ej-chip-desc";
    t.textContent = resumenCorto(d.descripcion, 70);
    const quien = deAutorTexto(d);
    if (quien) { const a = document.createElement("span"); a.className = "de-autor"; a.textContent = "👤 " + quien; t.appendChild(a); }
    if (d.fecha) {
      // ipFechaCorta («aaaa-mm-dd» -> «dd/mm/aaaa») está definida más abajo, en Información Primordial
      b.title = d.nombre + " (creada el " + ipFechaCorta(d.fecha) + ")";
      const f = document.createElement("span");
      f.className = "ej-chip-fecha";
      f.textContent = ipFechaCorta(d.fecha);
      b.append(n, f, t);
    } else {
      b.append(n, t);
    }
    b.addEventListener("click", () => abrirVisorDe(d));
    deChips.appendChild(b);
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir una deuda");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormDe(null));
  deChips.appendChild(nuevo);
}

// ----- Ventana para añadir / editar -----
const migDe = montarMigrar(deDestino, {
  accion: "migrar_drive",
  extra: { zona: "deuda" },
  obtener: () => deEditando,
  estado: deFormEstado,
});
function abrirFormDe(d) {
  deEditando = d;
  deFormTitulo.textContent = d ? "Editar deuda" : "Nueva deuda";
  deNombre.value = d ? d.nombre : "";
  deDescripcion.value = d ? d.descripcion : "";
  deDestino.value = (d && d.destino !== "drive") ? "sheets" : "drive";
  migDe.actualizar(d);
  // Fecha de creación: por defecto hoy, pero se puede poner la de la nota original (y cambiarla al editar)
  deCreada.hidden = true;
  deFecha.value = d ? d.fecha || "" : ipHoy();
  deFecha.max = ipHoy();
  deBorrar.hidden = !d || (deEsColab() && !d.propia); // una cuenta colaboradora solo borra las que ella añadió
  // Una deuda ajena (para la cuenta colaboradora) se abre solo para leer: sin «Guardar» y con los campos bloqueados
  const soloLeer = !!(d && deEsColab() && !d.propia);
  deGuardar.hidden = soloLeer;
  deNombre.readOnly = soloLeer;
  deDescripcion.readOnly = soloLeer;
  deFecha.disabled = soloLeer;
  if (soloLeer) deFormTitulo.textContent = "Deuda (solo lectura)";
  deFinalizar.hidden = !d || deEsColab(); // solo una deuda ya guardada se puede dar por finalizada (y solo el dueño)
  deFinalizar.disabled = false;
  deEl("de-tarea").closest("label").hidden = deEsColab(); // «Tareas por Terminar» es del dueño
  if (deEsColab()) deEl("de-tarea").value = "";
  setEstado(deFormEstado, "");
  deForm.hidden = false;
  deNombre.focus();
}
function cerrarFormDe() {
  deForm.hidden = true;
  deEditando = null;
}

async function guardarDe() {
  const nombre = deNombre.value.trim();
  if (!nombre) {
    setEstado(deFormEstado, "Escribe el nombre de la deuda", "error");
    return;
  }
  const editando = deEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  // Fecha de creación: la que se puso (puede ser anterior a hoy). Si se deja vacía: hoy al crear, o la que ya tenía al editar.
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(deFecha.value) ? deFecha.value : editando ? editando.fecha || "" : ipHoy();
  const d = { id, nombre, fecha, descripcion: deDescripcion.value.trim(), destino: deDestino.value };
  deGuardar.disabled = true;
  setEstado(deFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "deuda_editar" : "deuda_agregar", d);
    if (editando) deudas = deudas.map((x) => (x.id === id ? d : x));
    else deudas.push(d);
    if (!editando && tareaPedida("de-tarea")) await anotarTareaDeZona({ idRecuerdo: id, nombre, dia: ipHoy(), texto: d.descripcion, estadoId: "de-estado" });
    cerrarFormDe();
    dibujarChipsDe();
  } catch (err) {
    setEstado(deFormEstado, "Error: " + err.message, "error");
  } finally {
    deGuardar.disabled = false;
  }
}

async function borrarDe() {
  const d = deEditando;
  if (!d || !window.confirm("¿Eliminar la deuda «" + d.nombre + "»?")) return;
  deBorrar.disabled = true;
  setEstado(deFormEstado, "Eliminando…");
  try {
    await llamarNotas("deuda_borrar", { id: d.id });
    deudas = deudas.filter((x) => x.id !== d.id);
    cerrarFormDe();
    dibujarChipsDe();
  } catch (err) {
    setEstado(deFormEstado, "Error: " + err.message, "error");
  } finally {
    deBorrar.disabled = false;
  }
}

// «Marcar tarea como finalizada»: la deuda se quita de Deudas y pasa al Diario como «Tarea finalizada»,
// con la fecha de HOY (el día en que se presiona el botón). Primero se agrega al Diario y después se quita
// de Deudas; si algo falla a medias se puede volver a intentar sin que quede repetida en el Diario.
async function finalizarDe() {
  const d = deEditando;
  if (!d) return;
  if (!window.confirm("¿Dar por finalizada la deuda «" + d.nombre + "»? Se quitará de Deudas y pasará al Diario con la fecha de hoy.")) return;
  deFinalizar.disabled = true;
  setEstado(deFormEstado, "Finalizando…");
  try {
    await llamarNotas("deuda_finalizar", { id: d.id, fecha: ipHoy() });
    deudas = deudas.filter((x) => x.id !== d.id);
    diCargados = false; // el Diario se vuelve a leer al entrar y ya trae la nueva anotación
    cerrarFormDe();
    dibujarChipsDe();
    setEstado(deEstado, "Deuda finalizada ✓ (ya está en el Diario)", "ok");
  } catch (err) {
    deFinalizar.disabled = false;
    setEstado(deFormEstado, "Error: " + err.message + " — puedes volver a intentarlo", "error");
  }
}

// ----- Carga y sesión -----
async function cargarDeudas() {
  setEstado(deEstado, "Cargando…");
  try {
    const j = await llamarNotas("deuda_listar");
    deudas = Array.isArray(j.deudas) ? j.deudas : [];
    deCargadas = true;
    setEstado(deEstado, "");
    dibujarChipsDe();
  } catch (err) {
    setEstado(deEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelDeudas() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    deCargadas = false;
    deudas = [];
  }
  if (panelDe.hidden) return;
  const dentro = sesionVigente();
  deSinSesion.hidden = dentro;
  deContenido.hidden = !dentro;
  if (dentro) {
    if (!deCargadas) cargarDeudas();
    else dibujarChipsDe();
  } else {
    cerrarFormDe();
    dibujarChipsDe();
  }
}

// ----- Colaboradores (solo para el dueño): otras cuentas de Google que pueden ver Deudas y añadir deudas -----
let deColabLista = []; // [{ correo, nombre, desde }]
const deColabPanel = deEl("de-colab-panel");
const deColabLista_ = deEl("de-colab-lista");
const deColabEstado = deEl("de-colab-estado");
function dibujarColabDe() {
  deColabLista_.innerHTML = "";
  if (!deColabLista.length) {
    const v = document.createElement("p");
    v.textContent = "Todavía no hay colaboradores.";
    deColabLista_.appendChild(v);
    return;
  }
  deColabLista.forEach((c) => {
    const fila = document.createElement("div");
    fila.className = "de-colab-item";
    const t = document.createElement("span");
    t.textContent = (c.nombre ? c.nombre + " · " : "") + c.correo;
    const q = document.createElement("button");
    q.type = "button";
    q.className = "notas-btn proy-btn-borrar";
    q.textContent = "Quitar";
    q.addEventListener("click", () => quitarColabDe(c));
    fila.append(t, q);
    deColabLista_.appendChild(fila);
  });
}
async function cargarColabDe() {
  setEstado(deColabEstado, "Cargando…");
  try {
    const j = await llamarNotas("colaborador_listar");
    deColabLista = Array.isArray(j.colaboradores) ? j.colaboradores : [];
    setEstado(deColabEstado, "");
    dibujarColabDe();
    dibujarChipsDe(); // los recuadros muestran el nombre del colaborador
  } catch (err) {
    setEstado(deColabEstado, "Error: " + err.message + " — ¿ya pegaste el codigo.gs nuevo y publicaste una nueva versión?", "error");
  }
}
function abrirColabDe() {
  if (deEsColab()) return;
  deColabPanel.hidden = false;
  dibujarColabDe();
  cargarColabDe();
}
async function agregarColabDe() {
  const correo = deEl("de-colab-correo").value.trim();
  const nombre = deEl("de-colab-nombre").value.trim();
  if (!correo) { setEstado(deColabEstado, "Escribe el correo de Google de la persona", "error"); return; }
  setEstado(deColabEstado, "Guardando…");
  try {
    const j = await llamarNotas("colaborador_agregar", { correo, nombre });
    deColabLista = Array.isArray(j.colaboradores) ? j.colaboradores : deColabLista;
    deEl("de-colab-correo").value = "";
    deEl("de-colab-nombre").value = "";
    setEstado(deColabEstado, "Listo ✓ Esa persona ya puede entrar con su cuenta de Google y verá solo Deudas.", "ok");
    dibujarColabDe();
  } catch (err) {
    setEstado(deColabEstado, "Error: " + err.message, "error");
  }
}
async function quitarColabDe(c) {
  if (!window.confirm("¿Quitar a " + (c.nombre || c.correo) + "? Su sesión se cerrará en todos sus dispositivos. Las deudas que añadió se quedan.")) return;
  setEstado(deColabEstado, "Quitando…");
  try {
    const j = await llamarNotas("colaborador_quitar", { correo: c.correo });
    deColabLista = Array.isArray(j.colaboradores) ? j.colaboradores : [];
    setEstado(deColabEstado, "");
    dibujarColabDe();
    dibujarChipsDe();
  } catch (err) {
    setEstado(deColabEstado, "Error: " + err.message, "error");
  }
}
deEl("de-colab-abrir").addEventListener("click", abrirColabDe);
deEl("de-colab-cerrar").addEventListener("click", () => { deColabPanel.hidden = true; });
deEl("de-colab-agregar").addEventListener("click", agregarColabDe);

// Se llama al entrar a la página de Deudas (desde mostrarSeccion)
function entrarDeudas() {
  deColabPanel.hidden = true;
  cerrarFormDe();
  panelDe.hidden = false;
  dibujarChipsDe();
  actualizarPanelDeudas();
}
// Deudas es una página: aquí solo se cierra la ventana
function cerrarDeudas() {
  cerrarFormDe();
}

deEl("de-cerrar").addEventListener("click", cerrarDeudas);
deEl("de-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarDeudas();
  else actualizarPanelDeudas();
});
deEl("de-ir-login").addEventListener("click", () => {
  cerrarDeudas();
  abrirLateral();
});
deGuardar.addEventListener("click", guardarDe);
deFinalizar.addEventListener("click", finalizarDe);
deEl("de-cancelar").addEventListener("click", cerrarFormDe);
deBorrar.addEventListener("click", borrarDe);
// Esc cierra la ventana de la deuda
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelDe.hidden) return;
  if (!deForm.hidden) cerrarFormDe();
});

// ---------- Información Primordial (hoja «Informacion Primordial») ----------
// Notas con Nombre | Fecha | Descripcion | Id (la Id de la columna D se llena sola).
const ipEl = (id) => document.getElementById(id);
const panelIp = ipEl("panel-informacion");
const ipSinSesion = ipEl("ip-sin-sesion");
const ipContenido = ipEl("ip-contenido");
const ipEstado = ipEl("ip-estado");
const ipChips = ipEl("ip-chips");
const ipForm = ipEl("ip-form");
const ipFormTitulo = ipEl("ip-form-titulo");
const ipNombre = ipEl("ip-nombre");
const ipFecha = ipEl("ip-fecha");
const ipDescripcion = ipEl("ip-descripcion");
const ipDestino = ipEl("ip-destino");
const ipContador = ipEl("ip-contador");
const IP_LIMITE = 1000000; // tope de caracteres por texto (igual a LIMITE_TEXTO_LARGO del Apps Script; los largos van a Drive)
// Contador de caracteres de la descripción; avisa cuando queda poco espacio
function ipActualizarContador() {
  const largo = ipDescripcion.value.length;
  const resta = Math.max(0, IP_LIMITE - largo);
  ipContador.textContent = largo.toLocaleString("es-MX") + " / " + IP_LIMITE.toLocaleString("es-MX") + " caracteres" +
    (largo >= IP_LIMITE * 0.9 ? (resta === 0 ? " — límite alcanzado" : " — queda poco espacio (" + resta.toLocaleString("es-MX") + ")") : "");
  ipContador.className = "nt-contador" + (largo >= IP_LIMITE * 0.98 ? " nt-contador-error" : largo >= IP_LIMITE * 0.9 ? " nt-contador-aviso" : "");
}
ipDescripcion.addEventListener("input", ipActualizarContador);
const ipGuardar = ipEl("ip-guardar");
const ipBorrar = ipEl("ip-borrar");
const ipFormEstado = ipEl("ip-form-estado");

let informaciones = []; // [{ id, nombre, fecha, descripcion }]
let ipCargadas = false;
let ipEditando = null; // nota abierta en la ventana (null = nota nueva)

// Fecha de hoy como "aaaa-mm-dd" (formato del campo de fecha y de la hoja)
function ipHoy() {
  const n = new Date();
  return `${n.getFullYear()}-${dos(n.getMonth() + 1)}-${dos(n.getDate())}`;
}
// "aaaa-mm-dd" -> "dd/mm/aaaa" para mostrarla
function ipFechaCorta(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function dibujarChipsIp() {
  ipChips.innerHTML = "";
  informaciones.forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-resumen";
    b.title = d.nombre + (d.fecha ? " (" + ipFechaCorta(d.fecha) + ")" : "");
    b.setAttribute("aria-label", "Ver o editar la información " + d.nombre);
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = "⭐ " + d.nombre;
    const f = document.createElement("span");
    f.className = "ej-chip-fecha";
    f.textContent = ipFechaCorta(d.fecha);
    const t = document.createElement("span");
    t.className = "ej-chip-desc";
    t.textContent = resumenCorto(d.descripcion, 70);
    b.append(n, f, t);
    b.addEventListener("click", () => abrirVisorIp(d));
    ipChips.appendChild(b);
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir información primordial");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormIp(null));
  ipChips.appendChild(nuevo);
}

// ----- Ventana para añadir / editar -----
const migIp = montarMigrar(ipDestino, {
  accion: "migrar_drive",
  extra: { zona: "informacion" },
  obtener: () => ipEditando,
  estado: ipFormEstado,
});
function abrirFormIp(d) {
  ipEditando = d;
  ipFormTitulo.textContent = d ? "Editar información" : "Nueva información";
  ipNombre.value = d ? d.nombre : "";
  ipFecha.value = d && d.fecha ? d.fecha : ipHoy(); // si es nueva, empieza con la fecha de hoy
  ipDescripcion.value = d ? d.descripcion : "";
  ipDestino.value = (d && d.destino !== "drive") ? "sheets" : "drive";
  migIp.actualizar(d);
  ipActualizarContador();
  ipBorrar.hidden = !d;
  setEstado(ipFormEstado, "");
  ipForm.hidden = false;
  ipNombre.focus();
}
function cerrarFormIp() {
  ipForm.hidden = true;
  ipEditando = null;
}

async function guardarIp() {
  const nombre = ipNombre.value.trim();
  if (!nombre) {
    setEstado(ipFormEstado, "Escribe el nombre", "error");
    return;
  }
  const fecha = ipFecha.value || ipHoy();
  const editando = ipEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  const d = { id, nombre, fecha, descripcion: ipDescripcion.value.trim(), destino: ipDestino.value };
  ipGuardar.disabled = true;
  setEstado(ipFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "informacion_editar" : "informacion_agregar", d);
    if (editando) informaciones = informaciones.map((x) => (x.id === id ? d : x));
    else informaciones.push(d);
    if (!editando && tareaPedida("ip-tarea")) await anotarTareaDeZona({ idRecuerdo: id, nombre, dia: d.fecha, texto: d.descripcion, estadoId: "ip-estado" });
    cerrarFormIp();
    dibujarChipsIp();
  } catch (err) {
    setEstado(ipFormEstado, "Error: " + err.message, "error");
  } finally {
    ipGuardar.disabled = false;
  }
}

async function borrarIp() {
  const d = ipEditando;
  if (!d || !window.confirm("¿Eliminar «" + d.nombre + "»?")) return;
  ipBorrar.disabled = true;
  setEstado(ipFormEstado, "Eliminando…");
  try {
    await llamarNotas("informacion_borrar", { id: d.id });
    informaciones = informaciones.filter((x) => x.id !== d.id);
    cerrarFormIp();
    dibujarChipsIp();
  } catch (err) {
    setEstado(ipFormEstado, "Error: " + err.message, "error");
  } finally {
    ipBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarInformaciones() {
  setEstado(ipEstado, "Cargando…");
  try {
    const j = await llamarNotas("informacion_listar");
    informaciones = Array.isArray(j.informaciones) ? j.informaciones : [];
    ipCargadas = true;
    setEstado(ipEstado, "");
    dibujarChipsIp();
  } catch (err) {
    setEstado(ipEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelInformacion() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    ipCargadas = false;
    informaciones = [];
  }
  if (panelIp.hidden) return;
  const dentro = sesionVigente();
  ipSinSesion.hidden = dentro;
  ipContenido.hidden = !dentro;
  if (dentro) {
    if (!ipCargadas) cargarInformaciones();
    else dibujarChipsIp();
  } else {
    cerrarFormIp();
    dibujarChipsIp();
  }
}

// Se llama al entrar a la página de Información Primordial (desde mostrarSeccion)
function entrarInformacion() {
  cerrarFormIp();
  panelIp.hidden = false;
  dibujarChipsIp();
  actualizarPanelInformacion();
}
// Información Primordial es una página: aquí solo se cierra la ventana
function cerrarInformacion() {
  cerrarFormIp();
}

ipEl("ip-cerrar").addEventListener("click", cerrarInformacion);
ipEl("ip-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarInformaciones();
  else actualizarPanelInformacion();
});
ipEl("ip-ir-login").addEventListener("click", () => {
  cerrarInformacion();
  abrirLateral();
});
ipGuardar.addEventListener("click", guardarIp);
ipEl("ip-cancelar").addEventListener("click", cerrarFormIp);
ipBorrar.addEventListener("click", borrarIp);
// Esc cierra la ventana
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelIp.hidden) return;
  if (!ipForm.hidden) cerrarFormIp();
});

// ---------- Comandos (hoja «comandos») ----------
// Notas con Nombre | Fecha | Descripcion | Id (la Id de la columna D se llena sola).
const cmEl = (id) => document.getElementById(id);
const panelCm = cmEl("panel-comandos");
const cmSinSesion = cmEl("cm-sin-sesion");
const cmContenido = cmEl("cm-contenido");
const cmEstado = cmEl("cm-estado");
const cmChips = cmEl("cm-chips");
const cmForm = cmEl("cm-form");
const cmFormTitulo = cmEl("cm-form-titulo");
const cmNombre = cmEl("cm-nombre");
const cmFecha = cmEl("cm-fecha");
const cmDescripcion = cmEl("cm-descripcion");
const cmDestino = cmEl("cm-destino");
const cmGuardar = cmEl("cm-guardar");
const cmBorrar = cmEl("cm-borrar");
const cmFormEstado = cmEl("cm-form-estado");

let comandosLista = []; // [{ id, nombre, fecha, descripcion }]
let cmCargadas = false;
let cmEditando = null; // nota abierta en la ventana (null = nota nueva)

// Fecha de hoy como "aaaa-mm-dd" (formato del campo de fecha y de la hoja)
function cmHoy() {
  const n = new Date();
  return `${n.getFullYear()}-${dos(n.getMonth() + 1)}-${dos(n.getDate())}`;
}
// "aaaa-mm-dd" -> "dd/mm/aaaa" para mostrarla
function cmFechaCorta(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function dibujarChipsCm() {
  cmChips.innerHTML = "";
  comandosLista.forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chcm-resumen";
    b.title = d.nombre + (d.fecha ? " (" + cmFechaCorta(d.fecha) + ")" : "");
    b.setAttribute("aria-label", "Ver o editar el comando " + d.nombre);
    const n = document.createElement("span");
    n.className = "ej-chcm-nombre";
    n.textContent = "🎙️ " + d.nombre;
    const f = document.createElement("span");
    f.className = "ej-chcm-fecha";
    f.textContent = cmFechaCorta(d.fecha);
    const t = document.createElement("span");
    t.className = "ej-chcm-desc";
    t.textContent = resumenCorto(d.descripcion, 70);
    b.append(n, f, t);
    b.addEventListener("click", () => abrirVisorCm(d));
    cmChips.appendChild(b);
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chcm-nuevo";
  nuevo.setAttribute("aria-label", "Añadir un comando");
  nuevo.innerHTML = '<span class="ej-chcm-icono" aria-hidden="true">+</span><span class="ej-chcm-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormCm(null));
  cmChips.appendChild(nuevo);
}

// ----- Ventana para añadir / editar -----
const migCm = montarMigrar(cmDestino, {
  accion: "migrar_drive",
  extra: { zona: "comando" },
  obtener: () => cmEditando,
  estado: cmFormEstado,
});
function abrirFormCm(d) {
  cmEditando = d;
  cmFormTitulo.textContent = d ? "Editar comando" : "Nuevo comando";
  cmNombre.value = d ? d.nombre : "";
  cmFecha.value = d && d.fecha ? d.fecha : cmHoy(); // si es nueva, empieza con la fecha de hoy
  cmDescripcion.value = d ? d.descripcion : "";
  cmDestino.value = (d && d.destino !== "drive") ? "sheets" : "drive";
  migCm.actualizar(d);
  cmBorrar.hidden = !d;
  setEstado(cmFormEstado, "");
  cmForm.hidden = false;
  cmNombre.focus();
}
function cerrarFormCm() {
  cmForm.hidden = true;
  cmEditando = null;
}

async function guardarCm() {
  const nombre = cmNombre.value.trim();
  if (!nombre) {
    setEstado(cmFormEstado, "Escribe el nombre", "error");
    return;
  }
  const fecha = cmFecha.value || cmHoy();
  const editando = cmEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  const d = { id, nombre, fecha, descripcion: cmDescripcion.value.trim(), destino: cmDestino.value };
  cmGuardar.disabled = true;
  setEstado(cmFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "comando_editar" : "comando_agregar", d);
    if (editando) comandosLista = comandosLista.map((x) => (x.id === id ? d : x));
    else comandosLista.push(d);
    if (!editando && tareaPedida("cm-tarea")) await anotarTareaDeZona({ idRecuerdo: id, nombre, dia: d.fecha, texto: d.descripcion, estadoId: "cm-estado" });
    cerrarFormCm();
    dibujarChipsCm();
  } catch (err) {
    setEstado(cmFormEstado, "Error: " + err.message, "error");
  } finally {
    cmGuardar.disabled = false;
  }
}

async function borrarCm() {
  const d = cmEditando;
  if (!d || !window.confirm("¿Eliminar «" + d.nombre + "»?")) return;
  cmBorrar.disabled = true;
  setEstado(cmFormEstado, "Eliminando…");
  try {
    await llamarNotas("comando_borrar", { id: d.id });
    comandosLista = comandosLista.filter((x) => x.id !== d.id);
    cerrarFormCm();
    dibujarChipsCm();
  } catch (err) {
    setEstado(cmFormEstado, "Error: " + err.message, "error");
  } finally {
    cmBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarComandos() {
  setEstado(cmEstado, "Cargando…");
  try {
    const j = await llamarNotas("comando_listar");
    comandosLista = Array.isArray(j.comandosLista) ? j.comandosLista : [];
    cmCargadas = true;
    setEstado(cmEstado, "");
    dibujarChipsCm();
  } catch (err) {
    setEstado(cmEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelComandos() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    cmCargadas = false;
    comandosLista = [];
  }
  if (panelCm.hidden) return;
  const dentro = sesionVigente();
  cmSinSesion.hidden = dentro;
  cmContenido.hidden = !dentro;
  if (dentro) {
    if (!cmCargadas) cargarComandos();
    else dibujarChipsCm();
  } else {
    cerrarFormCm();
    dibujarChipsCm();
  }
}

// Se llama al entrar a la página de Comandos (desde mostrarSeccion)
function entrarComandos() {
  cerrarFormCm();
  panelCm.hidden = false;
  dibujarChipsCm();
  actualizarPanelComandos();
}
// Comandos es una página: aquí solo se cierra la ventana
function cerrarComandos() {
  cerrarFormCm();
}

cmEl("cm-cerrar").addEventListener("click", cerrarComandos);
cmEl("cm-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarComandos();
  else actualizarPanelComandos();
});
cmEl("cm-ir-login").addEventListener("click", () => {
  cerrarComandos();
  abrirLateral();
});
cmGuardar.addEventListener("click", guardarCm);
cmEl("cm-cancelar").addEventListener("click", cerrarFormCm);
cmBorrar.addEventListener("click", borrarCm);
// Esc cierra la ventana
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelCm.hidden) return;
  if (!cmForm.hidden) cerrarFormCm();
});

// ---------- Bazar (hoja «Bazar») ----------
// Registros con Nombre | Informacion | Categoria | Id (la Id de la columna D se llena sola).
// La categoría puede ser Bazar, Pedidos de Yeso o Ventas y decide en qué zona de la página se ve el registro:
// «Bazar» (arriba), «Pedidos de Yeso» (solo aparece si hay registros) o «Ventas» (zona nueva, al final).
const BZ_CATEGORIAS = ["Bazar", "Pedidos de Yeso", "Ventas"];
const bzEl = (id) => document.getElementById(id);
const panelBz = bzEl("panel-bazar");
const bzSinSesion = bzEl("bz-sin-sesion");
const bzContenido = bzEl("bz-contenido");
const bzEstado = bzEl("bz-estado");
const bzChips = bzEl("bz-chips");
const bzChipsYeso = bzEl("bz-chips-yeso");
const bzChipsVentas = bzEl("bz-chips-ventas");
const bzZonaYeso = bzEl("bz-zona-yeso");
const bzZonaVentas = bzEl("bz-zona-ventas");
const bzForm = bzEl("bz-form");
const bzFormTitulo = bzEl("bz-form-titulo");
const bzNombre = bzEl("bz-nombre");
const bzCategoria = bzEl("bz-categoria");
const bzInformacion = bzEl("bz-informacion");
const bzDestino = bzEl("bz-destino");
const bzGuardar = bzEl("bz-guardar");
const bzBorrar = bzEl("bz-borrar");
const bzFormEstado = bzEl("bz-form-estado");

let bazarLista = []; // [{ id, nombre, informacion, categoria }]
let bzCargadas = false;
let bzEditando = null; // registro abierto en la ventana (null = registro nuevo)

// Categoría válida de un registro (los que no traen una, o traen otra cosa, cuentan como «Bazar»)
function categoriaBz(d) {
  return d && BZ_CATEGORIAS.indexOf(d.categoria) !== -1 ? d.categoria : "Bazar";
}

// Dibuja en un contenedor los registros de una categoría. conAnadir: agrega el cuadro «+ Añadir»
// (que abre la ventana con esa categoría ya elegida).
function dibujarChipsBzEn(cont, categoria, conAnadir) {
  cont.innerHTML = "";
  bazarLista.filter((d) => categoriaBz(d) === categoria).forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-resumen";
    b.title = d.nombre;
    b.setAttribute("aria-label", "Ver o editar el registro " + d.nombre);
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = d.nombre;
    const t = document.createElement("span");
    t.className = "ej-chip-desc";
    t.textContent = resumenCorto(d.informacion, 70);
    b.append(n, t);
    b.addEventListener("click", () => abrirVisorBz(d));
    cont.appendChild(b);
  });
  if (!conAnadir) return;
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir un registro a " + categoria);
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormBz(null, categoria));
  cont.appendChild(nuevo);
}

function dibujarChipsBz() {
  dibujarChipsBzEn(bzChips, "Bazar", true);
  dibujarChipsBzEn(bzChipsVentas, "Ventas", true);
  dibujarChipsBzEn(bzChipsYeso, "Pedidos de Yeso", false);
  const dentro = sesionVigente();
  // Ventas se ve siempre que haya sesión; la de Pedidos de Yeso solo si ya hay registros con esa categoría
  bzZonaVentas.hidden = !dentro;
  bzZonaYeso.hidden = !dentro || !bazarLista.some((d) => categoriaBz(d) === "Pedidos de Yeso");
}

// ----- Ventana para añadir / editar -----
// categoriaInicial: la categoría que aparece elegida en un registro nuevo (por defecto «Bazar»)
const migBz = montarMigrar(bzDestino, {
  accion: "migrar_drive",
  extra: { zona: "bazar" },
  obtener: () => bzEditando,
  estado: bzFormEstado,
});
function abrirFormBz(d, categoriaInicial) {
  bzEditando = d;
  bzFormTitulo.textContent = d ? "Editar registro" : "Nuevo registro";
  bzNombre.value = d ? d.nombre : "";
  bzCategoria.value = d ? categoriaBz(d) : BZ_CATEGORIAS.indexOf(categoriaInicial) !== -1 ? categoriaInicial : "Bazar";
  bzInformacion.value = d ? d.informacion : "";
  bzDestino.value = (d && d.destino !== "drive") ? "sheets" : "drive";
  migBz.actualizar(d);
  bzBorrar.hidden = !d;
  setEstado(bzFormEstado, "");
  bzForm.hidden = false;
  // El formulario vive en la parte de arriba (zona Bazar): si se abrió desde Ventas, se baja/sube hasta él
  bzForm.scrollIntoView({ behavior: "smooth", block: "center" });
  bzNombre.focus({ preventScroll: true });
}
function cerrarFormBz() {
  bzForm.hidden = true;
  bzEditando = null;
}

async function guardarBz() {
  const nombre = bzNombre.value.trim();
  if (!nombre) {
    setEstado(bzFormEstado, "Escribe el nombre", "error");
    return;
  }
  const editando = bzEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  const categoria = BZ_CATEGORIAS.indexOf(bzCategoria.value) !== -1 ? bzCategoria.value : "Bazar";
  const d = { id, nombre, informacion: bzInformacion.value.trim(), categoria, destino: bzDestino.value };
  bzGuardar.disabled = true;
  setEstado(bzFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "bazar_editar" : "bazar_agregar", d);
    if (editando) bazarLista = bazarLista.map((x) => (x.id === id ? d : x));
    else bazarLista.push(d);
    if (!editando && tareaPedida("bz-tarea")) await anotarTareaDeZona({ idRecuerdo: id, nombre, dia: "", texto: d.informacion, estadoId: "bz-estado" });
    cerrarFormBz();
    dibujarChipsBz();
  } catch (err) {
    setEstado(bzFormEstado, "Error: " + err.message, "error");
  } finally {
    bzGuardar.disabled = false;
  }
}

async function borrarBz() {
  const d = bzEditando;
  if (!d || !window.confirm("¿Eliminar «" + d.nombre + "»?")) return;
  bzBorrar.disabled = true;
  setEstado(bzFormEstado, "Eliminando…");
  try {
    await llamarNotas("bazar_borrar", { id: d.id });
    bazarLista = bazarLista.filter((x) => x.id !== d.id);
    cerrarFormBz();
    dibujarChipsBz();
  } catch (err) {
    setEstado(bzFormEstado, "Error: " + err.message, "error");
  } finally {
    bzBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarBazar() {
  setEstado(bzEstado, "Cargando…");
  try {
    const j = await llamarNotas("bazar_listar");
    bazarLista = Array.isArray(j.bazarLista) ? j.bazarLista : [];
    bzCargadas = true;
    setEstado(bzEstado, "");
    dibujarChipsBz();
  } catch (err) {
    setEstado(bzEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelBazar() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    bzCargadas = false;
    bazarLista = [];
  }
  if (panelBz.hidden) return;
  const dentro = sesionVigente();
  bzSinSesion.hidden = dentro;
  bzContenido.hidden = !dentro;
  if (dentro) {
    if (!bzCargadas) cargarBazar();
    else dibujarChipsBz();
  } else {
    cerrarFormBz();
    dibujarChipsBz();
  }
}

// Se llama al entrar a la página de Bazar (desde mostrarSeccion)
function entrarBazar(tab) {
  cerrarFormBz();
  panelBz.hidden = false;
  bzMostrarTab(tab || "Bazar");
  dibujarChipsBz();
  actualizarPanelBazar();
}

// Botones de arriba de Bazar: Bazar | Pedidos de Yeso | Ventas. Cada uno es su propia pantalla (las otras dos se ocultan).
// (Pedidos de Yeso y Ventas siguen siendo las mismas zonas de siempre; solo cambia que ya no se ven juntas.)
var bzTab = "Bazar";
const bzPestanas = Array.from(document.querySelectorAll("#bz-pestanas [data-bz-tab]"));
const bzPaginas = { "Bazar": bzEl("bz-pag-bazar"), "Pedidos de Yeso": bzEl("bz-pag-yeso"), "Ventas": bzEl("bz-pag-ventas") };
function bzMostrarTab(nombre) {
  bzTab = bzPaginas[nombre] ? nombre : "Bazar";
  Object.keys(bzPaginas).forEach((k) => { bzPaginas[k].hidden = k !== bzTab; });
  bzPestanas.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.bzTab === bzTab)));
  navRegistrar();
}
bzPestanas.forEach((b) => b.addEventListener("click", () => { bzMostrarTab(b.dataset.bzTab); window.scrollTo({ top: 0 }); }));
// Trabajo: botones tipo píldora «Trabajo | Yeso | Programación». Cada uno es su propia pantalla (las otras se ocultan).
// El «+» de la cabecera crea una nota en la pestaña que esté abierta.
var trTab = "trabajo";
const trPestanas = Array.from(document.querySelectorAll("#tr-pestanas [data-tr-tab]"));
const trPaginas = {
  "trabajo": document.getElementById("tr-pag-trabajo"),
  "trabajo-yeso": document.getElementById("tr-pag-trabajo-yeso"),
  "trabajo-programacion": document.getElementById("tr-pag-trabajo-programacion"),
  "trabajo-pendientes": document.getElementById("tr-pag-trabajo-pendientes"),
};
function trMostrarTab(nombre) {
  if (!trPaginas[nombre]) nombre = "trabajo";
  if (nombre !== trTab && !confirmarAbandonoEdicion()) return; // hay una nota a medias en la pestaña actual
  trTab = nombre;
  Object.keys(trPaginas).forEach((k) => { trPaginas[k].hidden = k !== trTab; });
  trPestanas.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.trTab === trTab)));
  if (typeof actualizarNotarios === "function") actualizarNotarios();
}
trPestanas.forEach((b) => b.addEventListener("click", () => trMostrarTab(b.dataset.trTab)));
document.getElementById("trabajo-mas").addEventListener("click", () => {
  if (!sesionVigente()) { abrirLateral(); return; }
  const z = zonas.find((x) => x.cfg.seccion === trTab);
  if (z) z.nuevoBtn.click();
});

// Bazar es una página: aquí solo se cierra la ventana
function cerrarBazar() {
  cerrarFormBz();
}

bzEl("bz-cerrar").addEventListener("click", cerrarBazar);
bzEl("bz-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarBazar();
  else actualizarPanelBazar();
});
bzEl("bz-ir-login").addEventListener("click", () => {
  cerrarBazar();
  abrirLateral();
});
bzGuardar.addEventListener("click", guardarBz);
bzEl("bz-cancelar").addEventListener("click", cerrarFormBz);
bzBorrar.addEventListener("click", borrarBz);
// Esc cierra la ventana
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelBz.hidden) return;
  if (!bzForm.hidden) cerrarFormBz();
});

