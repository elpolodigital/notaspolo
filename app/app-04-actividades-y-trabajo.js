// ---------- Actividad o trabajo creado desde el Diario o el Calendario ----------
// El recuerdo se queda en su zona, en su día. Además se crea una nota en la hoja «Notas» con la etiqueta
// «Actividades» o «Trabajo» y la fecha de ese día, para que aparezca en esas zonas (con su botón de
// finalizar). Su Id es el del recuerdo MÁS OFFSET_ID_ACTIVIDAD (el mismo número está en el Apps Script):
// así, al finalizar, el Apps Script encuentra el recuerdo del Diario y le agrega la fecha de término.
const OFFSET_ID_ACTIVIDAD = 7000000007;
const ETIQUETA_DE_TIPO = { actividad: "Actividades", trabajo: "Trabajo" };
function nombreCortoDeTexto(t) {
  const linea = String(t || "").split(/\r?\n/).map((x) => x.trim()).find((x) => x) || "";
  return linea.slice(0, 60) || "Sin nombre";
}
async function crearActividadDeRecuerdo({ idRecuerdo, nombre, dia, texto, tipo, favorito }) {
  const etiqueta = ETIQUETA_DE_TIPO[tipo];
  if (!etiqueta) return;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia || "");
  const ahora = new Date();
  const fecha = m
    ? `${m[3]}/${m[2]}/${m[1]} ${dos(ahora.getHours())}:${dos(ahora.getMinutes())}`
    : selloFechaHora();
  const nota = {
    id: String(Number(idRecuerdo) + OFFSET_ID_ACTIVIDAD),
    nombre: String(nombre || "").trim().slice(0, 80) || "Sin nombre",
    fecha,
    etiqueta,
    texto,
    color: "Blanco",
    identificador: "",
    destino: "drive",
    favorito: !!favorito, // la ⭐ del recuerdo también queda en la nota creada (sale en Favoritas)
  };
  await llamarNotas("nota_agregar", nota);
  if (notasCargadas) {
    notas.push(nota);
    dibujarNotas();
  }
}

// «También anotar en Tareas por Terminar» (formularios de Ejercicio, Deudas, Información, Comandos y Bazar):
// al crear un registro nuevo se puede crear además una tarea con la etiqueta «Actividades», con la fecha de hoy.
function tareaPedida(selId) {
  const s = document.getElementById(selId);
  const si = !!s && s.value === "actividad";
  if (s) s.value = ""; // para la próxima vez
  return si;
}
async function anotarTareaDeZona({ idRecuerdo, nombre, dia, texto, estadoId }) {
  const est = document.getElementById(estadoId);
  try {
    await crearActividadDeRecuerdo({ idRecuerdo, nombre, dia, texto: texto || nombre, tipo: "actividad" });
    if (est) setEstado(est, "Guardado ✓ (también está en Tareas por Terminar)", "ok");
  } catch (err) {
    if (est) setEstado(est, "Se guardó, pero no se pudo crear la tarea: " + err.message, "error");
  }
}

// ---------- Actividades y Trabajo (hoja «Notas» con una etiqueta fija) ----------
// Cada zona vive dentro de su sección del menú superior y tiene su propio botón de crear, con el
// mismo formulario de las notas, pero la etiqueta ya viene fija (Actividades o Trabajo).
// Usan la misma lista `notas` y la misma hoja que el panel de Notas: lo que se crea aquí también
// aparece allí, en su fila de etiqueta, y lo que se cambia en un lado se ve en el otro.
// Las etiquetas deben estar también en ETIQUETAS_NOTA (arriba) y en el Apps Script.
const ZONAS_ETIQUETA = [
  {
    // Botón chico «Pendientes»: lo de largo plazo (por ejemplo, terminar los estudios). Lo del día a día va en «Tareas por Terminar».
    seccion: "actividades", etiqueta: "Largo Plazo", datos: "tus pendientes a largo plazo",
    crear: "+ Crear pendiente", nuevo: "Nuevo pendiente", editar: "Editar pendiente",
    guardar: "Guardar pendiente", marcador: "Escribe un pendiente a largo plazo…",
    vacio: "Aún no hay pendientes a largo plazo. ¡Crea el primero! ✨", borrar: "¿Eliminar este pendiente?",
    cuadritos: true, // las tarjetas se ven como cuadritos (igual que en Ejercicio, Diario, etc.)
    pagina: true, // se ve como Deudas y Bazar: recuadros con «Añadir» y ventana para escribir (sin calendario)
    finalizar: true, // cada tarjeta lleva el botón de finalizar (pasa al Diario y le agrega la fecha de término al recuerdo)
    elegirEtiqueta: true, // al crear se elige entre Nota, Actividad o Trabajo
  },
  {
    seccion: "trabajo", etiqueta: "Trabajo", datos: "tus trabajos",
    crear: "+ Crear trabajo", nuevo: "Nuevo trabajo", editar: "Editar trabajo",
    guardar: "Guardar trabajo", marcador: "Escribe un trabajo nuevo…",
    vacio: "Aún no hay trabajos. ¡Crea el primero! ✨", borrar: "¿Eliminar este trabajo?",
    vista: true, // al tocar una tarjeta se abre primero una nota sencilla (la tuerca abre la edición)
    finalizar: true, // cada tarjeta lleva el botón «Marcar tarea como finalizada» (pasa al Diario)
    elegirEtiqueta: true, // al crear se elige entre Nota, Actividad o Trabajo
    cuadritos: true, // las tarjetas se ven como cuadritos (igual que en Ejercicio, Diario, etc.)
    pagina: true, // se ve como Deudas y Bazar: recuadros con «Añadir» y ventana para escribir (sin calendario)
    sinMas: true, // el «+» está en la cabecera de Trabajo y crea en la pestaña que esté abierta
  },
  {
    // Trabajo > botón «Yeso»: zona de notas común (etiqueta «Trabajo Yeso»)
    seccion: "trabajo-yeso", en: "trabajo", etiqueta: "Trabajo Yeso", datos: "tus notas de yeso",
    crear: "+ Crear nota", nuevo: "Nueva nota de yeso", editar: "Editar nota de yeso",
    guardar: "Guardar nota", marcador: "Escribe una nota de yeso…",
    vacio: "Aún no hay notas de yeso. ¡Crea la primera! ✨", borrar: "¿Eliminar esta nota?",
    vista: true, cuadritos: true, pagina: true, sinMas: true,
  },
  {
    // Trabajo > botón «Programación»: zona de notas común (etiqueta «Trabajo Programación»)
    seccion: "trabajo-programacion", en: "trabajo", etiqueta: "Trabajo Programación", datos: "tus notas de programación",
    crear: "+ Crear nota", nuevo: "Nueva nota de programación", editar: "Editar nota de programación",
    guardar: "Guardar nota", marcador: "Escribe una nota de programación…",
    vacio: "Aún no hay notas de programación. ¡Crea la primera! ✨", borrar: "¿Eliminar esta nota?",
    vista: true, cuadritos: true, pagina: true, sinMas: true,
  },
  {
    // Trabajo > botón «Pendientes»: los mismos pendientes (etiqueta «Actividades») de la página Tareas y de la barra del inicio.
    // Es la misma etiqueta, así que lo que se crea, edita o finaliza aquí se ve en todos esos lugares.
    seccion: "trabajo-pendientes", en: "trabajo", etiqueta: "Actividades", datos: "tus pendientes",
    crear: "+ Crear pendiente", nuevo: "Nuevo pendiente", editar: "Editar pendiente",
    guardar: "Guardar pendiente", marcador: "Escribe un pendiente…",
    vacio: "No tienes pendientes. ¡Qué paz! ✨", borrar: "¿Eliminar este pendiente?",
    cuadritos: true, pagina: true, finalizar: true, sinNotario: true, sinMas: true,
  },
  {
    // Botón nuevo «Tareas por Terminar»: junta las tareas (etiqueta «Actividades») de todas las zonas:
    // las creadas desde Diario y Calendario, las de las notas de proyectos y las que se crean aquí mismo.
    seccion: "tareas-pend", en: "seccion-tareas-pend", etiqueta: "Actividades", datos: "tus tareas por terminar",
    crear: "+ Crear tarea", nuevo: "Nueva tarea", editar: "Editar tarea",
    guardar: "Guardar tarea", marcador: "Escribe una tarea por terminar…",
    vacio: "No tienes tareas por terminar. ¡Qué paz! ✨", borrar: "¿Eliminar esta tarea?",
    cuadritos: true, pagina: true, finalizar: true, elegirEtiqueta: true, sinNotario: true,
  },
  {
    // Botón nuevo «Notas» (arriba): primera sección con tus notas personalizadas
    seccion: "notas-imp", en: "seccion-notas-imp", etiqueta: "Nota Importante", datos: "tus notas importantes",
    crear: "+ Crear nota", nuevo: "Nueva nota", editar: "Editar nota",
    guardar: "Guardar nota", marcador: "Escribe una nota nueva…",
    vacio: "Aún no hay notas. ¡Escribe la primera! ✨", borrar: "¿Eliminar esta nota?",
    cuadritos: true, pagina: true, elegirEtiqueta: true, // una sola cuadrícula de 4 columnas; los notarios van en la barra de arriba
  },
  {
    // Botón nuevo «Notas»: las notas marcadas con la ⭐ (de cualquier zona y con cualquier etiqueta; no depende de la etiqueta)
    seccion: "notas-fav", en: "seccion-notas-imp", etiqueta: "General", favoritas: true, datos: "tus notas favoritas",
    crear: "+ Crear favorita", nuevo: "Nueva nota favorita", editar: "Editar nota favorita",
    guardar: "Guardar favorita", marcador: "Escribe una nota favorita…",
    vacio: "Aún no tienes favoritas. Toca la ☆ de cualquier nota para marcarla. ⭐", borrar: "¿Eliminar esta nota?",
    cuadritos: true, pagina: true, elegirEtiqueta: true, sinMas: true, // sus notas salen primero en la misma cuadrícula de «Notas»
  },
  {
    // Vive dentro de la página de Bazar (debajo de una división; en: «seccion-bazar»). El botón «Pedidos de Yeso» de la barra lateral abre Bazar y baja hasta aquí
    seccion: "pedidos-yeso", en: "seccion-bazar", etiqueta: "Pedidos de Yeso", datos: "tus pedidos de yeso",
    crear: "+ Crear pedido", nuevo: "Nuevo pedido", editar: "Editar pedido",
    guardar: "Guardar pedido", marcador: "Escribe un pedido nuevo…",
    vacio: "Aún no hay pedidos de yeso. ¡Crea el primero! ✨", borrar: "¿Eliminar este pedido?",
  },
];

