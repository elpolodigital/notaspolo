// ---------- Día de Hoy ----------
// No tiene hoja propia: junta lo que tenga la fecha de hoy en las demás zonas (Calendario, Notas, Ejercicio,
// Actividades, Trabajo, Diario, Información Primordial, Comandos, Deudas (por su día de creación), Empresas/Proyectos
// y Pedidos de Yeso). Bazar no guarda fecha, así que no aparece aquí.
// En el grupo del Diario (donde caen las tareas completadas) hay un recuadro «+ Añadir» para escribir notas de hoy.
const hyEl = (id) => document.getElementById(id);
const seccionHy = hyEl("seccion-hoy");
const panelHy = hyEl("panel-hoy");
const hySinSesion = hyEl("hy-sin-sesion");
const hyContenido = hyEl("hy-contenido");
const hyEstado = hyEl("hy-estado");
const hyFecha = hyEl("hy-fecha");
const hyGruposEl = hyEl("hy-grupos");
const hyDetalle = hyEl("hy-detalle");
const hyDetalleIr = hyEl("hy-detalle-ir");

// Zonas que se revisan, en el orden del menú; «seccion» es la página que se abre desde el detalle
const HY_ZONAS = [
  { id: "calendario", icono: "📅", titulo: "Calendario", seccion: "calendario" },
  { id: "notas", icono: "📝", titulo: "Notas", seccion: "seccion-notas" },
  { id: "ejercicio", icono: "💪", titulo: "Ejercicio", seccion: "seccion-ejercicio" },
  { id: "actividades", icono: "🎯", titulo: "Pendientes", seccion: "actividades" },
  { id: "trabajo", icono: "💼", titulo: "Trabajo", seccion: "trabajo" },
  { id: "diario", icono: "📓", titulo: "Diario", seccion: "seccion-diario" },
  { id: "informacion", icono: "⭐", titulo: "Información Primordial", seccion: "seccion-informacion" },
  { id: "comandos", icono: "🎙️", titulo: "Comandos", seccion: "seccion-comandos" },
  { id: "deudas", icono: "💸", titulo: "Deudas", seccion: "seccion-deudas" },
  { id: "empresas", icono: "🏢", titulo: "Empresas / Proyectos", seccion: "seccion-empresas" },
  { id: "yeso", icono: "📦", titulo: "Pedidos de Yeso", seccion: "pedidos-yeso" },
];

let hyGrupos = []; // [{ zona, items: [{ nombre, hora, texto, extra }] }]
let hyCargadas = false;
let hyCargando = false;
let hyPeticion = 0; // sirve para ignorar respuestas viejas si se vuelve a pedir
let hyAbierta = null; // zona del recuadro que está abierto en el detalle
let hyItemAbierto = null; // recuadro que está abierto en el detalle

