// ----- Mini notas cuadradas -----
function dibujarChipsEm() {
  emChips.innerHTML = "";
  const zonaInfo = emZonaInfo(emZonaActiva);
  emZonasBtns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.zona === emZonaActiva)));
  // El divisor Personales/Ajenos solo existe dentro de «Proyectos»
  const enProyectos = emZonaActiva === ZONAS_EM[0].nombre;
  emGruposCaja.hidden = !enProyectos;
  emGruposBtns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.grupo === emGrupoActivo)));
  // El tercer divisor (Míos/Familiares o Amigos/Clientes) también solo existe dentro de «Proyectos»
  emSubgruposCaja.hidden = !enProyectos;
  if (enProyectos) emDibujarSubgrupos();
  const visibles = emListaVisible();
  visibles.forEach((d, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    const conImg = imagenValida(d.imagen);
    b.className = "ej-chip ej-chip-resumen" + (conImg ? " emp-chip-con-img" : "");
    b.title = d.nombre + (d.fecha ? " (" + ipFechaCorta(d.fecha) + ")" : "");
    b.setAttribute("aria-label", emMoviendo ? "Mover " + d.nombre + " (posición " + (idx + 1) + ")" : "Abrir " + d.nombre);
    if (conImg) {
      const img = document.createElement("img");
      img.className = "emp-chip-img";
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.src = d.imagen;
      img.addEventListener("error", () => img.remove());
      b.appendChild(img);
    }
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = (conImg ? "" : zonaInfo.icono + " ") + d.nombre;
    const f = document.createElement("span");
    f.className = "ej-chip-fecha";
    f.textContent = ipFechaCorta(d.fecha);
    const t = document.createElement("span");
    t.className = "ej-chip-desc";
    t.textContent = resumenCorto(d.descripcion, 70);
    if (conImg) b.append(n, f); // con imagen: la foto ocupa el cuadro y no se muestra la vista previa del texto
    else b.append(n, f, t);
    if (emMoviendo) { // modo mover: número de posición en la esquina superior izquierda; tocar el recuadro pide la posición nueva
      const num = document.createElement("span");
      num.className = "em-chip-num";
      num.textContent = String(idx + 1);
      b.appendChild(num);
      b.addEventListener("click", () => emPreguntarPosicion(d, visibles.length));
    } else {
      b.addEventListener("click", () => abrirDetalleEm(d));
    }
    emChips.appendChild(b);
  });
  if (emMoviendo) return; // al mover no se muestra «Añadir»
  const nuevo = document.createElement("button");
  nuevo.type = "button";
  nuevo.className = "ej-chip ej-chip-nuevo";
  nuevo.setAttribute("aria-label", "Añadir " + zonaInfo.uno);
  nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
  nuevo.addEventListener("click", () => abrirFormEm(null));
  emChips.appendChild(nuevo);
}

// ----- Ventana para añadir / editar -----
function abrirFormEm(d) {
  emEditando = d;
  emImagenUrl = d ? d.imagen || "" : "";
  emImagenNueva = null;
  emEl("em-url-img").value = ""; // el link pegado en una nota nunca pasa a la siguiente
  emZonaSelect.value = d ? emZonaDe(d) : emZonaActiva; // una nueva nace en la zona que se está viendo
  emGrupoSelect.value = d ? emGrupoDe(d) : emGrupoActivo; // y en el grupo (Personales/Ajenos) que se está viendo
  emLlenarSubgrupos(emGrupoSelect.value, d ? emSubgrupoDe(d) : emSubgruposActivos[emGrupoSelect.value]); // y en su subtipo
  emActualizarTituloForm();
  emNombre.value = d ? d.nombre : "";
  emFecha.value = d && d.fecha ? d.fecha : ipHoy(); // si es nueva, empieza con la fecha de hoy
  emLink.value = d ? d.link || "" : "";
  emDescripcion.value = d ? d.descripcion || "" : "";
  emLinks.value = d ? enlacesDeTexto(d.links).join("\n") : "";
  emBorrar.hidden = !d;
  setEstado(emFormEstado, "");
  emDibujarVistaImagen();
  emDibujarEnlaces(emLinkVista, enlacesDeTexto(emLink.value).slice(0, 1));
  emDibujarEnlaces(emLinksVista, enlacesDeTexto(emLinks.value));
  emForm.hidden = false;
  emForm.scrollTop = 0;
  emNombre.focus();
}
// Rellena las opciones del «Subtipo» según el grupo elegido en el formulario
function emLlenarSubgrupos(grupo, valor) {
  const g = GRUPOS_EM.indexOf(grupo) !== -1 ? grupo : GRUPOS_EM[0];
  emSubgrupoSelect.innerHTML = "";
  emSubgruposDe(g).forEach((n) => emSubgrupoSelect.add(new Option(n, n)));
  emSubgrupoSelect.value = emSubgrupoValido(g, valor);
}
emGrupoSelect.addEventListener("change", () => emLlenarSubgrupos(emGrupoSelect.value, ""));
function emActualizarTituloForm() {
  emGrupoCampo.hidden = emZonaSelect.value !== ZONAS_EM[0].nombre; // «Tipo de proyecto» solo para Proyectos
  emSubgrupoCampo.hidden = emGrupoCampo.hidden; // y su «Subtipo» también
  const z = emZonaInfo(emZonaSelect.value);
  emFormTitulo.textContent = emEditando ? z.editar : z.nuevo;
}
emZonaSelect.addEventListener("change", emActualizarTituloForm);
function cerrarFormEm() {
  emForm.hidden = true;
  emEditando = null;
  emImagenNueva = null;
  emImagenUrl = "";
  emArchivo.value = "";
  emEl("em-url-img").value = "";
}

