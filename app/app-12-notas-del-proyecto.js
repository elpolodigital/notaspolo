// ----- Notas personales de la empresa o proyecto abierto (columna H «Notas» de la hoja) -----
// Cada nota tiene nombre, fecha de creación, fecha de la última modificación y dónde se guarda su texto:
//  · Google Sheets: el texto vive en la celda H de la empresa (50,000 caracteres en total entre las notas de Sheets);
//  · Google Drive: el texto vive en su propio .txt (hasta 1,000,000 de caracteres por nota).
const EM_LIM_SHEETS = 50000; // igual a LIMITE_NOTARIO_SHEETS del Apps Script
const EM_LIM_DRIVE = 1000000; // igual a LIMITE_NOTARIO del Apps Script
const EM_SEP_LARGO = 9; // largo del separador entre notas dentro de la celda
const EM_ENCABEZADO = 70; // largo aproximado del encabezado de una nota en la celda (sin el nombre)
// La nota especial (redes + descripciones y hashtags) se guarda como una nota del proyecto con este nombre reservado.
// «Mis notas» no la muestra: se abre con el botón ⭐ de la hoja de redes.
const NESP_NOMBRE = "⭐ Nota especial";
const emNotaForm = emEl("em-nota-form");
const emNotaFormTitulo = emEl("em-nota-form-titulo");
const emNotaNombre = emEl("em-nota-nombre");
const emNotaFecha = emEl("em-nota-fecha");
const emNotaDestino = emEl("em-nota-destino");
const emNotaTexto = emEl("em-nota-texto");
const emNotaContador = emEl("em-nota-contador");
const emNotaAgregar = emEl("em-nota-agregar");
const emNotaCancelar = emEl("em-nota-cancelar");
const emNotaEstado = emEl("em-nota-estado");
const emNotaNueva = emEl("em-nota-nueva"); // botón «Crear nota»: el formulario está escondido hasta que se presiona
const emNotasLista = emEl("em-notas-lista");
const emNotasTitulo = emEl("em-notas-titulo");
let emNotaEditandoId = null; // id de la nota que se está editando (null = nota nueva)
const emMigrar = montarMigrar(emNotaDestino, {
  obtener: () => {
    const d = emDetActual;
    return d && emNotaEditandoId ? (d.notas || []).find((n) => n.id === emNotaEditandoId) || null : null;
  },
  estado: emNotaEstado,
  ejecutar: async (n) => {
    const d = emDetActual;
    const j = await llamarNotas("empresa_nota_guardar", {
      id: d.id,
      notaId: n.id,
      nombre: n.nombre,
      fecha: n.fecha,
      modificada: n.modificada || "",
      destino: "drive",
      texto: n.texto,
    });
    n.largo = typeof j.notaLargo === "number" ? j.notaLargo : n.largo;
    if (typeof j.largo === "number") d.notasLargo = j.largo;
  },
  listo: () => {
    emActualizarContador();
    dibujarNotasEm();
  },
});

// Deja el formulario como «Nueva nota»
function emNotaReiniciarForm() {
  emNotaEditandoId = null;
  emNotaNombre.value = "";
  emNotaFecha.value = fechaActualInput();
  emNotaDestino.value = "drive";
  emNotaTexto.value = "";
  emNotaFormTitulo.textContent = "Nueva nota";
  emNotaAgregar.textContent = "Agregar nota";
  emNotaCancelar.hidden = true;
  emNotaForm.hidden = true; // el formulario se esconde; vuelve a salir con «Crear nota» o al editar una nota
  emNotaNueva.hidden = false;
  emMigrar.actualizar(null);
  emActualizarContador();
}
// Muestra el formulario (para una nota nueva o para editar una)
function emNotaMostrarForm() {
  emNotaForm.hidden = false;
  emNotaNueva.hidden = true;
  emNotaCancelar.hidden = false; // «Cancelar» siempre sale con el formulario: lo vuelve a esconder
}
emNotaNueva.addEventListener("click", () => {
  emNotaReiniciarForm();
  setEstado(emNotaEstado, "");
  emNotaMostrarForm();
  emNotaForm.scrollIntoView({ behavior: "smooth", block: "center" });
  emNotaNombre.focus();
});

// Caracteres que aún caben en la celda de Sheets para el texto de una nota (descontando lo ocupado por las demás)
function emEspacioSheets(d, editando) {
  const notas = Array.isArray(d.notas) ? d.notas : [];
  let usado = d.notasLargo || 0;
  let quedan = notas.length;
  if (editando) {
    usado -= editando.largo || 0;
    quedan -= 1;
    if (quedan > 0) usado -= EM_SEP_LARGO;
  }
  if (quedan > 0) usado += EM_SEP_LARGO;
  return Math.max(0, EM_LIM_SHEETS - usado - EM_ENCABEZADO - emNotaNombre.value.length);
}

// Contador de lo que se escribe: cuánto lleva y cuánto cabe en el lugar elegido
function emActualizarContador() {
  const d = emDetActual;
  if (!d) {
    emNotaContador.textContent = "";
    return;
  }
  const editando = emNotaEditandoId ? (d.notas || []).find((n) => n.id === emNotaEditandoId) : null;
  const largo = emNotaTexto.value.length;
  const drive = emNotaDestino.value === "drive";
  const tope = drive ? EM_LIM_DRIVE : emEspacioSheets(d, editando);
  const sobran = largo - tope;
  emNotaContador.textContent = drive
    ? ntFmt(largo) + " / " + ntFmt(EM_LIM_DRIVE) + " caracteres (Google Drive)"
    : ntFmt(largo) + " / " + ntFmt(tope) + " caracteres libres en Google Sheets para esta empresa";
  emNotaContador.className = "em-nota-contador" + (sobran > 0 ? " em-nota-contador-error" : "");
  if (sobran > 0) {
    emNotaContador.textContent += " · te pasas por " + ntFmt(sobran) + (drive ? "" : ". Acórtala o guárdala en Google Drive");
  }
  emNotaAgregar.disabled = sobran > 0;
}
[emNotaTexto, emNotaNombre].forEach((el) => el.addEventListener("input", emActualizarContador));
emNotaDestino.addEventListener("change", emActualizarContador);

function dibujarNotasEm() {
  const d = emDetActual;
  if (!d) return;
  const lista = (Array.isArray(d.notas) ? d.notas : []).filter((n) => n.nombre !== NESP_NOMBRE);
  emNotasTitulo.textContent = lista.length ? "📝 Mis notas (" + lista.length + ")" : "📝 Mis notas";
  emNotasLista.innerHTML = "";
  if (!lista.length) {
    const p = document.createElement("p");
    p.className = "em-nota-vacia";
    p.textContent = "Aún no hay notas aquí. Escribe la primera arriba ✨";
    emNotasLista.appendChild(p);
  } else {
    lista
      .slice()
      .reverse()
      .forEach((nota) => emNotasLista.appendChild(emCrearNota(d, nota)));
  }
  emActualizarContador();
  dibujarChipsNp();
}

