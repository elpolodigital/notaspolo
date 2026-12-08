// ----- Menú con varios videos (una celda con links de YouTube separados por comas) -----
// Se abre al tocar la miniatura (o el botón ↗) de esa celda y en las fichas del perfil del canal; al elegir uno se abre el reproductor.
let hojaMenuVideosLimpiar = null;
function hojaCerrarMenuVideos() {
  if (hojaMenuVideosLimpiar) hojaMenuVideosLimpiar();
}
function hojaMenuVideos(lista, ancla, padre, titulo, extras) {
  hojaCerrarMenuVideos();
  const menu = document.createElement("div");
  menu.className = "em-video-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Videos de esta celda");
  const cab = document.createElement("div");
  cab.className = "em-video-menu-cab";
  cab.textContent = titulo || lista.length + " videos";
  menu.appendChild(cab);
  const haySecciones = lista.some((v) => v.seccion);
  let seccionPrevia = null;
  lista.forEach((v, i) => {
    if (haySecciones && (v.seccion || "") !== seccionPrevia) { // los videos de una sección van bajo su nombre
      seccionPrevia = v.seccion || "";
      const sc = document.createElement("div");
      sc.className = "em-video-menu-sec";
      sc.textContent = seccionPrevia ? "\u{1F4C1} " + seccionPrevia : "Otros videos";
      menu.appendChild(sc);
    }
    const it = document.createElement("button");
    it.type = "button";
    it.className = "em-video-menu-item";
    it.setAttribute("role", "menuitem");
    const mini = document.createElement("span");
    mini.className = "em-video-menu-mini";
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    const social = !v.id; // sin id de YouTube: es un video de Facebook, Instagram, TikTok, Threads o X
    if (!social) {
      img.src = "https://i.ytimg.com/vi/" + v.id + "/mqdefault.jpg";
      img.addEventListener("error", () => img.remove());
    } else {
      mini.classList.add("em-video-menu-mini-red", "em-video-menu-mini-" + v.red);
      mini.dataset.etq = HOJA_RED_ETQ[v.red] || "";
      const ins = document.createElement("span");
      ins.textContent = "\u25B6";
      mini.appendChild(ins);
      img.hidden = true;
      let reintento = false;
      img.addEventListener("load", () => { img.hidden = false; });
      img.addEventListener("error", () => {
        img.hidden = true;
        img.removeAttribute("src");
        if (reintento) return; // la dirección de la imagen pudo caducar: se pide una nueva una sola vez
        reintento = true;
        hojaPedirMiniSocial(v.enlace, true, (src) => { img.src = src; });
      });
      hojaPedirMiniSocial(v.enlace, false, (src) => { img.src = src; });
    }
    mini.appendChild(img);
    const txt = document.createElement("span");
    txt.className = "em-video-menu-txt";
    const b = document.createElement("b");
    b.textContent = "Video " + (i + 1) + (v.id ? "" : " \u00B7 " + (HOJA_RED_NOMBRE[v.red] || ""));
    const sm = document.createElement("small");
    sm.textContent = v.enlace.replace(/^https?:\/\/(www\.)?/i, "");
    txt.append(b, sm);
    it.append(mini, txt);
    it.addEventListener("click", () => {
      hojaCerrarMenuVideos();
      if (v.id) hojaAbrirVideo(v.id, v.enlace, padre);
      else hojaAbrirVideoSocial(v.red, v.enlace, padre);
    });
    menu.appendChild(it);
  });
  if (extras && extras.length) {
    const pie = document.createElement("div");
    pie.className = "em-video-menu-pie";
    extras.forEach((o) => {
      const it = document.createElement("button");
      it.type = "button";
      it.className = "em-video-menu-item em-link-menu-item";
      it.setAttribute("role", "menuitem");
      it.textContent = o.texto;
      it.addEventListener("click", () => { hojaCerrarMenuVideos(); o.accion(); });
      pie.appendChild(it);
    });
    menu.appendChild(pie);
  }
  document.body.appendChild(menu);
  // Debajo del botón que lo abrió (o arriba si abajo no cabe), sin salirse de la pantalla
  const r = ancla.getBoundingClientRect();
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - w - 8));
  let top = r.bottom + 6;
  if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
  menu.style.left = left + "px";
  menu.style.top = top + "px";
  const fuera = (e) => { if (!menu.contains(e.target)) hojaCerrarMenuVideos(); };
  const tecla = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      hojaCerrarMenuVideos();
      if (document.contains(ancla)) ancla.focus();
    }
  };
  const mover = (e) => { if (!menu.contains(e.target)) hojaCerrarMenuVideos(); };
  document.addEventListener("pointerdown", fuera, true);
  document.addEventListener("keydown", tecla, true);
  document.addEventListener("scroll", mover, true);
  window.addEventListener("resize", hojaCerrarMenuVideos);
  hojaMenuVideosLimpiar = () => {
    document.removeEventListener("pointerdown", fuera, true);
    document.removeEventListener("keydown", tecla, true);
    document.removeEventListener("scroll", mover, true);
    window.removeEventListener("resize", hojaCerrarMenuVideos);
    menu.remove();
    hojaMenuVideosLimpiar = null;
  };
  const primero = menu.querySelector(".em-video-menu-item");
  if (primero) primero.focus();
}