// Día de hoy como "aaaa-mm-dd" (misma forma en que lo guardan Ejercicio, Diario, Información y Comandos)
function hyClaveHoy() {
  const n = new Date();
  return `${n.getFullYear()}-${dos(n.getMonth() + 1)}-${dos(n.getDate())}`;
}
function hyFechaLarga() {
  const t = new Date().toLocaleDateString("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// Fecha de una nota «dd/mm/aaaa hh:mm» -> { dia: "aaaa-mm-dd", hora: "hh:mm" } (o null si no se entiende)
function hyDeNota(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(s || "").trim());
  if (!m) return null;
  return { dia: `${m[3]}-${dos(m[2])}-${dos(m[1])}`, hora: m[4] ? `${dos(m[4])}:${m[5]}` : "" };
}
// Los textos del calendario empiezan con una línea «dd/mm/aaaa hh:mm»: se separa la hora del texto
function hySinSello(t) {
  const m = /^\d{1,2}\/\d{1,2}\/\d{4} (\d{1,2}:\d{2})[ \t]*\r?\n([\s\S]*)$/.exec(String(t || "").trim());
  return m ? { hora: m[1].padStart(5, "0"), texto: m[2].trim() } : { hora: "", texto: String(t || "").trim() };
}

// Arma los grupos con lo que tenga la fecha de hoy. Si una zona no se pudo leer llega null y se salta.
function hyArmar(clave, f) {
  const por = {};
  HY_ZONAS.forEach((z) => (por[z.id] = []));

  // Calendario: Descripción (una sola), Actividades y Anotaciones (cada recuadro por separado)
  const dia = f.calendario ? f.calendario[clave] : null;
  if (dia) {
    CAMPOS.forEach((campo) => {
      const crudo = dia[campo.clave];
      const elementos = parsearElementos(crudo)
        .map((t, i) => Object.assign(hySinSello(t), { i }))
        .filter((e) => e.texto);
      if (!elementos.length) return;
      if (campo.clave === "descripcion") {
        por.calendario.push({
          nombre: campo.etiqueta,
          hora: elementos[0].hora,
          texto: elementos.map((e) => e.texto).join("\n\n"),
          origen: { tipo: "calendario", fecha: clave, campo: campo.clave, todo: true },
        });
      } else {
        elementos.forEach((e) =>
          por.calendario.push({
            nombre: campo.etiqueta,
            hora: e.hora,
            texto: e.texto,
            origen: { tipo: "calendario", fecha: clave, campo: campo.clave, indice: e.i, crudo },
          })
        );
      }
    });
  }

  // Notas: según su etiqueta pertenecen a Actividades, Trabajo, Pedidos de Yeso o a Notas
  (f.notas || []).forEach((n) => {
    const fn = hyDeNota(n.fecha);
    if (!fn || fn.dia !== clave) return;
    const zona = n.etiqueta === "Actividades" || n.etiqueta === "Largo Plazo" ? "actividades"
      : n.etiqueta === "Trabajo" ? "trabajo"
      : n.etiqueta === "Pedidos de Yeso" ? "yeso"
      : "notas";
    por[zona].push({
      nombre: n.nombre || "Sin nombre",
      hora: fn.hora,
      texto: n.texto,
      extra: zona === "notas" ? n.etiqueta : "",
      origen: { tipo: "nota", id: n.id },
    });
  });

  (f.ejercicios || []).forEach((e) => {
    if (e.fecha === clave) {
      por.ejercicio.push({ nombre: e.nombre, hora: "", texto: e.descripcion, origen: { tipo: "ejercicio", id: e.id } });
    }
  });
  (f.diarios || []).forEach((d) => {
    if (d.fecha === clave) {
      // Las tareas obligatorias completadas llevan su hora en la descripción: así salen ordenadas y con su hora
      const hf = d.marca === "Tarea finalizada" ? /\ba las (\d{1,2}:\d{2})/.exec(d.descripcion || "") : null;
      por.diario.push({
        nombre: d.nombre,
        hora: hf ? hf[1].padStart(5, "0") : "",
        marca: d.marca === "Tarea finalizada" ? "✅ Tarea finalizada" : d.terminado ? "✅ Terminado" : "",
        texto: d.descripcion,
        extra: d.marca === "Tarea finalizada" ? "Anotación de Tarea Finalizada" : d.marca === "Actividad finalizada" ? "Pendiente terminado" : d.terminado ? "Trabajo terminado" : "",
        finalizada: d.marca === "Tarea finalizada",
      });
    }
  });
  // Notas sueltas del Notario Principal de hoy (las tareas completadas archivadas empiezan con ✅)
  (f.notarios || []).forEach((n) => {
    if (!npEsPrincipal(n) || diDiaDeNotario(n) !== clave) return;
    (n.notas || []).forEach((nota) => {
      const fn = hyDeNota(nota.fecha);
      const hecha = /^✅/.test(nota.nombre || "");
      por.diario.push({
        nombre: nota.nombre || hyNombreDeTexto(nota.texto, "Nota suelta"),
        hora: fn ? fn.hora : "",
        marca: hecha ? "✅ Tarea completada" : "",
        texto: nota.texto,
        extra: "Notario Principal",
        finalizada: hecha,
      });
    });
  });
  (f.informaciones || []).forEach((i) => {
    if (i.fecha === clave) {
      por.informacion.push({ nombre: i.nombre, hora: "", texto: i.descripcion, origen: { tipo: "informacion", id: i.id } });
    }
  });
  (f.comandos || []).forEach((c) => {
    if (c.fecha === clave) {
      por.comandos.push({ nombre: c.nombre, hora: "", texto: c.descripcion, origen: { tipo: "comando", id: c.id } });
    }
  });

  (f.deudas || []).forEach((d) => {
    if (d.fecha === clave) por.deudas.push({ nombre: d.nombre, hora: "", texto: d.descripcion, extra: "Creada hoy" });
  });
  (f.empresas || []).forEach((e) => {
    if (e.fecha === clave) por.empresas.push({ nombre: e.nombre, hora: "", texto: e.descripcion, extra: "" });
  });

  return HY_ZONAS.map((zona) => {
    // Los que tienen hora van por hora; los demás se quedan en el orden de la hoja
    const items = por[zona.id].sort((x, y) => (x.hora || "99:99").localeCompare(y.hora || "99:99"));
    return { zona, items };
  });
}

// Un grupo de recuadros (título de la zona + sus recuadros)
function hyCrearGrupo(g) {
  const sec = document.createElement("section");
  sec.className = "hoy-grupo";
  const titulo = document.createElement("h3");
  titulo.className = "notas-grupo-titulo";
  titulo.textContent = g.zona.icono + " " + g.zona.titulo;
  const cuenta = document.createElement("span");
  cuenta.className = "notas-grupo-cuenta";
  cuenta.textContent = String(g.items.length);
  titulo.appendChild(cuenta);
  const chips = document.createElement("div");
  chips.className = "ej-chips";
  g.items.forEach((it) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ej-chip ej-chip-resumen" + (it.finalizada ? " ej-chip-finalizada" : "");
    b.title = it.nombre + (it.hora ? " (" + it.hora + ")" : "");
    b.setAttribute("aria-label", "Ver " + it.nombre + " de " + g.zona.titulo);
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = it.nombre;
    const t = document.createElement("span");
    t.className = "ej-chip-desc";
    t.textContent = resumenCorto(it.texto, 70);
    if (it.hora || it.marca) {
      const f = document.createElement("span");
      f.className = "ej-chip-fecha";
      f.textContent = it.finalizada && it.hora ? "✅ " + it.hora : it.hora || it.marca;
      b.append(n, f, t);
    } else {
      b.append(n, t);
    }
    b.addEventListener("click", () => abrirDetalleHy(g.zona, it));
    chips.appendChild(b);
  });
  if (g.zona.id === "diario") {
    const nuevo = document.createElement("button");
    nuevo.type = "button";
    nuevo.className = "ej-chip ej-chip-nuevo";
    nuevo.setAttribute("aria-label", "Añadir una nota de hoy al Diario");
    nuevo.innerHTML = '<span class="ej-chip-icono" aria-hidden="true">+</span><span class="ej-chip-nombre">Añadir</span>';
    nuevo.addEventListener("click", hyAbrirNuevaNota);
    chips.appendChild(nuevo);
  }
  sec.append(titulo, chips);
  return sec;
}