function emCrearNota(d, nota) {
  const caja = document.createElement("div");
  caja.className = "em-nota" + (emNotaEditandoId === nota.id ? " em-nota-editando" : "");
  const cab = document.createElement("div");
  cab.className = "em-nota-cab";
  const nombre = document.createElement("b");
  nombre.className = "em-nota-nombre";
  nombre.textContent = nota.nombre || "Sin nombre";
  const lugar = document.createElement("span");
  lugar.className = "em-nota-lugar";
  lugar.textContent = nota.destino === "drive" ? "☁ Drive" : "▦ Sheets";
  cab.append(nombre, lugar);
  const fechas = document.createElement("div");
  fechas.className = "em-nota-fecha";
  fechas.textContent =
    "Creada: " + (nota.fecha || "—") + (nota.modificada ? " · Modificada: " + nota.modificada : "");
  const texto = document.createElement("p");
  texto.className = "em-nota-cuerpo";
  texto.textContent = nota.texto;
  const larga = String(nota.texto || "").length > 600;
  if (larga) texto.classList.add("em-nota-colapsada");
  const botones = document.createElement("div");
  botones.className = "em-nota-botones";
  const editar = document.createElement("button");
  editar.type = "button";
  editar.className = "em-nota-btn";
  editar.title = "Editar nota";
  editar.setAttribute("aria-label", "Editar nota");
  editar.textContent = "✎";
  editar.addEventListener("click", () => emNotaEditar(nota));
  const borrar = document.createElement("button");
  borrar.type = "button";
  borrar.className = "em-nota-btn";
  borrar.title = "Eliminar nota";
  borrar.setAttribute("aria-label", "Eliminar nota");
  borrar.textContent = "×";
  borrar.addEventListener("click", async () => {
    if (!window.confirm("¿Eliminar la nota «" + (nota.nombre || "Sin nombre") + "»?")) return;
    setEstado(emNotaEstado, "Eliminando…");
    try {
      const j = await llamarNotas("empresa_nota_borrar", { id: d.id, notaId: nota.id });
      d.notas = d.notas.filter((x) => x.id !== nota.id);
      if (typeof j.largo === "number") d.notasLargo = j.largo;
      if (emNotaEditandoId === nota.id) emNotaReiniciarForm();
      setEstado(emNotaEstado, "Nota eliminada", "ok");
      dibujarNotasEm();
    } catch (e) {
      setEstado(emNotaEstado, "Error: " + e.message, "error");
    }
  });
  botones.append(editar, borrar);
  caja.append(cab, fechas, texto);
  if (larga) {
    const mas = document.createElement("button");
    mas.type = "button";
    mas.className = "em-nota-mas";
    mas.textContent = "Ver todo";
    mas.addEventListener("click", () => {
      const abierta = texto.classList.toggle("em-nota-colapsada");
      mas.textContent = abierta ? "Ver todo" : "Ver menos";
    });
    caja.appendChild(mas);
  }
  caja.appendChild(botones);
  return caja;
}

// Carga una nota en el formulario de arriba para modificarla
function emNotaEditar(nota) {
  emNotaEditandoId = nota.id;
  emNotaNombre.value = nota.nombre || "";
  emNotaFecha.value = fechaAInput(nota.fecha) || fechaActualInput();
  emNotaDestino.value = nota.destino === "drive" ? "drive" : "sheets";
  emNotaTexto.value = nota.texto || "";
  emNotaFormTitulo.textContent = "Editar nota";
  emNotaAgregar.textContent = "Guardar cambios";
  emNotaMostrarForm();
  emMigrar.actualizar(nota);
  setEstado(emNotaEstado, "");
  dibujarNotasEm();
  emNotaForm.scrollIntoView({ behavior: "smooth", block: "center" });
  emNotaNombre.focus();
}
emNotaCancelar.addEventListener("click", () => {
  emNotaReiniciarForm();
  setEstado(emNotaEstado, "");
  dibujarNotasEm();
});

async function emGuardarNota() {
  const d = emDetActual;
  if (!d) return;
  const texto = ntLimpiar(emNotaTexto.value);
  if (!texto) {
    setEstado(emNotaEstado, "Escribe algo primero", "error");
    return;
  }
  const actuales = Array.isArray(d.notas) ? d.notas : [];
  const editando = emNotaEditandoId ? actuales.find((n) => n.id === emNotaEditandoId) : null;
  const nombre = emNotaNombre.value.replace(/[|\r\n]+/g, " ").trim().slice(0, 80);
  const destino = emNotaDestino.value === "drive" ? "drive" : "sheets";
  const fecha = inputAFecha(emNotaFecha.value) || (editando && editando.fecha) || selloFechaHora();
  if (editando && editando.nombre === nombre && editando.fecha === fecha && editando.destino === destino && editando.texto === texto) {
    emNotaReiniciarForm();
    setEstado(emNotaEstado, "Sin cambios");
    dibujarNotasEm();
    return;
  }
  const nota = {
    id: editando ? editando.id : ntNuevoId(),
    nombre,
    fecha,
    modificada: editando ? selloFechaHora() : "", // al modificar queda anotado cuándo
    destino,
    texto,
  };
  emNotaAgregar.disabled = true;
  setEstado(emNotaEstado, "Guardando…");
  try {
    const j = await llamarNotas("empresa_nota_guardar", {
      id: d.id,
      notaId: nota.id,
      nombre: nota.nombre,
      fecha: nota.fecha,
      modificada: nota.modificada,
      destino: nota.destino,
      texto: nota.texto,
    });
    nota.largo = typeof j.notaLargo === "number" ? j.notaLargo : 0;
    if (typeof j.largo === "number") d.notasLargo = j.largo;
    d.notas = editando ? actuales.map((n) => (n.id === nota.id ? nota : n)) : actuales.concat([nota]);
    const eraEdicion = !!editando;
    emNotaReiniciarForm();
    setEstado(emNotaEstado, eraEdicion ? "Cambios guardados ✓" : "Nota agregada ✓", "ok");
    dibujarNotasEm();
  } catch (e) {
    setEstado(emNotaEstado, "Error: " + e.message, "error");
  } finally {
    emActualizarContador();
  }
}
emNotaAgregar.addEventListener("click", emGuardarNota);

// ----- «Notas del proyecto»: página con recuadros (como Deudas o Bazar) -----
// Usa las MISMAS notas del proyecto (columna H «Notas») y las mismas acciones del Apps Script
// (empresa_nota_guardar / empresa_nota_borrar): no hace falta cambiar el Apps Script.
const npPag = emEl("em-npag");
const npChips = emEl("em-npag-chips");
const npEstado = emEl("em-npag-estado");
const npProyecto = emEl("em-npag-proyecto");
const npForm = emEl("em-npag-form");
const npFormTitulo = emEl("em-npag-form-titulo");
const npNombre = emEl("em-npag-nombre");
const npCreada = emEl("em-npag-creada");
const npTexto = emEl("em-npag-texto");
const npGuardar = emEl("em-npag-guardar");
const npBorrar = emEl("em-npag-borrar");
const npFormEstado = emEl("em-npag-form-estado");
const npEtiqueta = emEl("em-npag-etiqueta");
const npFinalizar = emEl("em-npag-finalizar");
const NP_ETIQ_TEXTO = { Actividades: "🎯 Pendiente", Trabajo: "💼 Trabajo" };
let npEditando = null; // nota abierta en la ventana (null = nota nueva)
let npModoTodo = false; // true = se edita TODO el texto (anotaciones anteriores incluidas)
const npHist = emEl("em-npag-hist");
const npTextoEtq = emEl("em-npag-texto-etq");
const npEditarTodo = emEl("em-npag-editar-todo");

// Anotaciones con fecha dentro de una misma nota. Cada anotación se guarda en el texto así:
//   — 22/10/2026 21:35 —
//   lo que escribiste
// y se separan con una línea en blanco. Las notas hechas antes (sin esas marcas) cuentan como UNA anotación
// con la fecha de creación de la nota.
const NP_MARCA = /^— (\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2}) —[ \t]*$/;
function npPartes(n) {
  const partes = [];
  let act = null;
  String((n && n.texto) || "")
    .split(/\r?\n/)
    .forEach((l) => {
      const m = NP_MARCA.exec(l);
      if (m) {
        act = { fecha: m[1], lineas: [] };
        partes.push(act);
      } else {
        if (!act) {
          act = { fecha: (n && n.fecha) || "", lineas: [] };
          partes.push(act);
        }
        act.lineas.push(l);
      }
    });
  return partes.map((p) => ({ fecha: p.fecha, texto: p.lineas.join("\n").trim() })).filter((p) => p.texto);
}
function npArmar(partes) {
  return partes.map((p) => "— " + (p.fecha || selloFechaHora()) + " —\n" + p.texto).join("\n\n");
}
function npResumen(n) {
  return npPartes(n).map((p) => p.texto).join(" · ");
}

function notasDeProyecto(d) {
  // La nota especial (redes) tiene su propio botón en la hoja de redes: aquí no sale
  return (d && Array.isArray(d.notas) ? d.notas : []).filter((n) => n.nombre !== NESP_NOMBRE);
}

