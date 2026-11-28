// Redes sociales: sistema independiente (carpeta redes-sociales/). No toca app.js.
// Cada red social (un canal de YouTube, una cuenta de TikTok, etc.) tiene su ficha, sus videos y links, y sus notas.
// Usa lo que ya existe en app.js: sesionVigente, llamarNotasRed (llamada al Apps Script) y leerImagenReducida.
// Los datos viven en las hojas «Redes Sociales» y «Redes Contenido» (ver redes-sociales.gs).
(function () {
  "use strict";
  var seccion = document.getElementById("seccion-redes");
  var raiz = document.getElementById("rs-raiz");
  var btnActualizar = document.getElementById("rs-actualizar");
  if (!seccion || !raiz) return;

  var PLATAFORMAS = [
    ["YouTube", "\u25B6\uFE0F"], ["TikTok", "\uD83C\uDFB5"], ["Instagram", "\uD83D\uDCF8"], ["Facebook", "\uD83D\uDC4D"],
    ["X", "\u2716\uFE0F"], ["Threads", "\uD83E\uDDF5"], ["Twitch", "\uD83C\uDFAE"], ["WhatsApp", "\uD83D\uDCAC"], ["P\u00E1gina web", "\uD83D\uDDA5\uFE0F"], ["Otra", "\uD83C\uDF10"],
  ];
  function emojiDe(p) {
    for (var i = 0; i < PLATAFORMAS.length; i++) if (PLATAFORMAS[i][0] === p) return PLATAFORMAS[i][1];
    return "\uD83C\uDF10";
  }

  var E = {
    redes: [], items: [], cargado: false, cargando: false, error: "",
    filtro: "", buscar: "", sel: null, zona: "videos", buscarItem: "",
  };

  // ---------- utilidades ----------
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
  function hoy() {
    var d = new Date();
    var m = String(d.getMonth() + 1); if (m.length < 2) m = "0" + m;
    var dia = String(d.getDate()); if (dia.length < 2) dia = "0" + dia;
    return d.getFullYear() + "-" + m + "-" + dia;
  }
  function nuevoId() { return String(Date.now()); }
  function sesionOk() { return typeof sesionVigente === "function" && sesionVigente(); }
  function api(accion, extra, limite) { return llamarNotasRed(accion, extra || {}, limite || 30000); }

  // Solo se aceptan direcciones http(s); si falta el «https://» se agrega
  function normalizarUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(u)) return "";
    return "https://" + u;
  }
  function ytId(u) {
    var m = String(u || "").match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/i);
    return m ? m[1] : "";
  }
  function dominio(u) {
    try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; }
  }
  function fechaLinda(f) {
    var m = String(f || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : String(f || "");
  }
  function redPorId(id) {
    for (var i = 0; i < E.redes.length; i++) if (E.redes[i].id === id) return E.redes[i];
    return null;
  }
  function itemsDe(redId) {
    return E.items.filter(function (i) { return i.redId === redId; })
      .sort(function (a, b) { return Number(b.id) - Number(a.id); }); // lo más nuevo primero
  }
  function esVideoOLink(i) { return i.tipo === "video" || i.tipo === "link"; }
  function imagenSegura(u) { return /^https?:\/\/\S+$/i.test(String(u || "")); }
  function imagenEn(caja, url, alt) {
    if (imagenSegura(url)) {
      var im = document.createElement("img");
      im.alt = alt || "";
      im.referrerPolicy = "no-referrer";
      im.loading = "lazy";
      im.src = url;
      caja.appendChild(im);
      return true;
    }
    return false;
  }

  // ---------- carga ----------
  async function cargar() {
    if (!sesionOk()) { E.cargado = false; E.redes = []; E.items = []; dibujar(); return; }
    E.cargando = true; E.error = "";
    dibujar();
    try {
      var j = await api("redes_listar", {}, 20000);
      E.redes = Array.isArray(j.redes) ? j.redes : [];
      E.items = Array.isArray(j.items) ? j.items : [];
      E.cargado = true;
    } catch (e) {
      E.error = e.message || String(e);
    }
    E.cargando = false;
    dibujar();
  }

  // ---------- dibujo ----------
  function dibujar() {
    raiz.textContent = "";
    if (!sesionOk()) {
      var av = el("div", "rs-panel rs-aviso");
      av.appendChild(el("p", "", "Inicia sesión con tu cuenta de Google para ver y guardar tus redes sociales."));
      av.appendChild(boton("Iniciar sesión", "notas-btn", function () {
        var b = document.getElementById("btn-menu-lateral");
        if (b) b.click();
      }));
      raiz.appendChild(av);
      return;
    }
    if (E.cargando && !E.cargado) { raiz.appendChild(el("p", "rs-vacio", "Cargando…")); return; }
    if (E.error && !E.cargado) {
      var er = el("div", "rs-panel rs-aviso");
      er.appendChild(el("p", "rs-estado error", "Error: " + E.error));
      er.appendChild(el("p", "rs-estado", "Si es la primera vez, revisa que pegaste redes-sociales.gs en el Apps Script, que agregaste las 5 líneas en doPostInterno_ y que publicaste una nueva versión."));
      er.appendChild(boton("Reintentar", "notas-btn", cargar));
      raiz.appendChild(er);
      return;
    }
    if (E.error) raiz.appendChild(el("p", "rs-estado error", "Error: " + E.error));
    var red = E.sel ? redPorId(E.sel) : null;
    if (red) dibujarDetalle(red);
    else { E.sel = null; dibujarLista(); }
  }

  function dibujarLista() {
    var barra = el("div", "rs-barra");
    barra.appendChild(boton("+ Agregar red social", "notas-btn", function () { formRed(null); }));
    var sel = el("select", "rs-select");
    sel.setAttribute("aria-label", "Filtrar por plataforma");
    [["", "Todas"]].concat(PLATAFORMAS.map(function (p) { return [p[0], p[1] + " " + p[0]]; })).forEach(function (p) {
      var o = el("option", "", p[1]); o.value = p[0]; if (p[0] === E.filtro) o.selected = true; sel.appendChild(o);
    });
    var buscar = el("input", "rs-input rs-buscar");
    buscar.type = "search"; buscar.placeholder = "Buscar…"; buscar.value = E.buscar;
    buscar.setAttribute("aria-label", "Buscar red social");
    barra.appendChild(sel); barra.appendChild(buscar);
    raiz.appendChild(barra);

    var grid = el("div", "rs-grid");
    raiz.appendChild(grid);
    function pintar() {
      grid.textContent = "";
      var q = E.buscar.trim().toLowerCase();
      var vis = E.redes.filter(function (r) {
        return (!E.filtro || r.plataforma === E.filtro) && (!q || r.nombre.toLowerCase().indexOf(q) >= 0);
      });
      vis.forEach(function (r) {
        var its = itemsDe(r.id);
        var nv = its.filter(esVideoOLink).length;
        var nn = its.length - nv;
        var t = el("button", "rs-tarjeta"); t.type = "button";
        var im = el("div", "rs-tarjeta-img");
        if (!imagenEn(im, r.imagen, r.nombre)) im.textContent = emojiDe(r.plataforma);
        t.appendChild(im);
        var tx = el("div", "rs-tarjeta-txt");
        tx.appendChild(el("b", "", r.nombre));
        tx.appendChild(el("small", "", emojiDe(r.plataforma) + " " + r.plataforma));
        tx.appendChild(el("small", "", nv + " video(s)/link(s) · " + nn + " nota(s)"));
        t.appendChild(tx);
        t.onclick = function () { E.sel = r.id; E.zona = "videos"; E.buscarItem = ""; dibujar(); };
        grid.appendChild(t);
      });
      if (!vis.length) {
        grid.style.display = "block";
        grid.appendChild(el("p", "rs-vacio", E.redes.length ? "Ninguna red coincide." : "Aún no hay redes sociales. Pulsa «+ Agregar red social»."));
      } else grid.style.display = "";
    }
    sel.onchange = function () { E.filtro = sel.value; pintar(); };
    buscar.oninput = function () { E.buscar = buscar.value; pintar(); };
    pintar();
  }

  function dibujarDetalle(red) {
    var cab = el("div", "rs-detalle-cab");
    cab.appendChild(boton("\u2039 Redes", "notas-btn notas-btn-sec", function () { E.sel = null; E.buscarItem = ""; dibujar(); }));
    cab.appendChild(boton("\u270E Editar", "notas-btn notas-btn-sec", function () { formRed(red); }));
    raiz.appendChild(cab);

    var ficha = el("div", "rs-panel rs-ficha");
    var im = el("div", "rs-ficha-img");
    if (!imagenEn(im, red.imagen, red.nombre)) im.textContent = emojiDe(red.plataforma);
    ficha.appendChild(im);
    var tx = el("div", "rs-ficha-txt");
    tx.appendChild(el("h3", "", red.nombre));
    tx.appendChild(el("small", "", emojiDe(red.plataforma) + " " + red.plataforma + (red.fecha ? " · " + fechaLinda(red.fecha) : "")));
    var url = normalizarUrl(red.link);
    if (url) {
      var a = el("a", "rs-link", "Abrir " + dominio(url) + " \u2197");
      a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer";
      tx.appendChild(document.createElement("br"));
      tx.appendChild(a);
    }
    if (red.descripcion) tx.appendChild(el("p", "", red.descripcion));
    ficha.appendChild(tx);
    raiz.appendChild(ficha);

    var its = itemsDe(red.id);
    var nv = its.filter(esVideoOLink).length;
    var tabs = el("div", "rs-tabs");
    [["videos", "\uD83C\uDFAC Videos y links (" + nv + ")"], ["notas", "\uD83D\uDCDD Notas (" + (its.length - nv) + ")"]].forEach(function (z) {
      var b = el("button", "rs-tab" + (E.zona === z[0] ? " on" : ""), z[1]); b.type = "button";
      b.onclick = function () { E.zona = z[0]; E.buscarItem = ""; dibujar(); };
      tabs.appendChild(b);
    });
    raiz.appendChild(tabs);

    var esV = E.zona === "videos";
    var barra = el("div", "rs-barra");
    barra.appendChild(boton(esV ? "+ Agregar video o link" : "+ Agregar nota", "notas-btn", function () { formItem(red, null); }));
    var buscar = el("input", "rs-input rs-buscar");
    buscar.type = "search"; buscar.placeholder = "Buscar…"; buscar.value = E.buscarItem;
    buscar.setAttribute("aria-label", "Buscar");
    barra.appendChild(buscar);
    raiz.appendChild(barra);

    var lista = el("div", "rs-items");
    raiz.appendChild(lista);
    function pintar() {
      lista.textContent = "";
      var q = E.buscarItem.trim().toLowerCase();
      var vis = its.filter(function (i) {
        if (esV !== esVideoOLink(i)) return false;
        return !q || (i.titulo + " " + i.url + " " + i.texto).toLowerCase().indexOf(q) >= 0;
      });
      vis.forEach(function (i) { lista.appendChild(tarjetaItem(red, i, esV)); });
      if (!vis.length) lista.appendChild(el("p", "rs-vacio", esV ? "Sin videos ni links todavía." : "Sin notas todavía."));
    }
    buscar.oninput = function () { E.buscarItem = buscar.value; pintar(); };
    pintar();
  }

  function tarjetaItem(red, i, esV) {
    var c = el("div", "rs-item");
    var url = normalizarUrl(i.url);
    if (esV) {
      var mini = url ? el("a", "rs-item-mini") : el("div", "rs-item-mini");
      if (url) { mini.href = url; mini.target = "_blank"; mini.rel = "noopener noreferrer"; }
      var id = ytId(url);
      if (!(id && imagenEn(mini, "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg", i.titulo))) mini.textContent = "\uD83D\uDD17";
      c.appendChild(mini);
    }
    var tx = el("button", "rs-item-txt"); tx.type = "button";
    tx.appendChild(el("b", "", i.titulo || (esV ? (url ? dominio(url) : "Sin título") : "Nota sin título")));
    var sub = [];
    if (esV && url) sub.push(dominio(url));
    if (i.fecha) sub.push(fechaLinda(i.fecha));
    if (sub.length) tx.appendChild(el("small", "", sub.join(" · ")));
    if (i.texto) tx.appendChild(el("span", "", i.texto.length > 200 ? i.texto.slice(0, 200) + "…" : i.texto));
    tx.onclick = function () { formItem(red, i); };
    c.appendChild(tx);
    var bs = el("div", "rs-item-botones");
    if (esV && url) {
      var ab = el("a", "rs-mini-btn", "Abrir");
      ab.href = url; ab.target = "_blank"; ab.rel = "noopener noreferrer";
      bs.appendChild(ab);
    }
    bs.appendChild(boton("\u270E", "rs-mini-btn", function () { formItem(red, i); }));
    c.appendChild(bs);
    return c;
  }

  // ---------- ventanas (agregar / editar) ----------
  function modal(titulo) {
    var fondo = el("div", "rs-fondo");
    var caja = el("div", "rs-modal");
    caja.setAttribute("role", "dialog");
    caja.setAttribute("aria-modal", "true");
    caja.appendChild(el("h3", "", titulo));
    fondo.appendChild(caja);
    seccion.appendChild(fondo);
    function tecla(ev) { if (ev.key === "Escape") cerrar(); }
    function cerrar() { document.removeEventListener("keydown", tecla); fondo.remove(); }
    document.addEventListener("keydown", tecla);
    return { caja: caja, cerrar: cerrar };
  }
  function campo(etiqueta, control) {
    var l = el("label", "rs-campo", etiqueta);
    l.appendChild(control);
    return l;
  }
  function entrada(valor, max, ph) {
    var i = el("input", "rs-input");
    i.type = "text"; i.value = valor || ""; if (max) i.maxLength = max; if (ph) i.placeholder = ph;
    return i;
  }

  function formRed(red) {
    var m = modal(red ? "Editar red social" : "Agregar red social");
    var nombre = entrada(red && red.nombre, 80, "Nombre de la cuenta");
    // Plataforma: cuadrados-botón (3 arriba y 2 abajo). Si la red ya tenía otra plataforma (X, Twitch…), se conserva como un cuadrado más.
    var plat = { value: red ? red.plataforma : "YouTube" };
    var OPC = ["YouTube", "Facebook", "Instagram", "TikTok", "P\u00E1gina web"];
    if (OPC.indexOf(plat.value) < 0) OPC.push(plat.value);
    var gridPlat = el("div", "rs-plat-grid");
    function pintarPlat() {
      gridPlat.textContent = "";
      OPC.forEach(function (nom) {
        var b = el("button", "rs-plat-btn" + (nom === plat.value ? " on" : "")); b.type = "button";
        b.setAttribute("aria-pressed", nom === plat.value ? "true" : "false");
        b.appendChild(el("span", "rs-plat-emoji", emojiDe(nom)));
        b.appendChild(el("span", "rs-plat-nombre", nom));
        b.onclick = function () { plat.value = nom; pintarPlat(); };
        gridPlat.appendChild(b);
      });
    }
    pintarPlat();
    var link = entrada(red && red.link, 2000, "https://…");
    link.type = "url";
    var desc = el("textarea", "rs-area");
    desc.value = (red && red.descripcion) || ""; desc.maxLength = 40000;
    desc.placeholder = "De qué trata, público, cada cuánto se sube…";

    var urlImg = (red && red.imagen) || "";
    var nueva = null;
    var vista = el("div", "rs-img-vista");
    var archivo = el("input"); archivo.type = "file"; archivo.accept = "image/*"; archivo.hidden = true;
    var elegir = boton("", "notas-btn notas-btn-sec");
    var quitar = boton("Quitar", "notas-btn notas-btn-sec");
    function pintarImg() {
      vista.textContent = "";
      var src = nueva ? nueva.vista : urlImg;
      if (nueva) { // imagen recién elegida (todavía no subida): es un data:, se muestra directo
        var previa = document.createElement("img");
        previa.alt = "Imagen"; previa.src = nueva.vista;
        vista.appendChild(previa);
      } else if (!(src && imagenEn(vista, src, "Imagen"))) vista.textContent = "Arrastra aquí una imagen";
      elegir.textContent = src ? "Cambiar imagen" : "Elegir imagen";
      quitar.hidden = !src;
    }
    elegir.onclick = function () { archivo.click(); };
    quitar.onclick = function () { nueva = null; urlImg = ""; archivo.value = ""; pintarImg(); };
    var estado = el("span", "rs-estado");
    function procesarArchivo(f) {
      if (!f) return;
      if (!/^image\//i.test(f.type || "")) { estado.className = "rs-estado error"; estado.textContent = "Ese archivo no es una imagen"; return; }
      estado.className = "rs-estado"; estado.textContent = "Preparando imagen…";
      leerImagenReducida(f).then(function (r) { nueva = r; estado.textContent = ""; pintarImg(); })
        .catch(function (e) { estado.className = "rs-estado error"; estado.textContent = e.message; });
    }
    archivo.onchange = function () { procesarArchivo(archivo.files && archivo.files[0]); };
    var fila = el("div", "rs-img-fila");
    var botonesImg = el("div", "rs-img-botones");
    botonesImg.appendChild(elegir); botonesImg.appendChild(quitar);
    fila.appendChild(vista); fila.appendChild(botonesImg); fila.appendChild(archivo);
    pintarImg();

    var filaArriba = el("div", "rs-fila-nombre-img"); // izquierda: imagen · derecha: nombre (mitad del largo)
    var lblImg = el("div", "rs-campo rs-img-zona", "Imagen"); lblImg.appendChild(fila);
    filaArriba.appendChild(lblImg);
    filaArriba.appendChild(campo("Nombre", nombre));
    m.caja.appendChild(filaArriba);
    var lblPlat = el("div", "rs-campo", "Plataforma"); lblPlat.appendChild(gridPlat);
    m.caja.appendChild(lblPlat);

    // Arrastrar una imagen desde una carpeta de la PC y soltarla en la ventana (la zona de la imagen se resalta)
    var fondoModal = m.caja.parentNode;
    function tieneArchivos(ev) {
      var t = ev.dataTransfer && ev.dataTransfer.types;
      if (!t) return false;
      for (var i = 0; i < t.length; i++) if (t[i] === "Files") return true;
      return false;
    }
    fondoModal.addEventListener("dragenter", function (ev) { if (tieneArchivos(ev)) { ev.preventDefault(); lblImg.classList.add("arrastrando"); } });
    fondoModal.addEventListener("dragover", function (ev) {
      if (!tieneArchivos(ev)) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
      lblImg.classList.add("arrastrando");
    });
    fondoModal.addEventListener("dragleave", function (ev) {
      if (!ev.relatedTarget || !fondoModal.contains(ev.relatedTarget)) lblImg.classList.remove("arrastrando");
    });
    fondoModal.addEventListener("drop", function (ev) {
      if (!tieneArchivos(ev)) return;
      ev.preventDefault(); // así el navegador no abre la imagen en otra pestaña
      lblImg.classList.remove("arrastrando");
      procesarArchivo(ev.dataTransfer.files && ev.dataTransfer.files[0]);
    });
    m.caja.appendChild(campo("Link de la cuenta o canal", link));
    m.caja.appendChild(campo("Descripción", desc));

    var pie = el("div", "rs-modal-pie");
    var guardar = boton(red ? "Guardar cambios" : "Guardar red social", "notas-btn");
    pie.appendChild(guardar);
    pie.appendChild(boton("Cancelar", "notas-btn notas-btn-sec", m.cerrar));
    pie.appendChild(el("span", "rs-espacio"));
    var borrar = null;
    if (red) {
      borrar = boton("Eliminar", "notas-btn notas-btn-sec rs-peligro");
      pie.appendChild(borrar);
    }
    m.caja.appendChild(estado);
    m.caja.appendChild(pie);
    nombre.focus();

    function ocupado(si) { guardar.disabled = si; if (borrar) borrar.disabled = si; }
    guardar.onclick = async function () {
      var n = nombre.value.trim();
      if (!n) { estado.className = "rs-estado error"; estado.textContent = "Escribe un nombre"; return; }
      ocupado(true);
      try {
        if (nueva) { // la imagen se sube a imgbb a través del Apps Script (igual que en Empresas/Proyectos)
          estado.className = "rs-estado"; estado.textContent = "Subiendo imagen…";
          var j = await api("proyecto_imagen", { imagen: nueva.base64 }, 60000);
          urlImg = j.url; nueva = null;
        }
        estado.className = "rs-estado"; estado.textContent = "Guardando…";
        var datos = {
          id: red ? red.id : nuevoId(), nombre: n, plataforma: plat.value, fecha: (red && red.fecha) || hoy(),
          link: normalizarUrl(link.value), imagen: urlImg, descripcion: desc.value.trim(),
        };
        await api("redes_guardar", datos);
        if (red) Object.assign(red, datos);
        else { E.redes.push(datos); E.sel = datos.id; E.zona = "videos"; }
        m.cerrar(); dibujar();
      } catch (e) {
        console.error("Redes sociales (guardar):", e);
        estado.className = "rs-estado error"; estado.textContent = "Error: " + (e.message || e);
        if (estado.scrollIntoView) estado.scrollIntoView({ block: "nearest" });
        ocupado(false);
      }
    };
    if (borrar) borrar.onclick = async function () {
      if (!confirm("¿Eliminar «" + red.nombre + "» con todos sus videos, links y notas?")) return;
      ocupado(true);
      try {
        await api("redes_borrar", { id: red.id });
        E.redes = E.redes.filter(function (r) { return r.id !== red.id; });
        E.items = E.items.filter(function (i) { return i.redId !== red.id; });
        E.sel = null;
        m.cerrar(); dibujar();
      } catch (e) {
        estado.className = "rs-estado error"; estado.textContent = "Error: " + (e.message || e);
        ocupado(false);
      }
    };
  }

  function formItem(red, item) {
    var esV = item ? esVideoOLink(item) : E.zona === "videos";
    var m = modal(item ? (esV ? "Editar video o link" : "Editar nota") : (esV ? "Agregar video o link" : "Agregar nota"));
    var titulo = entrada(item && item.titulo, 200, esV ? "Título del video o link" : "Título de la nota");
    var url = null;
    if (esV) { url = entrada(item && item.url, 2000, "https://youtube.com/watch?v=…"); url.type = "url"; }
    var texto = el("textarea", "rs-area");
    texto.value = (item && item.texto) || ""; texto.maxLength = 40000;
    texto.placeholder = esV ? "Descripción o apuntes (opcional)" : "Escribe la nota aquí…";
    if (!esV) texto.style.minHeight = "180px";
    var fecha = el("input", "rs-input"); fecha.type = "date";
    fecha.value = (item && /^\d{4}-\d{2}-\d{2}/.test(item.fecha) ? item.fecha.slice(0, 10) : "") || hoy();

    m.caja.appendChild(campo("Título", titulo));
    if (url) m.caja.appendChild(campo("Link", url));
    m.caja.appendChild(campo(esV ? "Descripción" : "Nota", texto));
    m.caja.appendChild(campo("Fecha", fecha));
    var estado = el("span", "rs-estado");
    var pie = el("div", "rs-modal-pie");
    var guardar = boton(item ? "Guardar cambios" : "Guardar", "notas-btn");
    pie.appendChild(guardar);
    pie.appendChild(boton("Cancelar", "notas-btn notas-btn-sec", m.cerrar));
    pie.appendChild(el("span", "rs-espacio"));
    var borrar = null;
    if (item) { borrar = boton("Eliminar", "notas-btn notas-btn-sec rs-peligro"); pie.appendChild(borrar); }
    m.caja.appendChild(estado);
    m.caja.appendChild(pie);
    (url || titulo).focus();

    function ocupado(si) { guardar.disabled = si; if (borrar) borrar.disabled = si; }
    guardar.onclick = async function () {
      var u = url ? normalizarUrl(url.value) : "";
      if (esV && !u) { estado.className = "rs-estado error"; estado.textContent = "Escribe un link válido (http o https)"; return; }
      if (!esV && !titulo.value.trim() && !texto.value.trim()) { estado.className = "rs-estado error"; estado.textContent = "Escribe un título o el texto de la nota"; return; }
      ocupado(true);
      estado.className = "rs-estado"; estado.textContent = "Guardando…";
      var datos = {
        id: item ? item.id : nuevoId(), redId: red.id,
        tipo: esV ? (ytId(u) ? "video" : "link") : "nota",
        titulo: titulo.value.trim(), url: u, texto: texto.value.trim(), fecha: fecha.value || hoy(),
      };
      try {
        await api("redes_item_guardar", datos);
        if (item) Object.assign(item, datos); else E.items.push(datos);
        m.cerrar(); dibujar();
      } catch (e) {
        estado.className = "rs-estado error"; estado.textContent = "Error: " + (e.message || e);
        ocupado(false);
      }
    };
    if (borrar) borrar.onclick = async function () {
      if (!confirm("¿Eliminar esto?")) return;
      ocupado(true);
      try {
        await api("redes_item_borrar", { id: item.id });
        E.items = E.items.filter(function (i) { return i.id !== item.id; });
        m.cerrar(); dibujar();
      } catch (e) {
        estado.className = "rs-estado error"; estado.textContent = "Error: " + (e.message || e);
        ocupado(false);
      }
    };
  }

  // ---------- entrar a la zona (el menú solo muestra u oculta la sección) ----------
  if (btnActualizar) btnActualizar.onclick = cargar;
  var visible = false;
  function revisar() {
    var ahora = !seccion.hidden;
    if (ahora && !visible) {
      if (!sesionOk()) { E.cargado = false; E.redes = []; E.items = []; dibujar(); }
      else if (!E.cargado) cargar();
      else dibujar();
    }
    if (!ahora && visible) { // al salir se quitan las ventanas abiertas y, sin sesión, los datos de pantalla
      seccion.querySelectorAll(".rs-fondo").forEach(function (f) { f.remove(); });
      if (!sesionOk()) { E.cargado = false; E.redes = []; E.items = []; E.sel = null; }
    }
    visible = ahora;
  }
  new MutationObserver(revisar).observe(seccion, { attributes: true, attributeFilter: ["hidden"] });
  revisar();
})();