async function guardarEm() {
  const nombre = emNombre.value.trim();
  if (!nombre) {
    setEstado(emFormEstado, "Escribe el nombre", "error");
    return;
  }
  // Si pegó un link y no presionó «Usar link», se aplica ahora a ESTA nota
  if (emEl("em-url-img").value.trim() && !emUsarLinkImagen()) return;
  emGuardar.disabled = true;
  try {
    // 1) Si se eligió una imagen nueva, se sube a imgbb a través del Apps Script
    if (emImagenNueva) {
      setEstado(emFormEstado, "Subiendo imagen…");
      const j = await llamarNotas("proyecto_imagen", { imagen: emImagenNueva.base64 });
      emImagenUrl = j.url;
      emImagenNueva = null; // si el guardado falla, no se vuelve a subir
    }
    // 2) Se guarda en la hoja «Empresas Proyectos» (columnas A a G, y la I «Zona»)
    setEstado(emFormEstado, "Guardando…");
    const editando = emEditando;
    const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
    const d = {
      id,
      nombre,
      fecha: emFecha.value || ipHoy(),
      link: emLink.value.trim(),
      imagen: emImagenUrl,
      descripcion: emDescripcion.value.trim(),
      links: enlacesDeTexto(emLinks.value).join("\n"),
      zona: emZonaInfo(emZonaSelect.value).nombre,
      grupo: GRUPOS_EM.indexOf(emGrupoSelect.value) !== -1 ? emGrupoSelect.value : GRUPOS_EM[0],
      subgrupo: emSubgrupoValido(GRUPOS_EM.indexOf(emGrupoSelect.value) !== -1 ? emGrupoSelect.value : GRUPOS_EM[0], emSubgrupoSelect.value),
      notas: editando && Array.isArray(editando.notas) ? editando.notas : [], // las notas se guardan aparte (columna H)
      notasLargo: editando ? editando.notasLargo || 0 : 0,
    };
    await llamarNotas(editando ? "empresa_editar" : "empresa_agregar", d);
    emGuardarZonaLocal(d.id, d.zona, d.grupo);
    emGuardarSubgrupoLocal(d.id, d.subgrupo);
    // Se reemplaza solo ESA nota (por posición, no por Id) y luego se vuelve a leer la hoja para mostrar lo que quedó guardado
    const pos = editando ? empresas.indexOf(editando) : -1;
    if (pos !== -1) empresas[pos] = d;
    else empresas.push(d);
    cerrarFormEm();
    emElegirZona(d.zona, d.grupo, d.subgrupo); // se muestra la zona donde quedó (si la cambiaste en el formulario, te lleva a ella)
    if (editando && emDetActual) {
      emDetActual = d;
      dibujarDetalleEm();
    }
    setEstado(emEstado, "Guardado ✓", "ok");
    cargarEmpresas().then(() => {
      if (emBackendSinZona) setEstado(emEstado, emAvisoZona(), "error");
      else setEstado(emEstado, "Guardado ✓", "ok");
    });
  } catch (err) {
    setEstado(emFormEstado, "Error: " + err.message, "error");
  } finally {
    emGuardar.disabled = false;
  }
}

async function borrarEm() {
  const d = emEditando;
  if (!d || !window.confirm("¿Eliminar «" + d.nombre + "»? (la imagen seguirá en imgbb)")) return;
  emBorrar.disabled = true;
  setEstado(emFormEstado, "Eliminando…");
  try {
    await llamarNotas("empresa_borrar", { id: d.id });
    empresas = empresas.filter((x) => x !== d);
    cerrarFormEm();
    cerrarDetalleEm();
    dibujarChipsEm();
    setEstado(emEstado, "Eliminado", "ok");
    cargarEmpresas().then(() => setEstado(emEstado, "Eliminado", "ok"));
  } catch (err) {
    setEstado(emFormEstado, "Error: " + err.message, "error");
  } finally {
    emBorrar.disabled = false;
  }
}

// ----- Carga y sesión -----
async function cargarEmpresas() {
  setEstado(emEstado, "Cargando…");
  try {
    const j = await llamarNotas("empresa_listar");
    empresas = Array.isArray(j.empresas) ? j.empresas : [];
    // La versión nueva del Apps Script devuelve «zona» en todos; si no la devuelve, se usa la copia de este dispositivo
    emVersionScript = typeof j.version === "string" ? j.version : "";
    emAplicarOrden(); // posición elegida con «Mover Proyectos»
    const ordenPend = emOrdenLocal();
    if (ordenPend && ordenPend.p) emSubirOrden().catch(() => {}); // un orden que no se pudo subir se reintenta
    // Una hoja con el Apps Script nuevo devuelve «zona» y «grupo» en todos. Además se comprueba cada cambio hecho aquí:
    // si la hoja devuelve otra zona que la que se guardó, se avisa y se respeta lo elegido en este dispositivo.
    emBackendSinZona = empresas.length > 0 && !empresas.some((e) => typeof e.zona === "string" && typeof e.grupo === "string");
    const loc = emZonasLocales();
    let locCambio = false;
    (emVersionScript ? [] : empresas).forEach((e) => { // con el script nuevo (que informa su versión) manda la hoja
      const x = loc[e.id];
      if (!x) return;
      if (typeof x === "string") { // formato anterior de la copia local
        if (emBackendSinZona) e.zona = x;
        return;
      }
      const confirmada = e.zona === x.z && e.grupo === x.g;
      if (confirmada) {
        if (x.p) { delete x.p; locCambio = true; } // la hoja ya lo guardó
        return;
      }
      if (emBackendSinZona || x.p) { // la hoja no lo guardó: se mantiene lo que elegiste y se avisa
        e.zona = x.z;
        e.grupo = x.g;
        emBackendSinZona = true;
      }
    });
    if (emVersionScript) { // la hoja ya guarda la zona: se descarta la copia de este dispositivo y no hay aviso
      emBackendSinZona = false;
      if (Object.keys(loc).length) emEscribirZonasLocales({});
    } else if (locCambio) emEscribirZonasLocales(loc);
    // Un Apps Script sin la columna K no manda «subgrupo»: se usa el recordado en este dispositivo
    // (después de recuperar el grupo, porque cada grupo tiene sus propios subtipos)
    const subLoc = emSubgruposLocales();
    empresas.forEach((e) => {
      if (typeof e.subgrupo !== "string") e.subgrupo = emSubgrupoValido(emGrupoDe(e), subLoc[e.id]);
    });
    emCargadas = true;
    setEstado(emEstado, emBackendSinZona ? emAvisoZona() : "", emBackendSinZona ? "error" : "");
    dibujarChipsEm();
    dibujarZonasEtiqueta(); // Actividades y Trabajo muestran las notas de proyectos con su etiqueta
    if (emDetActual) {
      const nueva = empresas.find((x) => x.id === emDetActual.id);
      if (nueva) {
        emDetActual = nueva;
        dibujarDetalleEm();
      } else {
        cerrarDetalleEm();
      }
    }
  } catch (err) {
    setEstado(emEstado, "Error: " + err.message, "error");
  }
}

function actualizarPanelEmpresas() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    emCargadas = false;
    empresas = [];
  }
  if (panelEm.hidden) return;
  const dentro = sesionVigente();
  emSinSesion.hidden = dentro;
  emContenido.hidden = !dentro;
  if (dentro) {
    if (!emCargadas) cargarEmpresas();
    else dibujarChipsEm();
  } else {
    cerrarFormEm();
    cerrarDetalleEm();
    dibujarChipsEm();
  }
}