// ----- Orden y notarios de las notas del proyecto -----
// Las notas y los notarios del proyecto comparten una sola numeración (1, 2, 3...). El orden se guarda en la hoja
// (columna M «OrdenNotas» del proyecto); además queda una copia en este dispositivo por si el Apps Script publicado
// es una versión vieja o no hay conexión (se vuelve a intentar al abrir las notas).
var npRedibujarHook = null; // lo usa la zona de notarios para repintar estos recuadros cuando cambian
const CLAVE_ORDEN_NP = "notas-polo-notas-proy-orden";
const npBtnNotario = emEl("em-npag-notario");
const npBtnMover = emEl("em-npag-mover");
const npMoverAyuda = emEl("em-npag-mover-ayuda");
let npMoviendo = false;
const npZonaNotarios = (d) => "proy-" + d.id; // los notarios de cada proyecto viven en su propia zona
function npOrdenLocal() {
  try { return JSON.parse(localStorage.getItem(CLAVE_ORDEN_NP)) || {}; } catch (e) { return {}; }
}
function npGuardarOrdenLocal(id, ids, pendiente) {
  try { const m = npOrdenLocal(); m[id] = { ids: ids, p: !!pendiente }; localStorage.setItem(CLAVE_ORDEN_NP, JSON.stringify(m)); } catch (e) {}
}
function npOrdenDe(d) {
  const loc = npOrdenLocal()[d.id];
  const srv = Array.isArray(d.ordenNotas) ? d.ordenNotas : String(d.ordenNotas || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (loc && Array.isArray(loc.ids) && (loc.p || !srv.length)) return loc.ids; // hay un orden sin subir, o la hoja (Apps Script viejo) no lo guarda
  return srv;
}
function npNotariosDe(d) {
  return typeof NT !== "undefined" && NT && Array.isArray(NT.lista) ? NT.lista.filter((n) => n.zona === npZonaNotarios(d)) : [];
}
// Notas y notarios del proyecto, ya en su orden (lo que no tiene posición queda al final)
function npElementos(d) {
  const items = notasDeProyecto(d).map((n) => ({ tipo: "nota", id: String(n.id), n }))
    .concat(npNotariosDe(d).map((n) => ({ tipo: "notario", id: String(n.id), n })));
  const pos = {};
  npOrdenDe(d).forEach((id, i) => { if (!(id in pos)) pos[id] = i + 1; });
  return items
    .map((it, i) => ({ it, i, k: pos[it.id] || Infinity }))
    .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k - b.k))
    .map((x) => x.it);
}
async function npSubirOrden(d, ids) {
  npGuardarOrdenLocal(d.id, ids, true);
  await llamarNotas("empresa_notas_orden_guardar", { id: d.id, orden: ids });
  d.ordenNotas = ids.join(",");
  npGuardarOrdenLocal(d.id, ids, false);
}
function npPonerMover(activo) {
  npMoviendo = !!activo;
  npBtnMover.setAttribute("aria-pressed", String(npMoviendo));
  npBtnMover.textContent = npMoviendo ? "✔ Terminar de mover" : "↕ Mover";
  npMoverAyuda.hidden = !npMoviendo;
  npChips.classList.toggle("np-moviendo", npMoviendo);
  dibujarChipsNp();
}
function npPreguntarPosicion(d, item) {
  const lista = npElementos(d);
  const desde = lista.findIndex((x) => x.id === item.id);
  if (desde === -1) return;
  if (lista.length < 2) { setEstado(npEstado, "Hace falta al menos otro recuadro para poder mover.", "error"); return; }
  const nombre = item.n.nombre || "Sin nombre";
  const r = window.prompt("«" + nombre + "» está en la posición " + (desde + 1) + " de " + lista.length + ".\n¿A qué posición lo quieres mover? (1 a " + lista.length + ")", String(desde + 1));
  if (r === null) return;
  const n = parseInt(String(r).trim(), 10);
  if (!(n >= 1 && n <= lista.length)) { setEstado(npEstado, "Escribe un número del 1 al " + lista.length + ".", "error"); return; }
  npMoverA(d, item, n - 1);
}
async function npMoverA(d, item, destino) {
  const lista = npElementos(d);
  const desde = lista.findIndex((x) => x.id === item.id);
  if (desde === -1 || desde === destino) return;
  const nueva = lista.slice();
  nueva.splice(desde, 1);
  nueva.splice(destino, 0, item);
  const ids = nueva.map((x) => x.id);
  npGuardarOrdenLocal(d.id, ids, true); // se ve el cambio al instante
  dibujarChipsNp();
  setEstado(npEstado, "Guardando orden…");
  try {
    await npSubirOrden(d, ids);
    setEstado(npEstado, "Orden guardado ✓", "ok");
  } catch (err) {
    setEstado(npEstado, "El orden quedó guardado solo en este dispositivo (" + err.message + "). Se volverá a intentar al abrir las notas.", "error");
  }
  dibujarChipsNp();
}
npBtnMover.addEventListener("click", () => npPonerMover(!npMoviendo));
npBtnNotario.addEventListener("click", () => {
  const d = emDetActual;
  if (!d) return;
  if (!sesionVigente()) { setEstado(npEstado, "Inicia sesión para crear un notario.", "error"); return; }
  ntAbrirNuevo(npZonaNotarios(d));
});
// Mismo botón «+ Notario» en la primera vista de notas del proyecto (antes solo estaba en el engrane)
emEl("em-nv-notario").addEventListener("click", () => {
  const d = emDetActual;
  if (!d) return;
  if (!sesionVigente()) { setEstado(nvEstado, "Inicia sesión para crear un notario.", "error"); return; }
  ntAbrirNuevo(npZonaNotarios(d));
});
// Los notarios se leen la primera vez; un orden que no se pudo subir se reintenta
function npAsegurarDatos(d) {
  if (typeof NT !== "undefined" && NT && !NT.cargados && !NT.cargando && sesionVigente()) ntCargar();
  const loc = npOrdenLocal()[d.id];
  if (loc && loc.p && sesionVigente()) npSubirOrden(d, loc.ids).catch(() => {});
}
npRedibujarHook = () => { nvDibujar(); if (!npPag.hidden) dibujarChipsNp(); };