// ----- Reproductor de YouTube dentro de la hoja -----
// Al tocar una miniatura (o el botón ↗) de un link de YouTube se abre un cuadro con el video PAUSADO:
// hay que darle play. Al cerrarlo se quita el reproductor, así el video se detiene.
function hojaAbrirVideo(id, enlace, padre) {
  hojaCerrarVideo();
  const fondo = document.createElement("div");
  fondo.className = "em-hoja-dialogo em-hoja-video-fondo";
  const caja = document.createElement("div");
  caja.className = "em-hoja-video-caja";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-label", "Reproductor de video");
  const barra = document.createElement("div");
  barra.className = "em-hoja-video-barra";
  const abrir = document.createElement("a");
  abrir.href = enlace;
  abrir.target = "_blank";
  abrir.rel = "noopener noreferrer";
  abrir.textContent = "Abrir en YouTube ↗";
  const cerrar = document.createElement("button");
  cerrar.type = "button";
  cerrar.className = "em-hoja-icono";
  cerrar.setAttribute("aria-label", "Cerrar el video");
  cerrar.textContent = "×";
  barra.append(abrir, cerrar);
  const marco = document.createElement("div");
  marco.className = "em-hoja-video-marco";
  const iframe = document.createElement("iframe");
  // Sin autoplay: el video aparece pausado y se inicia con el botón de play
  iframe.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=0&rel=0&playsinline=1";
  iframe.title = "Video de YouTube";
  iframe.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  marco.appendChild(iframe);
  caja.append(barra, marco);
  fondo.appendChild(caja);
  (padre || emHoja).appendChild(fondo);
  cerrar.addEventListener("click", hojaCerrarVideo);
  fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) hojaCerrarVideo(); });
  cerrar.focus();
}
// ----- Visor de videos de Facebook, Instagram, TikTok, Threads y X dentro de la app -----
// Facebook e Instagram se ven dentro del cuadro (reproductor incrustado de la propia red; si el video es privado o no deja
// incrustarse, el enlace «Abrir en…» de arriba lo abre en otra pestaña). Las demás redes muestran su miniatura y un botón para abrirlo.
function hojaEmbedSocial(red, enlace) {
  let u;
  try { u = new URL(enlace); } catch (e) { return ""; }
  if (red === "facebook") {
    const esPost = /^\/(share\/p|permalink\.php|story\.php|groups\/|[^/]+\/posts)(\/|$)/.test(u.pathname);
    return "https://www.facebook.com/plugins/" + (esPost ? "post" : "video") + ".php?href=" + encodeURIComponent(enlace) + "&show_text=false";
  }
  if (red === "instagram") return u.origin + u.pathname.replace(/\/?$/, "/") + "embed/";
  return "";
}
function hojaAbrirVideoSocial(red, enlace, padre) {
  hojaCerrarVideo();
  const nombre = HOJA_RED_NOMBRE[red] || "la red";
  const fondo = document.createElement("div");
  fondo.className = "em-hoja-dialogo em-hoja-video-fondo";
  const caja = document.createElement("div");
  caja.className = "em-hoja-video-caja";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-label", "Video de " + nombre);
  const barra = document.createElement("div");
  barra.className = "em-hoja-video-barra";
  const abrir = document.createElement("a");
  abrir.href = enlace;
  abrir.target = "_blank";
  abrir.rel = "noopener noreferrer";
  abrir.textContent = "Abrir en " + nombre + " \u2197";
  const cerrar = document.createElement("button");
  cerrar.type = "button";
  cerrar.className = "em-hoja-icono";
  cerrar.setAttribute("aria-label", "Cerrar el video");
  cerrar.textContent = "\u00D7";
  barra.append(abrir, cerrar);
  const marco = document.createElement("div");
  marco.className = "em-hoja-video-marco";
  // Los reels y los videos de TikTok son verticales
  let vertical = red === "tiktok";
  try { if (/^\/(reel|reels)(\/|$)|\/reels?\//.test(new URL(enlace).pathname)) vertical = true; } catch (e) {}
  if (vertical) marco.classList.add("em-hoja-video-vertical");
  const src = hojaEmbedSocial(red, enlace);
  if (src) {
    const iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = "Video de " + nombre;
    iframe.allow = "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    marco.appendChild(iframe);
  } else {
    marco.classList.add("em-hoja-video-sinvisor");
    const img = document.createElement("img");
    img.alt = "";
    img.hidden = true;
    img.referrerPolicy = "no-referrer";
    img.addEventListener("load", () => { img.hidden = false; });
    img.addEventListener("error", () => { img.hidden = true; });
    hojaPedirMiniSocial(enlace, false, (s) => { img.src = s; });
    const boton = document.createElement("a");
    boton.href = enlace;
    boton.target = "_blank";
    boton.rel = "noopener noreferrer";
    boton.className = "em-hoja-guardar";
    boton.textContent = "Abrir el video en " + nombre + " \u2197";
    marco.append(img, boton);
  }
  caja.append(barra, marco);
  fondo.appendChild(caja);
  (padre || emHoja).appendChild(fondo);
  cerrar.addEventListener("click", hojaCerrarVideo);
  fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) hojaCerrarVideo(); });
  cerrar.focus();
}
// ----- Panel con los videos de una celda: cada video con su link arriba (abre en una pantalla nueva) -----
// El video se carga al tocar ▶ (así no se cargan todos a la vez); el que se tocó en la hoja se carga solo.
function hojaAbrirPanelVideos(videos, inicio, padre) {
  hojaCerrarVideo();
  hojaCerrarMenuVideos();
  const fondo = document.createElement("div");
  fondo.className = "em-hoja-dialogo em-hoja-video-fondo";
  const caja = document.createElement("div");
  caja.className = "em-hoja-video-caja em-hoja-panel-caja";
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-label", "Videos de la celda");
  const barra = document.createElement("div");
  barra.className = "em-hoja-video-barra";
  const titulo = document.createElement("strong");
  titulo.className = "em-hoja-panel-titulo";
  titulo.textContent = videos.length === 1 ? "Video" : videos.length + " videos";
  const cerrar = document.createElement("button");
  cerrar.type = "button";
  cerrar.className = "em-hoja-icono";
  cerrar.setAttribute("aria-label", "Cerrar");
  cerrar.textContent = "\u00D7";
  barra.append(titulo, cerrar);
  const lista = document.createElement("div");
  lista.className = "em-hoja-panel-lista";
  let activo = null;
  const bloques = videos.map((v) => {
    const nombreRed = HOJA_RED_NOMBRE[v.red] || "la red";
    const item = document.createElement("div");
    item.className = "em-hoja-panel-item";
    const enlace = document.createElement("a");
    enlace.className = "em-hoja-panel-link";
    enlace.href = v.enlace;
    enlace.target = "_blank";
    enlace.rel = "noopener noreferrer";
    enlace.title = "Abrir en una pantalla nueva: " + v.enlace;
    const corto = v.enlace.replace(/^https?:\/\/(www\.)?/i, "");
    enlace.textContent = (v.seccion ? "\u{1F4C1} " + v.seccion + " \u00B7 " : "") + corto + " \u2197";
    const marco = document.createElement("div");
    marco.className = "em-hoja-video-marco em-hoja-panel-marco em-video-menu-mini-" + v.red;
    let vertical = v.red === "tiktok";
    try { if (/^\/(reel|reels)(\/|$)|\/reels?\//.test(new URL(v.enlace).pathname)) vertical = true; } catch (e) {}
    if (vertical) marco.classList.add("em-hoja-video-vertical");
    const img = document.createElement("img");
    hojaPonerMiniatura(img, v);
    marco.appendChild(img);
    let embed = v.red === "youtube"
      ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(v.id) + "?autoplay=1&rel=0&playsinline=1"
      : hojaEmbedSocial(v.red, v.enlace);
    if (embed && v.red === "facebook") embed += "&autoplay=true";
    const bloque = { item, descargar: () => {}, cargar: () => {} };
    if (embed) {
      const play = document.createElement("button");
      play.type = "button";
      play.className = "em-hoja-panel-play";
      play.setAttribute("aria-label", "Reproducir el video de " + nombreRed);
      play.textContent = "\u25B6";
      marco.appendChild(play);
      bloque.cargar = () => {
        if (marco.querySelector("iframe")) return;
        if (activo && activo !== bloque) activo.descargar(); // solo un video a la vez, así no suenan dos
        const iframe = document.createElement("iframe");
        iframe.src = embed;
        iframe.title = "Video de " + nombreRed;
        iframe.allow = "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen";
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        marco.appendChild(iframe);
        marco.classList.add("em-hoja-panel-cargado");
        activo = bloque;
      };
      bloque.descargar = () => {
        const f = marco.querySelector("iframe");
        if (f) f.remove();
        marco.classList.remove("em-hoja-panel-cargado");
        if (activo === bloque) activo = null;
      };
      play.addEventListener("click", bloque.cargar);
    } else {
      // TikTok, Threads y X no se pueden ver dentro de otra página: miniatura y botón para abrirlo
      const abrir = document.createElement("a");
      abrir.href = v.enlace;
      abrir.target = "_blank";
      abrir.rel = "noopener noreferrer";
      abrir.className = "em-hoja-guardar em-hoja-panel-abrir";
      abrir.textContent = "Abrir el video en " + nombreRed + " \u2197";
      marco.appendChild(abrir);
    }
    item.append(enlace, marco);
    lista.appendChild(item);
    return bloque;
  });
  caja.append(barra, lista);
  fondo.appendChild(caja);
  (padre || emHoja).appendChild(fondo);
  cerrar.addEventListener("click", hojaCerrarVideo);
  fondo.addEventListener("pointerdown", (e) => { if (e.target === fondo) hojaCerrarVideo(); });
  const b = bloques[inicio] || bloques[0];
  if (b) {
    b.cargar();
    b.item.scrollIntoView({ block: "nearest" });
  }
  cerrar.focus();
}
function hojaCerrarVideo() {
  const f = document.querySelector(".em-hoja-video-fondo");
  if (f) f.remove();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.querySelector(".em-hoja-video-fondo")) {
    e.stopPropagation();
    hojaCerrarVideo();
  }
}, true);
emHojaTabla.addEventListener("click", (e) => {
  const gal = e.target.closest ? e.target.closest(".em-hoja-gal") : null;
  if (gal) { hojaClickGaleria(e, gal); return; }
  const a = e.target.closest ? e.target.closest(".em-hoja-mini, .em-hoja-link") : null;
  if (!a) return;
  if (a.classList.contains("em-hoja-mini")) { // miniatura suelta de una celda: mismo panel que en la galería
    const tdm = a.closest("td");
    const cel = tdm ? tdm.querySelector(".em-hoja-celda") : null;
    const vs = cel ? hojaPartesVideos(cel.value) : [];
    if (vs.length) { e.preventDefault(); hojaAbrirPanelVideos(vs, 0, emHoja); return; }
  }
  // Celda con varios videos (separados por comas): se abre el menú para elegir cuál ver
  const td = a.closest("td");
  const celda = td ? td.querySelector(".em-hoja-celda") : null;
  const varios = celda ? hojaListaYoutube(celda.value) : [];
  if (varios.length > 1) {
    e.preventDefault();
    hojaMenuVideos(varios, a, emHoja);
    return;
  }
  const id = hojaIdYoutube(a.getAttribute("href"));
  if (!id) return; // otros links se abren como siempre
  e.preventDefault();
  hojaAbrirVideo(id, a.getAttribute("href"));
});

// Cerrar o recargar la pestaña con cambios sin guardar
window.addEventListener("beforeunload", (e) => {
  if (!emHoja.hidden && hojaCargada && hojaSucia()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