// Se llama al entrar a la página de Empresas/Proyectos (desde mostrarSeccion)
function entrarEmpresas() {
  cerrarFormEm();
  cerrarDetalleEm();
  panelEm.hidden = false;
  if (emMoviendo) emPonerMover(false);
  dibujarChipsEm();
  actualizarPanelEmpresas();
}
// Empresas/Proyectos es una página: aquí solo se cierra la ventana
// ----- Zona «Moldes» (botón pequeño arriba de las pestañas de Empresas/Proyectos) -----
const emMoldes = document.getElementById("em-moldes");
function abrirMoldesEm() { if (emMoldes) emMoldes.hidden = false; }
function cerrarMoldesEm() {
  try {
    cerrarFormMl();
    cerrarListaMl();
    if (emMoldes) emMoldes.hidden = true;
  } catch (e) {
    /* la página aún se está armando */
  }
}
(function montarMoldesEm() {
  const abrir = document.getElementById("em-moldes-abrir");
  const volver = document.getElementById("em-moldes-volver");
  if (abrir) abrir.addEventListener("click", abrirMoldesEm);
  if (volver) volver.addEventListener("click", cerrarMoldesEm);
})();

// ----- Imágenes de cada botón de Moldes (hoja «Moldes»; las imágenes viven en imgbb) -----
// Cada imagen guarda: link, descripción, las zonas donde se muestra (una o varias) y el botón donde se añadió.
// «Todos Los Moldes» muestra las imágenes de todos los botones; los demás botones muestran solo las suyas.
const ZONAS_MOLDES = ["Figuras", "Religioso", "Bases", "Macetas", "Halloween", "Navidad"];
const LISTAS_MOLDES = {
  "todos": "Todos Los Moldes",
  "tiene-polo": "Quien Tiene Los Moldes · Moldes Polo",
  "tiene-madre": "Quien Tiene Los Moldes · Moldes Madre",
  "tiene-fer": "Quien Tiene Los Moldes · Moldes Fer",
  "dueno-polo": "Dueños de Moldes · Moldes Polo",
  "dueno-madre": "Dueños de Moldes · Moldes Madre",
  "dueno-fer": "Dueños de Moldes · Moldes Fer",
};
const mlEl = (id) => document.getElementById(id);
const mlSub = mlEl("em-moldes-lista");
const mlTitulo = mlEl("ml-titulo");
const mlSecciones = mlEl("ml-secciones");
const mlEstado = mlEl("ml-estado");
const mlForm = mlEl("ml-form");
const mlFormTitulo = mlEl("ml-form-titulo");
const mlVista = mlEl("ml-vista");
const mlArchivo = mlEl("ml-archivo");
const mlElegirImg = mlEl("ml-elegir-img");
const mlQuitarImg = mlEl("ml-quitar-img");
const mlUrlImg = mlEl("ml-url-img");
const mlZonasCaja = mlEl("ml-zonas");
const mlDescripcion = mlEl("ml-descripcion");
const mlGuardar = mlEl("ml-guardar");
const mlBorrar = mlEl("ml-borrar");
const mlFormEstado = mlEl("ml-form-estado");

let moldes = []; // [{ id, imagen, descripcion, zonas: [..], lista }]
let moldesCargados = false;
let mlLista = ""; // botón abierto (clave de LISTAS_MOLDES)
let mlEditando = null; // imagen abierta en la ventana (null = nueva)
let mlImagenUrl = "";
let mlImagenNueva = null; // { base64, vista } si se eligió un archivo que aún no se sube

ZONAS_MOLDES.forEach((z) => {
  const l = document.createElement("label");
  l.className = "em-ml-zona";
  const i = document.createElement("input");
  i.type = "checkbox";
  i.value = z;
  l.append(i, document.createTextNode(z));
  mlZonasCaja.appendChild(l);
});
const mlZonasMarcadas = () => Array.from(mlZonasCaja.querySelectorAll("input:checked")).map((i) => i.value);

function mlVisibles() {
  const lista = moldes.slice().reverse(); // las más recientes primero
  return mlLista === "todos" ? lista : lista.filter((m) => m.lista === mlLista);
}

function dibujarMoldesLista() {
  mlSecciones.innerHTML = "";
  if (!mlLista) return;
  const visibles = mlVisibles();
  const secciones = ZONAS_MOLDES.map((z) => ({ nombre: z, items: visibles.filter((m) => m.zonas.includes(z)) }));
  const sueltas = visibles.filter((m) => !m.zonas.some((z) => ZONAS_MOLDES.includes(z)));
  if (sueltas.length) secciones.push({ nombre: "Sin zona", items: sueltas });
  secciones.forEach((s) => {
    const div = document.createElement("div");
    div.className = "bazar-division";
    div.setAttribute("role", "separator");
    div.setAttribute("aria-label", s.nombre);
    div.innerHTML = '<span class="bazar-division-linea" aria-hidden="true"></span><h3 class="bazar-division-titulo"></h3><span class="bazar-division-linea" aria-hidden="true"></span>';
    div.querySelector("h3").textContent = s.nombre + " (" + s.items.length + ")";
    mlSecciones.appendChild(div);
    if (!s.items.length) {
      const p = document.createElement("p");
      p.className = "em-ml-vacio";
      p.textContent = "Aún no hay imágenes en esta zona";
      mlSecciones.appendChild(p);
      return;
    }
    const grid = document.createElement("div");
    grid.className = "em-ml-grid";
    s.items.forEach((m) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "em-ml-tile";
      b.title = (m.descripcion || "Molde") + " — " + (LISTAS_MOLDES[m.lista] || "") + " — zonas: " + m.zonas.join(", ");
      b.setAttribute("aria-label", "Ver o editar este molde (" + m.zonas.join(", ") + ")");
      if (imagenValida(m.imagen)) {
        const img = document.createElement("img");
        img.alt = m.descripcion || "Molde";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.src = m.imagen;
        b.appendChild(img);
      }
      b.addEventListener("click", () => abrirFormMl(m));
      grid.appendChild(b);
    });
    mlSecciones.appendChild(grid);
  });
}

async function cargarMoldes() {
  setEstado(mlEstado, "Cargando…");
  try {
    const j = await llamarNotas("moldes_listar");
    moldes = (Array.isArray(j.moldes) ? j.moldes : []).map((m) => Object.assign({}, m, { zonas: Array.isArray(m.zonas) ? m.zonas : [] }));
    moldesCargados = true;
    setEstado(mlEstado, "");
    dibujarMoldesLista();
  } catch (e) {
    setEstado(mlEstado, "Error: " + e.message + " · usa ↻ para reintentar", "error");
  }
}

function abrirListaMl(lista) {
  if (!sesionVigente()) return;
  mlLista = lista;
  mlTitulo.textContent = "🧩 " + (LISTAS_MOLDES[lista] || "Moldes");
  mlSub.hidden = false;
  dibujarMoldesLista();
  if (!moldesCargados) cargarMoldes();
}
function cerrarListaMl() {
  cerrarFormMl();
  if (mlSub) mlSub.hidden = true;
  mlLista = "";
}