// ----- Primera vista de «Notas del proyecto»: recuadros grandes (como Bazar y Deudas) -----
// Arriba van las notas del proyecto; después, una división por cada notario con las notas que tiene dentro.
// El engrane abre la configuración (la pantalla con «+ Notario», «Mover» y los números de posición).
const nvPag = emEl("em-nvista");
const nvSecciones = emEl("em-nv-secciones");
const nvProyecto = emEl("em-nv-proyecto");
const nvEstado = emEl("em-nv-estado");
function nvCrearChip(titulo, fecha, resumen, etiquetaTexto, extraClase) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ej-chip ej-chip-resumen" + (extraClase ? " " + extraClase : "");
  b.title = titulo + (fecha ? " (" + fecha + ")" : "");
  const nom = document.createElement("span");
  nom.className = "ej-chip-nombre";
  nom.textContent = "📝 " + titulo;
  const desc = document.createElement("span");
  desc.className = "ej-chip-desc";
  desc.textContent = resumen;
  b.append(nom);
  if (fecha) {
    const f = document.createElement("span");
    f.className = "ej-chip-fecha";
    f.textContent = fecha;
    b.append(f);
  }
  b.append(desc);
  if (etiquetaTexto) {
    const tag = document.createElement("span");
    tag.className = "zona-cuadrito-tag";
    tag.textContent = etiquetaTexto;
    b.append(tag);
  }
  return b;
}
function nvCrearAnadir(etiqueta, alClic) {
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", etiqueta);
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", alClic);
  return nuevo;
}
function nvDibujar() {
  const d = emDetActual;
  nvSecciones.innerHTML = "";
  if (!d || nvPag.hidden) return;
  nvProyecto.textContent = d.nombre || "";
  const elementos = npElementos(d);
  // 1) Notas del proyecto
  const sec = document.createElement("div");
  sec.className = "nv-seccion";
  const grid = document.createElement("div");
  grid.className = "ej-chips nv-grid";
  elementos.filter((x) => x.tipo === "nota").forEach((item) => {
    const n = item.n;
    const titulo = n.nombre || "Sin nombre";
    const b = nvCrearChip(titulo, n.fecha ? String(n.fecha).split(" ")[0] : "", resumenCorto(npResumen(n), 70), n.etiqueta && NP_ETIQ_TEXTO[n.etiqueta] ? NP_ETIQ_TEXTO[n.etiqueta] : "");
    b.setAttribute("aria-label", "Ver o editar la nota " + titulo);
    b.addEventListener("click", () => abrirVisorNp(n));
    grid.appendChild(b);
  });
  grid.appendChild(nvCrearAnadir("Añadir una nota del proyecto", () => abrirFormNp(null)));
  sec.appendChild(grid);
  nvSecciones.appendChild(sec);
  // 2) Un notario = una división con sus notas dentro
  elementos.filter((x) => x.tipo === "notario").forEach((item) => {
    const nt = item.n;
    const notas = Array.isArray(nt.notas) ? nt.notas : [];
    const s = document.createElement("div");
    s.className = "nv-seccion";
    const div = document.createElement("div");
    div.className = "bazar-division";
    div.setAttribute("role", "separator");
    div.setAttribute("aria-label", "Notario " + nt.nombre);
    const l1 = document.createElement("span");
    l1.className = "bazar-division-linea";
    const t = document.createElement("h3");
    t.className = "bazar-division-titulo";
    t.textContent = "📒 " + nt.nombre;
    const l2 = document.createElement("span");
    l2.className = "bazar-division-linea";
    div.append(l1, t, l2);
    s.appendChild(div);
    if (nt.descripcion) {
      const p = document.createElement("p");
      p.className = "nv-vacio";
      p.textContent = resumenCorto(nt.descripcion, 160);
      s.appendChild(p);
    }
    const g = document.createElement("div");
    g.className = "ej-chips nv-grid";
    notas.slice().reverse().forEach((nota) => { // la más reciente primero, igual que dentro del notario
      const primera = String(nota.texto || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "Sin texto";
      const titulo = primera.length > 40 ? primera.slice(0, 40) + "…" : primera;
      const b = nvCrearChip(titulo, nota.fecha ? String(nota.fecha).split(" ")[0] : "", resumenCorto(String(nota.texto || ""), 70), "", "np-notario-nota");
      b.setAttribute("aria-label", "Ver o editar esta nota del notario " + nt.nombre);
      b.addEventListener("click", () => {
        ntAbrir(nt); // abre el notario y deja esta nota lista para modificarla
        ntAbrirEditor(nt, nota);
      });
      g.appendChild(b);
    });
    g.appendChild(nvCrearAnadir("Añadir una nota al notario " + nt.nombre, () => { ntAbrir(nt); ntAbrirEditor(nt, null); }));
    s.appendChild(g);
    nvSecciones.appendChild(s);
  });
}

function dibujarChipsNp() {
  nvDibujar(); // la primera vista también se actualiza
  const d = emDetActual;
  npChips.innerHTML = "";
  if (!d || npPag.hidden) return;
  npProyecto.textContent = d.nombre || "";
  npChips.classList.toggle("np-moviendo", npMoviendo);
  npElementos(d).forEach((item, idx) => {
    const n = item.n;
    const b = document.createElement("button");
    b.type = "button";
    const titulo = n.nombre || "Sin nombre";
    const nom = document.createElement("span");
    nom.className = "ej-chip-nombre";
    const desc = document.createElement("span");
    desc.className = "ej-chip-desc";
    if (item.tipo === "notario") {
      b.className = "ej-chip ej-chip-resumen np-notario";
      b.title = "Notario: " + titulo;
      b.setAttribute("aria-label", (npMoviendo ? "Mover el notario " : "Abrir el notario ") + titulo + " (posición " + (idx + 1) + ")");
      nom.textContent = "📒 " + titulo;
      desc.textContent = n.descripcion ? resumenCorto(n.descripcion, 70) : "Sin descripción";
      const k = Array.isArray(n.notas) ? n.notas.length : 0;
      const tag = document.createElement("span");
      tag.className = "zona-cuadrito-tag";
      tag.textContent = k + (k === 1 ? " nota dentro" : " notas dentro");
      b.append(nom, desc, tag);
      b.addEventListener("click", () => (npMoviendo ? npPreguntarPosicion(d, item) : ntAbrir(n)));
    } else {
      b.className = "ej-chip ej-chip-resumen";
      b.title = titulo + (n.fecha ? " (creada el " + n.fecha + ")" : "");
      b.setAttribute("aria-label", (npMoviendo ? "Mover la nota " : "Ver o editar la nota ") + titulo + " (posición " + (idx + 1) + ")");
      nom.textContent = "📝 " + titulo;
      desc.textContent = resumenCorto(npResumen(n), 70);
      if (n.fecha) {
        const f = document.createElement("span");
        f.className = "ej-chip-fecha";
        f.textContent = String(n.fecha).split(" ")[0]; // solo el día (dd/mm/aaaa)
        b.append(nom, f, desc);
      } else {
        b.append(nom, desc);
      }
      if (n.etiqueta && NP_ETIQ_TEXTO[n.etiqueta]) {
        const tag = document.createElement("span");
        tag.className = "zona-cuadrito-tag";
        tag.textContent = NP_ETIQ_TEXTO[n.etiqueta];
        b.appendChild(tag);
      }
      b.addEventListener("click", () => (npMoviendo ? npPreguntarPosicion(d, item) : abrirVisorNp(n)));
    }
    // Número de posición (esquina inferior izquierda): las notas y notarios con número menor van primero
    const num = document.createElement("span");
    num.className = "np-num";
    num.setAttribute("aria-hidden", "true");
    num.textContent = String(idx + 1);
    b.appendChild(num);
    npChips.appendChild(b);
  });
  if (npMoviendo) return; // al mover no se muestra «Añadir»
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir una nota del proyecto");
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormNp(null));
  npChips.appendChild(nuevo);
}

// «Notas del proyecto»: se abre la primera vista (recuadros grandes). La configuración se abre con su engrane.
function abrirNotasProy() {
  if (!emDetActual) return;
  setEstado(npEstado, "");
  setEstado(nvEstado, "");
  nvPag.hidden = false;
  nvPag.scrollTop = 0;
  npAsegurarDatos(emDetActual);
  nvDibujar();
  emEl("em-nv-volver").focus();
}
function abrirConfigNp() {
  if (!emDetActual) return;
  setEstado(npEstado, "");
  npPag.hidden = false;
  npPag.scrollTop = 0;
  npPonerMover(false);
  dibujarChipsNp();
  emEl("em-npag-volver").focus();
}
// Solo cierra la configuración (se vuelve a la primera vista)
function cerrarConfigNp() {
  npForm.hidden = true;
  npEditando = null;
  npPag.hidden = true;
  nvDibujar();
}
// Cierra todo (primera vista y configuración)
function cerrarNotasProy() {
  npForm.hidden = true;
  npEditando = null;
  npPag.hidden = true;
  nvPag.hidden = true;
}
function npDibujarHist(partes) {
  npHist.innerHTML = "";
  partes.forEach((p) => {
    const d = document.createElement("div");
    d.className = "em-npag-parte";
    const f = document.createElement("span");
    f.className = "em-npag-parte-fecha";
    f.textContent = p.fecha || "Sin fecha";
    const t = document.createElement("p");
    t.className = "em-npag-parte-texto";
    t.textContent = p.texto;
    d.append(f, t);
    npHist.appendChild(d);
  });
}
function npPonerModo(todo) {
  npModoTodo = todo;
  const n = npEditando;
  if (!n) {
    npHist.hidden = true;
    npEditarTodo.hidden = true;
    npTextoEtq.textContent = "Nota (se anota con la fecha y hora de ahora)";
    return;
  }
  if (todo) {
    npHist.hidden = true;
    npEditarTodo.hidden = true;
    npTextoEtq.textContent = "Texto completo (cada anotación empieza con su fecha entre — —)";
    npTexto.value = npArmar(npPartes(n));
  } else {
    const partes = npPartes(n);
    npDibujarHist(partes);
    npHist.hidden = !partes.length;
    npEditarTodo.hidden = false;
    npTextoEtq.textContent = "Nueva anotación (se anota con la fecha y hora de ahora)";
    npTexto.value = "";
  }
}
function abrirFormNp(n) {
  npEditando = n;
  npFormTitulo.textContent = n ? "Editar nota" : "Nueva nota";
  npNombre.value = n ? n.nombre || "" : "";
  // La fecha de creación se anota sola al guardar una nota nueva y no se cambia al editarla
  npCreada.hidden = !(n && n.fecha);
  npCreada.textContent = n && n.fecha ? "Creada el " + n.fecha + (n.modificada ? " · Última anotación: " + n.modificada : "") : "";
  npBorrar.hidden = !n;
  npEtiqueta.value = n && n.etiqueta ? n.etiqueta : "";
  npFinalizar.hidden = !(n && n.etiqueta); // solo las notas con etiqueta de Actividad o Trabajo se pueden dar por finalizadas
  npFinalizar.disabled = false;
  setEstado(npFormEstado, "");
  npTexto.value = "";
  npPonerModo(false);
  npForm.hidden = false;
  (n ? npTexto : npNombre).focus();
}
npEditarTodo.addEventListener("click", () => npPonerModo(true));
function cerrarFormNp() {
  npForm.hidden = true;
  npEditando = null;
  npModoTodo = false;
}

