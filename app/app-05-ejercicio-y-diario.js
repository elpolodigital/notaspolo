// ---------- Ejercicio (hoja «Ejercicio» de Google Sheets) ----------
// Calendario aparte del principal: cada día guarda los ejercicios que hiciste (Nombre | Fecha | Descripcion | Id).
const ejEl = (id) => document.getElementById(id);
const panelEj = ejEl("panel-ejercicio");
const ejSinSesion = ejEl("ej-sin-sesion");
const ejContenido = ejEl("ej-contenido");
const ejEstado = ejEl("ej-estado");
const ejSelMes = ejEl("ej-mes");
const ejSelAnio = ejEl("ej-anio");
const ejAnterior = ejEl("ej-anterior");
const ejSiguiente = ejEl("ej-siguiente");
const ejCuad = ejEl("ej-cuadricula");
const ejDiaPanel = ejEl("ej-dia");
const ejDiaTitulo = ejEl("ej-dia-titulo");
const ejDiaEstado = ejEl("ej-dia-estado");
const ejChips = ejEl("ej-chips");
const ejForm = ejEl("ej-form");
const ejFormTitulo = ejEl("ej-form-titulo");
const ejNombre = ejEl("ej-nombre");
const ejDescripcion = ejEl("ej-descripcion");
const ejDestino = ejEl("ej-destino");
const ejGuardar = ejEl("ej-guardar");
const ejBorrar = ejEl("ej-borrar");
const ejFormEstado = ejEl("ej-form-estado");

let ejercicios = []; // [{ id, nombre, fecha: "AAAA-MM-DD", descripcion }]
let ejCargados = false;
let ejMes = new Date().getMonth();
let ejAnio = new Date().getFullYear();
let ejDia = null; // día abierto en el submenú
let ejEditando = null; // ejercicio abierto en la ventana (null = ejercicio nuevo)

MESES.forEach((n, i) => ejSelMes.add(new Option(n, i)));
for (let a = ANIO_MIN; a <= ANIO_MAX; a++) ejSelAnio.add(new Option(a, a));

const ejDeDia = (fecha) => ejercicios.filter((e) => e.fecha === fecha);

// ----- Calendario de ejercicio (igual al principal, pero con sus propios datos) -----
function dibujarCalendarioEj() {
  ejSelMes.value = ejMes;
  ejSelAnio.value = ejAnio;
  ejAnterior.disabled = ejAnio === ANIO_MIN && ejMes === 0;
  ejSiguiente.disabled = ejAnio === ANIO_MAX && ejMes === 11;
  ejCuad.innerHTML = "";
  DIAS.forEach((d) => {
    const el = document.createElement("div");
    el.className = "cal-dia-semana";
    el.textContent = d;
    ejCuad.appendChild(el);
  });
  const ahora = new Date();
  const primerDia = (new Date(ejAnio, ejMes, 1).getDay() + 6) % 7;
  const diasEnMes = new Date(ejAnio, ejMes + 1, 0).getDate();
  for (let i = 0; i < primerDia; i++) {
    const vacio = document.createElement("div");
    vacio.className = "cal-dia vacio";
    ejCuad.appendChild(vacio);
  }
  for (let d = 1; d <= diasEnMes; d++) {
    const fecha = claveFecha(ejAnio, ejMes, d);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "cal-dia";
    el.textContent = d;
    el.dataset.fecha = fecha;
    if ((primerDia + d - 1) % 7 >= 5) el.classList.add("finde");
    if (d === ahora.getDate() && ejMes === ahora.getMonth() && ejAnio === ahora.getFullYear()) el.classList.add("hoy");
    if (fecha === ejDia) el.classList.add("seleccionado");
    if (ejDeDia(fecha).length) el.classList.add("con-datos");
    el.addEventListener("click", () => abrirDiaEj(fecha));
    ejCuad.appendChild(el);
  }
}

function ejCambiarMes(delta) {
  ejMes += delta;
  if (ejMes < 0) { ejMes = 11; ejAnio--; }
  if (ejMes > 11) { ejMes = 0; ejAnio++; }
  ejAnio = Math.max(ANIO_MIN, Math.min(ANIO_MAX, ejAnio));
  dibujarCalendarioEj();
}

// ----- Submenú del día: un botón cuadrado por ejercicio + un "+" para añadir -----
function dibujarChipsEj() {
  ejChips.innerHTML = "";
  ejDeDia(ejDia).forEach((e) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip";
    b.title = e.nombre;
    b.setAttribute("aria-label", "Ver o editar el ejercicio " + e.nombre);
    b.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">💪</span><span class="ej-chip-nombre"></span>';
    b.querySelector(".ej-chip-nombre").textContent = e.nombre;
    b.addEventListener("click", () => abrirVisorEj(e));
    ejChips.appendChild(b);
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir un ejercicio");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormEj(null));
  ejChips.appendChild(nuevo);
}

function abrirDiaEj(fecha) {
  ejDia = fecha;
  ejDiaTitulo.textContent = textoFecha(fecha);
  setEstado(ejDiaEstado, "");
  dibujarChipsEj();
  ejDiaPanel.hidden = false;
  dibujarCalendarioEj();
}
function cerrarDiaEj() {
  cerrarFormEj();
  ejDiaPanel.hidden = true;
  ejDia = null;
  dibujarCalendarioEj();
}

// ----- Ventana para añadir / editar -----
const migEj = montarMigrar(ejDestino, {
  accion: "migrar_drive",
  extra: { zona: "ejercicio" },
  obtener: () => ejEditando,
  estado: ejFormEstado,
});
function abrirFormEj(e) {
  ejEditando = e;
  ejFormTitulo.textContent = e ? "Editar ejercicio" : "Nuevo ejercicio";
  ejNombre.value = e ? e.nombre : "";
  ejDescripcion.value = e ? e.descripcion : "";
  ejDestino.value = (e && e.destino !== "drive") ? "sheets" : "drive";
  migEj.actualizar(e);
  ejBorrar.hidden = !e;
  setEstado(ejFormEstado, "");
  ejForm.hidden = false;
  ejNombre.focus();
}
function cerrarFormEj() {
  ejForm.hidden = true;
  ejEditando = null;
}

async function guardarEj() {
  const nombre = ejNombre.value.trim();
  if (!nombre) {
    setEstado(ejFormEstado, "Escribe el nombre del ejercicio", "error");
    return;
  }
  const editando = ejEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  const e = { id, nombre, fecha: editando ? editando.fecha : ejDia, descripcion: ejDescripcion.value.trim(), destino: ejDestino.value };
  ejGuardar.disabled = true;
  setEstado(ejFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "ejercicio_editar" : "ejercicio_agregar", e);
    if (editando) ejercicios = ejercicios.map((x) => (x.id === id ? e : x));
    else ejercicios.push(e);
    if (!editando && tareaPedida("ej-tarea")) await anotarTareaDeZona({ idRecuerdo: id, nombre, dia: e.fecha, texto: e.descripcion, estadoId: "ej-dia-estado" });
    cerrarFormEj();
    dibujarChipsEj();
    dibujarCalendarioEj();
  } catch (err) {
    setEstado(ejFormEstado, "Error: " + err.message, "error");
  } finally {
    ejGuardar.disabled = false;
  }
}