// Arma una zona: formulario (igual al de Notas), botón de crear y lista de tarjetas de su etiqueta
function crearZonaEtiqueta(cfg) {
  const cont = document.getElementById("zona-" + cfg.seccion);
  const textoFin = cfg.etiqueta === "Actividades" || cfg.etiqueta === "Largo Plazo" ? "pendiente" : "tarea"; // «Marcar … como finalizada»
  cont.innerHTML = `
    <div class="zona-sin-sesion notas-aviso-sesion" hidden>
      <p>Inicia sesión con tu cuenta de Google para ver y guardar ${cfg.datos}.</p>
      <button type="button" class="notas-btn zona-ir-login">Iniciar sesión</button>
    </div>
    <div class="zona-contenido" hidden>
      <div class="notas-barra">
        <button type="button" class="notas-btn zona-nueva-btn">${cfg.crear}</button>
        <button type="button" class="notas-btn-icono zona-actualizar"
                title="Volver a leer ${cfg.datos} de Google Sheets" aria-label="Actualizar ${cfg.datos}">&#8635;</button>
        <span class="notas-estado zona-estado-lista"></span>
      </div>
      <div class="notas-nueva zona-form" hidden>
        <h3 class="notas-form-titulo zona-form-titulo">${cfg.nuevo}</h3>
        <label class="notas-campo zona-campo-tipo" hidden>
          <span>Tipo</span>
          <select class="zona-tipo">
            <option value="nota">📝 Nota</option>
            <option value="notario">📒 Notario (varias notas dentro)</option>
          </select>
        </label>
        <div class="notas-superior">
          <label class="notas-campo notas-campo-etiqueta">
            <span>Etiqueta</span>
            ${cfg.elegirEtiqueta
              ? `<select class="zona-etiqueta-sel" aria-label="Etiqueta">
              <option value="General">📝 Nota</option>
              <option value="Actividades">🎯 Tarea por terminar</option>
              <option value="Largo Plazo">🗓️ Pendiente a largo plazo</option>
              <option value="Trabajo">💼 Trabajo</option>
              <option value="Nota Importante">📌 Nota importante</option>
            </select>`
              : `<input class="zona-etiqueta-fija" type="text" value="${cfg.etiqueta}" readonly tabindex="-1" />`}
          </label>
          <div class="notas-campo notas-campo-color">
            <button type="button" class="zona-mas-colores colores-boton" aria-expanded="false" aria-label="Colores">
              <span class="colores-boton-punto" aria-hidden="true"></span>
              <small>Colores</small>
            </button>
            <div class="notas-colores zona-colores" role="radiogroup" aria-label="Color" hidden></div>
            <div class="notas-paleta zona-paleta" hidden>
              <div class="zona-paleta-familias"></div>
              <label class="notas-personal zona-personal">
                <input class="zona-color-personal" type="color" value="#ffffff" aria-label="Elegir cualquier color" />
                <span>Elegir cualquier otro color</span>
              </label>
            </div>
          </div>
        </div>
        <!-- Fecha y hora (se agrega sola al guardar) e identificador (retirado por ahora): siguen aquí, ocultos, porque el código los lee -->
        <div class="notas-campos zona-ocultos" hidden>
          <label class="notas-campo">
            <span>Fecha y hora</span>
            <input class="zona-fecha" type="datetime-local" />
          </label>
          <label class="notas-campo">
            <span>Identificador (1, 2, 3… o una palabra)</span>
            <input class="zona-ident" type="text" maxlength="40" placeholder="Opcional" autocomplete="off" />
          </label>
        </div>
        <label class="notas-campo" hidden>
          <span>Guardar en</span>
          <select class="zona-destino">
            <option value="sheets">Google Sheets (en la hoja Notas)</option>
            <option value="drive">Google Drive (archivo .txt en notaslargas)</option>
          </select>
        </label>
        <label class="notas-fav-check zona-ocultos" hidden>
          <input class="zona-favorita" type="checkbox" />
          <span>⭐ Marcar como favorita</span>
        </label>
        <label class="notas-campo notas-campo-nombre">
          <span>Nombre</span>
          <input class="zona-nombre" type="text" maxlength="80" placeholder="Nombre" autocomplete="off" />
        </label>
        <textarea class="zona-texto" rows="4" maxlength="1000000"
                  placeholder="${cfg.marcador}" aria-label="${cfg.nuevo}"></textarea>
        <div class="notas-fila">
          <button type="button" class="notas-btn zona-guardar">${cfg.guardar}</button>
          <button type="button" class="notas-btn notas-btn-sec zona-cancelar">Cancelar</button>
          <span class="notas-estado zona-estado"></span>
        </div>
      </div>
      ${cfg.calendario ? `<div class="zona-cal">
        <div class="cal-controles">
          <button type="button" class="btn-cal zona-cal-ant" aria-label="Mes anterior">&#8249;</button>
          <select class="zona-cal-mes" aria-label="Mes"></select>
          <select class="zona-cal-anio" aria-label="Año"></select>
          <button type="button" class="btn-cal zona-cal-sig" aria-label="Mes siguiente">&#8250;</button>
          <button type="button" class="btn-cal btn-hoy zona-cal-hoy">Hoy</button>
        </div>
        <div class="cal-cuadricula zona-cal-cuad" role="grid"></div>
        <div class="zona-cal-filtro" hidden>
          <span class="zona-cal-filtro-texto"></span>
          <button type="button" class="notas-btn notas-btn-sec zona-cal-todas">Ver todas</button>
        </div>
      </div>` : ""}
      <div class="notas-grid zona-lista"></div>
    </div>`;

  const q = (s) => cont.querySelector(s);
  const z = {
    cfg,
    seccion: document.getElementById(cfg.en || cfg.seccion),
    sinSesion: q(".zona-sin-sesion"),
    contenido: q(".zona-contenido"),
    nuevoBtn: q(".zona-nueva-btn"),
    estadoLista: q(".zona-estado-lista"),
    form: q(".zona-form"),
    titulo: q(".zona-form-titulo"),
    nombre: q(".zona-nombre"),
    colores: q(".zona-colores"),
    masColores: q(".zona-mas-colores"),
    paleta: q(".zona-paleta"),
    familias: q(".zona-paleta-familias"),
    personal: q(".zona-personal"),
    colorPersonal: q(".zona-color-personal"),
    fecha: q(".zona-fecha"),
    ident: q(".zona-ident"),
    etiquetaSel: q(".zona-etiqueta-sel"), // solo en las zonas con etiqueta elegible
    fav: q(".zona-favorita"), // casilla «⭐ Marcar como favorita»
    destino: q(".zona-destino"),
    tipo: q(".zona-tipo"),
    campoTipo: q(".zona-campo-tipo"),
    texto: q(".zona-texto"),
    guardarBtn: q(".zona-guardar"),
    estado: q(".zona-estado"),
    lista: q(".zona-lista"),
    editando: null, // nota que se está editando (null = nueva)
    color: "Blanco",
    snap: "", // valores del formulario al abrirlo (para saber si se cambió algo)
    calMes: new Date().getMonth(), // calendario propio de la zona (solo Actividades y Trabajo)
    calAnio: new Date().getFullYear(),
    calDia: null, // día elegido en el calendario (null = se ven todas)
  };
  // Dos columnas separadas por una línea central: a la izquierda las notas normales y a la derecha los notarios
  // (el botón «+ Notario» y sus cuadros se montan en la derecha en montarNotariosEnZonas, más abajo)
  if (cfg.columnas) {
    const dos = document.createElement("div");
    dos.className = "zona-dos-col";
    const mk = (clase, titulo) => {
      const col = document.createElement("div");
      col.className = "zona-col " + clase;
      const h = document.createElement("h4");
      h.className = "zona-col-titulo";
      h.textContent = titulo;
      col.appendChild(h);
      return col;
    };
    const izq = mk("zona-col-notas", "📝 Notas");
    const der = mk("zona-col-notarios", "📒 Notarios");
    const linea = document.createElement("div");
    linea.className = "zona-col-linea";
    linea.setAttribute("aria-hidden", "true");
    z.lista.parentNode.insertBefore(dos, z.lista);
    izq.appendChild(z.lista);
    dos.append(izq, linea, der);
    z.colNotarios = der;
  }
  if (cfg.sinNotario) {
    cont.classList.add("zona-sin-notario");
    const opNotario = z.tipo.querySelector('option[value="notario"]');
    if (opNotario) opNotario.remove();
  }
  z.mig = montarMigrar(z.destino, {
    accion: "migrar_drive",
    extra: { zona: "nota" },
    obtener: () => z.editando,
    estado: z.estado,
    listo: () => {
      try { const a = JSON.parse(z.snap); a[5] = "drive"; z.snap = JSON.stringify(a); } catch (e) {}
      dibujarNotas();
    },
  });

  // ----- Color (igual que en Notas: pasteles, paleta completa y selector libre) -----
  function elegirColorZona(valor) {
    z.color = valor;
    const hex = hexDeColor(valor);
    z.form.style.setProperty("--fondo-nota", hex);
    aplicarContraste(z.form, hex);
    let enMuestra = false;
    z.form.querySelectorAll(".color-op").forEach((b) => {
      const activo = b.dataset.color.toLowerCase() === String(valor).toLowerCase();
      if (activo) enMuestra = true;
      b.classList.toggle("elegido", activo);
      b.setAttribute("aria-checked", activo ? "true" : "false");
    });
    z.colorPersonal.value = hex;
    z.personal.classList.toggle("elegido", !enMuestra);
  }
  function muestraColorZona(valor, hex, titulo) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "color-op";
    b.dataset.color = valor;
    b.title = titulo;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", titulo);
    b.style.background = hex;
    b.addEventListener("click", () => elegirColorZona(valor));
    return b;
  }
  COLORES_NOTA.forEach((c) => z.colores.appendChild(muestraColorZona(c.nombre, c.hex, c.nombre)));
  PALETA_COLORES.forEach((f) => {
    const fila = document.createElement("div");
    fila.className = "paleta-fila";
    const nombre = document.createElement("span");
    nombre.className = "paleta-nombre";
    nombre.textContent = f.titulo;
    const grupo = document.createElement("div");
    grupo.className = "notas-colores";
    grupo.setAttribute("role", "radiogroup");
    grupo.setAttribute("aria-label", f.titulo);
    f.colores.forEach((hex) => grupo.appendChild(muestraColorZona(hex, hex, f.titulo + " " + hex)));
    fila.append(nombre, grupo);
    z.familias.appendChild(fila);
  });
  z.colorPersonal.addEventListener("input", () => elegirColorZona(z.colorPersonal.value.toLowerCase()));
  z.masColores.addEventListener("click", () => {
    const abrir = z.paleta.hidden;
    z.paleta.hidden = !abrir;
    z.colores.hidden = !abrir; // al abrir se ven los 8 pasteles y toda la paleta
    z.masColores.setAttribute("aria-expanded", abrir ? "true" : "false");
  });
  elegirColorZona("Blanco");

  // ----- Nota sencilla (solo nombre, fecha y descripción); la tuerca abre la edición -----
  let vista = null;
  if (cfg.vista) {
    vista = document.createElement("div");
    vista.className = "zona-vista";
    vista.hidden = true;
    vista.innerHTML = `
      <div class="zona-vista-caja" role="dialog" aria-modal="true">
        <div class="zona-vista-botones">
          <button type="button" class="zona-vista-btn zona-vista-cerrar" aria-label="Cerrar" title="Cerrar">&times;</button>
          <button type="button" class="zona-vista-btn zona-vista-tuerca" aria-label="Modificar" title="Modificar">&#9881;&#65039;</button>
        </div>
        <h3 class="zona-vista-nombre"></h3>
        <div class="zona-vista-fecha"></div>
        <p class="zona-vista-texto"></p>
      </div>`;
    cont.appendChild(vista);
  }
  let viendo = null;
  function cerrarVista() {
    if (!vista) return;
    vista.hidden = true;
    viendo = null;
  }
  function abrirVista(n, soloLectura) {
    viendo = n;
    vista.querySelector(".zona-vista-tuerca").hidden = !!soloLectura; // las de otra zona (Pedidos de Yeso) no se editan desde aquí
    const caja = vista.querySelector(".zona-vista-caja");
    const hex = hexDeColor(n.color);
    caja.style.setProperty("--fondo", hex);
    aplicarContraste(caja, hex);
    vista.querySelector(".zona-vista-nombre").textContent = n.nombre || "Sin nombre";
    vista.querySelector(".zona-vista-fecha").textContent = n.fecha || "";
    vista.querySelector(".zona-vista-texto").textContent = n.texto || "";
    vista.hidden = false;
    vista.querySelector(".zona-vista-cerrar").focus();
  }
  // Al tocar una tarjeta: nota sencilla (si la zona la usa) o edición directa
  function abrirTarjeta(n) {
    abrirVisorDeNota(n, () => abrirEdicion(n));
  }
  if (vista) {
    vista.querySelector(".zona-vista-cerrar").addEventListener("click", cerrarVista);
    vista.querySelector(".zona-vista-tuerca").addEventListener("click", () => {
      const n = viendo;
      cerrarVista();
      if (n) abrirEdicion(n);
    });
    // Tocar el fondo oscuro (fuera de la nota) la cierra; Esc también
    vista.addEventListener("click", (e) => {
      if (e.target === vista) cerrarVista();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !vista.hidden) cerrarVista();
    });
  }

  // ----- Formulario -----
  function aplicarTipoZona() {
    ntAplicarTipoForm(z.form, z.tipo, z.destino, z.nombre, z.texto, z.guardarBtn, z.editando ? "Guardar cambios" : cfg.guardar);
    z.mig.actualizar(z.editando && z.tipo.value !== "notario" ? z.editando : null);
  }
  z.tipo.addEventListener("change", () => {
    z.destino.value = "drive";
    aplicarTipoZona();
  });
  function limpiarForm() {
    z.texto.value = "";
    z.nombre.value = "";
    z.ident.value = "";
    z.destino.value = "drive";
    z.tipo.value = "nota";
    z.fav.checked = !!cfg.favoritas; // en la zona de Favoritas las notas nuevas nacen con ⭐
    if (z.etiquetaSel) {
      z.etiquetaSel.value = cfg.etiqueta;
      z.etiquetaSel.disabled = false;
    }
    aplicarTipoZona();
    elegirColorZona("Blanco");
    z.fecha.value = fechaActualInput();
  }
  // Muestra u oculta el formulario (el botón de crear hace lo contrario); siempre vuelve a modo «nuevo»
  function mostrarForm(mostrar) {
    z.editando = null;
    z.titulo.textContent = cfg.nuevo;
    z.guardarBtn.textContent = cfg.guardar;
    z.form.hidden = !mostrar;
    z.nuevoBtn.hidden = mostrar;
    z.campoTipo.hidden = true; // el tipo ya no se pregunta: «+ Crear nota» crea notas y «+ Notario» abre su propia ventana
    z.tipo.value = "nota";
    z.fav.checked = !!cfg.favoritas;
    if (z.etiquetaSel) {
      z.etiquetaSel.value = cfg.etiqueta;
      z.etiquetaSel.disabled = false;
    }
    aplicarTipoZona();
    if (mostrar) {
      // Si hay un día elegido en el calendario de la zona, la nota nueva nace en ese día
      z.fecha.value = z.calDia ? z.calDia + fechaActualInput().slice(10) : fechaActualInput();
      setEstado(z.estado, "");
      z.nombre.focus();
      z.snap = z.valores();
    }
  }
  function cancelar() {
    limpiarForm();
    mostrarForm(false);
  }

  // Tocar una tarjeta: el mismo formulario, con sus datos, aquí mismo en la zona
  function abrirEdicion(n) {
    if (z.sucio() && !window.confirm("Tienes cambios sin guardar. ¿Descartarlos para editar este?")) return;
    z.editando = n;
    z.nombre.value = n.nombre === "Sin nombre" ? "" : n.nombre || "";
    const c = String(n.color || "").trim();
    const colorValido = /^#[0-9a-fA-F]{6}$/.test(c) || COLORES_NOTA.some((x) => x.nombre === c);
    elegirColorZona(colorValido ? (c.startsWith("#") ? c.toLowerCase() : c) : "Blanco");
    z.fecha.value = fechaAInput(n.fecha) || fechaActualInput();
    z.ident.value = n.identificador || "";
    z.destino.value = n.destino === "drive" ? "drive" : "sheets";
    z.fav.checked = !!n.favorito;
    z.texto.value = n.texto || "";
    z.titulo.textContent = cfg.editar;
    z.tipo.value = "nota";
    z.campoTipo.hidden = true; // al editar no se cambia el tipo
    if (z.etiquetaSel) {
      // Al editar sí se puede cambiar la etiqueta; la nota pasa a la zona de su nueva etiqueta (la ⭐ de favorita es aparte)
      z.etiquetaSel.value = ETIQUETAS_NOTA.includes(n.etiqueta) ? n.etiqueta : cfg.etiqueta;
      z.etiquetaSel.disabled = false;
    }
    aplicarTipoZona();
    z.guardarBtn.textContent = "Guardar cambios";
    setEstado(z.estado, "");
    z.form.hidden = false;
    z.nuevoBtn.hidden = true;
    z.form.scrollIntoView({ behavior: "smooth", block: "nearest" });
    z.snap = z.valores();
    z.nombre.focus();
  }

  // ----- Guardar (nueva o editada) y borrar -----
  async function guardar() {
    // Tipo «Notario»: se crea un notario de esta zona en vez de una nota
    if (z.tipo.value === "notario" && !z.editando) {
      const nuevo = await ntCrearDesdeFormulario(cfg.seccion, z.nombre.value, z.texto.value, z.destino.value, z.guardarBtn, z.estado);
      if (nuevo) {
        limpiarForm();
        mostrarForm(false);
        setEstado(z.estadoLista, "Notario creado ✓", "ok");
        ntAbrir(nuevo);
      }
      return;
    }
    const texto = z.texto.value.trim();
    if (!texto) {
      setEstado(z.estado, "Escribe algo primero", "error");
      return;
    }
    const n = z.editando;
    const datos = {
      nombre: z.nombre.value.trim() || "Sin nombre",
      fecha: inputAFecha(z.fecha.value) || (n && n.fecha) || selloFechaHora(),
      etiqueta: !z.etiquetaSel ? cfg.etiqueta : z.etiquetaSel.value, // la de la zona (o la que se eligió)
      texto,
      color: z.color,
      identificador: z.ident.value.trim(),
      destino: z.destino.value,
      favorito: z.fav.checked,
    };
    z.guardarBtn.disabled = true;
    setEstado(z.estado, "Guardando…");
    try {
      if (n) {
        await llamarNotas("nota_editar", Object.assign({ id: n.id }, datos));
        Object.assign(n, datos);
      } else {
        const nota = Object.assign({ id: String(Date.now()) }, datos);
        await llamarNotas("nota_agregar", nota);
        notas.push(nota);
      }
      limpiarForm();
      mostrarForm(false);
      dibujarNotas(); // redibuja el panel de Notas y todas las zonas
      const destinoEtiqueta = cfg.favoritas
        ? (datos.favorito ? "" : " (ya no es favorita)")
        : (datos.etiqueta === cfg.etiqueta ? "" : " (quedó en " + nombreEtiqueta(datos.etiqueta) + ")");
      setEstado(z.estadoLista, (n ? "Cambios guardados ✓" : "Guardada ✓") + destinoEtiqueta, "ok");
    } catch (e) {
      setEstado(z.estado, "Error: " + e.message, "error");
    } finally {
      z.guardarBtn.disabled = false;
    }
  }

  async function borrar(id) {
    if (!window.confirm(cfg.borrar)) return;
    setEstado(z.estadoLista, "Eliminando…");
    try {
      await llamarNotas("nota_borrar", { id });
      notas = notas.filter((n) => n.id !== id);
      if (z.editando && z.editando.id === id) cancelar();
      dibujarNotas();
      setEstado(z.estadoLista, "Eliminada", "ok");
    } catch (e) {
      setEstado(z.estadoLista, "Error: " + e.message, "error");
    }
  }

  // ----- Finalizar un trabajo: sale de Notas y entra al Diario, en el día de hoy -----
  async function finalizar(n, botonSi) {
    const ahora = new Date();
    const fecha = claveFecha(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    botonSi.disabled = true;
    setEstado(z.estadoLista, "Finalizando…");
    try {
      const j = await llamarNotas("actividad_finalizar", { id: n.id, fecha });
      notas = notas.filter((x) => x.id !== n.id);
      if (z.editando && z.editando.id === n.id) cancelar();
      dibujarNotas(); // desaparece de su zona y de la lista de Notas
      // Si la actividad nació en el Diario, a ese recuerdo se le agregó la fecha de término
      if (diCargados && j && j.memoria) {
        diarios = diarios.map((x) => (x.id === j.memoria.id ? Object.assign({}, x, { descripcion: j.memoria.descripcion }) : x));
      }
      // La copia del día de hoy (con la fecha de inicio y la de término en su descripción)
      registrarTerminadoEnDiario(Object.assign(
        { id: n.id, nombre: n.nombre || "Sin nombre", fecha, descripcion: n.texto || "" },
        (j && j.copia) || {},
        { terminado: true }
      ));
      setEstado(z.estadoLista, (cfg.etiqueta === "Trabajo" ? "Trabajo finalizado" : "Tarea finalizada") + " ✓ (ya está en el Diario)", "ok");
    } catch (e) {
      botonSi.disabled = false;
      setEstado(z.estadoLista, "Error: " + e.message, "error");
    }
  }

  // ----- Cuadrito (misma apariencia que los cuadros de Ejercicio / Diario, con el color de la nota) -----
  function crearCuadrito(n, soloLectura) {
    const hex = hexDeColor(n.color);
    const c = document.createElement("div");
    c.className = "ej-chip ej-chip-resumen zona-cuadrito";
    c.style.setProperty("--fondo", hex);
    aplicarContraste(c, hex);
    c.title = n.nombre || "Sin nombre";
    const nombre = document.createElement("span");
    nombre.className = "ej-chip-nombre";
    nombre.textContent = n.nombre || "Sin nombre";
    c.appendChild(nombre);
    if (n.fecha) {
      const f = document.createElement("span");
      f.className = "ej-chip-fecha";
      f.textContent = String(n.fecha).split(" ")[0];
      c.appendChild(f);
    }
    const desc = document.createElement("span");
    desc.className = "ej-chip-desc";
    desc.textContent = n.texto || "";
    c.appendChild(desc);
    if (window.poloEsPendiente && window.poloEsPendiente(n.id)) {
      const m = document.createElement("span");
      m.className = "nota-sin-subir";
      m.textContent = "⏳ sin subir";
      m.title = "Guardada en este teléfono; se sube sola cuando haya internet";
      c.appendChild(m);
    }

    // Nota de otra zona (Pedidos de Yeso en Trabajo): solo se consulta, no se borra ni se finaliza desde aquí
    if (soloLectura) {
      c.classList.add("zona-cuadrito-extra");
      const tag = document.createElement("span");
      tag.className = "zona-cuadrito-tag";
      tag.textContent = "📦 " + nombreEtiqueta(n.etiqueta || "");
      c.appendChild(tag);
      c.tabIndex = 0;
      c.setAttribute("role", "button");
      c.setAttribute("aria-label", "Ver " + (n.nombre || "Sin nombre"));
      c.addEventListener("click", () => { if (vista) abrirVista(n, true); });
      c.addEventListener("keydown", (e) => {
        if (e.target === c && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          if (vista) abrirVista(n, true);
        }
      });
      return c;
    }

    const x = document.createElement("button");
    x.type = "button";
    x.className = "tarjeta-borrar";
    x.setAttribute("aria-label", "Eliminar");
    x.title = "Eliminar";
    x.textContent = "×";
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      borrar(n.id);
    });
    c.appendChild(x);
    c.appendChild(crearBotonFavorito(n)); // ☆/★: marcar como favorita (sin cambiar la etiqueta)

    if (cfg.finalizar) {
      const fin = document.createElement("button");
      fin.type = "button";
      fin.className = "zona-cuadrito-fin";
      fin.setAttribute("aria-label", "Marcar " + textoFin + " como finalizada");
      fin.title = "Marcar " + textoFin + " como finalizada";
      fin.textContent = "✔";
      fin.addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.confirm("¿Marcar como finalizada? Se quitará de " + nombreEtiqueta(cfg.etiqueta) + " y pasará al Diario con la fecha de hoy.")) {
          finalizar(n, fin);
        }
      });
      c.appendChild(fin);
    }

    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-label", (vista ? "Ver " : "Editar ") + (n.nombre || "Sin nombre"));
    c.addEventListener("click", (e) => {
      if (e.target.closest("button, input")) return;
      abrirTarjeta(n);
    });
    c.addEventListener("keydown", (e) => {
      if (e.target === c && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        abrirTarjeta(n);
      }
    });
    return c;
  }

  // ----- Lista de tarjetas (solo las de esta etiqueta) -----
  function crearTarjeta(n) {
    if (cfg.cuadritos) return crearCuadrito(n);
    const hex = hexDeColor(n.color);
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta-nota";
    tarjeta.style.setProperty("--fondo", hex);
    aplicarContraste(tarjeta, hex);
    const nombre = document.createElement("div");
    nombre.className = "tarjeta-nombre";
    nombre.textContent = n.nombre || "Sin nombre";
    tarjeta.appendChild(nombre);
    if (window.poloEsPendiente && window.poloEsPendiente(n.id)) {
      const m = document.createElement("div");
      m.className = "nota-sin-subir";
      m.textContent = "⏳ sin subir";
      tarjeta.appendChild(m);
    }
    if (n.identificador) {
      const meta = document.createElement("div");
      meta.className = "tarjeta-meta";
      const ident = document.createElement("span");
      ident.className = "tarjeta-ident";
      ident.title = "Identificador";
      ident.textContent = "#" + n.identificador;
      meta.appendChild(ident);
      tarjeta.appendChild(meta);
    }
    const fecha = document.createElement("div");
    fecha.className = "tarjeta-fecha";
    fecha.textContent = n.fecha;
    const texto = document.createElement("p");
    texto.className = "tarjeta-texto";
    texto.textContent = n.texto;
    const x = document.createElement("button");
    x.type = "button";
    x.className = "tarjeta-borrar";
    x.setAttribute("aria-label", "Eliminar");
    x.textContent = "×";
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      borrar(n.id);
    });
    tarjeta.append(fecha, texto, x, crearBotonFavorito(n));

    // Botón «Marcar tarea como finalizada»: pide confirmación y pasa el trabajo al Diario
    if (cfg.finalizar) {
      const fin = document.createElement("div");
      fin.className = "tarjeta-finalizar";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tarjeta-fin-btn";
      btn.textContent = "✔ Marcar " + textoFin + " como finalizada";
      const conf = document.createElement("div");
      conf.className = "tarjeta-fin-conf";
      conf.hidden = true;
      const aviso = document.createElement("p");
      aviso.className = "tarjeta-fin-aviso";
      aviso.textContent = "¿Seguro? Se quitará de " + nombreEtiqueta(cfg.etiqueta) + " y pasará al Diario con la fecha de hoy.";
      const si = document.createElement("button");
      si.type = "button";
      si.className = "tarjeta-fin-si";
      si.textContent = "Sí, finalizar";
      const no = document.createElement("button");
      no.type = "button";
      no.className = "tarjeta-fin-no";
      no.textContent = "Cancelar";
      conf.append(aviso, si, no);
      btn.addEventListener("click", () => {
        btn.hidden = true;
        conf.hidden = false;
      });
      no.addEventListener("click", () => {
        conf.hidden = true;
        btn.hidden = false;
      });
      si.addEventListener("click", () => finalizar(n, si));
      // Tocar esta zona no abre la nota
      fin.addEventListener("click", (e) => e.stopPropagation());
      fin.append(btn, conf);
      tarjeta.appendChild(fin);
    }

    // Tocar la tarjeta en cualquier zona abre su edición (la × sigue con su función)
    tarjeta.tabIndex = 0;
    tarjeta.setAttribute("role", "button");
    tarjeta.setAttribute("aria-label", (vista ? "Ver " : "Editar ") + (n.nombre || "Sin nombre"));
    tarjeta.addEventListener("click", (e) => {
      if (e.target.closest("button, input")) return;
      if (String(window.getSelection()).length) return; // si estaba seleccionando texto, no se abre
      abrirTarjeta(n);
    });
    tarjeta.addEventListener("keydown", (e) => {
      if (e.target === tarjeta && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        abrirTarjeta(n);
      }
    });
    return tarjeta;
  }

  // ----- Calendario propio de la zona (solo Actividades y Trabajo) -----
  // Cada día con notas de esta etiqueta (y de las de cfg.tambien) lleva un puntito; tocar un día filtra la lista.
  const calCuad = q(".zona-cal-cuad");
  const calMesSel = q(".zona-cal-mes");
  const calAnioSel = q(".zona-cal-anio");
  const calAnt = q(".zona-cal-ant");
  const calSig = q(".zona-cal-sig");
  const calFiltro = q(".zona-cal-filtro");
  if (calCuad) {
    MESES.forEach((nombre, i) => calMesSel.add(new Option(nombre, i)));
    for (let a = ANIO_MIN; a <= ANIO_MAX; a++) calAnioSel.add(new Option(a, a));
  }
  const etiquetasCal = [cfg.etiqueta].concat(cfg.tambien || []);
  // "dd/mm/aaaa hh:mm" -> "aaaa-mm-dd" ("" si no se entiende)
  function claveDeNota(n) {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(n.fecha || "").trim());
    return m ? `${m[3]}-${dos(m[2])}-${dos(m[1])}` : "";
  }
  function dibujarCalZona() {
    if (!calCuad) return;
    const conNotas = new Set();
    notas.forEach((n) => {
      if (etiquetasCal.includes(n.etiqueta || "General")) {
        const k = claveDeNota(n);
        if (k) conNotas.add(k);
      }
    });
    calMesSel.value = z.calMes;
    calAnioSel.value = z.calAnio;
    calAnt.disabled = z.calAnio === ANIO_MIN && z.calMes === 0;
    calSig.disabled = z.calAnio === ANIO_MAX && z.calMes === 11;
    calCuad.innerHTML = "";
    DIAS.forEach((d) => {
      const el = document.createElement("div");
      el.className = "cal-dia-semana";
      el.textContent = d;
      calCuad.appendChild(el);
    });
    const ahora = new Date();
    const primerDia = (new Date(z.calAnio, z.calMes, 1).getDay() + 6) % 7;
    const diasEnMes = new Date(z.calAnio, z.calMes + 1, 0).getDate();
    for (let i = 0; i < primerDia; i++) {
      const vacio = document.createElement("div");
      vacio.className = "cal-dia vacio";
      calCuad.appendChild(vacio);
    }
    for (let d = 1; d <= diasEnMes; d++) {
      const fecha = claveFecha(z.calAnio, z.calMes, d);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "cal-dia";
      el.textContent = d;
      el.dataset.fecha = fecha;
      if ((primerDia + d - 1) % 7 >= 5) el.classList.add("finde");
      if (d === ahora.getDate() && z.calMes === ahora.getMonth() && z.calAnio === ahora.getFullYear()) el.classList.add("hoy");
      if (fecha === z.calDia) el.classList.add("seleccionado");
      if (conNotas.has(fecha)) el.classList.add("con-datos");
      el.addEventListener("click", () => {
        z.calDia = z.calDia === fecha ? null : fecha; // tocar otra vez el mismo día quita el filtro
        z.dibujar();
      });
      calCuad.appendChild(el);
    }
    calFiltro.hidden = !z.calDia;
    if (z.calDia) q(".zona-cal-filtro-texto").textContent = "Mostrando: " + textoFecha(z.calDia);
  }
  function calCambiarMes(delta) {
    z.calMes += delta;
    if (z.calMes < 0) { z.calMes = 11; z.calAnio--; }
    if (z.calMes > 11) { z.calMes = 0; z.calAnio++; }
    z.calAnio = Math.max(ANIO_MIN, Math.min(ANIO_MAX, z.calAnio));
    dibujarCalZona();
  }
  if (calCuad) {
    calAnt.addEventListener("click", () => calCambiarMes(-1));
    calSig.addEventListener("click", () => calCambiarMes(1));
    calMesSel.addEventListener("change", () => { z.calMes = Number(calMesSel.value); dibujarCalZona(); });
    calAnioSel.addEventListener("change", () => { z.calAnio = Number(calAnioSel.value); dibujarCalZona(); });
    q(".zona-cal-hoy").addEventListener("click", () => {
      const h = new Date();
      z.calMes = h.getMonth();
      z.calAnio = h.getFullYear();
      dibujarCalZona();
    });
    q(".zona-cal-todas").addEventListener("click", () => { z.calDia = null; z.dibujar(); });
  }

  // Nota de un proyecto (Empresas/Proyectos) que lleva la etiqueta de esta zona: sale aquí también
  function crearCuadritoProyecto(d, nota) {
    const c = document.createElement("div");
    c.className = "ej-chip ej-chip-resumen zona-cuadrito zona-cuadrito-proy";
    c.title = (nota.nombre || "Sin nombre") + " — proyecto: " + (d.nombre || "");
    const nombre = document.createElement("span");
    nombre.className = "ej-chip-nombre";
    nombre.textContent = nota.nombre || "Sin nombre";
    c.appendChild(nombre);
    if (nota.fecha) {
      const f = document.createElement("span");
      f.className = "ej-chip-fecha";
      f.textContent = String(nota.fecha).split(" ")[0];
      c.appendChild(f);
    }
    const desc = document.createElement("span");
    desc.className = "ej-chip-desc";
    desc.textContent = npResumen(nota);
    c.appendChild(desc);
    const tag = document.createElement("span");
    tag.className = "zona-cuadrito-tag";
    tag.textContent = "🏢 " + (d.nombre || "Proyecto");
    c.appendChild(tag);
    const fin = document.createElement("button");
    fin.type = "button";
    fin.className = "zona-cuadrito-fin";
    fin.setAttribute("aria-label", "Marcar " + textoFin + " como finalizada");
    fin.title = "Marcar " + textoFin + " como finalizada";
    fin.textContent = "✔";
    fin.addEventListener("click", (e) => {
      e.stopPropagation();
      finalizarNotaProyecto(d, nota, fin, z.estadoLista);
    });
    c.appendChild(fin);
    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-label", "Abrir " + (nota.nombre || "Sin nombre") + " en el proyecto " + (d.nombre || ""));
    c.addEventListener("click", (e) => {
      if (e.target.closest("button, input")) return;
      irANotaProyecto(d, nota);
    });
    c.addEventListener("keydown", (e) => {
      if (e.target === c && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        irANotaProyecto(d, nota);
      }
    });
    return c;
  }

  z.dibujar = function () {
    z.lista.classList.toggle("zona-lista-cuadritos", !!cfg.cuadritos);
    z.lista.innerHTML = "";
    dibujarCalZona();
    const ordenadas = notasOrdenadas();
    // La zona de Favoritas se guía por la ⭐ de cada nota; las demás, por su etiqueta
    let lista = ordenadas.filter((n) => (cfg.favoritas ? !!n.favorito : (n.etiqueta || "General") === cfg.etiqueta));
    if (cfg.seccion === "notas-imp") lista = lista.filter((n) => !n.favorito); // las favoritas ya salen primero (zona de Favoritas)
    let extra = []; // notas de otras zonas que se reflejan aquí (solo con calendario y «tambien»; ya no se usa)
    if (calCuad && z.calDia) {
      lista = lista.filter((n) => claveDeNota(n) === z.calDia);
      extra = ordenadas.filter((n) => (cfg.tambien || []).includes(n.etiqueta) && claveDeNota(n) === z.calDia);
    }
    const deProyectos = cfg.pagina && !cfg.favoritas ? notasDeProyectosConEtiqueta(cfg.etiqueta) : [];
    // Si no hay nada, simplemente no se muestra ningún texto
    lista.forEach((n) => {
      const t = crearTarjeta(n);
      if (cfg.favoritas) t.classList.add("zona-cuadrito-favorita"); // se destacan en la primera fila
      z.lista.appendChild(t);
    });
    deProyectos.forEach((x) => z.lista.appendChild(crearCuadritoProyecto(x.d, x.n)));
    extra.forEach((n) => z.lista.appendChild(crearCuadrito(n, true)));
    if (cfg.pagina) {
      // El «+» para crear vive junto al nombre de la sección (se arma una sola vez, abajo)
    }
  };

  // Aviso de inicio de sesión o contenido, según la sesión (devuelve si hay sesión)
  z.actualizar = function () {
    const dentro = sesionVigente();
    z.sinSesion.hidden = dentro;
    z.contenido.hidden = !dentro;
    if (!dentro) {
      cerrarVista();
      cancelar();
    }
    return dentro;
  };

  z.valores = () => JSON.stringify([z.nombre.value, z.color, z.fecha.value, z.ident.value, z.texto.value, z.destino.value, z.tipo.value, z.etiquetaSel ? z.etiquetaSel.value : "", z.fav.checked]);
  z.sucio = () => !z.form.hidden && z.valores() !== z.snap;
  z.cancelar = cancelar;
  const cancelarConAviso = () => {
    if (!z.sucio() || window.confirm(MENSAJE_ABANDONAR)) cancelar();
  };

  z.nuevoBtn.addEventListener("click", () => mostrarForm(true));
  z.guardarBtn.addEventListener("click", guardar);
  z.form.querySelector(".zona-cancelar").addEventListener("click", cancelarConAviso);
  z.form.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancelarConAviso();
  });
  q(".zona-actualizar").addEventListener("click", () => {
    if (sesionVigente()) {
      cargarNotasZonas();
      if (cfg.pagina) cargarEmpresas(); // las notas de proyectos con esta etiqueta también se vuelven a leer
    } else z.actualizar();
  });
  z.recargar = () => q(".zona-actualizar").click();
  // Como Deudas y Bazar: la ventana para escribir flota sobre la caja de la página
  if (cfg.pagina) {
    cont.classList.add("zona-pagina");
    z.form.classList.add("modo-editar");
    const caja = cont.closest(".notas-caja");
    if (caja) caja.appendChild(z.form);
  }
  q(".zona-ir-login").addEventListener("click", abrirLateral);

  // Botón «+» pequeño, a la derecha del nombre de la sección (el título de su división o, si no hay, el de la página)
  if (cfg.pagina && !cfg.sinMas) {
    const mas = document.createElement("button");
    mas.type = "button";
    mas.className = "zona-mas-titulo";
    mas.textContent = "+";
    mas.title = cfg.crear.replace(/^\+\s*/, "");
    mas.setAttribute("aria-label", mas.title);
    mas.addEventListener("click", () => { if (sesionVigente()) mostrarForm(true); else abrirLateral(); });
    const prev = cont.previousElementSibling;
    const divTitulo = prev && prev.classList.contains("bazar-division") ? prev.querySelector(".bazar-division-titulo") : null;
    if (divTitulo) {
      divTitulo.after(mas);
    } else {
      const caja = cont.closest(".notas-caja");
      const h2 = caja && caja.querySelector(".notas-cabecera h2");
      if (h2) {
        const fila = document.createElement("div");
        fila.className = "zona-titulo-fila";
        h2.replaceWith(fila);
        fila.append(h2, mas);
      }
    }
  }
  return z;
}