function mlDibujarVista() {
  mlVista.innerHTML = "";
  const src = mlImagenNueva ? mlImagenNueva.vista : mlImagenUrl;
  if (src && (mlImagenNueva || imagenValida(src))) {
    const img = document.createElement("img");
    img.alt = "Imagen del molde";
    img.referrerPolicy = "no-referrer";
    img.src = src;
    mlVista.appendChild(img);
  } else {
    mlVista.textContent = "Sin imagen";
  }
  mlQuitarImg.hidden = !(mlImagenNueva || mlImagenUrl);
  mlElegirImg.textContent = mlImagenNueva || mlImagenUrl ? "Cambiar imagen" : "Elegir imagen";
}

function abrirFormMl(m) {
  mlEditando = m;
  mlImagenUrl = m ? m.imagen || "" : "";
  mlImagenNueva = null;
  mlFormTitulo.textContent = m ? "Editar imagen de molde" : "Nueva imagen de molde";
  mlZonasCaja.querySelectorAll("input").forEach((i) => { i.checked = !!m && m.zonas.includes(i.value); });
  mlDescripcion.value = m ? m.descripcion || "" : "";
  mlUrlImg.value = "";
  mlGuardar.textContent = m ? "Guardar cambios" : "Guardar imagen";
  mlBorrar.hidden = !m;
  setEstado(mlFormEstado, "");
  mlDibujarVista();
  mlForm.hidden = false;
  mlForm.scrollTop = 0;
}
function cerrarFormMl() {
  if (!mlForm) return;
  mlForm.hidden = true;
  mlEditando = null;
  mlImagenNueva = null;
  mlImagenUrl = "";
  mlArchivo.value = "";
}

mlElegirImg.addEventListener("click", () => mlArchivo.click());
mlArchivo.addEventListener("change", async () => {
  const archivo = mlArchivo.files && mlArchivo.files[0];
  if (!archivo) return;
  setEstado(mlFormEstado, "Preparando imagen…");
  try {
    mlImagenNueva = await leerImagenReducida(archivo);
    mlDibujarVista();
    setEstado(mlFormEstado, "");
  } catch (e) {
    setEstado(mlFormEstado, "Error: " + e.message, "error");
  }
  mlArchivo.value = "";
});
// Poner la imagen pegando su link (el «Enlace directo» de imgbb): no se sube nada, solo se usa la dirección
function mlUsarLink() {
  const u = mlUrlImg.value.trim();
  if (!u) { setEstado(mlFormEstado, "Pega primero el link de la imagen", "error"); return false; }
  if (!imagenValida(u) || u.length > 2000) { setEstado(mlFormEstado, "El link debe empezar con http:// o https://", "error"); return false; }
  if (/^https?:\/\/(www\.)?ibb\.co\//i.test(u)) {
    setEstado(mlFormEstado, "Ese es el link de la página de imgbb. Copia el «Enlace directo» (empieza con https://i.ibb.co/…)", "error");
    return false;
  }
  mlImagenUrl = u;
  mlImagenNueva = null;
  mlArchivo.value = "";
  mlUrlImg.value = "";
  mlDibujarVista();
  setEstado(mlFormEstado, "");
  return true;
}
mlEl("ml-usar-url").addEventListener("click", mlUsarLink);
mlUrlImg.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); mlUsarLink(); } });
mlQuitarImg.addEventListener("click", () => {
  mlImagenNueva = null;
  mlImagenUrl = "";
  mlArchivo.value = "";
  mlDibujarVista();
});

async function guardarMl() {
  if (mlUrlImg.value.trim() && !mlImagenNueva && !mlUsarLink()) return; // link pegado sin tocar «Usar link»
  if (!mlImagenNueva && !mlImagenUrl) { setEstado(mlFormEstado, "Elige una imagen o pega su link", "error"); return; }
  const zonas = mlZonasMarcadas();
  if (!zonas.length) { setEstado(mlFormEstado, "Elige al menos una zona", "error"); return; }
  mlGuardar.disabled = true;
  try {
    if (mlImagenNueva) {
      setEstado(mlFormEstado, "Subiendo imagen…");
      const j = await llamarNotas("proyecto_imagen", { imagen: mlImagenNueva.base64 });
      mlImagenUrl = j.url;
      mlImagenNueva = null; // si el guardado falla, no se vuelve a subir
    }
    setEstado(mlFormEstado, "Guardando…");
    const datos = { imagen: mlImagenUrl, descripcion: mlDescripcion.value.trim(), zonas, lista: mlEditando ? mlEditando.lista : mlLista };
    if (mlEditando) {
      await llamarNotas("moldes_editar", Object.assign({ id: mlEditando.id }, datos));
      Object.assign(mlEditando, datos);
    } else {
      const nueva = Object.assign({ id: String(Date.now()) }, datos);
      await llamarNotas("moldes_agregar", nueva);
      moldes.push(nueva);
    }
    cerrarFormMl();
    dibujarMoldesLista();
    setEstado(mlEstado, "Guardado ✓", "ok");
  } catch (e) {
    setEstado(mlFormEstado, "Error: " + e.message, "error");
  } finally {
    mlGuardar.disabled = false;
  }
}
async function borrarMl() {
  const m = mlEditando;
  if (!m || !window.confirm("¿Eliminar esta imagen de moldes? (seguirá en imgbb)")) return;
  mlBorrar.disabled = true;
  setEstado(mlFormEstado, "Eliminando…");
  try {
    await llamarNotas("moldes_borrar", { id: m.id });
    moldes = moldes.filter((x) => x.id !== m.id);
    cerrarFormMl();
    dibujarMoldesLista();
    setEstado(mlEstado, "Eliminada", "ok");
  } catch (e) {
    setEstado(mlFormEstado, "Error: " + e.message, "error");
  } finally {
    mlBorrar.disabled = false;
  }
}
mlGuardar.addEventListener("click", guardarMl);
mlBorrar.addEventListener("click", borrarMl);
mlEl("ml-cancelar").addEventListener("click", cerrarFormMl);
mlEl("ml-nueva").addEventListener("click", () => abrirFormMl(null));
mlEl("ml-volver").addEventListener("click", cerrarListaMl);
mlEl("ml-actualizar").addEventListener("click", () => { if (sesionVigente()) cargarMoldes(); });
document.querySelectorAll(".em-moldes-btn[data-lista]").forEach((b) => b.addEventListener("click", () => abrirListaMl(b.dataset.lista)));