async function guardarNp() {
  const d = emDetActual;
  if (!d) return;
  const editando = npEditando;
  const escrito = ntLimpiar(npTexto.value);
  const ahora = selloFechaHora();
  const nombre = npNombre.value.replace(/[|\r\n]+/g, " ").trim().slice(0, 80);
  let texto;
  if (!editando) {
    if (!escrito) {
      setEstado(npFormEstado, "Escribe algo primero", "error");
      return;
    }
    texto = npArmar([{ fecha: ahora, texto: escrito }]); // primera anotación: lleva la fecha y hora de creación
  } else if (npModoTodo) {
    if (!escrito) {
      setEstado(npFormEstado, "El texto no puede quedar vacío (para quitar la nota usa «Eliminar»)", "error");
      return;
    }
    texto = escrito;
  } else if (escrito) {
    const partes = npPartes(editando);
    partes.push({ fecha: ahora, texto: escrito }); // anotación nueva: con la fecha y hora de AHORA
    texto = npArmar(partes);
  } else {
    texto = editando.texto; // sin anotación nueva: solo pudo cambiar el nombre
  }
  // Nota nueva: va a Google Drive (hasta 1,000,000 de caracteres). Al editar se respeta dónde ya estaba guardada.
  const destino = editando ? (editando.destino === "drive" ? "drive" : "sheets") : "drive";
  const fecha = editando ? editando.fecha || ahora : ahora;
  const etiqueta = npEtiqueta.value === "Actividades" || npEtiqueta.value === "Trabajo" ? npEtiqueta.value : "";
  if (editando && editando.nombre === nombre && editando.texto === texto && (editando.etiqueta || "") === etiqueta) {
    cerrarFormNp();
    return;
  }
  const nota = {
    id: editando ? editando.id : ntNuevoId(),
    nombre,
    fecha,
    modificada: editando ? ahora : "",
    destino,
    etiqueta,
    texto,
  };
  npGuardar.disabled = true;
  setEstado(npFormEstado, "Guardando…");
  try {
    const j = await llamarNotas("empresa_nota_guardar", {
      id: d.id,
      notaId: nota.id,
      nombre: nota.nombre,
      fecha: nota.fecha,
      modificada: nota.modificada,
      destino: nota.destino,
      etiqueta: nota.etiqueta,
      texto: nota.texto,
    });
    nota.largo = typeof j.notaLargo === "number" ? j.notaLargo : 0;
    if (typeof j.largo === "number") d.notasLargo = j.largo;
    // Un Apps Script sin actualizar guarda la nota pero no la etiqueta: se avisa y no se finge que quedó
    const etiquetaNoGuardada = !!etiqueta && j.etiqueta !== etiqueta;
    if (etiquetaNoGuardada) nota.etiqueta = editando ? editando.etiqueta || "" : "";
    const actuales = Array.isArray(d.notas) ? d.notas : [];
    d.notas = editando ? actuales.map((n) => (n.id === nota.id ? nota : n)) : actuales.concat([nota]);
    cerrarFormNp();
    dibujarNotasEm();
    dibujarZonasEtiqueta();
    if (etiquetaNoGuardada) {
      setEstado(npEstado, "La nota se guardó, pero la etiqueta NO: falta actualizar el Apps Script (google-apps-script.gs) y volver a implementarlo.", "error");
    } else {
      setEstado(npEstado, editando ? "Cambios guardados ✓" : "Nota agregada ✓", "ok");
    }
  } catch (err) {
    setEstado(npFormEstado, "Error: " + err.message, "error");
  } finally {
    npGuardar.disabled = false;
  }
}

// Guarda el cambio del nombre o del texto completo de una nota del proyecto desde el visor (el engrane abre el formulario de siempre)
async function guardarCambiosNp(d, n, cambios) {
  const ahora = selloFechaHora();
  const nombre = cambios.nombre !== undefined ? String(cambios.nombre).replace(/[|\r\n]+/g, " ").trim().slice(0, 80) : n.nombre || "";
  const texto = cambios.texto !== undefined ? cambios.texto : n.texto;
  const nota = {
    id: n.id,
    nombre,
    fecha: n.fecha || ahora,
    modificada: ahora,
    destino: n.destino === "drive" ? "drive" : "sheets",
    etiqueta: n.etiqueta || "",
    texto,
  };
  const j = await llamarNotas("empresa_nota_guardar", {
    id: d.id,
    notaId: nota.id,
    nombre: nota.nombre,
    fecha: nota.fecha,
    modificada: nota.modificada,
    destino: nota.destino,
    etiqueta: nota.etiqueta,
    texto: nota.texto,
  });
  nota.largo = typeof j.notaLargo === "number" ? j.notaLargo : 0;
  if (typeof j.largo === "number") d.notasLargo = j.largo;
  d.notas = (Array.isArray(d.notas) ? d.notas : []).map((x) => (x.id === nota.id ? nota : x));
  dibujarNotasEm();
  dibujarZonasEtiqueta();
  if (!nvPag.hidden) nvDibujar();
  if (!npPag.hidden) dibujarChipsNp();
  return nota;
}
// Al tocar una nota del proyecto se abre el visor amplio (nombre + texto); los ajustes (etiqueta, finalizar, eliminar) están en el engrane
function abrirVisorNp(n) {
  const d = emDetActual;
  if (!d) return;
  let actual = n;
  abrirVisorNota({
    nombre: actual.nombre || "Sin nombre",
    texto: npArmar(npPartes(actual)), // el texto completo, igual que «Editar todo» del formulario
    subtitulo: [actual.etiqueta && NP_ETIQ_TEXTO[actual.etiqueta] ? NP_ETIQ_TEXTO[actual.etiqueta] : "", actual.fecha ? "Creada el " + actual.fecha : ""].filter(Boolean).join(" · "),
    placeholder: "Escribe tu nota…",
    permitirVacio: false,
    guardarTexto: async (texto) => { actual = await guardarCambiosNp(d, actual, { texto: ntLimpiar(texto) }); },
    renombrar: async (nombre) => { actual = await guardarCambiosNp(d, actual, { nombre }); return actual.nombre; },
    ajustes: () => abrirFormNp(actual),
  });
}