function dibujarHoy() {
  hyFecha.textContent = hyFechaLarga();
  hyGruposEl.innerHTML = "";
  if (!hyCargadas) return;
  const conAlgo = hyGrupos.filter((g) => g.items.length);
  if (!conAlgo.length) {
    const p = document.createElement("p");
    p.className = "notas-vacio";
    p.textContent = "No hay nada registrado con la fecha de hoy.";
    hyGruposEl.appendChild(p);
  }
  // El Diario va aparte: primero las demás zonas, y debajo de una línea los recuadros del Diario.
  // Se muestra siempre (aunque esté vacío) porque ahí está el recuadro «+ Añadir» para escribir notas de hoy.
  conAlgo.filter((g) => g.zona.id !== "diario").forEach((g) => hyGruposEl.appendChild(hyCrearGrupo(g)));
  const diario = hyGrupos.find((g) => g.zona.id === "diario") || { zona: HY_ZONAS.find((z) => z.id === "diario"), items: [] };
  const linea = document.createElement("hr");
  linea.className = "hoy-separador";
  hyGruposEl.append(linea, hyCrearGrupo(diario));
}

// ----- «+ Añadir»: escribir una nota de hoy en el Diario desde Día de Hoy -----
function hyAbrirNuevaNota() {
  const fondo = document.createElement("div");
  fondo.className = "td-dialogo";
  const caja = document.createElement("div");
  caja.className = "td-dialogo-caja";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  const titulo = document.createElement("h3");
  titulo.textContent = "📓 Nueva nota de hoy";
  const campo = (rotulo, el) => {
    const l = document.createElement("label");
    l.textContent = rotulo;
    l.appendChild(el);
    return l;
  };
  const iNombre = document.createElement("input");
  iNombre.type = "text";
  iNombre.maxLength = 80;
  iNombre.autocomplete = "off";
  const iDesc = document.createElement("textarea");
  iDesc.rows = 6;
  iDesc.maxLength = 1000000;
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
  caja.append(titulo, campo("Nombre", iNombre), campo("Nota", iDesc), msg, fila);
  fondo.appendChild(caja);
  document.body.appendChild(fondo);
  iNombre.focus();
  const cerrar = () => { fondo.remove(); document.removeEventListener("keydown", alEscape, true); };
  const alEscape = (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } };
  document.addEventListener("keydown", alEscape, true);
  cancelar.addEventListener("click", cerrar);
  fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrar(); });
  guardar.addEventListener("click", async () => {
    const nombre = iNombre.value.trim().slice(0, 80);
    const descripcion = iDesc.value.trim();
    if (!nombre) { setEstado(msg, "Escribe el nombre de la nota", "error"); iNombre.focus(); return; }
    guardar.disabled = true;
    setEstado(msg, "Guardando…");
    try {
      const id = String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
      await llamarNotas("diario_agregar", { id, nombre, fecha: hyClaveHoy(), descripcion, destino: "drive", terminado: "" });
      diCargados = false; // el Diario se vuelve a leer al entrar y ya trae la nota nueva
      let gd = hyGrupos.find((g) => g.zona.id === "diario");
      if (!gd) {
        gd = { zona: HY_ZONAS.find((z) => z.id === "diario"), items: [] };
        hyGrupos.push(gd);
      }
      gd.items.push({ nombre, hora: "", marca: "", texto: descripcion, extra: "", finalizada: false });
      cerrar();
      dibujarHoy();
      setEstado(hyEstado, "Nota añadida al Diario de hoy ✓", "ok");
    } catch (e) {
      guardar.disabled = false;
      setEstado(msg, "Error: " + e.message, "error");
    }
  });
}

