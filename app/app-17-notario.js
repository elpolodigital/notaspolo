// ---------- Notario: una zona de notas dentro de una zona de notas ----------
// Un Notario tiene nombre y descripción, y guarda varias notas por separado dentro de UN archivo .txt de
// Google Drive (carpeta «notaslargas»; la hoja «Notarios» solo guarda su link). Así ya no pesa el límite de
// 50,000 caracteres de una celda de Google Sheets. Cada Notario muestra un medidor y avisa cuando queda poco
// espacio; al llegar al tope ya no deja agregar más (debe ser igual a LIMITE_NOTARIO del Apps Script).
// Se puede crear desde cualquiera de estas zonas (la clave debe estar también en ZONAS_NOTARIO del Apps Script).
// El formato de la celda y las reglas de limpieza deben ser iguales a los del Apps Script.
const NT_LIMITE = 1000000; // tope de caracteres por notario guardado en Drive (igual a LIMITE_NOTARIO del Apps Script)
const NT_LIMITE_SHEETS = 50000; // tope de un notario guardado en Google Sheets (una celda; igual a LIMITE_NOTARIO_SHEETS)
const NT_AVISO = 900000; // desde aquí: «queda poco espacio» (90 %)
const NT_CRITICO = 980000; // desde aquí: «casi lleno» (98 %)
const NT_SEPARADOR = "\n~~~✂~~~\n";
const NT_MARCA = "~~~✂~~~";

var NT = { lista: [], cargados: false, cargando: false, montajes: [], abierto: null, zonaNueva: null, editor: null };