const zonas = ZONAS_ETIQUETA.map(crearZonaEtiqueta);

// Notas de los proyectos (Empresas/Proyectos) que llevan una etiqueta: [{ d: proyecto, n: nota }]
function notasDeProyectosConEtiqueta(etiqueta) {
  let lista;
  try { lista = empresas; } catch (e) { return []; } // la lista de proyectos aún no se crea
  const r = [];
  (Array.isArray(lista) ? lista : []).forEach((d) => {
    (Array.isArray(d.notas) ? d.notas : []).forEach((n) => {
      if (n.etiqueta === etiqueta) r.push({ d, n });
    });
  });
  return r;
}
// Si los proyectos aún no se leyeron, se leen para que sus notas con etiqueta salgan en Actividades y Trabajo
let zonasLeyendoEmpresas = false;
async function asegurarEmpresasEnZonas() {
  if (!sesionVigente() || zonasLeyendoEmpresas) return;
  let ya = false;
  try { ya = emCargadas; } catch (e) {}
  if (ya) return;
  zonasLeyendoEmpresas = true;
  try { await cargarEmpresas(); } finally { zonasLeyendoEmpresas = false; }
  dibujarTareasInicio();
}
// Tocar una nota de proyecto en Actividades/Trabajo: se abre en su proyecto, lista para modificarla
function irANotaProyecto(d, nota) {
  mostrarSeccion("seccion-empresas");
  if (document.getElementById("seccion-empresas").hidden) return; // el usuario decidió no salir
  abrirDetalleEm(d);
  abrirNotasProy();
  abrirFormNp(nota);
}
let cargandoZonas = false;