async function borrarEj() {
  const e = ejEditando;
  if (!e || !window.confirm("¿Eliminar el ejercicio «" + e.nombre + "»?")) return;
  ejBorrar.disabled = true;
  setEstado(ejFormEstado, "Eliminando…");
  try {
    await llamarNotas("ejercicio_borrar", { id: e.id });
    ejercicios = ejercicios.filter((x) => x.id !== e.id);
    cerrarFormEj();
    dibujarChipsEj();
    dibujarCalendarioEj();
  } catch (err) {
    setEstado(ejFormEstado, "Error: " + err.message, "error");
  } finally {
    ejBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarEjercicios() {
  setEstado(ejEstado, "Cargando…");
  try {
    const j = await llamarNotas("ejercicio_listar");
    ejercicios = Array.isArray(j.ejercicios) ? j.ejercicios : [];
    ejCargados = true;
    setEstado(ejEstado, "");
    dibujarCalendarioEj();
    if (ejDia) dibujarChipsEj();
    // El Diario también muestra los ejercicios hechos cada día
    dibujarCalendarioDi();
    if (diDia) dibujarChipsDi();
  } catch (err) {
    setEstado(ejEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelEjercicio() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla (el Diario también usa estos ejercicios)
    ejCargados = false;
    ejercicios = [];
  }
  if (panelEj.hidden) return;
  const dentro = sesionVigente();
  ejSinSesion.hidden = dentro;
  ejContenido.hidden = !dentro;
  if (dentro) {
    if (!ejCargados) cargarEjercicios();
  } else {
    ejCargados = false;
    ejercicios = [];
    cerrarDiaEj();
  }
}

// Se llama al entrar a la página de Ejercicio (desde mostrarSeccion)
function entrarEjercicio() {
  const ahora = new Date();
  ejMes = ahora.getMonth(); // siempre abre en el mes actual
  ejAnio = ahora.getFullYear();
  ejDia = null;
  ejDiaPanel.hidden = true;
  cerrarFormEj();
  panelEj.hidden = false;
  dibujarCalendarioEj();
  actualizarPanelEjercicio();
}
// Ejercicio ya es una página: aquí solo se cierran el formulario y el submenú del día
function cerrarEjercicio() {
  cerrarFormEj();
  ejDiaPanel.hidden = true;
  ejDia = null;
}

ejEl("ej-cerrar").addEventListener("click", cerrarEjercicio);
ejEl("ej-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarEjercicios();
  else actualizarPanelEjercicio();
});
ejEl("ej-ir-login").addEventListener("click", () => {
  cerrarEjercicio();
  abrirLateral();
});
ejAnterior.addEventListener("click", () => ejCambiarMes(-1));
ejSiguiente.addEventListener("click", () => ejCambiarMes(1));
ejEl("ej-hoy").addEventListener("click", () => {
  const ahora = new Date();
  ejMes = ahora.getMonth();
  ejAnio = ahora.getFullYear();
  dibujarCalendarioEj();
});
ejSelMes.addEventListener("change", () => { ejMes = Number(ejSelMes.value); dibujarCalendarioEj(); });
ejSelAnio.addEventListener("change", () => { ejAnio = Number(ejSelAnio.value); dibujarCalendarioEj(); });
ejEl("ej-dia-volver").addEventListener("click", cerrarDiaEj);
ejGuardar.addEventListener("click", guardarEj);
ejEl("ej-cancelar").addEventListener("click", cerrarFormEj);
ejBorrar.addEventListener("click", borrarEj);
// Esc cierra primero la ventana y luego el submenú del día
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelEj.hidden) return;
  if (!ejForm.hidden) cerrarFormEj();
  else if (!ejDiaPanel.hidden) cerrarDiaEj();
});

// ---------- Diario (hoja «Diario» de Google Sheets) ----------
// Calendario aparte del principal: cada día guarda los diarios que hiciste (Nombre | Fecha | Descripcion | Id).
const diEl = (id) => document.getElementById(id);
const panelDi = diEl("panel-diario");
const diSinSesion = diEl("di-sin-sesion");
const diContenido = diEl("di-contenido");
const diEstado = diEl("di-estado");
const diSelMes = diEl("di-mes");
const diSelAnio = diEl("di-anio");
const diAnterior = diEl("di-anterior");
const diSiguiente = diEl("di-siguiente");
const diCuad = diEl("di-cuadricula");
const diDiaPanel = diEl("di-dia");
const diDiaTitulo = diEl("di-dia-titulo");
const diDiaEstado = diEl("di-dia-estado");
const diChips = diEl("di-chips");
const diForm = diEl("di-form");
const diFormTitulo = diEl("di-form-titulo");
const diNombre = diEl("di-nombre");
const diDescripcion = diEl("di-descripcion");
const diDestino = diEl("di-destino");
const diTipoCampo = diEl("di-tipo-campo");
const diTipo = diEl("di-tipo");
const diFav = diEl("di-fav"); // botón pequeño ⭐ (junto al título)
const diClase = diEl("di-clase"); // Nota | Notario
const diExtraCampo = diEl("di-extra-campo"); // «Trabajo o tarea por terminar»
const diDescCampo = diEl("di-desc-campo");
const diNtZona = diEl("di-notario-zona"); // en un notario: recuadros de sus notas, en lugar del texto
const diNtAviso = diEl("di-notario-aviso");
const diNtUso = diEl("di-notario-uso");
const diNtGrid = diEl("di-notario-grid");
let diNotarioEd = null; // notario abierto en la ventana (null = una anotación normal)
const diFechaCreada = diEl("di-fecha-creada");
const diFechaModif = diEl("di-fecha-modif");
let diFavForm = false; // estado de la ⭐ en el formulario abierto
let diCreadaNueva = ""; // fecha y hora con que se está registrando una anotación nueva
const diGuardar = diEl("di-guardar");
const diCancelar = diEl("di-cancelar");
const diBorrar = diEl("di-borrar");
const diFormEstado = diEl("di-form-estado");
const diEjSub = diEl("di-ejercicios");
const diEjTitulo = diEl("di-ej-titulo");
const diEjChips = diEl("di-ej-chips");
const diEjDetalle = diEl("di-ej-detalle");