const ntFmt = (n) => Number(n).toLocaleString("es-MX");
const ntLimpiar = (t) => String(t || "").split(NT_MARCA).join("~~✂~~").trim();
// Nombre de una nota del notario: una sola línea, sin «|» (igual que en el Apps Script), máximo 60 caracteres
const ntLimpiarNombre = (t) => String(t || "").replace(/[\r\n|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const ntNuevoId = () => String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
// Largo EXACTO que tendrá la celda (con encabezados y separadores), tal como lo calcula el Apps Script
function ntLargo(notas) {
  return notas.map((n) => "#" + n.id + "|" + n.fecha + (n.nombre ? "|" + n.nombre : "") + "\n" + n.texto).join(NT_SEPARADOR).length;
}
// Tope de un notario: depende de dónde se guarda (Sheets: una celda; Drive: archivo .txt)
const ntLimiteDe = (n) => (n && n.limite) || (n && n.destino === "sheets" ? NT_LIMITE_SHEETS : NT_LIMITE);
function ntNivel(largo, limite) {
  const tope = limite || NT_LIMITE;
  return largo >= tope * 0.98 ? "critico" : largo >= tope * 0.9 ? "aviso" : "ok";
}
const ntNombreDestino = (n) => (n && n.destino === "sheets" ? "Google Sheets" : "Google Drive");
const ntPorId = (id) => NT.lista.find((n) => n.id === id) || null;

// ----- Ventana del notario (una sola, compartida por todas las zonas) -----
const ntModal = document.createElement("div");
ntModal.className = "nt-modal";
ntModal.hidden = true;
ntModal.innerHTML = `
  <div class="nt-caja" role="dialog" aria-modal="true" aria-labelledby="nt-titulo">
    <div class="nt-cab">
      <h3 id="nt-titulo" class="nt-titulo">Nuevo notario</h3>
      <button type="button" class="nt-cerrar" aria-label="Cerrar" title="Cerrar">&times;</button>
    </div>
    <div class="nt-datos">
      <label class="nt-campo">
        <span>Nombre</span>
        <input class="nt-nombre" type="text" maxlength="80" placeholder="Nombre del notario" autocomplete="off" />
      </label>
      <label class="nt-campo">
        <span>Descripción</span>
        <textarea class="nt-desc" rows="3" maxlength="5000" placeholder="¿Para qué es este notario?"></textarea>
      </label>
      <label class="nt-campo nt-campo-destino" hidden>
        <span>Guardar en</span>
        <select class="nt-destino">
          <option value="sheets">Google Sheets (hoja Notarios · hasta 50,000 caracteres)</option>
          <option value="drive">Google Drive (archivo .txt en notaslargas · hasta 1,000,000)</option>
        </select>
      </label>
      <div class="nt-fila">
        <button type="button" class="notas-btn nt-guardar-datos">Crear notario</button>
        <button type="button" class="notas-btn nt-borrar-notario" hidden>Eliminar notario</button>
        <span class="notas-estado nt-estado-datos"></span>
      </div>
    </div>
    <div class="nt-notas" hidden>
      <div class="nt-medidor nt-ok">
        <div class="nt-medidor-texto">
          <strong class="nt-uso"></strong>
          <span class="nt-resta"></span>
        </div>
        <div class="nt-medidor-barra"><i></i></div>
        <p class="nt-mensaje" hidden></p>
      </div>
    </div>
  </div>`;
document.body.appendChild(ntModal);

const ntq = (s) => ntModal.querySelector(s);
const ntEl = {
  titulo: ntq(".nt-titulo"),
  nombre: ntq(".nt-nombre"),
  desc: ntq(".nt-desc"),
  destino: ntq(".nt-destino"),
  guardarDatos: ntq(".nt-guardar-datos"),
  borrarNotario: ntq(".nt-borrar-notario"),
  estadoDatos: ntq(".nt-estado-datos"),
  notas: ntq(".nt-notas"),
  medidor: ntq(".nt-medidor"),
  uso: ntq(".nt-uso"),
  resta: ntq(".nt-resta"),
  barra: ntq(".nt-medidor-barra i"),
  aviso: ntq(".nt-mensaje"),
};

const migNt = montarMigrar(ntEl.destino, {
  accion: "notario_migrar",
  obtener: () => ntPorId(NT.abierto),
  estado: ntEl.estadoDatos,
  siempre: true,
  listo: (n) => {
    n.limite = NT_LIMITE;
    ntDibujarMedidor(n);
    ntDibujarTodo();
  },
});

// Medidor de caracteres del notario abierto (con el aviso de poco espacio)
function ntDibujarMedidor(n) {
  const largo = ntLargo(n.notas);
  const lim = ntLimiteDe(n);
  const resta = Math.max(0, lim - largo);
  const nivel = ntNivel(largo, lim);
  ntEl.medidor.className = "nt-medidor nt-" + nivel;
  ntEl.uso.textContent = ntFmt(largo) + " / " + ntFmt(lim) + " caracteres · " + ntNombreDestino(n);
  ntEl.resta.textContent = "quedan " + ntFmt(resta);
  ntEl.barra.style.width = Math.min(100, (largo / lim) * 100).toFixed(1) + "%";
  if (nivel === "ok") {
    ntEl.aviso.hidden = true;
  } else {
    ntEl.aviso.hidden = false;
    ntEl.aviso.textContent =
      resta === 0
        ? "🚫 Este notario está lleno. Ya no caben más notas: elimina o acorta alguna, o crea otro notario."
        : nivel === "critico"
        ? "🚫 Casi lleno: solo quedan " + ntFmt(resta) + " caracteres. Crea otro notario para seguir anotando."
        : "⚠️ Queda poco espacio: solo quedan " + ntFmt(resta) + " caracteres en este notario.";
  }
}

// ----- Página del notario: fondo oscuro, cuadros azules con las notas y un cuadro para añadir otra -----
// (la ventana de arriba es ahora la zona de ajustes: se abre con el engrane de esta página)
const ntPag = document.createElement("div");
ntPag.className = "nt-pagina em-npag";
ntPag.hidden = true;
ntPag.setAttribute("role", "dialog");
ntPag.setAttribute("aria-modal", "true");
ntPag.setAttribute("aria-labelledby", "nt-pag-titulo");
ntPag.innerHTML = `
  <div class="em-det-barra">
    <button type="button" class="em-det-btn nt-pag-volver" aria-label="Volver" title="Volver">&#8592;</button>
    <button type="button" class="em-det-btn nt-pag-ajustes" aria-label="Ajustes del notario" title="Ajustes">&#9881;&#xFE0E;</button>
  </div>
  <div class="em-npag-cab">
    <h3 id="nt-pag-titulo" class="em-npag-titulo nt-pag-titulo"></h3>
    <small class="em-npag-proyecto nt-pag-desc"></small>
  </div>
  <div class="em-npag-cuerpo">
    <p class="nt-pag-uso"></p>
    <p class="nt-pag-aviso" hidden></p>
    <div class="ej-chips nv-grid nt-pag-grid"></div>
  </div>`;
document.body.appendChild(ntPag);
const ntP = {
  titulo: ntPag.querySelector(".nt-pag-titulo"),
  desc: ntPag.querySelector(".nt-pag-desc"),
  uso: ntPag.querySelector(".nt-pag-uso"),
  aviso: ntPag.querySelector(".nt-pag-aviso"),
  grid: ntPag.querySelector(".nt-pag-grid"),
};

// Ventana pequeña para escribir o corregir UNA nota del notario
const ntNotaModal = document.createElement("div");
ntNotaModal.className = "nt-modal nt-modal-nota";
ntNotaModal.hidden = true;
ntNotaModal.innerHTML = `
  <div class="nt-caja" role="dialog" aria-modal="true" aria-labelledby="nt-ed-titulo">
    <div class="nt-cab">
      <h3 id="nt-ed-titulo" class="nt-titulo nt-ed-titulo">Nueva nota</h3>
      <button type="button" class="nt-cerrar nt-ed-cerrar" aria-label="Cerrar" title="Cerrar">&times;</button>
    </div>
    <div class="nt-ed-fecha" hidden></div>
    <input type="text" class="nt-texto nt-ed-nombre" maxlength="60" placeholder="Nombre de la nota (opcional)" aria-label="Nombre de la nota" autocomplete="off" />
    <textarea class="nt-texto nt-ed-texto" rows="9" placeholder="Escribe tu nota…" aria-label="Texto de la nota"></textarea>
    <div class="nt-contador nt-ed-contador"></div>
    <div class="nt-fila">
      <button type="button" class="notas-btn nt-ed-guardar">Guardar</button>
      <button type="button" class="notas-btn notas-btn-sec nt-ed-cancelar">Cancelar</button>
      <button type="button" class="notas-btn proy-btn-borrar nt-ed-borrar" hidden>Eliminar</button>
      <span class="notas-estado nt-ed-estado"></span>
    </div>
  </div>`;
document.body.appendChild(ntNotaModal);
const ntEd = {
  titulo: ntNotaModal.querySelector(".nt-ed-titulo"),
  fecha: ntNotaModal.querySelector(".nt-ed-fecha"),
  nombre: ntNotaModal.querySelector(".nt-ed-nombre"),
  texto: ntNotaModal.querySelector(".nt-ed-texto"),
  contador: ntNotaModal.querySelector(".nt-ed-contador"),
  guardar: ntNotaModal.querySelector(".nt-ed-guardar"),
  borrar: ntNotaModal.querySelector(".nt-ed-borrar"),
  estado: ntNotaModal.querySelector(".nt-ed-estado"),
};

// Cuánto espacio queda en el notario (se ve arriba de los cuadros)
function ntDibujarMedidorPag(n) {
  const largo = ntLargo(n.notas);
  const lim = ntLimiteDe(n);
  const resta = Math.max(0, lim - largo);
  const nivel = ntNivel(largo, lim);
  ntP.uso.className = "nt-pag-uso nt-pag-uso-" + nivel;
  ntP.uso.textContent = ntFmt(largo) + " / " + ntFmt(lim) + " caracteres · " + ntNombreDestino(n) + " · quedan " + ntFmt(resta);
  if (nivel === "ok") {
    ntP.aviso.hidden = true;
  } else {
    ntP.aviso.hidden = false;
    ntP.aviso.textContent =
      resta === 0
        ? "🚫 Este notario está lleno. Ya no caben más notas: elimina o acorta alguna, o crea otro notario."
        : nivel === "critico"
        ? "🚫 Casi lleno: solo quedan " + ntFmt(resta) + " caracteres. Crea otro notario para seguir anotando."
        : "⚠️ Queda poco espacio: solo quedan " + ntFmt(resta) + " caracteres en este notario.";
  }
}

// Dibuja los cuadros azules (la nota más reciente primero) y al final el cuadro para añadir otra
function ntDibujarPagina() {
  if (ntPag.hidden) return;
  const n = ntPorId(NT.abierto);
  if (!n) { ntPag.hidden = true; return; } // el notario ya no existe
  ntP.titulo.textContent = "📒 " + (n.nombre || "Notario");
  ntP.desc.textContent = n.descripcion ? resumenCorto(n.descripcion, 160) : "";
  ntP.desc.hidden = !n.descripcion;
  ntDibujarMedidorPag(n);
  ntP.grid.innerHTML = "";
  n.notas.slice().reverse().forEach((nota) => {
    const primera = String(nota.texto || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean) || "Sin texto";
    const titulo = primera.length > 40 ? primera.slice(0, 40) + "…" : primera;
    const b = nvCrearChip(titulo, nota.fecha ? String(nota.fecha).split(" ")[0] : "", resumenCorto(String(nota.texto || ""), 90), "", "nt-pag-chip");
    b.setAttribute("aria-label", "Ver o editar esta nota del notario " + n.nombre);
    b.addEventListener("click", () => ntAbrirEditor(n, nota));
    ntP.grid.appendChild(b);
  });
  ntP.grid.appendChild(nvCrearAnadir("Añadir una nota al notario " + n.nombre, () => ntAbrirEditor(n, null)));
}

// ----- Escribir o corregir una nota -----
function ntEdRevisar() {
  const e = NT.editor;
  if (!e) return;
  const t = ntLimpiar(ntEd.texto.value);
  const nom = ntLimpiarNombre(ntEd.nombre.value);
  const lista = e.nota
    ? e.n.notas.map((x) => (x.id === e.nota.id ? { id: x.id, fecha: x.fecha, nombre: nom, texto: t } : x))
    : e.n.notas.concat([{ id: "0000000000000000", fecha: selloFechaHora(), nombre: nom, texto: t }]);
  const total = ntLargo(lista);
  const lim = ntLimiteDe(e.n);
  const sobran = total - lim;
  if (!t) {
    ntEd.contador.textContent = "";
    ntEd.contador.className = "nt-contador nt-ed-contador";
    ntEd.guardar.disabled = true;
  } else if (sobran > 0) {
    ntEd.contador.textContent = "No cabe: te pasas por " + ntFmt(sobran) + " caracteres";
    ntEd.contador.className = "nt-contador nt-ed-contador nt-contador-error";
    ntEd.guardar.disabled = true;
  } else {
    ntEd.contador.textContent = "Con esta nota: " + ntFmt(total) + " / " + ntFmt(lim);
    ntEd.contador.className = "nt-contador nt-ed-contador" + (ntNivel(total, lim) === "ok" ? "" : " nt-contador-aviso");
    ntEd.guardar.disabled = false;
  }
}
// Nota nueva: la ventana de siempre. Nota ya escrita: el visor amplio (nombre + texto) con el engrane para la ventana de siempre
function ntAbrirEditor(n, nota) {
  if (nota) ntAbrirVisorNota(n, nota);
  else ntAbrirEditorForm(n, null);
}
async function ntGuardarCambiosNota(n, nota, cambios) {
  const t = cambios.texto !== undefined ? ntLimpiar(cambios.texto) : nota.texto;
  const nom = cambios.nombre !== undefined ? ntLimpiarNombre(cambios.nombre) : nota.nombre || "";
  const lista = n.notas.map((x) => (x.id === nota.id ? { id: x.id, fecha: x.fecha, nombre: nom, texto: t } : x));
  const sobran = ntLargo(lista) - ntLimiteDe(n);
  if (sobran > 0) throw new Error("No cabe: te pasas por " + ntFmt(sobran) + " caracteres");
  await llamarNotas("notario_nota_guardar", { id: n.id, notaId: nota.id, fecha: nota.fecha, nombre: nom, texto: t });
  nota.texto = t;
  nota.nombre = nom;
  ntDibujarTodo();
}
function ntAbrirVisorNota(n, nota) {
  abrirVisorNota({
    nombre: nota.nombre || "Sin nombre",
    texto: nota.texto || "",
    subtitulo: [nota.fecha, "📒 " + (n.nombre || "Notario")].filter(Boolean).join(" · "),
    placeholder: "Escribe tu nota…",
    permitirVacio: false,
    guardarTexto: (texto) => ntGuardarCambiosNota(n, nota, { texto }),
    renombrar: async (nombre) => { await ntGuardarCambiosNota(n, nota, { nombre }); return nota.nombre || nombre; },
    ajustes: () => ntAbrirEditorForm(n, nota),
  });
}
function ntAbrirEditorForm(n, nota) {
  NT.editor = { n, nota };
  ntEd.titulo.textContent = nota ? "Editar nota" : "Nueva nota";
  ntEd.fecha.textContent = nota ? nota.fecha || "" : "";
  ntEd.fecha.hidden = !nota;
  ntEd.nombre.value = nota ? nota.nombre || "" : "";
  ntEd.texto.value = nota ? nota.texto : "";
  ntEd.borrar.hidden = !nota;
  setEstado(ntEd.estado, "");
  ntNotaModal.hidden = false;
  ntEdRevisar();
  setTimeout(() => ntEd.texto.focus(), 0);
}
function ntCerrarEditor(preguntar) {
  if (ntNotaModal.hidden) return;
  const e = NT.editor;
  const original = e && e.nota ? e.nota.texto : "";
  const escrito = ntEd.texto.value.trim();
  const nombreOriginal = e && e.nota ? e.nota.nombre || "" : "";
  const cambioNombre = ntLimpiarNombre(ntEd.nombre.value) !== nombreOriginal;
  if (preguntar && escrito && (escrito !== String(original).trim() || cambioNombre) && !window.confirm("Tienes cambios sin guardar. ¿Cerrar y descartarlos?")) return;
  ntNotaModal.hidden = true;
  NT.editor = null;
  ntEd.nombre.value = "";
  ntEd.texto.value = "";
}
async function ntEdGuardar() {
  const e = NT.editor;
  if (!e) return;
  const t = ntLimpiar(ntEd.texto.value);
  if (!t) {
    setEstado(ntEd.estado, "Escribe algo primero", "error");
    return;
  }
  const nom = ntLimpiarNombre(ntEd.nombre.value);
  const nota = e.nota || { id: ntNuevoId(), fecha: selloFechaHora(), texto: t };
  const lista = e.nota
    ? e.n.notas.map((x) => (x.id === nota.id ? { id: x.id, fecha: x.fecha, nombre: nom, texto: t } : x))
    : e.n.notas.concat([{ id: nota.id, fecha: nota.fecha, nombre: nom, texto: t }]);
  const sobran = ntLargo(lista) - ntLimiteDe(e.n);
  if (sobran > 0) {
    setEstado(ntEd.estado, "No cabe: te pasas por " + ntFmt(sobran) + " caracteres", "error");
    return;
  }
  ntEd.guardar.disabled = true;
  setEstado(ntEd.estado, "Guardando…");
  try {
    await llamarNotas("notario_nota_guardar", { id: e.n.id, notaId: nota.id, fecha: nota.fecha, nombre: nom, texto: t });
    if (e.nota) { e.nota.texto = t; e.nota.nombre = nom; }
    else e.n.notas.push({ id: nota.id, fecha: nota.fecha, nombre: nom, texto: t });
    ntCerrarEditor(false);
    ntDibujarTodo();
  } catch (err) {
    setEstado(ntEd.estado, "Error: " + err.message, "error");
    ntEd.guardar.disabled = false;
  }
}
async function ntEdBorrar() {
  const e = NT.editor;
  if (!e || !e.nota) return;
  if (!window.confirm("¿Eliminar esta nota del notario?")) return;
  ntEd.borrar.disabled = true;
  setEstado(ntEd.estado, "Eliminando…");
  try {
    await llamarNotas("notario_nota_borrar", { id: e.n.id, notaId: e.nota.id });
    e.n.notas = e.n.notas.filter((x) => x.id !== e.nota.id);
    ntCerrarEditor(false);
    ntDibujarTodo();
  } catch (err) {
    setEstado(ntEd.estado, "Error: " + err.message, "error");
  } finally {
    ntEd.borrar.disabled = false;
  }
}

// ----- Abrir / cerrar la ventana -----
function ntAbrirNuevo(zona) {
  NT.abierto = null;
  NT.zonaNueva = zona;
  ntEl.titulo.textContent = "Nuevo notario";
  ntEl.nombre.value = "";
  ntEl.desc.value = "";
  ntEl.destino.value = "drive";
  ntEl.destino.disabled = false;
  migNt.actualizar(null);
  ntEl.guardarDatos.textContent = "Crear notario";
  ntEl.borrarNotario.hidden = true;
  ntEl.notas.hidden = true;
  setEstado(ntEl.estadoDatos, "");
  ntModal.hidden = false;
  ntEl.nombre.focus();
}
// Zona de ajustes: nombre, descripción, espacio usado y eliminar (se abre con el engrane de la página del notario)
function ntAbrirAjustes(n) {
  NT.abierto = n.id;
  NT.zonaNueva = null;
  ntEl.titulo.textContent = "⚙️ Ajustes del notario";
  ntEl.nombre.value = n.nombre === "Sin nombre" ? "" : n.nombre;
  ntEl.desc.value = n.descripcion || "";
  ntEl.destino.value = n.destino === "sheets" ? "sheets" : "drive";
  ntEl.destino.disabled = true; // el lugar se elige al crear el notario
  migNt.actualizar(n);
  ntEl.guardarDatos.textContent = "Guardar nombre y descripción";
  ntEl.borrarNotario.hidden = false;
  ntEl.notas.hidden = false;
  ntDibujarMedidor(n);
  setEstado(ntEl.estadoDatos, "");
  ntModal.hidden = false;
}
// Entrar a un notario: página oscura con sus notas en cuadros azules
function ntAbrir(n) {
  NT.abierto = n.id;
  NT.zonaNueva = null;
  ntModal.hidden = true;
  ntPag.hidden = false;
  ntPag.scrollTop = 0;
  ntDibujarPagina();
  const v = ntPag.querySelector(".nt-pag-volver");
  if (v) v.focus();
}
function ntCerrarAjustes() {
  ntModal.hidden = true;
  NT.zonaNueva = null;
}
function ntCerrarPagina() {
  ntCerrarEditor(false);
  ntModal.hidden = true;
  ntPag.hidden = true;
  NT.abierto = null;
}
// Cierra todo lo del notario (ajustes, nota y página)
function ntCerrar(forzar) {
  ntNotaModal.hidden = true;
  NT.editor = null;
  ntEd.texto.value = "";
  ntModal.hidden = true;
  ntPag.hidden = true;
  NT.abierto = null;
  NT.zonaNueva = null;
}

// ----- Crear el notario / cambiar nombre y descripción -----
async function ntGuardarDatos() {
  const nombre = ntEl.nombre.value.trim();
  const descripcion = ntEl.desc.value.trim();
  if (!nombre) {
    setEstado(ntEl.estadoDatos, "Ponle un nombre al notario", "error");
    ntEl.nombre.focus();
    return;
  }
  ntEl.guardarDatos.disabled = true;
  setEstado(ntEl.estadoDatos, "Guardando…");
  try {
    const existente = ntPorId(NT.abierto);
    if (existente) {
      await llamarNotas("notario_editar", { id: existente.id, nombre, descripcion });
      existente.nombre = nombre;
      existente.descripcion = descripcion;
      setEstado(ntEl.estadoDatos, "Guardado ✓", "ok");
    } else {
      const destino = "drive"; // todo se guarda en Drive
      const nuevo = { id: ntNuevoId(), zona: NT.zonaNueva, nombre, descripcion, fecha: selloFechaHora(), destino, limite: destino === "sheets" ? NT_LIMITE_SHEETS : NT_LIMITE, notas: [] };
      await llamarNotas("notario_agregar", { id: nuevo.id, zona: nuevo.zona, nombre, descripcion, fecha: nuevo.fecha, destino });
      NT.lista.push(nuevo);
      ntCerrarAjustes();
      ntAbrir(nuevo); // ya creado: se abre su página para agregarle notas
    }
    ntDibujarTodo();
  } catch (e) {
    setEstado(ntEl.estadoDatos, "Error: " + e.message, "error");
  } finally {
    ntEl.guardarDatos.disabled = false;
  }
}

async function ntBorrarNotario() {
  const n = ntPorId(NT.abierto);
  if (!n) return;
  const cuantas = n.notas.length;
  const aviso =
    "¿Eliminar el notario «" + n.nombre + "»" +
    (cuantas ? " junto con sus " + cuantas + (cuantas === 1 ? " nota" : " notas") : "") +
    "? No se puede deshacer.";
  if (!window.confirm(aviso)) return;
  ntEl.borrarNotario.disabled = true;
  setEstado(ntEl.estadoDatos, "Eliminando…");
  try {
    await llamarNotas("notario_borrar", { id: n.id });
    NT.lista = NT.lista.filter((x) => x.id !== n.id);
    ntCerrar(true);
    ntDibujarTodo();
  } catch (e) {
    setEstado(ntEl.estadoDatos, "Error: " + e.message, "error");
  } finally {
    ntEl.borrarNotario.disabled = false;
  }
}

ntq(".nt-cerrar").addEventListener("click", ntCerrarAjustes);
ntModal.addEventListener("click", (e) => {
  if (e.target === ntModal) ntCerrarAjustes();
});
ntNotaModal.addEventListener("click", (e) => {
  if (e.target === ntNotaModal) ntCerrarEditor(true);
});
ntNotaModal.querySelector(".nt-ed-cerrar").addEventListener("click", () => ntCerrarEditor(true));
ntNotaModal.querySelector(".nt-ed-cancelar").addEventListener("click", () => ntCerrarEditor(true));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!ntNotaModal.hidden) ntCerrarEditor(true);
  else if (!ntModal.hidden) ntCerrarAjustes();
  else if (!ntPag.hidden) ntCerrarPagina();
});
ntPag.querySelector(".nt-pag-volver").addEventListener("click", ntCerrarPagina);
ntPag.querySelector(".nt-pag-ajustes").addEventListener("click", () => {
  const n = ntPorId(NT.abierto);
  if (n) ntAbrirAjustes(n);
});
ntEd.guardar.addEventListener("click", ntEdGuardar);
ntEd.borrar.addEventListener("click", ntEdBorrar);
ntEd.texto.addEventListener("input", ntEdRevisar);
ntEl.guardarDatos.addEventListener("click", ntGuardarDatos);
ntEl.borrarNotario.addEventListener("click", ntBorrarNotario);
ntEl.nombre.addEventListener("keydown", (e) => {
  if (e.key === "Enter") ntGuardarDatos();
});