// ---------- Inicio: las Tareas por Terminar (etiqueta «Actividades») en fila, debajo de «Notas Polo» ----------
// Se ve solo en el menú principal. Incluye las notas de esa zona y las notas de proyectos con la misma etiqueta.
function dibujarTareasInicio() {
  try {
    const caja = document.getElementById("inicio-tareas");
    const fila = document.getElementById("inicio-tareas-fila");
    if (!caja || !fila) return;
    fila.innerHTML = "";
    if (!sesionVigente()) { caja.hidden = true; return; }
    const items = notasOrdenadas()
      .filter((n) => (n.etiqueta || "General") === "Actividades")
      .map((n) => ({ titulo: n.nombre || "Sin nombre", resumen: resumenCorto(String(n.texto || ""), 70), proyecto: "" }));
    notasDeProyectosConEtiqueta("Actividades").forEach((x) =>
      items.push({ titulo: x.n.nombre || "Sin nombre", resumen: resumenCorto(npResumen(x.n), 70), proyecto: x.d.nombre || "Proyecto" })
    );
    items.forEach((it) => {
      const b = nvCrearChip(it.titulo, "", it.resumen, "", "inicio-tarea");
      if (it.proyecto) b.title += " — proyecto: " + it.proyecto;
      b.setAttribute("aria-label", "Pendiente: " + it.titulo + ". Abrir Pendientes");
      b.addEventListener("click", () => mostrarSeccion("seccion-tareas-pend"));
      fila.appendChild(b);
    });
    caja.hidden = !items.length;
  } catch (e) {
    /* la página aún se está armando: se vuelve a dibujar más tarde */
  }
}
// Dibuja lo que ya hay y, si hace falta, lee las notas (y los proyectos) para tenerlas a la vista en el inicio
function actualizarTareasInicio() {
  try {
    if (document.body.classList.contains("en-seccion")) return;
    dibujarTareasInicio();
    if (!sesionVigente()) return;
    if (!notasCargadas && !cargandoZonas) cargarNotasZonas();
    asegurarEmpresasEnZonas().then(dibujarTareasInicio, () => {});
  } catch (e) {
    /* se vuelve a intentar la próxima vez */
  }
}