// ----- Zona «Productos Confirmados» (botón pequeño arriba de las pestañas de Empresas/Proyectos) -----
const emProd = document.getElementById("em-prod");
function abrirProdEm() { if (emProd) emProd.hidden = false; }
function cerrarProdEm() {
  try {
    cerrarFormPc();
    cerrarListaPc();
    if (emProd) emProd.hidden = true;
  } catch (e) {
    /* la página aún se está armando */
  }
}
(function montarProdEm() {
  const abrir = document.getElementById("em-prod-abrir");
  const volver = document.getElementById("em-prod-volver");
  if (abrir) abrir.addEventListener("click", abrirProdEm);
  if (volver) volver.addEventListener("click", cerrarProdEm);
})();

// ----- Imágenes de cada botón de Productos Confirmados (hoja «Productos Confirmados»; las imágenes viven en imgbb) -----
// Cada imagen guarda: link, descripción, las zonas donde se muestra (una o varias) y el botón donde se añadió.
// «Todos Los Productos» muestra las imágenes de todos los botones; los demás botones muestran solo las suyas.
const ZONAS_PROD = ["Figuras", "Religioso", "Bases", "Macetas", "Halloween", "Navidad"];
// Precios que ya existen para elegir. Solo aparecen como subcategoría en las zonas donde hay imágenes con ese precio.
const PRECIOS_PROD = [1, 2, 3, 5, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 50, 60, 70, 80, 90, 100];
const LISTAS_PROD = {
  "todos": "Todos Los Productos",
  "tiene-polo": "Quien Tiene Los Productos · Productos de Polo",
  "tiene-madre": "Quien Tiene Los Productos · Productos de Madre",
  "tiene-fer": "Quien Tiene Los Productos · Productos de Fer",
  "dueno-polo": "Dueños de Productos · Productos de Polo",
  "dueno-madre": "Dueños de Productos · Productos de Madre",
  "dueno-fer": "Dueños de Productos · Productos de Fer",
};
const pcEl = (id) => document.getElementById(id);
const pcSub = pcEl("em-prod-lista");
const pcTitulo = pcEl("pc-titulo");
const pcSecciones = pcEl("pc-secciones");
const pcEstado = pcEl("pc-estado");
const pcForm = pcEl("pc-form");
const pcFormTitulo = pcEl("pc-form-titulo");
const pcVista = pcEl("pc-vista");
const pcArchivo = pcEl("pc-archivo");
const pcElegirImg = pcEl("pc-elegir-img");
const pcQuitarImg = pcEl("pc-quitar-img");
const pcUrlImg = pcEl("pc-url-img");
const pcZonasCaja = pcEl("pc-zonas");
const pcDescripcion = pcEl("pc-descripcion");
const pcGuardar = pcEl("pc-guardar");
const pcBorrar = pcEl("pc-borrar");
const pcFormEstado = pcEl("pc-form-estado");

let productos = []; // [{ id, imagen, descripcion, zonas: [..], lista }]
let prodCargados = false;
let pcLista = ""; // botón abierto (clave de LISTAS_PROD)
let pcEditando = null; // imagen abierta en la ventana (null = nueva)
let pcImagenUrl = "";
let pcImagenNueva = null; // { base64, vista } si se eligió un archivo que aún no se sube

const pcZonasMarcadas = () => Array.from(pcZonasCaja.querySelectorAll("input:checked")).map((i) => i.value);

// ----- Zonas y subcategorías de precio (se guardan en la hoja «Productos Config»; copia local para abrir rápido) -----
// pcConfig = { zonas: [ { nombre, precios: [ { id, nombre } ] } ] }
const PC_CLAVE_CONFIG = "polo-prod-config";
function pcConfigNormalizar(c) {
  const zonas = [];
  const vistas = new Set();
  (c && Array.isArray(c.zonas) ? c.zonas : []).forEach((z) => {
    const nombre = String((z && z.nombre) || "").replace(/[,\r\n]+/g, " ").trim().slice(0, 40);
    if (!nombre || vistas.has(nombre.toLowerCase())) return;
    vistas.add(nombre.toLowerCase());
    zonas.push({ nombre });
  });
  return { zonas };
}
function pcConfigPorDefecto() {
  return { zonas: ZONAS_PROD.map((nombre) => ({ nombre })) };
}
function pcConfigLeerLocal() {
  try {
    const crudo = JSON.parse(localStorage.getItem(PC_CLAVE_CONFIG) || "null");
    if (crudo && Array.isArray(crudo.zonas)) return pcConfigNormalizar(crudo); // puede quedar sin zonas si se eliminaron todas
  } catch (e) {
    /* sin copia local */
  }
  return pcConfigPorDefecto();
}
let pcConfig = pcConfigLeerLocal();
function pcConfigGuardarLocal() {
  try { localStorage.setItem(PC_CLAVE_CONFIG, JSON.stringify(pcConfig)); } catch (e) {}
}
// Guarda en este dispositivo y en Google Sheets. Devuelve "" si todo salió bien, o el motivo del error.
async function pcConfigGuardar() {
  pcConfigGuardarLocal();
  try {
    await llamarNotas("prodconf_config_guardar", { config: pcConfig });
    return "";
  } catch (e) {
    return e.message || "Error";
  }
}
function pcZonaCfg(nombre, crear) {
  let z = pcConfig.zonas.find((x) => x.nombre === nombre);
  if (!z && crear) {
    z = { nombre };
    pcConfig.zonas.push(z);
  }
  return z || null;
}
// Zonas de la configuración + las que aparezcan en alguna imagen (por ejemplo, escritas a mano en la hoja)
function pcZonasTodas() {
  const nombres = pcConfig.zonas.map((z) => z.nombre);
  productos.forEach((m) => m.zonas.forEach((z) => { if (!nombres.includes(z)) nombres.push(z); }));
  return nombres;
}
// ----- Precio: un valor por imagen (el mismo en todas sus zonas) -----
// Los precios de PRECIOS_PROD ya existen, pero una zona solo muestra la subcategoría de un precio si tiene imágenes con ese precio.
function pcPrecioClave(s) {
  const m = /-?\d+(?:[.,]\d+)?/.exec(String(s));
  return m ? parseFloat(m[0].replace(",", ".")) : null;
}
// «10», «$10» o «$ 10» pasan a «$10» si es uno de los precios existentes; cualquier otro texto antiguo se respeta tal cual
function pcPrecioCanon(s) {
  const t = String(s || "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!t) return "";
  const n = pcPrecioClave(t);
  if (n !== null && PRECIOS_PROD.includes(n) && /^\$?\s*-?\d+(?:[.,]\d+)?$/.test(t)) return "$" + n;
  return t;
}
function pcComparaPrecios(a, b) {
  const x = pcPrecioClave(a);
  const y = pcPrecioClave(b);
  if (x !== null && y !== null && x !== y) return x - y;
  if (x !== null && y === null) return -1;
  if (x === null && y !== null) return 1;
  return a.localeCompare(b, "es", { numeric: true });
}
function pcPreciosDe(lista) {
  const set = new Set();
  lista.forEach((m) => { const p = String(m.precio || "").trim(); if (p) set.add(p); });
  return Array.from(set).sort(pcComparaPrecios);
}
const pcPrecioChips = pcEl("pc-precio-chips");
let pcPrecioElegido = ""; // precio de la imagen que se está añadiendo o editando
function pcDibujarPrecioChips() {
  pcPrecioChips.innerHTML = "";
  const opciones = PRECIOS_PROD.map((n) => "$" + n);
  if (pcPrecioElegido && !opciones.includes(pcPrecioElegido)) opciones.push(pcPrecioElegido); // precio antiguo de la imagen: no se pierde
  opciones.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pc-precio-chip" + (p === pcPrecioElegido ? " activo" : "");
    b.textContent = "💲 " + p;
    b.addEventListener("click", () => {
      pcPrecioElegido = p === pcPrecioElegido ? "" : p;
      pcDibujarPrecioChips();
    });
    pcPrecioChips.appendChild(b);
  });
}