// ----- Crear un notario desde el formulario de «Nueva nota» (opción Nota / Notario) -----
// Devuelve el notario creado (o null si falló o faltó el nombre). Lo escrito en el área de texto es su descripción.
async function ntCrearDesdeFormulario(zona, nombreCrudo, descripcionCruda, destinoCrudo, boton, estadoEl) {
  const nombre = String(nombreCrudo || "").trim();
  const descripcion = String(descripcionCruda || "").trim();
  if (!nombre) {
    setEstado(estadoEl, "Ponle un nombre al notario", "error");
    return null;
  }
  if (descripcion.length > 5000) {
    setEstado(estadoEl, "La descripción del notario admite hasta 5,000 caracteres (llevas " + ntFmt(descripcion.length) + ")", "error");
    return null;
  }
  const destino = "drive"; // todo se guarda en Drive
  const nuevo = { id: ntNuevoId(), zona, nombre, descripcion, fecha: selloFechaHora(), destino, limite: destino === "sheets" ? NT_LIMITE_SHEETS : NT_LIMITE, notas: [] };
  boton.disabled = true;
  setEstado(estadoEl, "Creando notario…");
  try {
    await llamarNotas("notario_agregar", { id: nuevo.id, zona, nombre, descripcion, fecha: nuevo.fecha, destino });
    NT.lista.push(nuevo);
    ntDibujarTodo();
    setEstado(estadoEl, "");
    return nuevo;
  } catch (e) {
    setEstado(estadoEl, "Error: " + e.message, "error");
    return null;
  } finally {
    boton.disabled = false;
  }
}