async function borrarNp() {
  const d = emDetActual;
  const n = npEditando;
  if (!d || !n || !window.confirm("¿Eliminar la nota «" + (n.nombre || "Sin nombre") + "»?")) return;
  npBorrar.disabled = true;
  setEstado(npFormEstado, "Eliminando…");
  try {
    await llamarNotas("empresa_nota_borrar", { id: d.id, notaId: n.id });
    d.notas = (Array.isArray(d.notas) ? d.notas : []).filter((x) => x.id !== n.id);
    cerrarFormNp();
    dibujarNotasEm();
    dibujarZonasEtiqueta();
    setEstado(npEstado, "Nota eliminada", "ok");
  } catch (err) {
    setEstado(npFormEstado, "Error: " + err.message, "error");
  } finally {
    npBorrar.disabled = false;
  }
}

// «Marcar como finalizada» (solo notas con etiqueta de Actividad o Trabajo): la nota se quita del proyecto y pasa al
// Diario con la fecha de hoy como «Tarea finalizada». Primero se agrega al Diario y después se quita del proyecto;
// si algo falla a medias se puede volver a intentar sin que quede repetida (el Diario no repite un mismo Id).
async function finalizarNotaProyecto(d, n, boton, estadoEl) {
  if (!d || !n || !n.etiqueta) return false; // sin etiqueta no hay finalizar
  const nombre = (n.nombre || hyNombreDeTexto(npResumen(n), "Nota del proyecto")).slice(0, 80);
  if (!window.confirm("¿Marcar «" + nombre + "» como finalizada? Se quitará del proyecto «" + (d.nombre || "") + "» y pasará al Diario con la fecha de hoy.")) return false;
  const hoy = ipHoy();
  const ahora = selloFechaHora();
  const inicio = (/^\d{1,2}\/\d{1,2}\/\d{4}/.exec(String(n.fecha || "")) || [""])[0];
  const descripcion =
    "🏢 Proyecto: " + (d.nombre || "") + "\n\n" + String(n.texto || "").trim() + "\n\n" +
    (inicio ? "📅 Iniciada el " + inicio + " · " : "") + "✅ Terminada el " + ipFechaCorta(hoy) + " a las " + (ahora.split(" ")[1] || "");
  const copiaId = String(Number(n.id) + 1000000000);
  if (boton) boton.disabled = true;
  const decir = (t, tipo) => { if (estadoEl) setEstado(estadoEl, t, tipo); };
  decir("Finalizando…");
  try {
    await llamarNotas("diario_agregar", { id: copiaId, nombre, fecha: hoy, descripcion, destino: "drive", terminado: "Tarea finalizada" });
    await llamarNotas("empresa_nota_borrar", { id: d.id, notaId: n.id });
    d.notas = (Array.isArray(d.notas) ? d.notas : []).filter((x) => x.id !== n.id);
    registrarTerminadoEnDiario({ id: copiaId, nombre, fecha: hoy, descripcion, marca: "Tarea finalizada", destino: "drive", terminado: true });
    if (!npForm.hidden) cerrarFormNp();
    dibujarNotasEm();
    dibujarZonasEtiqueta();
    decir("Nota finalizada ✓ (ya está en el Diario)", "ok");
    if (estadoEl !== npEstado) setEstado(npEstado, "Nota finalizada ✓ (ya está en el Diario)", "ok");
    return true;
  } catch (err) {
    if (boton) boton.disabled = false;
    decir("Error: " + err.message + " — puedes volver a intentarlo", "error");
    return false;
  }
}
npFinalizar.addEventListener("click", () => {
  if (npEditando) finalizarNotaProyecto(emDetActual, npEditando, npFinalizar, npFormEstado);
});

emEl("em-notas-proy-abrir").addEventListener("click", abrirNotasProy);
emEl("em-npag-volver").addEventListener("click", cerrarConfigNp);
emEl("em-nv-volver").addEventListener("click", cerrarNotasProy);
emEl("em-nv-config").addEventListener("click", abrirConfigNp);
["actividades", "trabajo", "notas-imp", "tareas-pend"].forEach((clave) => {
  const b = document.getElementById(clave + "-actualizar");
  const z = zonas.find((x) => x.cfg.seccion === clave);
  if (b && z) b.addEventListener("click", () => z.recargar());
});
emEl("em-npag-cancelar").addEventListener("click", cerrarFormNp);
npGuardar.addEventListener("click", guardarNp);
npBorrar.addEventListener("click", borrarNp);

// ----- Nota especial: redes del proyecto + descripción y hashtags para YouTube, Facebook, Instagram y TikTok -----
// Se guarda como una nota más del proyecto (en Drive) con el nombre NESP_NOMBRE, así no hace falta cambiar el Apps Script.
const NESP_ESPERA = 1500; // ms sin escribir antes de guardar sola
const NESP_MAX = 5000; // caracteres por campo
const NESP_PLATAFORMAS = [
  { id: "YT", nombre: "YouTube", icono: "\u25B6\uFE0F" },
  { id: "FB", nombre: "Facebook", icono: "\u{1F4D8}" },
  { id: "IG", nombre: "Instagram", icono: "\u{1F4F8}" },
  { id: "TT", nombre: "TikTok", icono: "\u{1F3B5}" },
];
const emNesp = emEl("em-nesp");
const nespCuerpo = emEl("em-nesp-cuerpo");
const nespEstado = emEl("em-nesp-estado");
const nespBtnGuardar = emEl("em-nesp-guardar");
const nespTitulo = emEl("em-nesp-titulo");
let nespProyecto = null; // proyecto dueño de la nota especial abierta
let nespValores = {}; // { REDES, YT_DESC, YT_TAGS, FB_DESC, … }
let nespCambios = 0;
let nespGuardado = 0;
let nespTemporizador = null;
let nespGuardando = null;
const nespSucio = () => nespCambios !== nespGuardado;

const nespBuscar = (d) => (Array.isArray(d.notas) ? d.notas : []).find((n) => n.nombre === NESP_NOMBRE) || null;

function nespClaves() {
  const k = [];
  if (nespValores.REDES && nespValores.REDES.trim()) k.push("REDES"); // texto de antes, cuando las redes se escribían aquí
  k.push("CORREO", "TEXTO_LINKS", "COC_NOMBRE", "COC_LINK", "COC_TH", "COC_PRECIO"); // referencia de correo y cuenta de Clash of Clans
  // _DESC y _TAGS = videos; _SDESC y _STAGS = shorts
  NESP_PLATAFORMAS.forEach((p) => k.push(p.id + "_DESC", p.id + "_TAGS", p.id + "_SDESC", p.id + "_STAGS"));
  return k;
}