// ----- Detalle de un recuadro (solo lectura) -----
function abrirDetalleHy(zona, it) {
  hyAbierta = zona;
  hyItemAbierto = it;
  hyEl("hy-detalle-fin").hidden = !it.origen; // lo del Diario ya está en el Diario
  hyEl("hy-detalle-fin").disabled = false;
  setEstado(hyEl("hy-detalle-estado"), "");
  hyEl("hy-detalle-nombre").textContent = it.nombre;
  hyEl("hy-detalle-origen").textContent =
    zona.icono + " " + zona.titulo + (it.extra ? " · " + it.extra : "") + (it.hora ? " · " + it.hora : "");
  hyEl("hy-detalle-texto").textContent = it.texto || "Sin descripción";
  hyDetalleIr.textContent = "Abrir " + zona.titulo;
  hyDetalle.hidden = false;
}
function cerrarDetalleHy() {
  hyDetalle.hidden = true;
  hyAbierta = null;
  hyItemAbierto = null;
}

// Nombre para el Diario cuando lo que se finaliza viene del Calendario (su recuadro solo se llama «Actividades», etc.)
function hyNombreDeTexto(texto, respaldo) {
  const linea = String(texto || "").split(/\r?\n/).map((x) => x.trim()).find((x) => x) || respaldo || "Tarea finalizada";
  return linea.length > 70 ? linea.slice(0, 69) + "…" : linea;
}