// Lee las notas de la hoja (las mismas que usa el panel de Notas) y redibuja todo
async function cargarNotasZonas() {
  if (cargandoZonas) return;
  cargandoZonas = true;
  zonas.forEach((z) => setEstado(z.estadoLista, "Cargando…"));
  try {
    const j = await llamarNotas("nota_listar");
    notas = normalizarNotas(j.notas);
    notasCargadas = true;
    dibujarNotas();
    dibujarTareasInicio();
    zonas.forEach((z) => setEstado(z.estadoLista, ""));
  } catch (e) {
    zonas.forEach((z) => setEstado(z.estadoLista, "Error: " + e.message, "error"));
  } finally {
    cargandoZonas = false;
  }
}

function dibujarZonasEtiqueta() {
  zonas.forEach((z) => z.dibujar());
  dibujarTareasInicio(); // y la fila de tareas del inicio
}

// Se llama cuando cambia la sesión (desde actualizarPanelNotas)
function actualizarZonasEtiqueta() {
  const dentro = sesionVigente();
  zonas.forEach((z) => z.actualizar());
  if (!dentro) {
    notasCargadas = false;
    notas = [];
    dibujarZonasEtiqueta();
  } else if (!notasCargadas && zonas.some((z) => !z.seccion.hidden)) {
    cargarNotasZonas();
  }
  actualizarTareasInicio(); // y la fila de tareas del inicio (lee las notas si hace falta)
}