// Casillas de zonas del formulario (más las que ya tiene la imagen que se edita)
function pcDibujarZonasForm(marcadas) {
  pcZonasCaja.innerHTML = "";
  const nombres = pcConfig.zonas.map((z) => z.nombre);
  marcadas.forEach((z) => { if (!nombres.includes(z)) nombres.push(z); });
  nombres.forEach((z) => {
    const l = document.createElement("label");
    l.className = "em-ml-zona";
    const i = document.createElement("input");
    i.type = "checkbox";
    i.value = z;
    i.checked = marcadas.includes(z);
    l.append(i, document.createTextNode(z));
    pcZonasCaja.appendChild(l);
  });
}

// Crear una zona nueva desde el formulario de la imagen
const pcZonaNueva = pcEl("pc-zona-nueva");
async function pcAgregarZona() {
  const nombre = pcZonaNueva.value.replace(/[,\r\n]+/g, " ").trim().slice(0, 40);
  if (!nombre) { setEstado(pcFormEstado, "Escribe el nombre de la zona nueva", "error"); return; }
  const marcadas = pcZonasMarcadas();
  const existente = pcZonasTodas().find((z) => z.toLowerCase() === nombre.toLowerCase());
  if (existente) {
    if (!marcadas.includes(existente)) marcadas.push(existente);
    pcDibujarZonasForm(marcadas);
    pcZonaNueva.value = "";
    setEstado(pcFormEstado, "Esa zona ya existe: quedó marcada", "ok");
    return;
  }
  pcZonaCfg(nombre, true);
  marcadas.push(nombre);
  pcDibujarZonasForm(marcadas);
  pcZonaNueva.value = "";
  setEstado(pcFormEstado, "Guardando zona…");
  const err = await pcConfigGuardar();
  if (err) setEstado(pcFormEstado, "Zona creada solo en este dispositivo (" + err + ")", "error");
  else setEstado(pcFormEstado, "Zona «" + nombre + "» creada ✓", "ok");
  dibujarProdLista();
}
pcEl("pc-zona-agregar").addEventListener("click", pcAgregarZona);
pcZonaNueva.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pcAgregarZona(); } });

function pcVisibles() {
  const lista = productos.slice().reverse(); // las más recientes primero
  return pcLista === "todos" ? lista : lista.filter((m) => m.lista === pcLista);
}

function pcCrearTile(m) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "em-ml-tile";
  b.title = (m.descripcion || "Producto") + " — " + (LISTAS_PROD[m.lista] || "") + " — zonas: " + m.zonas.join(", ") + (m.precio ? " — precio: " + m.precio : "");
  b.setAttribute("aria-label", "Ver o editar este producto (" + m.zonas.join(", ") + ")");
  if (imagenValida(m.imagen)) {
    const img = document.createElement("img");
    img.alt = m.descripcion || "Producto";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.src = m.imagen;
    b.appendChild(img);
  }
  b.addEventListener("click", () => abrirFormPc(m));
  return b;
}

function dibujarProdLista() {
  pcSecciones.innerHTML = "";
  if (!pcLista) return;
  const visibles = pcVisibles();
  const secciones = pcZonasTodas().map((z) => ({ nombre: z, items: visibles.filter((m) => m.zonas.includes(z)) }));
  const sueltas = visibles.filter((m) => !m.zonas.length);
  if (sueltas.length) secciones.push({ nombre: "Sin zona", items: sueltas, sinZona: true });
  secciones.forEach((s) => {
    const div = document.createElement("div");
    div.className = "bazar-division";
    div.setAttribute("role", "separator");
    div.setAttribute("aria-label", s.nombre);
    div.innerHTML = '<span class="bazar-division-linea" aria-hidden="true"></span><h3 class="bazar-division-titulo"></h3><span class="bazar-division-linea" aria-hidden="true"></span>';
    div.querySelector("h3").textContent = s.nombre + " (" + s.items.length + ")";
    if (!s.sinZona) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "pc-zona-precios-btn";
      del.textContent = "🗑";
      del.title = "Eliminar la zona " + s.nombre;
      del.setAttribute("aria-label", "Eliminar la zona " + s.nombre);
      del.addEventListener("click", () => borrarZonaPc(s.nombre));
      div.insertBefore(del, div.lastElementChild);
    }
    pcSecciones.appendChild(div);

    if (!s.items.length) {
      const p = document.createElement("p");
      p.className = "em-ml-vacio";
      p.textContent = "Aún no hay imágenes en esta zona";
      pcSecciones.appendChild(p);
      return;
    }
    const precios = pcPreciosDe(s.items); // solo los precios que tienen imágenes en ESTA zona
    const grupos = [];
    if (!precios.length) {
      grupos.push({ nombre: "", items: s.items });
    } else {
      precios.forEach((p) => grupos.push({ nombre: p, items: s.items.filter((m) => String(m.precio || "").trim() === p) }));
      const sin = s.items.filter((m) => !String(m.precio || "").trim());
      if (sin.length) grupos.push({ nombre: "Sin precio", items: sin, aparte: true });
    }
    grupos.forEach((g) => {
      if (g.nombre) {
        const sub = document.createElement("h4");
        sub.className = "pc-subprecio" + (g.aparte ? " pc-subprecio-aparte" : "");
        sub.textContent = (g.aparte ? "" : "💲 ") + g.nombre + " (" + g.items.length + ")";
        pcSecciones.appendChild(sub);
      }
      const grid = document.createElement("div");
      grid.className = "em-ml-grid";
      g.items.forEach((m) => grid.appendChild(pcCrearTile(m)));
      pcSecciones.appendChild(grid);
    });
  });
}