// Ajusta un formulario de nota según el tipo elegido (nota o notario): oculta lo que un notario no usa
function ntAplicarTipoForm(form, tipoSel, destinoSel, nombreInp, textoTa, guardarBtn, textoGuardarNota) {
  const esNotario = tipoSel.value === "notario";
  form.querySelectorAll(".notas-superior, .notas-campos-par").forEach((el) => (el.hidden = esNotario));
  nombreInp.placeholder = esNotario ? "Nombre del notario" : "Nombre de la nota";
  textoTa.placeholder = esNotario ? "Descripción del notario (¿para qué es?)…" : "Escribe una nota nueva…";
  guardarBtn.textContent = esNotario ? "Crear notario" : textoGuardarNota;
  const op = destinoSel.options;
  if (op.length >= 2) {
    op[0].textContent = esNotario ? "Google Sheets (hoja Notarios · hasta 50,000 caracteres)" : "Google Sheets (en la hoja Notas)";
    op[1].textContent = esNotario ? "Google Drive (archivo .txt en notaslargas · hasta 1,000,000)" : "Google Drive (archivo .txt en notaslargas)";
  }
}

// ----- Botón «Notario» y cuadritos de cada zona -----
function montarNotario(zona, destino, antes) {
  const caja = document.createElement("div");
  caja.className = "nt-zona";
  caja.innerHTML = `
    <div class="nt-barra">
      <button type="button" class="notas-btn nt-nuevo">📒 + Notario</button>
      <span class="notas-estado nt-estado"></span>
    </div>
    <div class="nt-grid"></div>`;
  destino.insertBefore(caja, antes || null);
  const m = { zona, caja, grid: caja.querySelector(".nt-grid"), estado: caja.querySelector(".nt-estado") };
  caja.querySelector(".nt-nuevo").addEventListener("click", () => ntAbrirNuevo(zona));
  NT.montajes.push(m);
  return m;
}