let diarios = []; // [{ id, nombre, fecha: "AAAA-MM-DD", descripcion }]
let diCargados = false;
let diMes = new Date().getMonth();
let diAnio = new Date().getFullYear();
let diDia = null; // día abierto en el submenú
let diEditando = null; // anotación abierto en la ventana (null = anotación nuevo)

// El Diario solo se puede explorar del 2 de febrero de 1999 al 2 de febrero de 2099
const DI_FECHA_MIN = "1999-02-02";
const DI_FECHA_MAX = "2099-02-02";
const DI_ANIO_MIN = Number(DI_FECHA_MIN.slice(0, 4));
const DI_ANIO_MAX = Number(DI_FECHA_MAX.slice(0, 4));

MESES.forEach((n, i) => diSelMes.add(new Option(n, i)));
for (let a = DI_ANIO_MIN; a <= DI_ANIO_MAX; a++) diSelAnio.add(new Option(a, a));

const diFechaValida = (fecha) => fecha >= DI_FECHA_MIN && fecha <= DI_FECHA_MAX;
// Un mes se puede ver si al menos uno de sus días está dentro del rango
function diMesValido(a, m) {
  const ultimo = new Date(a, m + 1, 0).getDate();
  return claveFecha(a, m, ultimo) >= DI_FECHA_MIN && claveFecha(a, m, 1) <= DI_FECHA_MAX;
}
// Si el mes/año elegido queda fuera del rango, se lleva al más cercano permitido
function ajustarMesDi() {
  if (claveFecha(diAnio, diMes, 1) > DI_FECHA_MAX) {
    diAnio = DI_ANIO_MAX;
    diMes = Number(DI_FECHA_MAX.slice(5, 7)) - 1;
  } else if (!diMesValido(diAnio, diMes)) {
    diAnio = DI_ANIO_MIN;
    diMes = Number(DI_FECHA_MIN.slice(5, 7)) - 1;
  }
}

const diDeDia = (fecha) => diarios.filter((e) => e.fecha === fecha);