// Eliminar una zona completa. Las imágenes no se borran.
async function borrarZonaPc(zona) {
  const afectadas = productos.filter((m) => m.zonas.includes(zona));
  const soloAqui = afectadas.filter((m) => m.zonas.length === 1).length;
  let msg = "Se eliminará la zona «" + zona + "».";
  if (afectadas.length) {
    msg += "\n\nLas " + afectadas.length + " imagen(es) de esta zona NO se borran: solo dejan de estar en ella.";
    if (soloAqui) msg += " " + soloAqui + " estaba(n) solo aquí y pasará(n) a «Sin zona».";
  }
  msg += "\n\n¿Continuar?";
  if (!window.confirm(msg)) return;
  setEstado(pcEstado, "Eliminando zona…");
  try {
    await llamarNotas("prodconf_zona_borrar", { zona });
  } catch (e) {
    setEstado(pcEstado, "Error: " + e.message + " (¿ya actualizaste el Apps Script?)", "error");
    return;
  }
  pcConfig.zonas = pcConfig.zonas.filter((z) => z.nombre !== zona);
  pcConfigGuardarLocal();
  productos.forEach((m) => { if (m.zonas.includes(zona)) m.zonas = m.zonas.filter((z) => z !== zona); });
  dibujarProdLista();
  setEstado(pcEstado, "Zona «" + zona + "» eliminada ✓", "ok");
}

async function cargarProductos() {
  setEstado(pcEstado, "Cargando…");
  try {
    const [j, cfg] = await Promise.all([
      llamarNotas("prodconf_listar"),
      llamarNotas("prodconf_config_leer").catch(() => null), // si el Apps Script aún no tiene la versión nueva, se usa la copia local
    ]);
    productos = (Array.isArray(j.productos) ? j.productos : []).map((m) =>
      Object.assign({}, m, { zonas: Array.isArray(m.zonas) ? m.zonas : [], precio: pcPrecioCanon(m.precio) })
    );
    if (cfg && cfg.config) {
      pcConfig = pcConfigNormalizar(cfg.config);
      pcConfigGuardarLocal();
    }
    prodCargados = true;
    setEstado(pcEstado, "");
    dibujarProdLista();
  } catch (e) {
    setEstado(pcEstado, "Error: " + e.message + " · usa ↻ para reintentar", "error");
  }
}

function abrirListaPc(lista) {
  if (!sesionVigente()) return;
  pcLista = lista;
  pcTitulo.textContent = "✅ " + (LISTAS_PROD[lista] || "Productos Confirmados");
  pcSub.hidden = false;
  dibujarProdLista();
  if (!prodCargados) cargarProductos();
}
function cerrarListaPc() {
  cerrarFormPc();
  if (pcSub) pcSub.hidden = true;
  pcLista = "";
}

function pcDibujarVista() {
  pcVista.innerHTML = "";
  const src = pcImagenNueva ? pcImagenNueva.vista : pcImagenUrl;
  if (src && (pcImagenNueva || imagenValida(src))) {
    const img = document.createElement("img");
    img.alt = "Imagen del producto";
    img.referrerPolicy = "no-referrer";
    img.src = src;
    pcVista.appendChild(img);
  } else {
    pcVista.textContent = "Sin imagen";
  }
  pcQuitarImg.hidden = !(pcImagenNueva || pcImagenUrl);
  pcElegirImg.textContent = pcImagenNueva || pcImagenUrl ? "Cambiar imagen" : "Elegir imagen";
}

function abrirFormPc(m) {
  pcEditando = m;
  pcImagenUrl = m ? m.imagen || "" : "";
  pcImagenNueva = null;
  pcFormTitulo.textContent = m ? "Editar imagen de producto" : "Nueva imagen de producto";
  pcDibujarZonasForm(m ? m.zonas : []);
  pcZonaNueva.value = "";
  pcPrecioElegido = m ? pcPrecioCanon(m.precio) : "";
  pcDibujarPrecioChips();
  pcDescripcion.value = m ? m.descripcion || "" : "";
  pcUrlImg.value = "";
  pcGuardar.textContent = m ? "Guardar cambios" : "Guardar imagen";
  pcBorrar.hidden = !m;
  setEstado(pcFormEstado, "");
  pcDibujarVista();
  pcForm.hidden = false;
  pcForm.scrollTop = 0;
}
function cerrarFormPc() {
  if (!pcForm) return;
  pcForm.hidden = true;
  pcEditando = null;
  pcImagenNueva = null;
  pcImagenUrl = "";
  pcArchivo.value = "";
}

pcElegirImg.addEventListener("click", () => pcArchivo.click());
pcArchivo.addEventListener("change", async () => {
  const archivo = pcArchivo.files && pcArchivo.files[0];
  if (!archivo) return;
  setEstado(pcFormEstado, "Preparando imagen…");
  try {
    pcImagenNueva = await leerImagenReducida(archivo);
    pcDibujarVista();
    setEstado(pcFormEstado, "");
  } catch (e) {
    setEstado(pcFormEstado, "Error: " + e.message, "error");
  }
  pcArchivo.value = "";
});
// Poner la imagen pegando su link (el «Enlace directo» de imgbb): no se sube nada, solo se usa la dirección
function pcUsarLink() {
  const u = pcUrlImg.value.trim();
  if (!u) { setEstado(pcFormEstado, "Pega primero el link de la imagen", "error"); return false; }
  if (!imagenValida(u) || u.length > 2000) { setEstado(pcFormEstado, "El link debe empezar con http:// o https://", "error"); return false; }
  if (/^https?:\/\/(www\.)?ibb\.co\//i.test(u)) {
    setEstado(pcFormEstado, "Ese es el link de la página de imgbb. Copia el «Enlace directo» (empieza con https://i.ibb.co/…)", "error");
    return false;
  }
  pcImagenUrl = u;
  pcImagenNueva = null;
  pcArchivo.value = "";
  pcUrlImg.value = "";
  pcDibujarVista();
  setEstado(pcFormEstado, "");
  return true;
}
pcEl("pc-usar-url").addEventListener("click", pcUsarLink);
pcUrlImg.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pcUsarLink(); } });
pcQuitarImg.addEventListener("click", () => {
  pcImagenNueva = null;
  pcImagenUrl = "";
  pcArchivo.value = "";
  pcDibujarVista();
});

