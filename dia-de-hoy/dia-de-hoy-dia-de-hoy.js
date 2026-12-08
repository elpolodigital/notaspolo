// Día de Hoy (zona nueva e independiente: carpeta dia-de-hoy/). Ya NO muestra todo lo anotado hoy en las demás zonas.
// Reúne tres cosas: Diario y Ejercicio (que se abren desde aquí) y las Notas del día (que viven en esta misma zona).
// Usa lo que ya existe en app.js: sesionVigente, llamarNotasRed y mostrarSeccion. Datos: hoja «Notas del Dia» (ver dia-de-hoy.gs).
(function () {
  "use strict";
  var seccion = document.getElementById("seccion-dia");
  var raiz = document.getElementById("dh-raiz");
  var btnActualizar = document.getElementById("dh-actualizar");
  if (!seccion || !raiz) return;

  var E = { notas: [], cargado: false, cargando: false, error: "", fecha: hoy() };

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function boton(txt, cls, fn) { var b = el("button", cls || "notas-btn notas-btn-sec", txt); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function dos(n) { return n < 10 ? "0" + n : String(n); }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }
  function mover(f, dias) {
    var p = f.split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + dias);
    return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  }
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function fechaLarga(f) {
    var p = f.split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var t = DIAS[d.getDay()] + " " + d.getDate() + " de " + MESES[d.getMonth()] + " de " + d.getFullYear();
    return t.charAt(0).toUpperCase() + t.slice(1) + (f === hoy() ? " (hoy)" : "");
  }
  function sesionOk() { return typeof sesionVigente === "function" && sesionVigente(); }
  function api(accion, extra, limite) { return llamarNotasRed(accion, extra || {}, limite || 30000); }
  function nuevoId() { return String(Date.now()); }

  async function cargar() {
    if (!sesionOk()) { E.cargado = false; E.notas = []; dibujar(); return; }
    E.cargando = true; E.error = "";
    dibujar();
    try {
      var j = await api("dia_notas_listar", {}, 20000);
      E.notas = Array.isArray(j.notas) ? j.notas : [];
      E.cargado = true;
    } catch (e) { E.error = e.message || String(e); }
    E.cargando = false;
    dibujar();
  }

  function dibujar() {
    raiz.textContent = "";
    // Los accesos a Diario y Ejercicio no necesitan datos: siempre se ven
    var tres = el("div", "dh-tres");
    function acceso(emoji, texto, fn, on) {
      var b = el("button", "dh-acceso" + (on ? " on" : "")); b.type = "button";
      b.appendChild(el("span", "", emoji)); b.appendChild(el("span", "", texto));
      b.onclick = fn; return b;
    }
    tres.appendChild(acceso("\uD83D\uDCD3", "Diario", function () { if (typeof mostrarSeccion === "function") mostrarSeccion("seccion-diario"); }));
    tres.appendChild(acceso("\uD83D\uDCAA", "Ejercicio", function () { if (typeof mostrarSeccion === "function") mostrarSeccion("seccion-ejercicio"); }));
    tres.appendChild(acceso("\uD83D\uDCDD", "Notas del día", function () { E.fecha = hoy(); dibujar(); }, true));
    raiz.appendChild(tres);

    var zona = el("div", "dh-panel");
    raiz.appendChild(zona);
    if (!sesionOk()) {
      var av = el("div", "dh-aviso");
      av.appendChild(el("p", "", "Inicia sesión con tu cuenta de Google para ver y guardar tus notas del día."));
      av.appendChild(boton("Iniciar sesión", "notas-btn", function () { var b = document.getElementById("btn-menu-lateral"); if (b) b.click(); }));
      zona.appendChild(av);
      return;
    }
    if (E.cargando && !E.cargado) { zona.appendChild(el("p", "dh-vacio", "Cargando…")); return; }
    if (E.error && !E.cargado) {
      zona.appendChild(el("p", "dh-estado error", "Error: " + E.error));
      zona.appendChild(el("p", "dh-estado", "Si es la primera vez, revisa que pegaste dia-de-hoy.gs en el Apps Script, que agregaste las 3 líneas en doPostInterno_ y que publicaste una nueva versión."));
      zona.appendChild(boton("Reintentar", "notas-btn", cargar));
      return;
    }
    if (E.error) zona.appendChild(el("p", "dh-estado error", "Error: " + E.error));

    // Fecha: ‹ día anterior | fecha | día siguiente › y «Hoy»
    var fila = el("div", "dh-fecha");
    fila.appendChild(boton("\u2039", "dh-nav", function () { E.fecha = mover(E.fecha, -1); dibujar(); }));
    fila.appendChild(el("h3", "", fechaLarga(E.fecha)));
    var sel = el("input", "dh-input"); sel.type = "date"; sel.value = E.fecha; sel.setAttribute("aria-label", "Elegir día");
    sel.onchange = function () { if (sel.value) { E.fecha = sel.value; dibujar(); } };
    fila.appendChild(sel);
    fila.appendChild(boton("Hoy", "dh-nav", function () { E.fecha = hoy(); dibujar(); }));
    fila.appendChild(boton("\u203A", "dh-nav", function () { E.fecha = mover(E.fecha, 1); dibujar(); }));
    zona.appendChild(fila);

    var barra = el("div", "dh-fecha");
    barra.appendChild(boton("+ Agregar nota", "notas-btn", function () { formNota(null); }));
    zona.appendChild(barra);

    var lista = el("div", "dh-notas");
    var delDia = E.notas.filter(function (n) { return n.fecha === E.fecha; }).sort(function (a, b) { return Number(b.id) - Number(a.id); });
    delDia.forEach(function (n) {
      var b = el("button", "dh-nota"); b.type = "button";
      b.appendChild(el("b", "", n.titulo || "Nota sin título"));
      if (n.texto) b.appendChild(el("span", "", n.texto.length > 220 ? n.texto.slice(0, 220) + "…" : n.texto));
      b.onclick = function () { formNota(n); };
      lista.appendChild(b);
    });
    if (!delDia.length) lista.appendChild(el("p", "dh-vacio", "Sin notas para este día."));
    zona.appendChild(lista);
  }

  function formNota(nota) {
    var fondo = el("div", "dh-fondo"), caja = el("div", "dh-modal");
    caja.setAttribute("role", "dialog"); caja.setAttribute("aria-modal", "true");
    caja.appendChild(el("h3", "", nota ? "Editar nota" : "Agregar nota"));
    fondo.appendChild(caja); seccion.appendChild(fondo);
    function tecla(ev) { if (ev.key === "Escape") cerrar(); }
    function cerrar() { document.removeEventListener("keydown", tecla); fondo.remove(); }
    document.addEventListener("keydown", tecla);

    var titulo = el("input", "dh-input"); titulo.type = "text"; titulo.maxLength = 200; titulo.placeholder = "Título (opcional)"; titulo.value = (nota && nota.titulo) || "";
    var texto = el("textarea", "dh-area"); texto.maxLength = 40000; texto.placeholder = "Escribe la nota aquí…"; texto.value = (nota && nota.texto) || "";
    var fecha = el("input", "dh-input"); fecha.type = "date"; fecha.value = nota ? nota.fecha : E.fecha;
    function campo(t, c) { var l = el("label", "dh-campo", t); l.appendChild(c); return l; }
    caja.appendChild(campo("Título", titulo));
    caja.appendChild(campo("Nota", texto));
    caja.appendChild(campo("Día", fecha));
    var estado = el("span", "dh-estado");
    var pie = el("div", "dh-pie");
    var guardar = boton(nota ? "Guardar cambios" : "Guardar", "notas-btn");
    pie.appendChild(guardar);
    pie.appendChild(boton("Cancelar", "notas-btn notas-btn-sec", cerrar));
    pie.appendChild(el("span", "dh-espacio"));
    var borrar = null;
    if (nota) { borrar = boton("Eliminar", "notas-btn notas-btn-sec dh-peligro"); pie.appendChild(borrar); }
    caja.appendChild(estado); caja.appendChild(pie);
    texto.focus();
    function ocupado(si) { guardar.disabled = si; if (borrar) borrar.disabled = si; }

    guardar.onclick = async function () {
      if (!titulo.value.trim() && !texto.value.trim()) { estado.className = "dh-estado error"; estado.textContent = "Escribe un título o el texto de la nota"; return; }
      if (!fecha.value) { estado.className = "dh-estado error"; estado.textContent = "Elige un día"; return; }
      ocupado(true); estado.className = "dh-estado"; estado.textContent = "Guardando…";
      var datos = { id: nota ? nota.id : nuevoId(), fecha: fecha.value, titulo: titulo.value.trim(), texto: texto.value.trim() };
      try {
        await api("dia_nota_guardar", datos);
        if (nota) Object.assign(nota, datos); else E.notas.push(datos);
        E.fecha = datos.fecha; // se muestra el día en el que quedó la nota
        cerrar(); dibujar();
      } catch (e) { estado.className = "dh-estado error"; estado.textContent = "Error: " + (e.message || e); ocupado(false); }
    };
    if (borrar) borrar.onclick = async function () {
      if (!confirm("¿Eliminar esta nota?")) return;
      ocupado(true);
      try {
        await api("dia_nota_borrar", { id: nota.id });
        E.notas = E.notas.filter(function (n) { return n.id !== nota.id; });
        cerrar(); dibujar();
      } catch (e) { estado.className = "dh-estado error"; estado.textContent = "Error: " + (e.message || e); ocupado(false); }
    };
  }

  // ---------- entrar a la zona (el menú solo muestra u oculta la sección) ----------
  if (btnActualizar) btnActualizar.onclick = cargar;
  var visible = false;
  function revisar() {
    var ahora = !seccion.hidden;
    if (ahora && !visible) {
      E.fecha = hoy(); // al entrar siempre se ve el día de hoy
      if (!sesionOk()) { E.cargado = false; E.notas = []; dibujar(); }
      else if (!E.cargado) cargar();
      else dibujar();
    }
    if (!ahora && visible) {
      seccion.querySelectorAll(".dh-fondo").forEach(function (f) { f.remove(); });
      if (!sesionOk()) { E.cargado = false; E.notas = []; }
    }
    visible = ahora;
  }
  new MutationObserver(revisar).observe(seccion, { attributes: true, attributeFilter: ["hidden"] });
  revisar();
})();