// Notarios del Diario: viven en la zona «diario» y su fecha dice a qué día pertenecen («dd/mm/aaaa hh:mm» → «AAAA-MM-DD»)
function diDiaDeNotario(n) {
  const f = String((n && n.fecha) || "").trim().split(" ")[0];
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(f);
  if (m) return claveFecha(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : "";
}
function ntDeDia(fecha) {
  if (typeof NT === "undefined" || !NT || !Array.isArray(NT.lista)) return [];
  return NT.lista.filter((n) => n.zona === "diario" && diDiaDeNotario(n) === fecha);
}
// Lo llama ntDibujarTodo cuando cambian los notarios (se crea una nota, se borra, se vuelven a leer…)
function diRedibujarNotarios() {
  if (diNotarioEd) diNotarioEd = ntPorId(diNotarioEd.id) || diNotarioEd;
  dibujarCalendarioDi();
  if (diDia) dibujarChipsDi();
  if (!diForm.hidden && diNotarioEd) { dibujarNotarioZonaDi(); dibujarFechasDi(null); }
}

// ----- Notario Principal: el notario fijo de cada día del Diario -----
// Son notas sueltas y breves de lo que pasa durante el día, en tiempo real. Se crea solo la primera vez que hace falta
// (al tocar su recuadro en un día, o al archivar una tarea completada). Aquí llegan las tareas completadas con su nota.
const NP_NOMBRE = "Notario Principal";
const NP_DESCRIPCION = "Notas sueltas de lo que hago y sucede durante el día, en tiempo real.";
const npCreando = {}; // «AAAA-MM-DD» -> promesa (evita crear dos principales del mismo día a la vez)
const npEsPrincipal = (n) => !!n && n.zona === "diario" && String(n.nombre || "").trim().toLowerCase() === NP_NOMBRE.toLowerCase();
const npDeDia = (fecha) => ntDeDia(fecha).find(npEsPrincipal) || null;

// Los notarios solo se leen cuando se ve una zona con notarios: aquí se asegura que ya estén leídos
async function npCargarNotarios() {
  if (NT.cargados) return;
  for (let i = 0; i < 60 && NT.cargando; i++) await new Promise((r) => setTimeout(r, 250));
  if (!NT.cargados) await ntCargar();
  if (!NT.cargados) throw new Error("No se pudieron leer los notarios");
}

// Devuelve el Notario Principal de ese día; si aún no existe, lo crea
function npAsegurar(fecha) {
  if (npCreando[fecha]) return npCreando[fecha];
  npCreando[fecha] = (async () => {
    try {
      await npCargarNotarios();
      let n = npDeDia(fecha);
      if (n) return n;
      // Antes de crearlo se vuelve a leer, por si ya lo creó otro dispositivo
      NT.cargados = false;
      await npCargarNotarios();
      n = npDeDia(fecha);
      if (n) return n;
      const hora = selloFechaHora().split(" ")[1];
      const nuevo = { id: ntNuevoId(), zona: "diario", nombre: NP_NOMBRE, descripcion: NP_DESCRIPCION, fecha: diFechaDeDia(fecha) + " " + hora, destino: "drive", limite: NT_LIMITE, notas: [] };
      await llamarNotas("notario_agregar", { id: nuevo.id, zona: "diario", nombre: nuevo.nombre, descripcion: nuevo.descripcion, fecha: nuevo.fecha, destino: "drive" });
      NT.lista.push(nuevo);
      return nuevo;
    } finally {
      delete npCreando[fecha];
    }
  })();
  return npCreando[fecha];
}

// Escribe una nota suelta (con la hora de ahora) en el Notario Principal de ese día
async function npAnotar(fecha, titulo, texto) {
  const n = await npAsegurar(fecha);
  const nota = { id: ntNuevoId(), fecha: selloFechaHora(), nombre: ntLimpiarNombre(titulo), texto: ntLimpiar(texto) };
  if (!nota.texto) throw new Error("La nota está vacía");
  if (ntLargo(n.notas.concat([nota])) > ntLimiteDe(n)) throw new Error("El Notario Principal de ese día ya no tiene espacio");
  await llamarNotas("notario_nota_guardar", { id: n.id, notaId: nota.id, fecha: nota.fecha, nombre: nota.nombre, texto: nota.texto });
  n.notas.push(nota);
  ntDibujarTodo();
  return nota;
}

// Recuadro «Notario Principal» del día abierto: se crea al tocarlo si aún no existe
async function abrirPrincipalDi() {
  const fecha = diDia;
  if (!fecha) return;
  let n = npDeDia(fecha);
  if (!n) {
    setEstado(diDiaEstado, "Preparando el Notario Principal…");
    try {
      n = await npAsegurar(fecha);
    } catch (err) {
      setEstado(diDiaEstado, "Error: " + err.message, "error");
      return;
    }
    setEstado(diDiaEstado, "");
    if (diDia === fecha) { dibujarChipsDi(); dibujarCalendarioDi(); }
  }
  if (diDia !== fecha) return;
  abrirFormNotarioDi(n);
}

// Un trabajo recién finalizado aparece en el Diario sin tener que recargar
// (si el Diario aún no se ha leído, se leerá completo al abrirlo)
function registrarTerminadoEnDiario(e) {
  if (!diCargados) return;
  if (!diarios.some((x) => x.id === e.id)) diarios.push(e);
  dibujarCalendarioDi();
  if (diDia) dibujarChipsDi();
}

// ----- Calendario de anotación (igual al principal, pero con sus propios datos) -----
function dibujarCalendarioDi() {
  ajustarMesDi();
  diSelMes.value = diMes;
  diSelAnio.value = diAnio;
  // Los meses que quedan fuera del rango (en 1999 y 2099) no se pueden elegir
  Array.from(diSelMes.options).forEach((o) => { o.disabled = !diMesValido(diAnio, Number(o.value)); });
  const mAnt = diMes === 0 ? 11 : diMes - 1;
  const aAnt = diMes === 0 ? diAnio - 1 : diAnio;
  const mSig = diMes === 11 ? 0 : diMes + 1;
  const aSig = diMes === 11 ? diAnio + 1 : diAnio;
  diAnterior.disabled = !diMesValido(aAnt, mAnt);
  diSiguiente.disabled = !diMesValido(aSig, mSig);
  diCuad.innerHTML = "";
  DIAS.forEach((d) => {
    const el = document.createElement("div");
    el.className = "cal-dia-semana";
    el.textContent = d;
    diCuad.appendChild(el);
  });
  const ahora = new Date();
  const primerDia = (new Date(diAnio, diMes, 1).getDay() + 6) % 7;
  const diasEnMes = new Date(diAnio, diMes + 1, 0).getDate();
  for (let i = 0; i < primerDia; i++) {
    const vacio = document.createElement("div");
    vacio.className = "cal-dia vacio";
    diCuad.appendChild(vacio);
  }
  for (let d = 1; d <= diasEnMes; d++) {
    const fecha = claveFecha(diAnio, diMes, d);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "cal-dia";
    el.textContent = d;
    el.dataset.fecha = fecha;
    if ((primerDia + d - 1) % 7 >= 5) el.classList.add("finde");
    if (d === ahora.getDate() && diMes === ahora.getMonth() && diAnio === ahora.getFullYear()) el.classList.add("hoy");
    if (fecha === diDia) el.classList.add("seleccionado");
    if (diDeDia(fecha).length || ejDeDia(fecha).length || ntDeDia(fecha).length) el.classList.add("con-datos");
    if (!diFechaValida(fecha)) {
      // Fuera del rango permitido (antes del 2/2/1999 o después del 2/2/2099)
      el.disabled = true;
      el.classList.add("fuera-rango");
    } else el.addEventListener("click", () => abrirDiaDi(fecha));
    diCuad.appendChild(el);
  }
  dibujarNotarioHoyDi(); // y el Notario Principal de hoy, debajo del calendario
}

// ----- Zona de abajo del calendario: Notario Principal del día de hoy -----
// Muestra las notas del Notario Principal de hoy (la más reciente primero) y un recuadro «Añadir».
// Si hoy aún no tiene Notario Principal, se crea al tocar «Añadir».
function dibujarNotarioHoyDi() {
  const grid = document.getElementById("di-hoy-grid");
  if (!grid) return;
  const fecha = new Date();
  const hoy = claveFecha(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const rotulo = document.getElementById("di-hoy-fecha");
  if (rotulo) rotulo.textContent = textoFecha(hoy);
  const estado = document.getElementById("di-hoy-estado");
  grid.innerHTML = "";
  const cargados = typeof NT !== "undefined" && NT && NT.cargados;
  if (!cargados) {
    setEstado(estado, "Cargando notario…");
    return;
  }
  setEstado(estado, "");
  const n = npDeDia(hoy);
  if (n) {
    n.notas.slice().reverse().forEach((nota) => {
      const primera = String(nota.texto || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "Sin texto";
      const titulo = nota.nombre || (primera.length > 40 ? primera.slice(0, 40) + "…" : primera);
      const b = nvCrearChip(titulo, nota.fecha ? String(nota.fecha).split(" ")[0] : "", resumenCorto(String(nota.texto || ""), 90), "", "nt-pag-chip");
      b.setAttribute("aria-label", "Ver o editar esta nota del " + NP_NOMBRE + " de hoy");
      b.addEventListener("click", () => ntAbrirEditor(n, nota));
      grid.appendChild(b);
    });
  }
  grid.appendChild(nvCrearAnadir("Añadir una nota al " + NP_NOMBRE + " de hoy", async () => {
    try {
      const principal = n || (setEstado(estado, "Preparando el " + NP_NOMBRE + "…"), await npAsegurar(hoy));
      setEstado(estado, "");
      ntAbrirEditor(principal, null);
    } catch (err) {
      setEstado(estado, "Error: " + err.message, "error");
    }
  }));
}

function diCambiarMes(delta) {
  diMes += delta;
  if (diMes < 0) { diMes = 11; diAnio--; }
  if (diMes > 11) { diMes = 0; diAnio++; }
  dibujarCalendarioDi(); // aquí mismo se ajusta al rango permitido
}

// ----- Submenú del día: un botón cuadrado por anotación + un "+" para añadir -----
function dibujarChipsDi() {
  diChips.innerHTML = "";
  // Si ese día hiciste ejercicio, aparece un cuadro «Ejercicio» (al tocarlo se ven los ejercicios hechos)
  const hechos = ejDeDia(diDia);
  if (hechos.length) {
    const ej = document.createElement("button");
    ej.type = "button";
    ej.className = "ej-chip ej-chip-ejercicio";
    ej.title = "Ejercicio hecho este día";
    ej.setAttribute("aria-label", "Ver los " + hechos.length + " ejercicios hechos este día");
    ej.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">💪</span><span class="ej-chip-nombre"></span>';
    ej.querySelector(".ej-chip-nombre").textContent = "Ejercicio (" + hechos.length + ")";
    ej.addEventListener("click", abrirEjerciciosDi);
    diChips.appendChild(ej);
  }
  // Notario Principal: siempre está en cada día (se crea al tocarlo la primera vez)
  const principal = npDeDia(diDia);
  const kp = principal ? principal.notas.length : 0;
  const bp = document.createElement("button");
  bp.type = "button";
  bp.className = "ej-chip ej-chip-notario ej-chip-principal";
  bp.title = NP_NOMBRE + (principal ? " (" + kp + (kp === 1 ? " nota)" : " notas)") : ": notas sueltas del día");
  bp.setAttribute("aria-label", "Abrir el " + NP_NOMBRE + " de este día");
  bp.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">📒</span><span class="ej-chip-nombre"></span>';
  bp.querySelector(".ej-chip-nombre").textContent = NP_NOMBRE + (kp ? " (" + kp + ")" : "");
  bp.addEventListener("click", abrirPrincipalDi);
  diChips.appendChild(bp);
  diDeDia(diDia).forEach((e) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip";
    b.title = e.nombre;
    b.setAttribute("aria-label", "Ver o editar la anotación " + e.nombre);
    b.innerHTML = '<span class="ej-chip-icono" aria-hidden="true"></span><span class="ej-chip-nombre"></span>';
    b.querySelector(".ej-chip-icono").textContent = e.terminado ? "✅" : "📓";
    if (e.terminado) b.title = e.nombre + (e.marca === "Actividad finalizada" ? " (pendiente terminado)" : " (trabajo terminado)");
    if (e.marca === "Tarea finalizada") {
      b.classList.add("ej-chip-finalizada");
      b.title = e.nombre + " (Anotación de Tarea Finalizada)";
    }
    b.querySelector(".ej-chip-nombre").textContent = e.nombre + (e.favorito ? " ⭐" : "");
    b.addEventListener("click", () => abrirVisorDi(e));
    diChips.appendChild(b);
  });
  // Los notarios de este día (al tocar uno se ven los recuadros de sus notas)
  ntDeDia(diDia).filter((n) => !npEsPrincipal(n)).forEach((n) => {
    const k = n.notas.length;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-notario";
    b.title = "Notario: " + n.nombre + " (" + k + (k === 1 ? " nota)" : " notas)");
    b.setAttribute("aria-label", "Abrir el notario " + n.nombre);
    b.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">📒</span><span class="ej-chip-nombre"></span>';
    b.querySelector(".ej-chip-nombre").textContent = n.nombre;
    b.addEventListener("click", () => abrirFormNotarioDi(n));
    diChips.appendChild(b);
  });
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir una anotación");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormDi(null));
  diChips.appendChild(nuevo);
}

function abrirDiaDi(fecha) {
  diDia = fecha;
  diDiaTitulo.textContent = textoFecha(fecha);
  setEstado(diDiaEstado, "");
  dibujarChipsDi();
  diDiaPanel.hidden = false;
  dibujarCalendarioDi();
}
// ----- Ejercicios hechos ese día (se leen de la hoja «Ejercicio»): mini cuadros con descripción breve -----
function resumenCorto(t, max) {
  const x = String(t || "").replace(/\s+/g, " ").trim();
  if (!x) return "Sin descripción";
  return x.length > max ? x.slice(0, max).trimEnd() + "…" : x;
}

function dibujarEjerciciosDi() {
  diEjChips.innerHTML = "";
  ejDeDia(diDia).forEach((e) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-resumen";
    b.setAttribute("aria-label", "Ver todo el ejercicio " + e.nombre);
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = e.nombre;
    const d = document.createElement("span");
    d.className = "ej-chip-desc";
    d.textContent = resumenCorto(e.descripcion, 70);
    b.append(n, d);
    b.addEventListener("click", () => abrirDetalleEjDi(e));
    diEjChips.appendChild(b);
  });
}

function abrirEjerciciosDi() {
  if (!diDia) return;
  diEjTitulo.textContent = "💪 Ejercicio · " + textoFecha(diDia);
  dibujarEjerciciosDi();
  diEjSub.hidden = false;
}

function abrirDetalleEjDi(e) {
  diEl("di-ej-detalle-nombre").textContent = e.nombre || "Sin nombre";
  diEl("di-ej-detalle-fecha").textContent = textoFecha(e.fecha);
  diEl("di-ej-detalle-texto").textContent = e.descripcion || "Sin descripción";
  diEjDetalle.hidden = false;
  diEl("di-ej-detalle-cerrar").focus();
}
function cerrarDetalleEjDi() {
  diEjDetalle.hidden = true;
}
function cerrarEjerciciosDi() {
  cerrarDetalleEjDi();
  diEjSub.hidden = true;
}

function cerrarDiaDi() {
  cerrarEjerciciosDi();
  cerrarFormDi();
  diDiaPanel.hidden = true;
  diDia = null;
  dibujarCalendarioDi();
}

// ----- Ventana para añadir / editar -----
const migDi = montarMigrar(diDestino, {
  accion: "migrar_drive",
  extra: { zona: "diario" },
  obtener: () => diEditando,
  estado: diFormEstado,
});
// «AAAA-MM-DD» → «dd/mm/aaaa»
function diFechaDeDia(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f || ""));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : String(f || "");
}
// Registro de días en que se modificó: un solo registro por día (el del último cambio de ese día); máximo 30
function diAgregarModificacion(lista, sello) {
  const l = (lista || []).slice();
  if (l.length && l[l.length - 1].split(" ")[0] === sello.split(" ")[0]) l[l.length - 1] = sello;
  else l.push(sello);
  return l.slice(-30);
}
function diPonerFav(valor) {
  diFavForm = !!valor;
  diFav.classList.toggle("activo", diFavForm);
  diFav.setAttribute("aria-pressed", String(diFavForm));
  diFav.textContent = diFavForm ? "★" : "☆";
  diFav.title = diFavForm ? "Quitar de favoritos" : "Añadir a favoritos";
  diFav.setAttribute("aria-label", diFavForm ? "Quitar de favoritos" : "Añadir a favoritos");
}
diFav.addEventListener("click", () => diPonerFav(!diFavForm));
function dibujarFechasDi(e) {
  if (diNotarioEd) { // un notario: su fecha y cuántas notas lleva dentro
    const k = diNotarioEd.notas.length;
    diFechaCreada.textContent = "Creada: " + (diNotarioEd.fecha || "");
    diFechaModif.textContent = k + (k === 1 ? " nota dentro" : " notas dentro");
    return;
  }
  // Principal: la fecha de creación (si es una anotación antigua sin hora, solo el día)
  diFechaCreada.textContent = "Creada: " + (e ? (e.creada || diFechaDeDia(e.fecha)) : diCreadaNueva);
  const mods = e && Array.isArray(e.modificaciones) ? e.modificaciones : [];
  diFechaModif.textContent = mods.length ? "Modificada: " + mods.join(" · ") : "Sin modificaciones";
}
function abrirFormDi(e) {
  diEditando = e;
  diNotarioEd = null;
  diNombre.readOnly = false;
  diClase.value = "nota";
  diFormTitulo.textContent = e
    ? e.marca === "Tarea finalizada"
      ? "Anotación de Tarea Finalizada ✅"
      : e.marca === "Actividad finalizada"
      ? "Editar pendiente terminado ✅"
      : e.terminado
      ? "Editar trabajo terminado ✅"
      : "Editar anotación"
    : "Nueva anotación";
  diNombre.value = e ? e.nombre : "";
  diDescripcion.value = e ? e.descripcion : "";
  diDestino.value = (e && e.destino !== "drive") ? "sheets" : "drive";
  migDi.actualizar(e);
  diBorrar.hidden = !e;
  diTipo.value = "nota";
  diCreadaNueva = e ? "" : selloFechaHora(); // la fecha y hora que se está registrando
  diPonerFav(e ? !!e.favorito : false);
  dibujarFechasDi(e);
  setEstado(diFormEstado, "");
  diAplicarClase();
  diForm.hidden = false;
  diNombre.focus();
}
// Abre un notario ya creado: nombre y fecha arriba y, donde iba el texto, los recuadros de sus notas
function abrirFormNotarioDi(n) {
  diEditando = null;
  diNotarioEd = n;
  diClase.value = "notario";
  diNombre.readOnly = npEsPrincipal(n); // el Notario Principal conserva siempre su nombre
  diNombre.value = n.nombre || "";
  diDescripcion.value = "";
  diPonerFav(false);
  diCreadaNueva = "";
  dibujarFechasDi(null);
  setEstado(diFormEstado, "");
  diAplicarClase();
  diForm.hidden = false;
}
function cerrarFormDi() {
  diForm.hidden = true;
  diEditando = null;
  diNotarioEd = null;
}
// Muestra u oculta lo que cada tipo usa: nota (texto) o notario (recuadros de notas); el tipo solo se elige al crear
function diAplicarClase() {
  const creando = !diEditando && !diNotarioEd;
  const esNt = !diEditando && (!!diNotarioEd || diClase.value === "notario");
  diTipoCampo.hidden = !creando;
  diExtraCampo.hidden = esNt;
  diFav.hidden = esNt; // los notarios no llevan favorito
  diDescCampo.hidden = esNt;
  diNtZona.hidden = !esNt;
  diNombre.placeholder = esNt ? "Ej. Ideas para el negocio" : "Ej. Idea del día";
  if (esNt) diFormTitulo.textContent = diNotarioEd ? "Notario 📒" : "Nuevo notario 📒";
  else if (!diEditando) diFormTitulo.textContent = "Nueva anotación";
  diGuardar.textContent = esNt && !diNotarioEd ? "Crear notario" : "Guardar";
  diCancelar.textContent = diNotarioEd ? "Cerrar" : "Cancelar";
  const esPrincipal = npEsPrincipal(diNotarioEd);
  diBorrar.hidden = !(diEditando || diNotarioEd) || esPrincipal; // el Notario Principal no se elimina
  diGuardar.hidden = esPrincipal; // y no hay nada que guardar: sus notas se escriben cada una en su ventana
  if (esNt && !diNotarioEd) dibujarFechasDi(null);
  dibujarNotarioZonaDi();
}
// Recuadros de las notas del notario (la más reciente primero) y el recuadro «Añadir»; cada una se escribe en su propia ventana
function dibujarNotarioZonaDi() {
  diNtGrid.innerHTML = "";
  const n = diNotarioEd;
  if (!n) {
    diNtUso.hidden = true;
    diNtAviso.hidden = false;
    diNtAviso.textContent = "Escribe el nombre y toca «Crear notario»: aquí aparecerán sus notas en recuadros para que escribas dentro.";
    return;
  }
  diNtAviso.hidden = true;
  const largo = ntLargo(n.notas);
  const lim = ntLimiteDe(n);
  diNtUso.hidden = false;
  diNtUso.className = "di-notario-uso di-notario-uso-" + ntNivel(largo, lim);
  diNtUso.textContent = ntFmt(largo) + " / " + ntFmt(lim) + " caracteres · quedan " + ntFmt(Math.max(0, lim - largo));
  n.notas.slice().reverse().forEach((nota) => {
    const primera = String(nota.texto || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "Sin texto";
    const titulo = nota.nombre || (primera.length > 40 ? primera.slice(0, 40) + "…" : primera);
    const b = nvCrearChip(titulo, nota.fecha ? String(nota.fecha).split(" ")[0] : "", resumenCorto(String(nota.texto || ""), 90), "", "nt-pag-chip");
    b.setAttribute("aria-label", "Ver o editar esta nota del notario " + n.nombre);
    b.addEventListener("click", () => ntAbrirEditor(n, nota));
    diNtGrid.appendChild(b);
  });
  diNtGrid.appendChild(nvCrearAnadir("Añadir una nota al notario " + n.nombre, () => ntAbrirEditor(n, null)));
}

// Crear un notario nuevo en este día, o cambiarle el nombre a uno ya creado
async function guardarNotarioDi() {
  const nombre = diNombre.value.trim();
  if (!nombre) {
    setEstado(diFormEstado, "Escribe el nombre del notario", "error");
    return;
  }
  diGuardar.disabled = true;
  setEstado(diFormEstado, "Guardando…");
  try {
    const ex = diNotarioEd;
    if (ex) {
      await llamarNotas("notario_editar", { id: ex.id, nombre, descripcion: ex.descripcion || "" });
      ex.nombre = nombre;
      setEstado(diFormEstado, "Guardado ✓", "ok");
    } else {
      // La fecha del notario es la del día abierto (con la hora de ahora): así sabe a qué día pertenece
      const fecha = diFechaDeDia(diDia) + " " + selloFechaHora().split(" ")[1];
      const nuevo = { id: ntNuevoId(), zona: "diario", nombre, descripcion: "", fecha, destino: "drive", limite: NT_LIMITE, notas: [] };
      await llamarNotas("notario_agregar", { id: nuevo.id, zona: "diario", nombre, descripcion: "", fecha, destino: "drive" });
      NT.lista.push(nuevo);
      diNotarioEd = nuevo;
      setEstado(diFormEstado, "Notario creado ✓ Toca «Añadir» para escribir su primera nota", "ok");
    }
    diAplicarClase();
    dibujarFechasDi(null);
    dibujarChipsDi();
    dibujarCalendarioDi();
    ntDibujarTodo();
  } catch (err) {
    setEstado(diFormEstado, "Error: " + err.message, "error");
  } finally {
    diGuardar.disabled = false;
  }
}

async function guardarDi() {
  if (diNotarioEd || (!diEditando && diClase.value === "notario")) { guardarNotarioDi(); return; }
  const nombre = diNombre.value.trim();
  if (!nombre) {
    setEstado(diFormEstado, "Escribe el nombre de la anotación", "error");
    return;
  }
  const editando = diEditando;
  const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  const e = {
    id,
    nombre,
    fecha: editando ? editando.fecha : diDia,
    descripcion: diDescripcion.value.trim(),
    destino: diDestino.value,
    terminado: editando ? !!editando.terminado : false, // solo informativo: el Apps Script no toca la columna D
    favorito: diFavForm,
  };
  // Creación y días de modificación (el Apps Script guarda lo mismo en la hoja)
  const ahoraDi = selloFechaHora();
  if (editando) {
    e.creada = editando.creada || "";
    e.modificaciones = diAgregarModificacion(editando.modificaciones, ahoraDi);
  } else {
    e.creada = diCreadaNueva || ahoraDi;
    e.modificaciones = [];
  }
  const tipo = editando ? "nota" : diTipo.value; // nota | actividad | trabajo
  if (tipo !== "nota" && !e.descripcion) {
    setEstado(diFormEstado, "Escribe la descripción para guardarla como " + (tipo === "trabajo" ? "trabajo" : "pendiente"), "error");
    return;
  }
  diGuardar.disabled = true;
  setEstado(diFormEstado, "Guardando…");
  try {
    await llamarNotas(editando ? "diario_editar" : "diario_agregar", Object.assign({ ahora: ahoraDi }, e, { modificaciones: undefined }));
    if (editando) diarios = diarios.map((x) => (x.id === id ? e : x));
    else {
      diarios.push(e);
      tdMarcarDiarioEscrito(e.fecha); // si es de hoy, el aviso de las 10:00 pm de hoy ya no hace falta
    }
    // Actividad o trabajo: el recuerdo se queda en este día y además se crea en Actividades / Trabajo
    let aviso = "";
    if (tipo !== "nota") {
      try {
        await crearActividadDeRecuerdo({ idRecuerdo: id, nombre, dia: e.fecha, texto: e.descripcion, tipo, favorito: e.favorito });
      } catch (err2) {
        aviso = "El recuerdo se guardó, pero no se pudo crear en " + (tipo === "trabajo" ? "Trabajo" : "Tareas por Terminar") + ": " + err2.message;
      }
    }
    cerrarFormDi();
    dibujarChipsDi();
    dibujarCalendarioDi();
    if (tipo !== "nota") {
      setEstado(diDiaEstado, aviso || "Guardado ✓ (también está en " + (tipo === "trabajo" ? "Trabajo" : "Tareas por Terminar") + ")", aviso ? "error" : "ok");
    }
  } catch (err) {
    setEstado(diFormEstado, "Error: " + err.message, "error");
  } finally {
    diGuardar.disabled = false;
  }
}

async function borrarNotarioDi() {
  const n = diNotarioEd;
  if (!n || npEsPrincipal(n)) return;
  const cuantas = n.notas.length;
  const aviso = "¿Eliminar el notario «" + n.nombre + "»" + (cuantas ? " junto con sus " + cuantas + (cuantas === 1 ? " nota" : " notas") : "") + "? No se puede deshacer.";
  if (!window.confirm(aviso)) return;
  diBorrar.disabled = true;
  setEstado(diFormEstado, "Eliminando…");
  try {
    await llamarNotas("notario_borrar", { id: n.id });
    NT.lista = NT.lista.filter((x) => x.id !== n.id);
    cerrarFormDi();
    ntDibujarTodo();
    dibujarChipsDi();
    dibujarCalendarioDi();
  } catch (err) {
    setEstado(diFormEstado, "Error: " + err.message, "error");
  } finally {
    diBorrar.disabled = false;
  }
}

async function borrarDi() {
  if (diNotarioEd) { borrarNotarioDi(); return; }
  const e = diEditando;
  if (!e || !window.confirm("¿Eliminar la anotación «" + e.nombre + "»?")) return;
  diBorrar.disabled = true;
  setEstado(diFormEstado, "Eliminando…");
  try {
    await llamarNotas("diario_borrar", { id: e.id });
    diarios = diarios.filter((x) => x.id !== e.id);
    cerrarFormDi();
    dibujarChipsDi();
    dibujarCalendarioDi();
  } catch (err) {
    setEstado(diFormEstado, "Error: " + err.message, "error");
  } finally {
    diBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarDiarios() {
  setEstado(diEstado, "Cargando…");
  try {
    const j = await llamarNotas("diario_listar");
    diarios = (Array.isArray(j.diarios) ? j.diarios : []).map((x) => Object.assign({ creada: "", modificaciones: [], favorito: false }, x));
    diCargados = true;
    setEstado(diEstado, "");
    dibujarCalendarioDi();
    if (diDia) dibujarChipsDi();
  } catch (err) {
    setEstado(diEstado, "Error: " + err.message, "error");
  }
}

// El Diario también muestra los ejercicios hechos: si aún no se han leído, se leen aquí
let ejCargando = false;
async function cargarEjerciciosParaDiario() {
  if (ejCargados || ejCargando || !sesionVigente()) return;
  ejCargando = true;
  try {
    await cargarEjercicios();
  } finally {
    ejCargando = false;
  }
}

function actualizarPanelDiario() {
  if (panelDi.hidden) return;
  const dentro = sesionVigente();
  diSinSesion.hidden = dentro;
  diContenido.hidden = !dentro;
  if (dentro) {
    if (!diCargados) cargarDiarios();
    cargarEjerciciosParaDiario();
    if (typeof NT !== "undefined" && NT && !NT.cargados && !NT.cargando) ntCargar(); // los notarios de cada día
  } else {
    diCargados = false;
    diarios = [];
    cuCargadas = false;
    cuentas = [];
    cerrarCuentasDi();
    cerrarDiaDi();
  }
}

// Se llama al entrar a la página de Diario (desde mostrarSeccion)
function entrarDiario() {
  const ahora = new Date();
  diMes = ahora.getMonth(); // siempre abre en el mes actual
  diAnio = ahora.getFullYear();
  diDia = null;
  diDiaPanel.hidden = true;
  cerrarCuentasDi();
  cerrarFormDi();
  panelDi.hidden = false;
  dibujarCalendarioDi();
  actualizarPanelDiario();
}
// Diario ya es una página: aquí solo se cierran el formulario y el submenú del día
function cerrarDiario() {
  cerrarCuentasDi();
  cerrarEjerciciosDi();
  cerrarFormDi();
  diDiaPanel.hidden = true;
  diDia = null;
}

diEl("di-cerrar").addEventListener("click", cerrarDiario);
diEl("di-actualizar").addEventListener("click", () => {
  if (sesionVigente()) {
    cargarDiarios();
    cargarEjercicios(); // también vuelve a leer los ejercicios
    if (!cuSub.hidden) cargarCuentas();
  } else actualizarPanelDiario();
});
diEl("di-ir-login").addEventListener("click", () => {
  cerrarDiario();
  abrirLateral();
});
diAnterior.addEventListener("click", () => diCambiarMes(-1));
diSiguiente.addEventListener("click", () => diCambiarMes(1));
diEl("di-hoy").addEventListener("click", () => {
  const ahora = new Date();
  diMes = ahora.getMonth();
  diAnio = ahora.getFullYear();
  dibujarCalendarioDi();
});
diSelMes.addEventListener("change", () => { diMes = Number(diSelMes.value); dibujarCalendarioDi(); });
diSelAnio.addEventListener("change", () => { diAnio = Number(diSelAnio.value); dibujarCalendarioDi(); });
diEl("di-dia-volver").addEventListener("click", cerrarDiaDi);
diGuardar.addEventListener("click", guardarDi);
diCancelar.addEventListener("click", cerrarFormDi);
diClase.addEventListener("change", diAplicarClase);
diBorrar.addEventListener("click", borrarDi);
diEl("di-ej-volver").addEventListener("click", cerrarEjerciciosDi);
diEl("di-ej-detalle-cerrar").addEventListener("click", cerrarDetalleEjDi);
// Tocar el fondo oscuro (fuera de la ventana) cierra la información del ejercicio
diEjDetalle.addEventListener("click", (e) => {
  if (e.target === diEjDetalle) cerrarDetalleEjDi();
});
// Esc cierra primero la información del ejercicio, luego sus cuadros, la ventana y por último el submenú del día
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelDi.hidden) return;
  if (!ntNotaModal.hidden || !ntModal.hidden) return; // la ventana de una nota del notario se cierra por su cuenta
  if (!diEjDetalle.hidden) cerrarDetalleEjDi();
  else if (!diEjSub.hidden) cerrarEjerciciosDi();
  else if (!diForm.hidden) cerrarFormDi();
  else if (!diDiaPanel.hidden) cerrarDiaDi();
});