async function guardarPc() {
  if (pcUrlImg.value.trim() && !pcImagenNueva && !pcUsarLink()) return; // link pegado sin tocar «Usar link»
  if (!pcImagenNueva && !pcImagenUrl) { setEstado(pcFormEstado, "Elige una imagen o pega su link", "error"); return; }
  const zonas = pcZonasMarcadas();
  if (!zonas.length) { setEstado(pcFormEstado, "Elige al menos una zona", "error"); return; }
  pcGuardar.disabled = true;
  try {
    if (pcImagenNueva) {
      setEstado(pcFormEstado, "Subiendo imagen…");
      const j = await llamarNotas("proyecto_imagen", { imagen: pcImagenNueva.base64 });
      pcImagenUrl = j.url;
      pcImagenNueva = null; // si el guardado falla, no se vuelve a subir
    }
    setEstado(pcFormEstado, "Guardando…");
    const datos = { imagen: pcImagenUrl, descripcion: pcDescripcion.value.trim(), zonas, precio: pcPrecioElegido, lista: pcEditando ? pcEditando.lista : pcLista };
    if (pcEditando) {
      await llamarNotas("prodconf_editar", Object.assign({ id: pcEditando.id }, datos));
      Object.assign(pcEditando, datos);
    } else {
      const nueva = Object.assign({ id: String(Date.now()) }, datos);
      await llamarNotas("prodconf_agregar", nueva);
      productos.push(nueva);
    }
    cerrarFormPc();
    dibujarProdLista();
    setEstado(pcEstado, "Guardado ✓", "ok");
  } catch (e) {
    setEstado(pcFormEstado, "Error: " + e.message, "error");
  } finally {
    pcGuardar.disabled = false;
  }
}
async function borrarPc() {
  const m = pcEditando;
  if (!m || !window.confirm("¿Eliminar esta imagen de productos? (seguirá en imgbb)")) return;
  pcBorrar.disabled = true;
  setEstado(pcFormEstado, "Eliminando…");
  try {
    await llamarNotas("prodconf_borrar", { id: m.id });
    productos = productos.filter((x) => x.id !== m.id);
    cerrarFormPc();
    dibujarProdLista();
    setEstado(pcEstado, "Eliminada", "ok");
  } catch (e) {
    setEstado(pcFormEstado, "Error: " + e.message, "error");
  } finally {
    pcBorrar.disabled = false;
  }
}
pcGuardar.addEventListener("click", guardarPc);
pcBorrar.addEventListener("click", borrarPc);
pcEl("pc-cancelar").addEventListener("click", cerrarFormPc);
pcEl("pc-nueva").addEventListener("click", () => abrirFormPc(null));
pcEl("pc-volver").addEventListener("click", cerrarListaPc);
pcEl("pc-actualizar").addEventListener("click", () => { if (sesionVigente()) cargarProductos(); });
document.querySelectorAll(".em-prod-btn[data-lista]").forEach((b) => b.addEventListener("click", () => abrirListaPc(b.dataset.lista)));

// ----- Miniaturas de los 3 botones de Productos Confirmados (link de imgbb; se guardan en este dispositivo) -----
const PC_CLAVE_MINIATURAS = "polo-prod-miniaturas";
function pcLeerMiniaturas() {
  try {
    const m = JSON.parse(localStorage.getItem(PC_CLAVE_MINIATURAS) || "{}");
    return m && typeof m === "object" ? m : {};
  } catch (e) {
    return {};
  }
}
function pcAplicarMiniaturas() {
  const m = pcLeerMiniaturas();
  document.querySelectorAll(".em-prod-btn[data-lista]").forEach((b) => {
    const url = m[b.dataset.lista];
    if (url && imagenValida(url)) {
      b.style.backgroundImage = 'url("' + url.replace(/["\\\s]/g, encodeURIComponent) + '")';
      b.classList.add("con-miniatura");
    } else {
      b.style.backgroundImage = "";
      b.classList.remove("con-miniatura");
    }
  });
}
function pcEditarMiniatura(lista) {
  const m = pcLeerMiniaturas();
  const r = window.prompt("Pega el «Enlace directo» de la imagen de imgbb (empieza con https://i.ibb.co/…).\nDéjalo vacío para quitar la miniatura.", m[lista] || "");
  if (r === null) return; // canceló
  const u = r.trim();
  if (u) {
    if (/^https?:\/\/(www\.)?ibb\.co\//i.test(u)) {
      window.alert("Ese es el link de la página de imgbb. Copia el «Enlace directo» (empieza con https://i.ibb.co/…)");
      return;
    }
    if (!imagenValida(u) || u.length > 2000) {
      window.alert("El link debe empezar con http:// o https://");
      return;
    }
    m[lista] = u;
  } else {
    delete m[lista];
  }
  try { localStorage.setItem(PC_CLAVE_MINIATURAS, JSON.stringify(m)); } catch (e) {}
  pcAplicarMiniaturas();
}
document.querySelectorAll(".em-prod-miniatura-btn[data-miniatura]").forEach((b) => b.addEventListener("click", () => pcEditarMiniatura(b.dataset.miniatura)));
pcAplicarMiniaturas();

function cerrarEmpresas() {
  cerrarMoldesEm();
  cerrarProdEm();
  cerrarFormEm();
  cerrarDetalleEm();
  if (emMoviendo) emPonerMover(false);
}

emEl("em-cerrar").addEventListener("click", cerrarEmpresas);
emEl("em-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarEmpresas();
  else actualizarPanelEmpresas();
});
emEl("em-ir-login").addEventListener("click", () => {
  cerrarEmpresas();
  abrirLateral();
});
emGuardar.addEventListener("click", guardarEm);
emEl("em-cancelar").addEventListener("click", cerrarFormEm);
emBorrar.addEventListener("click", borrarEm);
// Esc cierra la ventana
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelEm.hidden) return;
  if (!mlForm.hidden) cerrarFormMl();
  else if (!pcForm.hidden) cerrarFormPc();
  else if (!mlSub.hidden) cerrarListaMl();
  else if (!pcSub.hidden) cerrarListaPc();
  else if (emMoldes && !emMoldes.hidden) cerrarMoldesEm();
  else if (emProd && !emProd.hidden) cerrarProdEm();
  else if (!npForm.hidden) cerrarFormNp();
  else if (!npPag.hidden) cerrarConfigNp();
  else if (!nvPag.hidden) cerrarNotasProy();
  else if (!emRedSub.hidden) cerrarSubRed();
  else if (hojaModoQuitar && !emHoja.hidden) hojaSalirModoQuitar(); // Esc cancela «Quitar columna» sin cerrar la hoja
  else if (!emHoja.hidden) cerrarHoja();
  else if (!emCanal.hidden) cerrarCanal();
  else if (!emForm.hidden) cerrarFormEm();
  else if (!emDetalle.hidden) volverDeProyecto();
});

