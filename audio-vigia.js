// ---------- Vigía de audio de Notas Polo ----------
// Avisa si una app POCO COMÚN empieza a sonar o a estar activa en segundo plano. Solo OBSERVA:
// no pausa, no silencia y no cierra nada de otras apps, y no guarda qué apps usas (solo cuenta
// cuántas suenan; únicamente los avisos quedan en un historial local de 50 como máximo).
//
// Una página web NO puede ver otras apps (el navegador lo impide por seguridad), así que esto solo
// funciona dentro de las apps nativas:
//   · Android (Capacitor): plugin «PoloAudio» (carpeta android/ de este paquete).
//   · Windows (Electron): window.poloEscritorio.vigiaAudio, con el MISMO contrato que Android:
//       vigiaAudio.llamar(metodo, opciones) -> Promise   con los métodos
//         estado() -> { accesoConcedido, resumen: { t, total, confiables } }
//         configurar({ config: "<json>" }), historial() -> { items: [...] }, limpiarHistorial()
//       vigiaAudio.alAlerta(fn)  -> fn({ t, paquete, nombre, nivel, motivo }) cuando hay un aviso.
//     (El lado de Windows todavía no está escrito: aquí ya queda la lista de procesos y el contrato.)
// En un navegador normal el panel solo explica esto y no hace nada más.
//
// Se carga DESPUÉS de app.js: usa sus funciones esAppNativa(), nativo() y nativoEscuchar().
(function () {
  "use strict";

  // ======================================================================
  //  LISTAS (editables). El lado nativo decide con estas listas; se le envían al activar.
  // ======================================================================

  // Tiendas de confianza (Android): la app que instaló el programa. Play Store es la principal.
  const TIENDAS_ANDROID = [
    "com.android.vending",               // Google Play Store
    "com.sec.android.app.samsungapps",   // Galaxy Store (Samsung)
    "com.amazon.venezia",                // Amazon Appstore
    "com.huawei.appmarket",              // AppGallery (Huawei)
    "com.xiaomi.mipicks",                // GetApps (Xiaomi)
    "com.heytap.market",                 // App Market (OPPO / OnePlus / realme)
    "com.oppo.market",                   // App Market (OPPO, versiones anteriores)
  ];

  // Fuentes de audio comunes en Android: paquete -> nombre. Estar aquí NO basta para ser de confianza:
  // si una de estas se instaló fuera de una tienda (APK, versión «modificada») se muestra un aviso suave.
  const FUENTES_ANDROID = {
    // Música y podcasts
    "com.spotify.music": "Spotify",
    "com.google.android.apps.youtube.music": "YouTube Music",
    "com.amazon.mp3": "Amazon Music",
    "deezer.android.app": "Deezer",
    "com.soundcloud.android": "SoundCloud",
    "com.apple.android.music": "Apple Music",
    "com.aspiro.tidal": "TIDAL",
    "com.pandora.android": "Pandora",
    "org.videolan.vlc": "VLC",
    "com.maxmpz.audioplayer": "Poweramp",
    "in.krosbits.musicolet": "Musicolet",
    "com.sec.android.app.music": "Samsung Music",
    "com.miui.player": "Mi Música",
    "com.heytap.music": "Música (OPPO)",
    "com.oppo.music": "Música (OPPO)",
    "com.android.music": "Música",
    "com.google.android.apps.podcasts": "Google Podcasts",
    "com.bambuna.podcastaddict": "Podcast Addict",
    "au.com.shiftyjelly.pocketcasts": "Pocket Casts",
    "com.audible.application": "Audible",
    "tunein.player": "TuneIn Radio",
    "com.shazam.android": "Shazam",
    // Video y redes sociales
    "com.google.android.youtube": "YouTube",
    "com.netflix.mediaclient": "Netflix",
    "com.amazon.avod.thirdpartyclient": "Prime Video",
    "com.disney.disneyplus": "Disney+",
    "com.wbd.stream": "Max",
    "tv.twitch.android.app": "Twitch",
    "com.zhiliaoapp.musically": "TikTok",
    "com.instagram.android": "Instagram",
    "com.facebook.katana": "Facebook",
    "com.twitter.android": "X",
    "com.mxtech.videoplayer.ad": "MX Player",
    "com.google.android.apps.photos": "Google Fotos",
    // Navegadores
    "com.android.chrome": "Chrome",
    "org.mozilla.firefox": "Firefox",
    "com.microsoft.emmx": "Edge",
    "com.brave.browser": "Brave",
    "com.opera.browser": "Opera",
    "com.sec.android.app.sbrowser": "Samsung Internet",
    // Llamadas, mensajes y asistentes
    "com.whatsapp": "WhatsApp",
    "org.telegram.messenger": "Telegram",
    "com.discord": "Discord",
    "com.google.android.apps.meetings": "Google Meet",
    "us.zoom.videomeetings": "Zoom",
    "com.microsoft.teams": "Teams",
    "com.skype.raider": "Skype",
    "com.google.android.googlequicksearchbox": "Google / Asistente",
    "com.google.android.apps.maps": "Google Maps",
  };

  // Fuentes de audio comunes en PC (Windows): nombre del proceso en minúsculas -> nombre.
  const FUENTES_PC = {
    // Música y video
    "spotify.exe": "Spotify",
    "vlc.exe": "VLC",
    "wmplayer.exe": "Reproductor de Windows Media",
    "music.ui.exe": "Groove Música",
    "microsoft.media.player.exe": "Reproductor multimedia",
    "itunes.exe": "iTunes",
    "applemusic.exe": "Apple Music",
    "foobar2000.exe": "foobar2000",
    "aimp.exe": "AIMP",
    "musicbee.exe": "MusicBee",
    "winamp.exe": "Winamp",
    "tidal.exe": "TIDAL",
    "deezer.exe": "Deezer",
    "amazon music.exe": "Amazon Music",
    "potplayermini64.exe": "PotPlayer",
    "potplayermini.exe": "PotPlayer",
    "mpc-hc64.exe": "MPC-HC",
    "mpc-be64.exe": "MPC-BE",
    "mpv.exe": "mpv",
    "audacity.exe": "Audacity",
    // Navegadores
    "chrome.exe": "Chrome",
    "msedge.exe": "Edge",
    "firefox.exe": "Firefox",
    "brave.exe": "Brave",
    "opera.exe": "Opera",
    "vivaldi.exe": "Vivaldi",
    // Llamadas, mensajes y juegos
    "discord.exe": "Discord",
    "teams.exe": "Teams",
    "ms-teams.exe": "Teams",
    "zoom.exe": "Zoom",
    "skype.exe": "Skype",
    "whatsapp.exe": "WhatsApp",
    "telegram.exe": "Telegram",
    "steam.exe": "Steam",
    "steamwebhelper.exe": "Steam",
  };

  // ======================================================================
  //  AJUSTES (solo en este dispositivo)
  // ======================================================================
  const CLAVE = "polo-vigia-audio";
  const MAX_APROBADAS = 200;

  function leerAjustes() {
    try {
      const a = JSON.parse(localStorage.getItem(CLAVE) || "{}") || {};
      return {
        activo: a.activo === true,
        anonimos: a.anonimos === true,
        aprobadas: Array.isArray(a.aprobadas) ? a.aprobadas.filter((x) => typeof x === "string").slice(0, MAX_APROBADAS) : [],
      };
    } catch (e) {
      return { activo: false, anonimos: false, aprobadas: [] };
    }
  }
  const aj = leerAjustes();
  function guardarAjustes() { try { localStorage.setItem(CLAVE, JSON.stringify(aj)); } catch (e) { /* sin almacenamiento */ } }

  // ======================================================================
  //  PUENTE CON LA APP NATIVA
  // ======================================================================
  function crearPuente() {
    try {
      if (typeof esAppNativa === "function" && esAppNativa()) {
        return {
          plataforma: "android",
          conocidas: Object.keys(FUENTES_ANDROID),
          tiendas: TIENDAS_ANDROID,
          llamar: (metodo, opciones) => nativo("PoloAudio", metodo, opciones || {}),
          escuchar: (fn) => { try { nativoEscuchar("PoloAudio", "audioAlerta", fn); } catch (e) { /* sin eventos */ } },
        };
      }
    } catch (e) { /* no es la app de Android */ }
    try {
      const v = window.poloEscritorio && window.poloEscritorio.vigiaAudio;
      if (v && typeof v.llamar === "function") {
        return {
          plataforma: "pc",
          conocidas: Object.keys(FUENTES_PC),
          tiendas: [],
          llamar: (metodo, opciones) => Promise.resolve(v.llamar(metodo, opciones || {})),
          escuchar: (fn) => { try { if (typeof v.alAlerta === "function") v.alAlerta(fn); } catch (e) { /* sin eventos */ } },
        };
      }
    } catch (e) { /* no es la app de Windows */ }
    return null;
  }
  const puente = crearPuente();

  function enviarConfig() {
    if (!puente) return Promise.resolve();
    const config = JSON.stringify({
      activo: aj.activo,
      anonimos: aj.anonimos,
      tiendas: puente.tiendas,
      conocidas: puente.conocidas,
      aprobadas: aj.aprobadas,
    });
    return puente.llamar("configurar", { config }).catch(() => { /* el panel avisa si falta el módulo nativo */ });
  }

  // ======================================================================
  //  INTERFAZ
  // ======================================================================
  const el = (tag, clase, texto) => {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    return e;
  };
  const cuando = (t) => {
    try { return new Date(Number(t)).toLocaleString("es-MX", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); }
    catch (e) { return ""; }
  };

  function estilos() {
    const s = document.createElement("style");
    s.textContent = [
      ".av-opcion { display: flex; gap: 10px; align-items: flex-start; margin: 10px 0; line-height: 1.35; }",
      ".av-opcion input { margin-top: 3px; }",
      ".av-sub { margin: 12px 0 4px; font-size: 1rem; }",
      ".av-lista { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 8px; }",
      ".av-lista li { padding: 9px 11px; border: 1px solid var(--nb-borde); border-radius: 10px; background: #f4f9ff; font-size: 0.9rem; }",
      ".av-lista li.av-alerta { border-color: #e0a09a; background: #fdf1f0; }",
      ".av-lista .av-t { display: block; font-weight: 700; }",
      ".av-lista .av-m { display: block; color: var(--nb-suave); margin: 2px 0 6px; }",
      ".av-lista .av-pk { display: block; font-size: 0.78rem; color: var(--nb-suave); word-break: break-all; }",
      ".av-mini { padding: 5px 11px; font-size: 0.82rem; }",
      ".av-banner { position: fixed; left: 12px; right: 12px; top: calc(12px + env(safe-area-inset-top, 0px)); z-index: 120;",
      "  max-width: 520px; margin: 0 auto; padding: 12px 14px; color: #3d1512; background: #fff3f1; border: 2px solid #d63a2f;",
      "  border-radius: 14px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35); }",
      ".av-banner[hidden] { display: none; }",
      ".av-banner.av-aviso { color: #1d3a5c; background: #f4f9ff; border-color: #4f94d4; }",
      ".av-banner strong, .av-banner span { display: block; }",
      ".av-banner span { margin: 3px 0 8px; font-size: 0.92rem; }",
    ].join("\n");
    document.head.appendChild(s);
  }

  function montar() {
    estilos();

    // ----- Botón en la barra lateral -----
    const btn = el("button", "btn-lateral-notas");
    btn.id = "btn-vigia-audio";
    btn.type = "button";
    btn.appendChild(el("span", "btn-lateral-icono", "🛡️"));
    btn.lastChild.setAttribute("aria-hidden", "true");
    btn.appendChild(el("span", "", "Vigía de audio"));
    btn.style.marginTop = "10px";
    const ancla = document.getElementById("btn-sin-internet");
    if (ancla && ancla.parentNode) ancla.parentNode.insertBefore(btn, ancla.nextSibling);
    else { const lat = document.querySelector("aside"); if (lat) lat.appendChild(btn); else document.body.appendChild(btn); }

    // ----- Ventana -----
    const modal = el("div", "pv-modal");
    modal.hidden = true;
    modal.innerHTML = `
      <div class="pv-caja" role="dialog" aria-modal="true" aria-labelledby="av-titulo">
        <div class="pv-cab">
          <h3 id="av-titulo" class="pv-titulo">🛡️ Vigía de audio</h3>
          <button type="button" class="pv-cerrar" aria-label="Cerrar">&times;</button>
        </div>
        <p class="pv-ayuda">Te avisa si una app poco común empieza a sonar en segundo plano. Solo observa: no pausa,
          no silencia ni cierra nada, y no guarda qué apps usas (solo cuenta cuántas suenan; únicamente los avisos
          quedan en un historial en este dispositivo).</p>
        <p class="pv-ayuda av-plataforma"></p>
        <label class="av-opcion"><input type="checkbox" class="av-activo" /><span>Activar el vigía</span></label>
        <div class="av-bloque-android" hidden>
          <p class="pv-estado av-acceso"></p>
          <div class="pv-fila"><button type="button" class="pv-btn pv-sec av-dar-acceso">Dar acceso en Ajustes</button></div>
          <p class="pv-ayuda" style="margin-top:8px">Android pide el permiso «Acceso a notificaciones» para poder ver qué
            reproductores están activos. El vigía no lee tus notificaciones; solo usa ese permiso para esto.</p>
        </div>
        <label class="av-opcion"><input type="checkbox" class="av-anonimos" /><span>Experimental: avisar también si suena audio
          que ningún reproductor explica (puede avisar por sonidos de esta misma app o de juegos)</span></label>
        <p class="pv-estado av-resumen" aria-live="polite"></p>
        <h4 class="av-sub">Avisos recientes</h4>
        <ul class="av-lista av-historial"></ul>
        <div class="pv-fila"><button type="button" class="pv-btn pv-sec av-borrar">Borrar historial</button></div>
        <h4 class="av-sub">Marcadas como normales</h4>
        <ul class="av-lista av-aprobadas"></ul>
      </div>`;
    document.body.appendChild(modal);

    // ----- Aviso en pantalla -----
    const banner = el("div", "av-banner");
    banner.hidden = true;
    banner.setAttribute("role", "alert");
    const bTitulo = el("strong"), bMotivo = el("span");
    const bFila = el("div", "pv-fila");
    bFila.style.marginTop = "0";
    const bNormal = el("button", "pv-btn pv-sec av-mini", "Es normal");
    const bVer = el("button", "pv-btn pv-sec av-mini", "Ver");
    const bCerrar = el("button", "pv-btn pv-sec av-mini", "Cerrar");
    [bNormal, bVer, bCerrar].forEach((b) => { b.type = "button"; bFila.appendChild(b); });
    banner.append(bTitulo, bMotivo, bFila);
    document.body.appendChild(banner);

    const q = (s) => modal.querySelector(s);
    const chkActivo = q(".av-activo"), chkAnon = q(".av-anonimos");
    const plataforma = q(".av-plataforma"), bloqueAndroid = q(".av-bloque-android"), acceso = q(".av-acceso");
    const resumen = q(".av-resumen"), listaHist = q(".av-historial"), listaApr = q(".av-aprobadas");
    let reloj = null, alertaActual = null;

    function decir(e, msg, tipo) { e.textContent = msg || ""; e.className = e.className.replace(/\s*(error|ok)\b/g, "") + (tipo ? " " + tipo : ""); }

    function pintarAprobadas() {
      listaApr.innerHTML = "";
      if (!aj.aprobadas.length) { const li = el("li", "", "Ninguna."); listaApr.appendChild(li); return; }
      aj.aprobadas.forEach((id) => {
        const li = el("li");
        li.appendChild(el("span", "av-pk", id));
        const quitar = el("button", "pv-btn pv-sec av-mini", "Quitar");
        quitar.type = "button";
        quitar.addEventListener("click", () => {
          aj.aprobadas = aj.aprobadas.filter((x) => x !== id);
          guardarAjustes(); enviarConfig(); pintarAprobadas();
        });
        li.appendChild(quitar);
        listaApr.appendChild(li);
      });
    }

    function marcarNormal(id) {
      if (!id || aj.aprobadas.indexOf(id) !== -1) return;
      if (aj.aprobadas.length >= MAX_APROBADAS) aj.aprobadas.shift();
      aj.aprobadas.push(id);
      guardarAjustes(); enviarConfig(); pintarAprobadas();
    }

    function pintarHistorial(items) {
      listaHist.innerHTML = "";
      if (!items || !items.length) { listaHist.appendChild(el("li", "", "Sin avisos.")); return; }
      items.slice(0, 15).forEach((a) => {
        const li = el("li", a.nivel === "alerta" ? "av-alerta" : "");
        li.appendChild(el("span", "av-t", (a.nivel === "alerta" ? "⚠️ " : "ℹ️ ") + (a.nombre || "Sin nombre") + " · " + cuando(a.t)));
        li.appendChild(el("span", "av-m", a.motivo || ""));
        if (a.paquete) {
          li.appendChild(el("span", "av-pk", a.paquete));
          if (aj.aprobadas.indexOf(a.paquete) === -1) {
            const ok = el("button", "pv-btn pv-sec av-mini", "Es normal");
            ok.type = "button";
            ok.style.marginTop = "6px";
            ok.addEventListener("click", () => { marcarNormal(a.paquete); pintarHistorial(items); });
            li.appendChild(ok);
          }
        }
        listaHist.appendChild(li);
      });
    }

    async function refrescar() {
      chkActivo.checked = aj.activo;
      chkAnon.checked = aj.anonimos;
      pintarAprobadas();
      if (!puente) {
        plataforma.textContent = "Aquí no puedo ver otras apps: un navegador no lo permite por seguridad. El vigía funciona en la app de Android de Notas Polo (y, más adelante, en la de Windows).";
        chkActivo.disabled = chkAnon.disabled = true;
        bloqueAndroid.hidden = true;
        decir(resumen, "");
        pintarHistorial([]);
        return;
      }
      plataforma.textContent = puente.plataforma === "android" ? "App de Android detectada." : "App de PC detectada.";
      chkActivo.disabled = chkAnon.disabled = false;
      try {
        const est = await puente.llamar("estado");
        const hist = await puente.llamar("historial");
        pintarHistorial(hist && hist.items);
        bloqueAndroid.hidden = puente.plataforma !== "android";
        if (puente.plataforma === "android") {
          decir(acceso, est && est.accesoConcedido ? "✔ Acceso a notificaciones concedido" : "✖ Falta dar el acceso a notificaciones", est && est.accesoConcedido ? "ok" : "error");
        }
        const r = est && est.resumen;
        if (!aj.activo) decir(resumen, "El vigía está apagado.");
        else if (puente.plataforma === "android" && !(est && est.accesoConcedido)) decir(resumen, "Activado, pero sin el acceso no puede ver qué suena.", "error");
        else if (r && typeof r.total === "number") decir(resumen, "Última revisión (" + cuando(r.t) + "): suenan " + r.total + " fuente(s), " + r.confiables + " de confianza.");
        else decir(resumen, "Activado. Aún no hay revisiones.");
      } catch (e) {
        decir(resumen, "La app todavía no trae el módulo del vigía (ver android/INSTALAR-ANDROID.md). Detalle: " + ((typeof nativoMensaje === "function" ? nativoMensaje(e) : (e && e.message)) || e), "error");
      }
    }

    chkActivo.addEventListener("change", () => { aj.activo = chkActivo.checked; guardarAjustes(); enviarConfig().then(refrescar); });
    chkAnon.addEventListener("change", () => { aj.anonimos = chkAnon.checked; guardarAjustes(); enviarConfig().then(refrescar); });
    q(".av-dar-acceso").addEventListener("click", () => { if (puente) puente.llamar("abrirAjustesAcceso").catch(() => {}); });
    q(".av-borrar").addEventListener("click", async () => { try { await puente.llamar("limpiarHistorial"); } catch (e) { /* nada */ } refrescar(); });

    function abrir() {
      modal.hidden = false;
      refrescar();
      clearInterval(reloj);
      reloj = setInterval(refrescar, 5000);
    }
    function cerrar() { modal.hidden = true; clearInterval(reloj); reloj = null; }
    btn.addEventListener("click", abrir);
    q(".pv-cerrar").addEventListener("click", cerrar);
    modal.addEventListener("click", (e) => { if (e.target === modal) cerrar(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) cerrar(); });

    // ----- Aviso en vivo (cuando la app está abierta) -----
    bCerrar.addEventListener("click", () => { banner.hidden = true; alertaActual = null; });
    bVer.addEventListener("click", () => { banner.hidden = true; abrir(); });
    bNormal.addEventListener("click", () => {
      if (alertaActual && alertaActual.paquete) marcarNormal(alertaActual.paquete);
      banner.hidden = true; alertaActual = null;
    });
    function mostrarAviso(a) {
      if (!a) return;
      alertaActual = a;
      banner.className = "av-banner" + (a.nivel === "alerta" ? "" : " av-aviso");
      bTitulo.textContent = (a.nivel === "alerta" ? "⚠️ " : "ℹ️ ") + (a.nombre || "App sin nombre") + " suena en segundo plano";
      bMotivo.textContent = a.motivo || "";
      bNormal.hidden = !a.paquete;
      banner.hidden = false;
      if (!modal.hidden) refrescar();
    }

    if (puente) {
      puente.escuchar(mostrarAviso);
      enviarConfig(); // al abrir la app, el lado nativo recibe la configuración y las listas al día
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar);
    else montar();
  }
  // Para probar las listas fuera del navegador (node)
  if (typeof module === "object" && module.exports) module.exports = { FUENTES_ANDROID, FUENTES_PC, TIENDAS_ANDROID };
})();