// Botón «Juegos» de la barra lateral: es un enlace que abre directo la página de juegos en otra pestaña/ventana
(function botonJuegos() {
  const a = document.getElementById("btn-juegos");
  const url = (typeof CONFIG !== "undefined" && CONFIG.JUEGOS_URL) || "";
  if (url) a.href = url;
  a.addEventListener("click", (e) => {
    if (!url) { e.preventDefault(); alert("Falta JUEGOS_URL en config.js"); return; }
    cerrarLateral();
  });
})();

// Al abrir una de estas secciones se muestra su zona (y se leen las notas si aún no se han leído)
botonesMenu.forEach((b) =>
  b.addEventListener("click", () => {
    const z = zonas.find((x) => (x.cfg.en || x.cfg.seccion) === b.dataset.seccion);
    if (!z) return;
    if (z.actualizar() && !notasCargadas) cargarNotasZonas();
    else z.dibujar();
  })
);

// ---------- Color del día (recuadro del calendario y fondo del panel) ----------
// Usa los mismos colores que las notas. El color de cada día se guarda en la hoja «Colores».
const popColores = document.getElementById("pop-colores");
const popMasColores = document.getElementById("pop-mas-colores");
const popPaleta = document.getElementById("pop-paleta");
const popPaletaFamilias = document.getElementById("pop-paleta-familias");
const popPersonal = document.getElementById("pop-personal");
const popColorPersonal = document.getElementById("pop-color-personal");
const popColorQuitar = document.getElementById("pop-color-quitar");
const popColorEstado = document.getElementById("pop-color-estado");