function ntCrearCuadro(n) {
  const largo = ntLargo(n.notas);
  const lim = ntLimiteDe(n);
  const b = document.createElement("button");
  b.type = "button";
  b.className = "nt-cuadro nt-" + ntNivel(largo, lim);
  b.setAttribute("aria-label", "Abrir el notario " + n.nombre);
  const nombre = document.createElement("span");
  nombre.className = "nt-cuadro-nombre";
  nombre.textContent = "📒 " + n.nombre;
  const desc = document.createElement("span");
  desc.className = "nt-cuadro-desc";
  desc.textContent = n.descripcion ? resumenCorto(n.descripcion, 70) : "Sin descripción";
  const meta = document.createElement("span");
  meta.className = "nt-cuadro-meta";
  const k = n.notas.length;
  meta.textContent =
    k + (k === 1 ? " nota" : " notas") + " · " + ntFmt(largo) + " / " + ntFmt(lim) +
    (n.destino === "sheets" ? " · Sheets" : " · Drive") +
    (ntNivel(largo, lim) !== "ok" ? " ⚠️" : "");
  const barra = document.createElement("span");
  barra.className = "nt-cuadro-barra";
  const relleno = document.createElement("i");
  relleno.style.width = Math.min(100, (largo / lim) * 100).toFixed(1) + "%";
  barra.appendChild(relleno);
  b.append(nombre, desc, meta, barra);
  b.addEventListener("click", () => ntAbrir(n));
  return b;
}

