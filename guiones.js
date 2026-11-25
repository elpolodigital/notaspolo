// Guiones: organizador de canales de YouTube (cada canal con zona de Notas y zona de Guiones).
// Archivo independiente: no toca app.js. Los datos viven en este dispositivo (localStorage) y tienen respaldo en JSON.
(function () {
  "use strict";
  var seccion = document.getElementById("seccion-guiones");
  var raiz = document.getElementById("gz-raiz");
  if (!seccion || !raiz) return;

  var KEY = "polo-guiones-v1";
  var ESTADOS = ["Idea", "Escribiendo", "Listo", "Grabado", "Publicado"];
  var COLORES = ["#e5484d", "#f08c00", "#e5b800", "#2f9e44", "#12b5a6", "#2f7de1", "#7048e8", "#d63ec2", "#868e96"];
  var EMOJIS = ["📺", "🎮", "🎬", "🎵", "🧠", "😂", "📚", "🍳", "🕯️", "💃", "🌍", "⭐"];

  var D = cargar();
  var ui = { canal: D.sel, zona: "guiones", item: null, filtro: "", estado: "" };
  var temporizador = null;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function cargar() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (d && Array.isArray(d.canales)) return d;
    } catch (e) {}
    return { canales: [], sel: null };
  }
  function guardar(estado) {
    D.sel = ui.canal;
    try { localStorage.setItem(KEY, JSON.stringify(D)); if (estado) estado.textContent = "✓ Guardado"; }
    catch (e) { if (estado) estado.textContent = "No se pudo guardar (almacenamiento lleno)"; }
  }
  function canalActual() { return D.canales.filter(function (c) { return c.id === ui.canal; })[0] || null; }
  function hoy() { return new Date().toLocaleDateString("es-MX"); }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function boton(txt, cls, fn) {
    var b = el("button", cls || "notas-btn notas-btn-sec", txt);
    b.type = "button";
    if (fn) b.onclick = fn;
    return b;
  }
  function palabras(t) { var m = String(t || "").trim().match(/\S+/g); return m ? m.length : 0; }

  // ---------- Dibujo ----------
  function dibujar() {
    raiz.textContent = "";
    var caja = el("div", "gz-caja");
    caja.appendChild(columnaCanales());
    caja.appendChild(panelCanal());
    raiz.appendChild(caja);
  }

  function columnaCanales() {
    var col = el("aside", "gz-canales");
    var cab = el("div", "gz-canales-cab");
    cab.appendChild(boton("+ Canal", "notas-btn", nuevoCanal));
    var buscar = el("input", "gz-buscar");
    buscar.type = "search";
    buscar.placeholder = "Buscar canal…";
    buscar.value = ui.filtro;
    buscar.setAttribute("aria-label", "Buscar canal");
    cab.appendChild(buscar);
    col.appendChild(cab);
    var lista = el("div", "gz-lista");
    col.appendChild(lista);
    function pintar() {
      lista.textContent = "";
      var f = ui.filtro.trim().toLowerCase();
      var vis = D.canales.filter(function (c) { return !f || c.nombre.toLowerCase().indexOf(f) >= 0; });
      vis.forEach(function (c) {
        var b = el("button", "gz-canal" + (c.id === ui.canal ? " on" : ""));
        b.type = "button";
        b.style.setProperty("--gz-c", c.color);
        b.appendChild(el("span", "gz-canal-e", c.emoji));
        var t = el("span", "gz-canal-t");
        t.appendChild(el("b", "", c.nombre || "Sin nombre"));
        t.appendChild(el("small", "", c.guiones.length + " guion(es) · " + c.notas.length + " nota(s)"));
        b.appendChild(t);
        b.onclick = function () { ui.canal = c.id; ui.item = null; guardar(); dibujar(); };
        lista.appendChild(b);
      });
      if (!vis.length) lista.appendChild(el("p", "gz-vacio", D.canales.length ? "Ningún canal coincide." : "Aún no hay canales. Pulsa «+ Canal»."));
    }
    buscar.oninput = function () { ui.filtro = buscar.value; pintar(); };
    pintar();
    col.appendChild(respaldo());
    return col;
  }

  function nuevoCanal() {
    var c = { id: uid(), nombre: "", emoji: EMOJIS[D.canales.length % EMOJIS.length], color: COLORES[D.canales.length % COLORES.length], desc: "", notas: [], guiones: [] };
    D.canales.unshift(c);
    ui.canal = c.id; ui.item = null; ui.zona = "guiones"; ui.filtro = "";
    guardar(); dibujar();
    var n = raiz.querySelector(".gz-nombre"); if (n) n.focus();
  }

  function respaldo() {
    var d = el("details", "gz-resp");
    d.appendChild(el("summary", "", "💾 Respaldo"));
    d.appendChild(el("p", "gz-nota", "Tus datos viven en este navegador. Genera el JSON y guárdalo en un archivo tuyo de vez en cuando."));
    var ta = el("textarea", "gz-resp-ta");
    ta.placeholder = "Respaldo en JSON";
    d.appendChild(ta);
    var fila = el("div", "gz-fila");
    fila.appendChild(boton("Generar", "notas-btn notas-btn-sec", function () { ta.value = JSON.stringify(D); ta.select(); }));
    fila.appendChild(boton("Importar", "notas-btn notas-btn-sec", function () {
      try {
        var x = JSON.parse(ta.value);
        if (!x || !Array.isArray(x.canales)) throw new Error("x");
        if (!confirm("Esto reemplaza los canales de este dispositivo. ¿Continuar?")) return;
        D = x; ui.canal = D.sel || (D.canales[0] && D.canales[0].id) || null; ui.item = null;
        guardar(); dibujar();
      } catch (e) { alert("El respaldo no es válido"); }
    }));
    d.appendChild(fila);
    return d;
  }

  function panelCanal() {
    var c = canalActual();
    var p = el("section", "gz-panel");
    if (!c) {
      p.appendChild(el("p", "gz-vacio", D.canales.length ? "Elige un canal de la lista." : "Crea tu primer canal para empezar: cada uno tendrá su zona de notas y su zona de guiones."));
      return p;
    }
    var estado = el("span", "gz-estado");
    // Ficha del canal
    var ficha = el("div", "gz-ficha");
    var emo = el("select", "gz-emoji"); emo.setAttribute("aria-label", "Emoji del canal");
    EMOJIS.concat(c.emoji && EMOJIS.indexOf(c.emoji) < 0 ? [c.emoji] : []).forEach(function (e) { var o = el("option", "", e); o.value = e; if (e === c.emoji) o.selected = true; emo.appendChild(o); });
    emo.onchange = function () { c.emoji = emo.value; guardar(estado); refrescarLista(); };
    var nom = el("input", "gz-nombre"); nom.value = c.nombre; nom.maxLength = 80; nom.placeholder = "Nombre del canal";
    nom.oninput = function () { c.nombre = nom.value; guardar(estado); refrescarLista(); };
    ficha.appendChild(emo); ficha.appendChild(nom);
    var cols = el("div", "gz-colores");
    COLORES.forEach(function (k) {
      var b = el("button", "gz-color" + (k === c.color ? " on" : "")); b.type = "button"; b.style.background = k; b.setAttribute("aria-label", "Color " + k);
      b.onclick = function () { c.color = k; guardar(estado); dibujar(); };
      cols.appendChild(b);
    });
    ficha.appendChild(cols);
    p.appendChild(ficha);
    var desc = el("textarea", "gz-desc"); desc.rows = 2; desc.value = c.desc || ""; desc.placeholder = "De qué trata el canal, público, frecuencia de subida…";
    desc.oninput = function () { c.desc = desc.value; guardar(estado); };
    p.appendChild(desc);

    // Zonas
    var tabs = el("div", "gz-tabs");
    [["guiones", "🎬 Guiones", c.guiones.length], ["notas", "📝 Notas", c.notas.length]].forEach(function (z) {
      var b = el("button", "gz-tab" + (ui.zona === z[0] ? " on" : ""), z[1] + " (" + z[2] + ")");
      b.type = "button";
      b.onclick = function () { ui.zona = z[0]; ui.item = null; ui.estado = ""; dibujar(); };
      tabs.appendChild(b);
    });
    p.appendChild(tabs);
    p.appendChild(zona(c, estado));

    var pie = el("div", "gz-fila gz-pie");
    pie.appendChild(estado);
    pie.appendChild(boton("Eliminar canal", "notas-btn notas-btn-sec gz-peligro", function () {
      if (!confirm("¿Eliminar «" + (c.nombre || "este canal") + "» con todas sus notas y guiones?")) return;
      D.canales = D.canales.filter(function (x) { return x.id !== c.id; });
      ui.canal = D.canales[0] ? D.canales[0].id : null; ui.item = null; guardar(); dibujar();
    }));
    p.appendChild(pie);
    return p;
  }

  function refrescarLista() {
    var l = raiz.querySelector(".gz-lista"); if (!l) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(function () {
      var f = raiz.querySelector(".gz-buscar");
      var antes = document.activeElement;
      var col = raiz.querySelector(".gz-canales");
      var nueva = columnaCanales();
      col.replaceWith(nueva);
      if (antes && antes.focus && document.body.contains(antes)) antes.focus();
    }, 400);
  }

  function zona(c, estado) {
    var esG = ui.zona === "guiones";
    var arr = esG ? c.guiones : c.notas;
    var z = el("div", "gz-zona");
    var lista = el("div", "gz-items");
    var barra = el("div", "gz-fila");
    barra.appendChild(boton(esG ? "+ Guion" : "+ Nota", "notas-btn", function () {
      var it = { id: uid(), t: "", txt: "", f: hoy() };
      if (esG) it.estado = "Idea";
      arr.unshift(it); ui.item = it.id; guardar(estado); dibujar();
      var t = raiz.querySelector(".gz-titulo"); if (t) t.focus();
    }));
    if (esG) {
      var sel = el("select", "gz-filtro"); sel.setAttribute("aria-label", "Filtrar por estado");
      [""].concat(ESTADOS).forEach(function (e) { var o = el("option", "", e || "Todos"); o.value = e; if (e === ui.estado) o.selected = true; sel.appendChild(o); });
      sel.onchange = function () { ui.estado = sel.value; dibujar(); };
      barra.appendChild(sel);
    }
    z.appendChild(barra);
    var vis = arr.filter(function (i) { return !esG || !ui.estado || i.estado === ui.estado; });
    vis.forEach(function (i) {
      var b = el("button", "gz-item" + (i.id === ui.item ? " on" : "")); b.type = "button";
      b.appendChild(el("b", "", i.t || (esG ? "Guion sin título" : "Nota sin título")));
      b.appendChild(el("small", "", (esG ? i.estado + " · " + palabras(i.txt) + " palabras · " : "") + i.f));
      b.onclick = function () { ui.item = i.id; dibujar(); };
      lista.appendChild(b);
    });
    if (!vis.length) lista.appendChild(el("p", "gz-vacio", esG ? "Sin guiones todavía." : "Sin notas todavía."));
    z.appendChild(lista);

    var it = arr.filter(function (i) { return i.id === ui.item; })[0];
    if (it) z.appendChild(editor(c, arr, it, esG, estado));
    return z;
  }

  function editor(c, arr, it, esG, estado) {
    var e = el("div", "gz-editor");
    var t = el("input", "gz-titulo"); t.value = it.t; t.maxLength = 120; t.placeholder = esG ? "Título del guion / video" : "Título de la nota";
    var cuerpo = el("textarea", "gz-texto"); cuerpo.value = it.txt; cuerpo.placeholder = esG ? "Escribe el guion aquí…" : "Escribe la nota aquí…";
    var info = el("span", "gz-info");
    function contar() { var n = palabras(cuerpo.value); info.textContent = esG ? n + " palabras · ≈ " + Math.max(0, Math.round(n / 150 * 10) / 10) + " min hablado" : n + " palabras"; }
    t.oninput = function () { it.t = t.value; guardar(estado); };
    cuerpo.oninput = function () { it.txt = cuerpo.value; contar(); guardar(estado); };
    e.appendChild(t);
    if (esG) {
      var s = el("select", "gz-estado-sel"); s.setAttribute("aria-label", "Estado del guion");
      ESTADOS.forEach(function (x) { var o = el("option", "", x); o.value = x; if (x === it.estado) o.selected = true; s.appendChild(o); });
      s.onchange = function () { it.estado = s.value; guardar(estado); };
      e.appendChild(s);
    }
    e.appendChild(cuerpo);
    var fila = el("div", "gz-fila");
    fila.appendChild(info);
    fila.appendChild(boton("Copiar", "notas-btn notas-btn-sec", function () {
      var b = this;
      try { navigator.clipboard.writeText(cuerpo.value).then(function () { b.textContent = "Copiado"; setTimeout(function () { b.textContent = "Copiar"; }, 1200); }); }
      catch (x) { cuerpo.select(); }
    }));
    fila.appendChild(boton("Cerrar", "notas-btn notas-btn-sec", function () { ui.item = null; dibujar(); }));
    fila.appendChild(boton("Borrar", "notas-btn notas-btn-sec gz-peligro", function () {
      if (!confirm("¿Borrar esto?")) return;
      var i = arr.indexOf(it); if (i >= 0) arr.splice(i, 1);
      ui.item = null; guardar(estado); dibujar();
    }));
    e.appendChild(fila);
    contar();
    return e;
  }

  // ---------- Entrar a la sección (el menú de app.js solo muestra u oculta la sección) ----------
  var visible = false;
  function revisar() {
    var ahora = !seccion.hidden;
    if (ahora && !visible) { if (!canalActual()) ui.canal = D.canales[0] ? D.canales[0].id : null; dibujar(); }
    visible = ahora;
  }
  new MutationObserver(revisar).observe(seccion, { attributes: true, attributeFilter: ["hidden"] });
  revisar();
})();