// Pinta el panel con el color del día (sin color = negro de siempre) y marca la muestra elegida
function pintarPanelDia(valor) {
  const c = String(valor || "").trim();
  const hex = c ? hexDeColor(c) : "";
  if (hex) {
    const oscuro = esColorOscuro(hex);
    popover.style.setProperty("--pop-fondo", hex);
    popover.style.setProperty("--pop-titulo", oscuro ? "#ffffff" : "#2b2140");
    popover.style.setProperty("--pop-cierre", oscuro ? "#f0eafc" : "#4a3f66");
  } else {
    ["--pop-fondo", "--pop-titulo", "--pop-cierre"].forEach((p) => popover.style.removeProperty(p));
  }
  let enMuestra = false;
  document.querySelectorAll("#pop-color .color-op").forEach((b) => {
    const activo = !!c && b.dataset.color.toLowerCase() === c.toLowerCase();
    if (activo) enMuestra = true;
    b.classList.toggle("elegido", activo);
    b.setAttribute("aria-checked", activo ? "true" : "false");
  });
  popColorPersonal.value = hex || "#ffffff";
  popPersonal.classList.toggle("elegido", !!c && !enMuestra);
  popColorQuitar.hidden = !c;
}

function plegarPaletaDia() {
  popPaleta.hidden = true;
  popMasColores.setAttribute("aria-expanded", "false");
  popMasColores.textContent = "Más colores ▾";
}