// Texto de la nota: «##CLAVE##» y debajo lo escrito en ese campo
function nespSerializar() {
  return nespClaves()
    .map((k) => "##" + k + "##\n" + String(nespValores[k] || "").replace(/^(#)(#[A-Z_]+##)/gm, "$1 $2").replace(/\s+$/, ""))
    .join("\n\n");
}
function nespParsear(texto) {
  const v = {};
  const partes = String(texto || "").split(/^##([A-Z_]+)##[ \t]*\r?\n?/m);
  for (let i = 1; i < partes.length; i += 2) v[partes[i]] = (partes[i + 1] || "").replace(/\s+$/, "");
  return v;
}

function nespAvisoBoton(boton, msg) {
  if (!boton.dataset.texto) boton.dataset.texto = boton.textContent;
  boton.textContent = msg;
  clearTimeout(boton._t);
  boton._t = setTimeout(() => { boton.textContent = boton.dataset.texto; }, 1500);
}
async function nespCopiar(texto, boton) {
  if (!String(texto || "").trim()) { nespAvisoBoton(boton, "Vacío"); return; }
  let ok = false;
  try {
    await navigator.clipboard.writeText(texto);
    ok = true;
  } catch (e) {
    const t = document.createElement("textarea");
    t.value = texto;
    t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(t);
    t.select();
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    t.remove();
  }
  nespAvisoBoton(boton, ok ? "¡Copiado!" : "No se pudo");
}

// Un campo con su botón «Copiar». linea = true: una sola línea (input); si no, un cuadro de texto (textarea)
function nespCrearCampo(clave, etiqueta, aria, filas, ph, linea) {
  const campo = document.createElement("div");
  campo.className = "em-nesp-campo";
  const cab = document.createElement("div");
  cab.className = "em-nesp-campo-cab";
  const et = document.createElement("span");
  et.textContent = etiqueta;
  const copiar = document.createElement("button");
  copiar.type = "button";
  copiar.className = "em-nesp-copiar";
  copiar.textContent = "Copiar";
  cab.append(et, copiar);
  let ta;
  if (linea) {
    ta = document.createElement("input");
    ta.type = "text";
    ta.maxLength = 500;
    ta.autocomplete = "off";
  } else {
    ta = document.createElement("textarea");
    ta.rows = filas;
    ta.maxLength = NESP_MAX;
  }
  ta.placeholder = ph || "";
  ta.value = nespValores[clave] || "";
  ta.setAttribute("aria-label", aria);
  ta.addEventListener("input", () => { nespValores[clave] = ta.value; nespActualizarMarcas(); nespMarcarCambio(); });
  copiar.addEventListener("click", () => nespCopiar(ta.value, copiar));
  campo.append(cab, ta);
  return campo;
}

// Pone un punto ● en los apartados cerrados que ya tienen algo escrito
function nespActualizarMarcas() {
  nespCuerpo.querySelectorAll("[data-claves]").forEach((el) => {
    el.classList.toggle("con-datos", el.dataset.claves.split(",").some((k) => nespValores[k] && nespValores[k].trim()));
  });
}

// Links del proyecto: el «Link» y la «Zona de links» de ⚙ Ajustes (sin repetir)
function nespEnlacesDe(d) {
  const lista = [];
  [d.link].concat(enlacesDeTexto(d.links)).forEach((l) => {
    const t = String(l || "").trim();
    if (t && !lista.includes(t)) lista.push(t);
  });
  return lista;
}

// ----- Zona de texto con links: solo se crea un cuadro de color donde se detecta un link (no uno por línea) -----
const NESP_TEXTO_MAX = 20000; // esta zona admite más texto que los demás campos
// Busca links dentro de un texto libre: direcciones http(s) y dominios de redes conocidas escritos sin «https://»
function nespLinksDeTexto(texto) {
  const lista = [];
  const hostsConocidos = REDES_EM.reduce((a, r) => a.concat(r.hosts), []);
  String(texto || "").split(/\s+/).forEach((tok) => {
    const t = tok.replace(/^[(\[{<"'\u201C\u2018]+/, "").replace(/[.,;:!?)\]}>"'\u201D\u2019\u2026]+$/, "");
    if (!t || t.charAt(0) === "#") return;
    let href = "";
    if (/^https?:\/\/\S+$/i.test(t)) {
      href = t;
    } else {
      const m = /^(?:www\.)?([^\s\/?#@]+)(?:[\/?#]\S*)?$/i.exec(t);
      if (m) {
        const h = m[1].toLowerCase();
        if (hostsConocidos.some((x) => h === x || h.endsWith("." + x))) href = "https://" + t;
      }
    }
    if (href && !lista.some((x) => x.href === href)) lista.push({ href, texto: t });
  });
  return lista;
}

// Dibuja los cuadros (con el color de cada red) de los links que haya en el texto; tocar un cuadro copia su link
function nespPintarLinks(contenedor, texto) {
  contenedor.innerHTML = "";
  const links = nespLinksDeTexto(texto);
  contenedor.hidden = links.length === 0;
  links.forEach((l) => {
    const red = emRedDeLink(l.href);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "em-red";
    el.dataset.red = red.id;
    el.title = "Copiar: " + l.href;
    el.setAttribute("aria-label", "Copiar el link de " + red.nombre);
    const txt = document.createElement("span");
    txt.className = "em-red-txt";
    const b = document.createElement("b");
    b.textContent = red.nombre;
    const sm = document.createElement("small");
    sm.textContent = red.corto;
    txt.append(b, sm);
    el.append(emIconoRed(red.id, red.glifo), txt);
    el.addEventListener("click", () => nespCopiar(l.href, sm));
    contenedor.appendChild(el);
  });
}

// Zona de texto libre (justo debajo de las redes): aquí van los links completos y los demás datos para copiar a las descripciones
function nespCrearTextoLinks(d) {
  // La primera vez se llena con los links del proyecto; después es solo tuyo
  if (nespValores.TEXTO_LINKS === undefined) nespValores.TEXTO_LINKS = nespEnlacesDe(d).join("\n");
  const t = document.createElement("section");
  t.className = "em-nesp-tarjeta";
  const h = document.createElement("h4");
  h.textContent = "\u{1F4DD} Texto y links para las descripciones";
  const ayuda = document.createElement("p");
  ayuda.className = "em-nesp-ayuda-chica";
  ayuda.textContent = "Escribe aquí los links completos y los demás datos que copias a tus videos. Abajo aparece un cuadro solo por cada link detectado.";
  const campo = nespCrearCampo("TEXTO_LINKS", "Texto completo", "Texto con links y datos", 10, "https://…\nOtros datos útiles para tus descripciones…");
  const ta = campo.querySelector("textarea");
  ta.maxLength = NESP_TEXTO_MAX;
  const traer = document.createElement("button");
  traer.type = "button";
  traer.className = "em-nesp-copiar em-nesp-copiar-todo";
  traer.textContent = "Traer links del proyecto";
  const vista = document.createElement("div");
  vista.className = "em-det-links em-nesp-links-detectados";
  const pintar = () => nespPintarLinks(vista, ta.value);
  ta.addEventListener("input", pintar);
  traer.addEventListener("click", () => {
    const faltan = nespEnlacesDe(d).filter((l) => !ta.value.includes(l));
    if (!faltan.length) { nespAvisoBoton(traer, "Ya están todos"); return; }
    ta.value = (ta.value.replace(/\s+$/, "") + "\n" + faltan.join("\n")).replace(/^\n/, "");
    ta.dispatchEvent(new Event("input")); // actualiza la nota, el guardado y los cuadros
    nespAvisoBoton(traer, "Agregados ✓");
  });
  pintar();
  t.append(h, ayuda, campo, traer, vista);
  return t;
}

// Una sección desplegable (videos o shorts) de una red: su descripción, sus hashtags y el botón de copiar todo
function nespCrearSeccion(p, titulo, cuando, kDesc, kTags) {
  const sec = document.createElement("details");
  sec.className = "em-nesp-sec";
  sec.dataset.claves = kDesc + "," + kTags;
  const sum = document.createElement("summary");
  const tit = document.createElement("span");
  tit.textContent = titulo;
  const punto = document.createElement("span");
  punto.className = "em-nesp-punto";
  punto.textContent = "●";
  sum.append(tit, punto);
  const cuerpo = document.createElement("div");
  cuerpo.className = "em-nesp-sec-cuerpo";
  const todo = document.createElement("button");
  todo.type = "button";
  todo.className = "em-nesp-copiar em-nesp-copiar-todo";
  todo.textContent = "Copiar descripción + hashtags";
  todo.addEventListener("click", () =>
    nespCopiar([nespValores[kDesc], nespValores[kTags]].filter((x) => x && x.trim()).join("\n\n"), todo));
  cuerpo.append(
    nespCrearCampo(kDesc, "Descripción", p.nombre + " " + cuando + ": descripción", 6, "Descripción que usas en tus " + cuando + " de " + p.nombre + "…"),
    nespCrearCampo(kTags, "Hashtags", p.nombre + " " + cuando + ": hashtags", 2, "#hashtag1 #hashtag2 #hashtag3"),
    todo
  );
  sec.append(sum, cuerpo);
  return sec;
}

// Referencia de correo + cuenta de Clash of Clans (los recuadros salen al presionar «Cuenta de COC»)
function nespCrearCorreo() {
  const t = document.createElement("section");
  t.className = "em-nesp-tarjeta";
  const h = document.createElement("h4");
  h.textContent = "\u{1F4E7} Referencia de correo";
  t.append(h, nespCrearCampo("CORREO", "Texto para recordar el correo de este proyecto", "Referencia de correo", 2, "Ej.: correo principal del canal…"));

  const claves = ["COC_NOMBRE", "COC_LINK", "COC_TH", "COC_PRECIO"];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "em-nesp-coc-btn";
  btn.dataset.claves = claves.join(",");
  btn.setAttribute("aria-expanded", "false");
  const txt = document.createElement("span");
  txt.textContent = "Cuenta de COC";
  const punto = document.createElement("span");
  punto.className = "em-nesp-punto";
  punto.textContent = "●";
  const flecha = document.createElement("span");
  flecha.className = "em-nesp-flecha";
  flecha.setAttribute("aria-hidden", "true");
  flecha.textContent = "▾";
  btn.append(txt, punto, flecha);

  const caja = document.createElement("div");
  caja.className = "em-nesp-coc";
  caja.hidden = true;
  caja.append(
    nespCrearCampo("COC_NOMBRE", "Nombre", "Cuenta de COC: nombre", 1, "", true),
    nespCrearCampo("COC_LINK", "Link", "Cuenta de COC: link", 1, "https://…", true),
    nespCrearCampo("COC_TH", "TH", "Cuenta de COC: nivel de ayuntamiento (TH)", 1, "", true),
    nespCrearCampo("COC_PRECIO", "Precio de venta", "Cuenta de COC: precio de venta", 1, "", true)
  );
  btn.addEventListener("click", () => {
    caja.hidden = !caja.hidden;
    btn.setAttribute("aria-expanded", String(!caja.hidden));
    btn.classList.toggle("abierto", !caja.hidden);
  });
  t.append(btn, caja);
  return t;
}

function nespConstruir() {
  nespCuerpo.innerHTML = "";
  const ayuda = document.createElement("p");
  ayuda.className = "em-nesp-ayuda";
  ayuda.textContent = "Se guarda sola al escribir. Con «Copiar» pegas el texto directo en cada red.";
  nespCuerpo.appendChild(ayuda);

  // Lo primero que se puede modificar es la referencia de correo (con la cuenta de COC); después, el texto con links
  nespCuerpo.appendChild(nespCrearCorreo());
  nespCuerpo.appendChild(nespCrearTextoLinks(nespProyecto));

  // Redes que se habían escrito a mano antes de enlazarlas con los ajustes: se conservan hasta que las borres
  if (nespValores.REDES && nespValores.REDES.trim()) {
    const viejo = document.createElement("section");
    viejo.className = "em-nesp-tarjeta";
    const h = document.createElement("h4");
    h.textContent = "\u{1F4DD} Redes escritas antes";
    viejo.append(h, nespCrearCampo("REDES", "Ya no se usa; borra el texto cuando quieras", "Redes escritas antes", 4, ""));
    nespCuerpo.appendChild(viejo);
  }

  // Cada red es un recuadro de su color que se despliega; adentro, Videos y Shorts también se despliegan
  NESP_PLATAFORMAS.forEach((p) => {
    const t = document.createElement("details");
    t.className = "em-nesp-tarjeta em-nesp-plat";
    t.dataset.plat = p.id;
    t.dataset.claves = [p.id + "_DESC", p.id + "_TAGS", p.id + "_SDESC", p.id + "_STAGS"].join(",");
    const sum = document.createElement("summary");
    const nom = document.createElement("span");
    nom.className = "em-nesp-nombre";
    nom.textContent = p.icono + " " + p.nombre;
    const punto = document.createElement("span");
    punto.className = "em-nesp-punto";
    punto.textContent = "●";
    sum.append(nom, punto);
    const cuerpo = document.createElement("div");
    cuerpo.className = "em-nesp-plat-cuerpo";
    cuerpo.append(
      nespCrearSeccion(p, "\u{1F3AC} Videos", "videos", p.id + "_DESC", p.id + "_TAGS"),
      nespCrearSeccion(p, "\u26A1 Shorts", "shorts", p.id + "_SDESC", p.id + "_STAGS")
    );
    t.append(sum, cuerpo);
    nespCuerpo.appendChild(t);
  });
  nespActualizarMarcas();
}

function nespMarcarCambio() {
  nespCambios++;
  setEstado(nespEstado, "Sin guardar…");
  clearTimeout(nespTemporizador);
  nespTemporizador = setTimeout(nespGuardar, NESP_ESPERA);
}

// Guarda la nota especial. Devuelve true si quedó guardada.
async function nespGuardar() {
  clearTimeout(nespTemporizador);
  nespTemporizador = null;
  const d = nespProyecto;
  if (!d) return false;
  while (nespGuardando) await nespGuardando.catch(() => {});
  if (!nespSucio()) return true;
  const marca = nespCambios;
  const previa = nespBuscar(d);
  const nota = {
    id: previa ? previa.id : ntNuevoId(),
    nombre: NESP_NOMBRE,
    fecha: previa && previa.fecha ? previa.fecha : selloFechaHora(),
    modificada: previa ? selloFechaHora() : "",
    destino: "drive",
    texto: ntLimpiar(nespSerializar()),
  };
  setEstado(nespEstado, "Guardando…");
  nespBtnGuardar.disabled = true;
  nespGuardando = llamarNotas("empresa_nota_guardar", {
    id: d.id,
    notaId: nota.id,
    nombre: nota.nombre,
    fecha: nota.fecha,
    modificada: nota.modificada,
    destino: "drive",
    texto: nota.texto,
  });
  try {
    const j = await nespGuardando;
    nota.largo = typeof j.notaLargo === "number" ? j.notaLargo : 0;
    if (typeof j.largo === "number") d.notasLargo = j.largo;
    const lista = Array.isArray(d.notas) ? d.notas : [];
    d.notas = previa ? lista.map((n) => (n.id === nota.id ? nota : n)) : lista.concat([nota]);
    nespGuardado = marca;
    if (nespSucio()) {
      setEstado(nespEstado, "Sin guardar…");
      nespTemporizador = setTimeout(nespGuardar, NESP_ESPERA);
    } else {
      const n = new Date();
      setEstado(nespEstado, "Guardado ✓ " + dos(n.getHours()) + ":" + dos(n.getMinutes()), "ok");
    }
    return true;
  } catch (err) {
    setEstado(nespEstado, "No se pudo guardar: " + err.message + " (se reintenta)", "error");
    nespTemporizador = setTimeout(nespGuardar, 8000);
    return false;
  } finally {
    nespGuardando = null;
    nespBtnGuardar.disabled = false;
  }
}

function nespAbrir() {
  const d = hojaEmpresa || emDetActual;
  if (!d) return;
  hojaCerrarVideo();
  nespProyecto = d;
  const previa = nespBuscar(d);
  nespValores = previa ? nespParsear(previa.texto) : {};
  nespCambios = 0;
  nespGuardado = 0;
  const nom = String(d.nombre || "");
  nespTitulo.textContent = "\u2B50 Nota especial" + (nom ? " · " + (nom.length > 22 ? nom.slice(0, 21) + "…" : nom) : "");
  nespTitulo.title = nom;
  nespConstruir();
  setEstado(nespEstado, "");
  emNesp.hidden = false;
  nespCuerpo.scrollTop = 0;
}

async function nespCerrar() {
  if (nespSucio()) {
    const ok = await nespGuardar();
    if (!ok) {
      if (!window.confirm("No se pudo guardar la nota especial. ¿Cerrar de todos modos y perder los últimos cambios?")) return;
      clearTimeout(nespTemporizador);
      nespTemporizador = null;
    }
  }
  emNesp.hidden = true;
}

emEl("em-hoja-nota-esp").addEventListener("click", nespAbrir);
emEl("em-nesp-volver").addEventListener("click", nespCerrar);
nespBtnGuardar.addEventListener("click", () => {
  if (nespSucio()) nespGuardar();
  else setEstado(nespEstado, "Todo guardado ✓", "ok");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !emNesp.hidden) {
    e.stopPropagation();
    nespCerrar();
  }
}, true);