function ntDibujarTodo() {
  NT.montajes.forEach((m) => {
    m.grid.innerHTML = "";
    NT.lista.filter((n) => n.zona === m.zona).forEach((n) => m.grid.appendChild(ntCrearCuadro(n)));
  });
  ntDibujarPagina();
  if (!ntModal.hidden) { const abierto = ntPorId(NT.abierto); if (abierto && !ntEl.notas.hidden) ntDibujarMedidor(abierto); }
  if (typeof npRedibujarHook === "function") npRedibujarHook(); // y los recuadros de «Notas del proyecto»
  if (typeof diRedibujarNotarios === "function") diRedibujarNotarios(); // y los notarios de cada día del Diario
}

async function ntCargar() {
  if (NT.cargando) return;
  NT.cargando = true;
  NT.montajes.forEach((m) => setEstado(m.estado, "Cargando notarios…"));
  try {
    const j = await llamarNotas("notario_listar");
    NT.lista = (Array.isArray(j.notarios) ? j.notarios : []).map((n) =>
      Object.assign({}, n, { notas: Array.isArray(n.notas) ? n.notas : [] })
    );
    NT.cargados = true;
    NT.montajes.forEach((m) => setEstado(m.estado, ""));
    ntDibujarTodo();
  } catch (e) {
    NT.montajes.forEach((m) => setEstado(m.estado, "Error: " + e.message, "error"));
  } finally {
    NT.cargando = false;
  }
}