// Guarda el color de un día en la hoja «Colores» (color vacío = quitarlo)
async function guardarColorDia(fecha, color) {
  if (!configurado()) throw new Error("Falta configurar config.js");
  const idToken = credencialVigente();
  if (!idToken) {
    abrirLateral();
    throw new Error("Inicia sesión con Google para guardar");
  }
  // text/plain evita el "preflight" de CORS con Apps Script
  const r = await fetch(CONFIG.APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ token: CONFIG.TOKEN, idToken, accion: "calendario_color", fecha, color }),
  });
  const j = await leerJsonRespuesta(r);
  sesionRechazada(j);
  if (!j.ok) throw new Error(j.error || "Error al guardar");
}

let secuenciaColorDia = 0;
// Cambia el color del día: se ve al instante y, si no se puede guardar, vuelve al anterior
async function cambiarColorDia(fecha, valor) {
  const anterior = String((datos[fecha] || {}).color || "");
  const orden = ++secuenciaColorDia;
  datos[fecha] = datos[fecha] || {};
  datos[fecha].color = valor;
  pintarPanelDia(valor);
  dibujarCalendario();
  setEstado(popColorEstado, "Guardando…");
  try {
    await guardarColorDia(fecha, valor);
    calGuardarCopia();
    if (orden === secuenciaColorDia) setEstado(popColorEstado, "Guardado ✓", "ok");
  } catch (e) {
    if (orden !== secuenciaColorDia) return;
    datos[fecha] = datos[fecha] || {};
    datos[fecha].color = anterior;
    if (seleccion === fecha) pintarPanelDia(anterior);
    dibujarCalendario();
    setEstado(popColorEstado, "Error: " + e.message, "error");
  }
}

function muestraColorDia(valor, hex, titulo) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "color-op";
  b.dataset.color = valor;
  b.title = titulo;
  b.setAttribute("role", "radio");
  b.setAttribute("aria-label", titulo);
  b.style.background = hex;
  b.addEventListener("click", () => {
    if (seleccion) cambiarColorDia(seleccion, valor);
  });
  return b;
}
COLORES_NOTA.forEach((c) => popColores.appendChild(muestraColorDia(c.nombre, c.hex, c.nombre)));
PALETA_COLORES.forEach((f) => {
  const fila = document.createElement("div");
  fila.className = "paleta-fila";
  const nombre = document.createElement("span");
  nombre.className = "paleta-nombre";
  nombre.textContent = f.titulo;
  const grupo = document.createElement("div");
  grupo.className = "notas-colores";
  grupo.setAttribute("role", "radiogroup");
  grupo.setAttribute("aria-label", f.titulo);
  f.colores.forEach((hex) => grupo.appendChild(muestraColorDia(hex, hex, f.titulo + " " + hex)));
  fila.append(nombre, grupo);
  popPaletaFamilias.appendChild(fila);
});
// Selector libre: mientras se arrastra solo se ve; el color se guarda al soltar
popColorPersonal.addEventListener("input", () => pintarPanelDia(popColorPersonal.value.toLowerCase()));
popColorPersonal.addEventListener("change", () => {
  if (seleccion) cambiarColorDia(seleccion, popColorPersonal.value.toLowerCase());
});
popColorQuitar.addEventListener("click", () => {
  if (seleccion) cambiarColorDia(seleccion, "");
});
popMasColores.addEventListener("click", () => {
  const abrir = popPaleta.hidden;
  popPaleta.hidden = !abrir;
  popMasColores.setAttribute("aria-expanded", abrir ? "true" : "false");
  popMasColores.textContent = abrir ? "Menos colores ▴" : "Más colores ▾";
});