// «Dar por finalizado»: la nota se quita de donde estaba y pasa al Diario (con la fecha de hoy) como
// «Anotación de Tarea Finalizada». Primero se agrega al Diario y después se quita del origen; si algo falla
// a medias se puede volver a intentar sin que quede repetida (el Diario no repite un mismo Id).
async function finalizarHy() {
  const zona = hyAbierta;
  const it = hyItemAbierto;
  if (!zona || !it || !it.origen) return;
  const o = it.origen;
  const esCal = o.tipo === "calendario";
  const nombre = (esCal ? hyNombreDeTexto(it.texto, it.nombre) : it.nombre || "Sin nombre").slice(0, 80);
  if (!window.confirm("¿Dar por finalizado «" + nombre + "»? Se quitará de " + zona.titulo + " y pasará al Diario con la fecha de hoy.")) return;
  const boton = hyEl("hy-detalle-fin");
  const estado = hyEl("hy-detalle-estado");
  boton.disabled = true;
  setEstado(estado, "Finalizando…");
  const hoyClave = hyClaveHoy();
  const id = o.id || it.finId || (it.finId = String(Date.now() * 1000 + Math.floor(Math.random() * 1000)));
  const descripcion = String(it.texto || "").slice(0, 1000000);
  try {
    // 1) Agregarla al Diario como tarea finalizada
    await llamarNotas("diario_agregar", { id, nombre, fecha: hoyClave, descripcion, terminado: "Tarea finalizada" });
    // 2) Quitarla de donde estaba
    if (o.tipo === "nota") {
      await llamarNotas("nota_borrar", { id: o.id });
      notas = notas.filter((n) => n.id !== o.id);
      if (notasCargadas) dibujarNotas();
    } else if (o.tipo === "ejercicio") {
      await llamarNotas("ejercicio_borrar", { id: o.id });
      ejCargados = false; // se vuelve a leer al entrar
    } else if (o.tipo === "informacion") {
      await llamarNotas("informacion_borrar", { id: o.id });
      ipCargadas = false;
    } else if (o.tipo === "comando") {
      await llamarNotas("comando_borrar", { id: o.id });
      cmCargadas = false;
    } else if (esCal) {
      let nuevo = "";
      if (!o.todo) {
        const elementos = parsearElementos(o.crudo);
        elementos.splice(o.indice, 1);
        nuevo = serializarElementos(elementos);
      }
      await guardarCampo(o.fecha, o.campo, nuevo);
      if (calendarioCargado) dibujarCalendario();
    }
    diCargados = false; // el Diario se vuelve a leer al entrar y ya trae la nueva anotación
    // 3) Actualizar esta página: sale de su grupo y aparece en el Diario, en verde
    const grupo = hyGrupos.find((g) => g.zona.id === zona.id);
    if (grupo) grupo.items = grupo.items.filter((x) => x !== it);
    let gd = hyGrupos.find((g) => g.zona.id === "diario");
    if (!gd) {
      gd = { zona: HY_ZONAS.find((z) => z.id === "diario"), items: [] };
      hyGrupos.push(gd);
    }
    gd.items.push({
      nombre,
      hora: "",
      marca: "✅ Tarea finalizada",
      texto: descripcion,
      extra: "Anotación de Tarea Finalizada",
      finalizada: true,
    });
    cerrarDetalleHy();
    dibujarHoy();
    setEstado(hyEstado, "Tarea finalizada ✓ (ya está en el Diario)", "ok");
  } catch (e) {
    boton.disabled = false;
    setEstado(estado, "Error: " + e.message + " — puedes volver a intentarlo", "error");
  }
}
// Lleva a la zona de donde viene el recuadro (para verlo completo o modificarlo)
function irAZonaHy() {
  const zona = hyAbierta;
  if (!zona) return;
  cerrarDetalleHy();
  mostrarSeccion(zona.seccion);
  // Actividades, Trabajo y Pedidos de Yeso arman su zona con las notas: se prepara igual que desde su botón
  const z = zonas.find((x) => x.cfg.seccion === zona.seccion);
  if (z) {
    if (z.actualizar() && !notasCargadas) cargarNotasZonas();
    else z.dibujar();
  }
}

