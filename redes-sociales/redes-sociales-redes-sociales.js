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

  // Borrar una red social completa queda DESACTIVADO (para que no se pierda por accidente).
  // Cuando exista un botón de configuración de administrador, aquí se activará.
  var PERMITIR_ELIMINAR_REDES = false;
  // Plataformas con cuadrado-botón en la ventana de agregar (3 arriba y 2 abajo)
  var PLAT_FORM = ["YouTube", "Facebook", "Instagram", "TikTok", "P\u00E1gina web"];

  var E = {
    redes: [], items: [], cargado: false, cargando: false, error: "",
    filtro: "", buscar: "", sel: null, zona: "videos", buscarItem: "", notario: "",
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
  // Una red puede tener un link por plataforma. Se guardan juntos, como texto JSON, en la columna «Link» de la hoja.
  // Si la fila trae solo una dirección (versión anterior), se toma como el link de su plataforma.
  function leerLinks(r) {
    var out = {};
    var t = String((r && r.link) || "").trim();
    if (!t) return out;
    if (t.charAt(0) === "{") {
      try {
        var o = JSON.parse(t);
        Object.keys(o).forEach(function (k) { var u = normalizarUrl(o[k]); if (u) out[k] = u; });
        return out;
      } catch (e) { /* no era JSON: se trata como dirección normal */ }
    }
    var u2 = normalizarUrl(t);
    if (u2) out[(r && r.plataforma) || "Otra"] = u2;
    return out;
  }
  function plataformasDe(r) {
    var ks = Object.keys(leerLinks(r));
    if (r.plataforma && ks.indexOf(r.plataforma) < 0) ks.unshift(r.plataforma);
    return ks;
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
  // Zonas de una red y los tipos de elemento que lleva cada una (hoja «Redes Contenido», columna «Tipo»)
  var TIPOS_ZONA = { videos: ["video", "link"], shorts: ["short"], publicaciones: ["publicacion"], notas: ["nota"] };
  function zonaDeTipo(t) {
    if (t === "nota") return "notas";
    if (t === "short") return "shorts";
    if (t === "publicacion") return "publicaciones";
    return "videos";
  }
  function itemsZona(redId, zona) {
    return itemsDe(redId).filter(function (i) { return TIPOS_ZONA[zona].indexOf(i.tipo) >= 0; });
  }
  function notariosDe(redId) { // en el orden en que se crearon
    return E.items.filter(function (i) { return i.redId === redId && i.tipo === "notario"; })
      .sort(function (a, b) { return Number(a.id) - Number(b.id); });
  }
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
        return (!E.filtro || plataformasDe(r).indexOf(E.filtro) >= 0) && (!q || r.nombre.toLowerCase().indexOf(q) >= 0);
      });
      vis.forEach(function (r) {
        var its = itemsDe(r.id);
        var nn = its.filter(function (i) { return i.tipo === "nota"; }).length;
        var nv = its.filter(function (i) { return i.tipo !== "nota" && i.tipo !== "notario"; }).length;
        var t = el("button", "rs-tarjeta"); t.type = "button";
        var im = el("div", "rs-tarjeta-img");
        if (!imagenEn(im, r.imagen, r.nombre)) im.textContent = emojiDe(r.plataforma);
        t.appendChild(im);
        var tx = el("div", "rs-tarjeta-txt");
        tx.appendChild(el("b", "", r.nombre));
        var pls = plataformasDe(r);
        tx.appendChild(el("small", "", pls.map(emojiDe).join(" ") + " " + (pls.length > 1 ? pls.length + " plataformas" : r.plataforma)));
        tx.appendChild(el("small", "", nv + " contenido(s) · " + nn + " nota(s)"));
        t.appendChild(tx);
        t.onclick = function () { E.sel = r.id; E.zona = "videos"; E.buscarItem = ""; E.notario = ""; dibujar(); };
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
    var cont = el("div", "rs-detalle");
    raiz.appendChild(cont);

    var cab = el("div", "rs-detalle-cab");
    cab.appendChild(boton("\u2039 Redes", "notas-btn notas-btn-sec", function () { E.sel = null; E.buscarItem = ""; E.notario = ""; dibujar(); }));
    cab.appendChild(boton("\u270E Editar", "notas-btn notas-btn-sec", function () { formRed(red); }));
    cont.appendChild(cab);

    // 1) Imagen de perfil, arriba y grande
    var hero = el("div", "rs-hero");
    var im = el("div", "rs-hero-img");
    if (!imagenEn(im, red.imagen, red.nombre)) im.textContent = emojiDe(red.plataforma);
    hero.appendChild(im);
    cont.appendChild(hero);

    // 2) «Notas del proyecto» y, a su lado, los notarios (cuadritos de la mitad de su altura)
    var nots = notariosDe(red.id);
    if (E.notario && !nots.some(function (n) { return n.id === E.notario; })) E.notario = "";
    var fila = el("div", "rs-notas-fila");
    var bn = el("button", "rs-btn-notas" + (E.zona === "notas" && !E.notario ? " on" : "")); bn.type = "button";
    bn.appendChild(el("span", "rs-btn-notas-ico", "\uD83D\uDCDD"));
    bn.appendChild(el("span", "", "Notas del proyecto (" + itemsZona(red.id, "notas").length + ")"));
    bn.onclick = function () { E.zona = "notas"; E.notario = ""; E.buscarItem = ""; dibujar(); };
    fila.appendChild(bn);
    var cn = el("div", "rs-notarios");
    cn.setAttribute("role", "group"); cn.setAttribute("aria-label", "Notarios");
    nots.forEach(function (n) {
      var b = el("button", "rs-notario" + (E.zona === "notas" && E.notario === n.id ? " on" : "")); b.type = "button";
      b.title = n.titulo || "Notario";
      b.appendChild(el("span", "rs-notario-ico", n.texto || "\uD83D\uDCD2"));
      b.appendChild(el("span", "rs-notario-nom", n.titulo || "Notario"));
      b.onclick = function () {
        if (E.zona === "notas" && E.notario === n.id) E.notario = ""; // tocarlo otra vez quita el filtro
        else { E.zona = "notas"; E.notario = n.id; }
        E.buscarItem = ""; dibujar();
      };
      cn.appendChild(b);
    });
    var mas = el("button", "rs-notario rs-notario-mas"); mas.type = "button";
    mas.title = "Agregar notario"; mas.setAttribute("aria-label", "Agregar notario");
    mas.appendChild(el("span", "rs-notario-ico", "+"));
    mas.onclick = function () { formNotario(red, null); };
    cn.appendChild(mas);
    fila.appendChild(cn);
    cont.appendChild(fila);

    // 3) Videos · Shorts · Publicaciones
    var tabs = el("div", "rs-tabs");
    [["videos", "\uD83C\uDFAC Videos"], ["shorts", "\uD83D\uDCF1 Shorts"], ["publicaciones", "\uD83D\uDDC2\uFE0F Publicaciones"]].forEach(function (z) {
      var b = el("button", "rs-tab" + (E.zona === z[0] ? " on" : ""), z[1] + " (" + itemsZona(red.id, z[0]).length + ")"); b.type = "button";
      b.onclick = function () { E.zona = z[0]; E.notario = ""; E.buscarItem = ""; dibujar(); };
      tabs.appendChild(b);
    });
    cont.appendChild(tabs);

    // 4) Información: nombre, descripción y enlaces
    var info = el("div", "rs-panel rs-info");
    info.appendChild(el("h3", "", red.nombre));
    info.appendChild(el("small", "", emojiDe(red.plataforma) + " " + red.plataforma + (red.fecha ? " \u00B7 " + fechaLinda(red.fecha) : "")));
    var links = leerLinks(red);
    var claves = Object.keys(links);
    if (claves.length) {
      var fl = el("div", "rs-links-fila");
      claves.forEach(function (k) {
        var a = el("a", "rs-link-chip", emojiDe(k) + " " + k + " \u2197");
        a.href = links[k]; a.target = "_blank"; a.rel = "noopener noreferrer";
        fl.appendChild(a);
      });
      info.appendChild(fl);
    }
    if (red.descripcion) info.appendChild(el("p", "", red.descripcion));
    cont.appendChild(info);

    // 5) Contenido de la zona elegida
    var zona = E.zona;
    var esN = zona === "notas";
    var notSel = esN && E.notario ? nots.filter(function (n) { return n.id === E.notario; })[0] : null;
    var barra = el("div", "rs-barra");
    barra.appendChild(boton({ videos: "+ Agregar video o link", shorts: "+ Agregar short", publicaciones: "+ Agregar publicaci\u00F3n", notas: "+ Agregar nota" }[zona], "notas-btn", function () { formItem(red, null); }));
    if (notSel) barra.appendChild(boton("\u270E Notario: " + (notSel.titulo || ""), "notas-btn notas-btn-sec", function () { formNotario(red, notSel); }));
    var buscar = el("input", "rs-input rs-buscar");
    buscar.type = "search"; buscar.placeholder = "Buscar\u2026"; buscar.value = E.buscarItem;
    buscar.setAttribute("aria-label", "Buscar");
    barra.appendChild(buscar);
    cont.appendChild(barra);
    if (notSel) cont.appendChild(el("p", "rs-estado", "Notas del notario \u00AB" + (notSel.titulo || "") + "\u00BB"));

    var lista = el("div", "rs-items");
    cont.appendChild(lista);
    var vacio = { videos: "Sin videos ni links todav\u00EDa.", shorts: "Sin shorts todav\u00EDa.", publicaciones: "Sin publicaciones todav\u00EDa.", notas: notSel ? "Este notario a\u00FAn no tiene notas." : "Sin notas todav\u00EDa." }[zona];
    function pintar() {
      lista.textContent = "";
      var q = E.buscarItem.trim().toLowerCase();
      var vis = itemsZona(red.id, zona).filter(function (i) {
        if (notSel && i.url !== notSel.id) return false;
        return !q || (i.titulo + " " + (esN ? "" : i.url) + " " + i.texto).toLowerCase().indexOf(q) >= 0;
      });
      vis.forEach(function (i) { lista.appendChild(tarjetaItem(red, i, zona, nots)); });
      if (!vis.length) lista.appendChild(el("p", "rs-vacio", vacio));
    }
    buscar.oninput = function () { E.buscarItem = buscar.value; pintar(); };
    pintar();
  }

  function tarjetaItem(red, i, zona, nots) {
    var esN = zona === "notas";
    var c = el("div", "rs-item");
    var url = esN ? "" : normalizarUrl(i.url);
    if (!esN) {
      var mini = url ? el("a", "rs-item-mini") : el("div", "rs-item-mini");
      if (url) { mini.href = url; mini.target = "_blank"; mini.rel = "noopener noreferrer"; }
      var id = ytId(url);
      if (!(id && imagenEn(mini, "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg", i.titulo))) mini.textContent = zona === "shorts" ? "\uD83D\uDCF1" : (zona === "publicaciones" ? "\uD83D\uDDC2\uFE0F" : "\uD83D\uDD17");
      c.appendChild(mini);
    }
    var tx = el("button", "rs-item-txt"); tx.type = "button";
    tx.appendChild(el("b", "", i.titulo || (esN ? "Nota sin t\u00EDtulo" : (url ? dominio(url) : "Sin t\u00EDtulo"))));
    var sub = [];
    if (esN) {
      var dueno = nots.filter(function (n) { return n.id === i.url; })[0];
      if (dueno) sub.push((dueno.texto || "\uD83D\uDCD2") + " " + (dueno.titulo || "Notario"));
    } else if (url) sub.push(dominio(url));
    if (i.fecha) sub.push(fechaLinda(i.fecha));
    if (sub.length) tx.appendChild(el("small", "", sub.join(" \u00B7 ")));
    if (i.texto) tx.appendChild(el("span", "", i.texto.length > 200 ? i.texto.slice(0, 200) + "\u2026" : i.texto));
    tx.onclick = function () { formItem(red, i); };
    c.appendChild(tx);
    var bs = el("div", "rs-item-botones");
    if (url) {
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
    document.body.appendChild(fondo);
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
    // Cada cuadrado tiene su propio link: al cambiar de cuadrado se muestra el link de ese (los demás quedan guardados en memoria hasta pulsar Guardar).
    var linksTmp = leerLinks(red);
    var plat = { value: red ? (red.plataforma || "YouTube") : "YouTube" };
    var OPC = PLAT_FORM.slice();
    plataformasDe(red || {}).forEach(function (k) { if (OPC.indexOf(k) < 0) OPC.push(k); });
    if (OPC.indexOf(plat.value) < 0) OPC.push(plat.value);
    var gridPlat = el("div", "rs-plat-grid");
    var link = entrada(linksTmp[plat.value] || "", 2000, "https://\u2026");
    link.type = "url";
    var lblLink = el("label", "rs-campo");
    var txtLink = el("span", "", "");
    lblLink.appendChild(txtLink); lblLink.appendChild(link);
    function pintarPlat() {
      gridPlat.textContent = "";
      OPC.forEach(function (nom) {
        var b = el("button", "rs-plat-btn" + (nom === plat.value ? " on" : "")); b.type = "button";
        b.setAttribute("aria-pressed", nom === plat.value ? "true" : "false");
        b.appendChild(el("span", "rs-plat-emoji", emojiDe(nom)));
        b.appendChild(el("span", "rs-plat-nombre", nom));
        if (String(linksTmp[nom] || "").trim()) b.appendChild(el("span", "rs-plat-ok", "\u2713")); // ya tiene link escrito
        b.onclick = function () {
          plat.value = nom;
          link.value = linksTmp[nom] || "";
          txtLink.textContent = "Link de " + nom;
          pintarPlat();
          link.focus();
        };
        gridPlat.appendChild(b);
      });
    }
    link.oninput = function () { linksTmp[plat.value] = link.value; pintarPlat(); };
    txtLink.textContent = "Link de " + plat.value;
    pintarPlat();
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
    m.caja.appendChild(lblLink);
    m.caja.appendChild(campo("Descripción", desc));

    var pie = el("div", "rs-modal-pie");
    var guardar = boton(red ? "Guardar cambios" : "Guardar red social", "notas-btn");
    pie.appendChild(guardar);
    pie.appendChild(boton("Cancelar", "notas-btn notas-btn-sec", m.cerrar));
    pie.appendChild(el("span", "rs-espacio"));
    var borrar = null;
    if (red && PERMITIR_ELIMINAR_REDES) {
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
      // Links de todas las plataformas (solo los que tienen algo escrito)
      var limpios = {}, malo = "";
      Object.keys(linksTmp).forEach(function (k) {
        var v = String(linksTmp[k] || "").trim();
        if (!v) return;
        var u = normalizarUrl(v);
        if (!u) malo = k; else limpios[k] = u;
      });
      if (malo) { estado.className = "rs-estado error"; estado.textContent = "El link de " + malo + " no es válido (debe empezar con http o https)"; return; }
      var claves = Object.keys(limpios);
      var textoLinks = claves.length ? JSON.stringify(limpios) : "";
      if (textoLinks.length > 2000) { estado.className = "rs-estado error"; estado.textContent = "Los links juntos son demasiado largos"; return; }
      // Plataforma principal (emoji y filtro): la del cuadrado abierto si tiene link; si no, la primera que tenga link
      var principal = limpios[plat.value] ? plat.value
        : (PLAT_FORM.filter(function (k) { return limpios[k]; })[0] || claves[0] || plat.value);
      ocupado(true);
      var etapa = "";
      try {
        if (nueva) { // la imagen se sube a imgbb a través del Apps Script (igual que en Empresas/Proyectos)
          etapa = "al subir la imagen";
          estado.className = "rs-estado"; estado.textContent = "Subiendo imagen…";
          var j = await api("proyecto_imagen", { imagen: nueva.base64 }, 60000);
          urlImg = j.url; nueva = null;
        }
        etapa = "al guardar en la hoja";
        estado.className = "rs-estado"; estado.textContent = "Guardando…";
        var datos = {
          id: red ? red.id : nuevoId(), nombre: n, plataforma: principal, fecha: (red && red.fecha) || hoy(),
          link: textoLinks, imagen: urlImg, descripcion: desc.value.trim(),
        };
        await api("redes_guardar", datos);
        // Comprobación: se vuelve a leer la hoja para confirmar que la red de verdad quedó guardada
        etapa = "al comprobar que quedó guardada";
        var v = null;
        try { v = await api("redes_listar", {}, 20000); } catch (e2) { v = null; }
        if (v && Array.isArray(v.redes)) {
          if (!v.redes.some(function (r) { return r.id === datos.id; })) {
            throw new Error("el Apps Script dijo que guardó, pero la red no aparece en la hoja «Redes Sociales»");
          }
          E.redes = v.redes;
          if (Array.isArray(v.items)) E.items = v.items;
        } else if (red) Object.assign(red, datos);
        else E.redes.push(datos);
        if (!red) { E.sel = null; E.buscar = ""; E.filtro = ""; } // la red nueva queda como un cuadrado en la lista
        m.cerrar(); dibujar();
      } catch (e) {
        console.error("Redes sociales (guardar, " + etapa + "):", e);
        estado.className = "rs-estado error";
        estado.textContent = "Error " + etapa + ": " + (e.message || e);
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

  var NOM_ZONA = { videos: "video o link", shorts: "short", publicaciones: "publicaci\u00F3n", notas: "nota" };

  function formItem(red, item) {
    var zona = item ? zonaDeTipo(item.tipo) : E.zona;
    var esN = zona === "notas";
    var m = modal((item ? "Editar " : "Agregar ") + NOM_ZONA[zona]);
    var titulo = entrada(item && item.titulo, 200, esN ? "T\u00EDtulo de la nota" : "T\u00EDtulo");
    var url = null;
    if (!esN) {
      url = entrada(item && item.url, 2000, zona === "shorts" ? "https://youtube.com/shorts/\u2026" : "https://\u2026");
      url.type = "url";
    }
    var texto = el("textarea", "rs-area");
    texto.value = (item && item.texto) || ""; texto.maxLength = 40000;
    texto.placeholder = esN ? "Escribe la nota aqu\u00ED\u2026" : "Descripci\u00F3n o apuntes (opcional)";
    if (esN) texto.style.minHeight = "180px";
    var fecha = el("input", "rs-input"); fecha.type = "date";
    fecha.value = (item && /^\d{4}-\d{2}-\d{2}/.test(item.fecha) ? item.fecha.slice(0, 10) : "") || hoy();

    m.caja.appendChild(campo("T\u00EDtulo", titulo));
    var selNot = null;
    if (esN) {
      var nots = notariosDe(red.id);
      selNot = el("select", "rs-select");
      var o0 = el("option", "", "Sin notario"); o0.value = ""; selNot.appendChild(o0);
      nots.forEach(function (n) { var o = el("option", "", (n.texto || "\uD83D\uDCD2") + " " + (n.titulo || "Notario")); o.value = n.id; selNot.appendChild(o); });
      var previo = item ? item.url : E.notario;
      if (previo && nots.some(function (n) { return n.id === previo; })) selNot.value = previo;
      m.caja.appendChild(campo("Notario", selNot));
    }
    if (url) m.caja.appendChild(campo(zona === "publicaciones" ? "Link (opcional)" : "Link", url));
    m.caja.appendChild(campo(esN ? "Nota" : "Descripci\u00F3n", texto));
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
      var crudo = url ? url.value.trim() : "";
      var u = url ? normalizarUrl(crudo) : "";
      if (crudo && !u) { estado.className = "rs-estado error"; estado.textContent = "El link no es v\u00E1lido (debe empezar con http o https)"; return; }
      if ((zona === "videos" || zona === "shorts") && !u) { estado.className = "rs-estado error"; estado.textContent = "Escribe un link v\u00E1lido (http o https)"; return; }
      if ((esN || zona === "publicaciones") && !u && !titulo.value.trim() && !texto.value.trim()) { estado.className = "rs-estado error"; estado.textContent = "Escribe un t\u00EDtulo, un link o el texto"; return; }
      ocupado(true);
      estado.className = "rs-estado"; estado.textContent = "Guardando\u2026";
      var tipo = esN ? "nota" : (zona === "shorts" ? "short" : (zona === "publicaciones" ? "publicacion" : (ytId(u) ? "video" : "link")));
      var datos = {
        id: item ? item.id : nuevoId(), redId: red.id, tipo: tipo,
        titulo: titulo.value.trim(), url: esN ? selNot.value : u, texto: texto.value.trim(), fecha: fecha.value || hoy(),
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
      if (!confirm("\u00BFEliminar esto?")) return;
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

  // Notario: una carpeta de notas dentro de «Notas del proyecto». Se guarda como un elemento de tipo «notario»
  // (Titulo = nombre, Texto = emoji). Cada nota guarda el Id de su notario en la columna «Url».
  function formNotario(red, notario) {
    var m = modal(notario ? "Editar notario" : "Agregar notario");
    var nombre = entrada(notario && notario.titulo, 40, "Nombre del notario");
    var emoji = entrada(notario && notario.texto, 8, "\uD83D\uDCD2");
    m.caja.appendChild(campo("Nombre", nombre));
    m.caja.appendChild(campo("Emoji (opcional)", emoji));
    var estado = el("span", "rs-estado");
    var pie = el("div", "rs-modal-pie");
    var guardar = boton(notario ? "Guardar cambios" : "Guardar", "notas-btn");
    pie.appendChild(guardar);
    pie.appendChild(boton("Cancelar", "notas-btn notas-btn-sec", m.cerrar));
    pie.appendChild(el("span", "rs-espacio"));
    var borrar = null;
    if (notario) { borrar = boton("Eliminar notario", "notas-btn notas-btn-sec rs-peligro"); pie.appendChild(borrar); }
    m.caja.appendChild(estado);
    m.caja.appendChild(pie);
    nombre.focus();
    function ocupado(si) { guardar.disabled = si; if (borrar) borrar.disabled = si; }
    guardar.onclick = async function () {
      var n = nombre.value.trim();
      if (!n) { estado.className = "rs-estado error"; estado.textContent = "Escribe un nombre"; return; }
      ocupado(true);
      estado.className = "rs-estado"; estado.textContent = "Guardando\u2026";
      var datos = { id: notario ? notario.id : nuevoId(), redId: red.id, tipo: "notario", titulo: n, url: "", texto: emoji.value.trim(), fecha: (notario && notario.fecha) || hoy() };
      try {
        await api("redes_item_guardar", datos);
        if (notario) Object.assign(notario, datos); else E.items.push(datos);
        E.zona = "notas"; E.notario = datos.id;
        m.cerrar(); dibujar();
      } catch (e) {
        estado.className = "rs-estado error"; estado.textContent = "Error: " + (e.message || e);
        ocupado(false);
      }
    };
    if (borrar) borrar.onclick = async function () {
      if (!confirm("\u00BFEliminar el notario \u00AB" + notario.titulo + "\u00BB? Sus notas NO se borran: quedan sin notario.")) return;
      ocupado(true);
      try {
        await api("redes_item_borrar", { id: notario.id });
        E.items = E.items.filter(function (i) { return i.id !== notario.id; });
        E.notario = "";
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
      document.querySelectorAll(".rs-fondo").forEach(function (f) { f.remove(); });
      if (!sesionOk()) { E.cargado = false; E.redes = []; E.items = []; E.sel = null; }
    }
    visible = ahora;
  }
  new MutationObserver(revisar).observe(seccion, { attributes: true, attributeFilter: ["hidden"] });
  revisar();
})();