// Se llama cuando cambia la sesión o se cambia de página: lee los notarios la primera vez que se ve una zona
function actualizarNotarios() {
  if (typeof NT === "undefined" || !NT || !NT.montajes) return;
  if (!sesionVigente()) {
    NT.cargados = false;
    NT.lista = [];
    ntCerrar(true);
    ntDibujarTodo();
    return;
  }
  if (!NT.cargados && !NT.cargando && NT.montajes.some((m) => m.caja.offsetParent !== null)) ntCargar();
  else ntDibujarTodo();
}

// El botón ↻ de cada zona también vuelve a leer los notarios
function ntRecargarSiHaySesion() {
  if (sesionVigente()) {
    NT.cargados = false;
    ntCargar();
  }
}

// Dónde aparece el botón «+ Notario» en cada zona
(function montarNotariosEnZonas() {
  const zonaEt = (clave) => zonas.find((z) => z.cfg.seccion === clave);
  montarNotario("notas", document.getElementById("notas-contenido"), document.getElementById("notas-lista"));
  ["actividades", "pedidos-yeso"].forEach((clave) => {
    const z = zonaEt(clave);
    montarNotario(clave, z.contenido, z.lista);
  });
  // Trabajo, Yeso y Programación: el botón «+ Notario» y sus notarios quedan debajo de las notas (como en Bazar)
  ["trabajo", "trabajo-yeso", "trabajo-programacion"].forEach((clave) => {
    const z = zonaEt(clave);
    montarNotario(clave, z.contenido, null);
  });
  // Notas (arriba): una barra con los notarios, hasta arriba de la zona (los de «Mis notas» y los que se hicieron en «Favoritas»)
  (function () {
    const zf = zonaEt("notas-fav");
    if (!zf) return;
    const barra = document.createElement("div");
    barra.className = "notas-notarios-barra";
    zf.contenido.insertBefore(barra, zf.contenido.firstChild);
    montarNotario("notas-imp", barra, null);
    montarNotario("notas-fav", barra, null);
  })();
  [
    ["ejercicio", "ej-contenido"],
    ["deudas", "de-contenido"],
    ["informacion", "ip-contenido"],
    ["comandos", "cm-contenido"],
    ["bazar", "bz-contenido"],
  ].forEach(([clave, id]) => montarNotario(clave, document.getElementById(id), null));
  ["notas-actualizar", "ej-actualizar", "di-actualizar", "de-actualizar", "ip-actualizar", "cm-actualizar", "bz-actualizar"].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener("click", ntRecargarSiHaySesion);
  });
  document.querySelectorAll(".zona-actualizar").forEach((b) => b.addEventListener("click", ntRecargarSiHaySesion));
})();

dibujarCuenta();
programarCaducidad();
iniciarGoogle();
renovarSesionDispositivo(); // al abrir la página se renueva el pase de este dispositivo