// ----- Carga y sesión -----
// Pide a la vez los datos de todas las zonas con fecha; si alguna falla, se muestran las demás y se avisa cuál.
async function cargarHoy() {
  const peticion = ++hyPeticion;
  hyCargando = true;
  setEstado(hyEstado, "Cargando…");
  const clave = hyClaveHoy();
  const pedidos = [
    ["Calendario", "calendario_listar"],
    ["Notas", "nota_listar"],
    ["Ejercicio", "ejercicio_listar"],
    ["Diario", "diario_listar"],
    ["Información Primordial", "informacion_listar"],
    ["Comandos", "comando_listar"],
    ["Deudas", "deuda_listar"],
    ["Empresas / Proyectos", "empresa_listar"],
    ["Notario Principal", "notario_listar"],
  ];
  const resultados = await Promise.allSettled(pedidos.map((p) => llamarNotas(p[1])));
  if (peticion !== hyPeticion) return; // llegó otra petición más nueva: esta ya no sirve
  hyCargando = false;
  if (!sesionVigente()) return; // se cerró la sesión mientras cargaba
  const fallaron = [];
  const dato = (i) => {
    const r = resultados[i];
    if (r.status === "fulfilled") return r.value;
    fallaron.push(pedidos[i][0]);
    return null;
  };
  const cal = dato(0), nts = dato(1), ejs = dato(2), dis = dato(3), ips = dato(4), cms = dato(5), deu = dato(6), emp = dato(7), ntp = dato(8);
  hyGrupos = hyArmar(clave, {
    calendario: cal ? cal.datos : null,
    notas: nts ? nts.notas : null,
    ejercicios: ejs ? ejs.ejercicios : null,
    diarios: dis ? dis.diarios : null,
    informaciones: ips ? ips.informaciones : null,
    comandos: cms ? cms.comandosLista : null,
    deudas: deu ? deu.deudas : null,
    empresas: emp ? emp.empresas : null,
    notarios: ntp ? ntp.notarios : null,
  });
  hyCargadas = true;
  if (fallaron.length) setEstado(hyEstado, "No se pudo leer: " + fallaron.join(", "), "error");
  else setEstado(hyEstado, "");
  dibujarHoy();
}

function actualizarPanelHoy() {
  if (!sesionVigente()) {
    // Sin sesión no se guardan datos en pantalla
    hyCargadas = false;
    hyGrupos = [];
  }
  if (panelHy.hidden || seccionHy.hidden) return;
  const dentro = sesionVigente();
  hySinSesion.hidden = dentro;
  hyContenido.hidden = !dentro;
  if (dentro) {
    if (!hyCargadas && !hyCargando) cargarHoy();
    else dibujarHoy();
  } else {
    cerrarDetalleHy();
    dibujarHoy();
  }
}

// Se llama al entrar a la página (desde mostrarSeccion): siempre vuelve a leer, porque «hoy» puede haber cambiado
function entrarHoy() {
  cerrarDetalleHy();
  panelHy.hidden = false;
  hyCargadas = false;
  dibujarHoy();
  actualizarPanelHoy();
}
// Día de Hoy es una página: aquí solo se cierra la ventana de detalle
function cerrarHoy() {
  cerrarDetalleHy();
}

hyEl("hy-cerrar").addEventListener("click", cerrarHoy);
// «Día de Hoy» ya no tiene botón en el menú: se abre desde el calendario («☀️ Todo hoy») y la × regresa al calendario
hyEl("hy-cerrar").addEventListener("click", () => mostrarSeccion("calendario"));
const btnCalTodoHoy = document.getElementById("cal-todo-hoy");
if (btnCalTodoHoy) btnCalTodoHoy.addEventListener("click", () => mostrarSeccion("seccion-hoy"));
hyEl("hy-actualizar").addEventListener("click", () => {
  if (sesionVigente()) cargarHoy();
  else actualizarPanelHoy();
});
hyEl("hy-ir-login").addEventListener("click", () => {
  cerrarHoy();
  abrirLateral();
});
hyEl("hy-detalle-cerrar").addEventListener("click", cerrarDetalleHy);
hyDetalleIr.addEventListener("click", irAZonaHy);
hyEl("hy-detalle-fin").addEventListener("click", finalizarHy);
hyDetalle.addEventListener("click", (e) => {
  if (e.target === hyDetalle) cerrarDetalleHy(); // tocar fuera de la ventana la cierra
});
// Esc cierra el detalle
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || hyDetalle.hidden) return;
  cerrarDetalleHy();
});

