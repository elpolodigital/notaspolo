// ---------- Inicio ----------
// Al abrir o recargar la página (F5) solo se ve el menú principal (el calendario se abre con su botón)
mostrarSeccion("");
mensajeInicio.hidden = false; // mostrarSeccion lo oculta; en el inicio sí debe verse «Elige una sección…»
cargarDatos();


// ---------- Instalar en la pantalla de inicio (PWA) ----------
// Chrome/Edge/Android avisan con «beforeinstallprompt»; en iPhone (Safari) no existe ese aviso y se instala a mano desde «Compartir».
(function instalarApp() {
  const boton = document.getElementById("btn-instalar");
  const ayuda = document.getElementById("instalar-ayuda");
  if (!boton || !ayuda) return;

  const yaInstalada = () =>
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (yaInstalada()) return; // dentro de la app instalada el botón no hace falta

  let evento = null;
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  boton.hidden = false;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    evento = e;
  });
  window.addEventListener("appinstalled", () => {
    evento = null;
    boton.hidden = true;
    ayuda.hidden = true;
  });

  boton.addEventListener("click", async () => {
    if (evento) {
      evento.prompt();
      try { await evento.userChoice; } catch (e) {}
      evento = null;
      return;
    }
    ayuda.textContent = esIOS
      ? "En iPhone/iPad: abre esta página en Safari, toca el botón Compartir (el cuadro con la flecha hacia arriba) y elige «Añadir a pantalla de inicio»."
      : "Abre el menú del navegador (⋮ o ⋯) y elige «Instalar app» o «Añadir a pantalla de inicio». Si no aparece, recarga la página una vez y vuelve a intentarlo.";
    ayuda.hidden = !ayuda.hidden;
  });

  // El service worker es lo que permite instalar la app y que abra al instante desde la copia guardada.
  // Unos segundos después de abrir le pide revisar (en segundo plano) si hay una versión nueva.
  if ("serviceWorker" in navigator && !ES_PANTALLA_EXTRA) {
    let avisoVersion = null;
    const mostrarAvisoVersion = () => {
      if (avisoVersion) return;
      avisoVersion = document.createElement("div");
      avisoVersion.setAttribute("role", "status");
      avisoVersion.style.cssText = "position:fixed;left:12px;right:12px;bottom:16px;z-index:99999;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;color:#fff;background:#4a2685;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);font:600 .9rem system-ui,sans-serif";
      const t = document.createElement("span");
      t.textContent = "Hay una versión nueva de Notas Polo";
      const mk = (txt, fondo, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = txt;
        b.style.cssText = "padding:8px 14px;font:inherit;color:#fff;background:" + fondo + ";border:0;border-radius:10px;cursor:pointer";
        b.addEventListener("click", fn);
        return b;
      };
      const fila = document.createElement("span");
      fila.style.cssText = "display:flex;gap:8px";
      fila.append(mk("Luego", "rgba(255,255,255,.2)", () => avisoVersion.remove()), mk("Actualizar", "#7a44d6", () => location.reload()));
      avisoVersion.append(t, fila);
      document.body.appendChild(avisoVersion);
    };
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data && e.data.tipo === "polo-nueva-version") mostrarAvisoVersion();
    });
    let ultimaPeticion = 0;
    const pedirRevision = () => {
      if (Date.now() - ultimaPeticion < 30 * 60 * 1000) return;
      ultimaPeticion = Date.now();
      navigator.serviceWorker.ready.then((reg) => { if (reg.active) reg.active.postMessage({ tipo: "revisar" }); }).catch(() => {});
    };
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
      setTimeout(pedirRevision, 5000);
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) pedirRevision(); });
  }
})();


// ---------- Copia de la cola para la subida en segundo plano (Background Sync) ----------
// El service worker (sw.js) no puede leer localStorage, así que aquí se copia a IndexedDB («polo-sync») la cola de notas
// sin subir y la sesión de este dispositivo. Con eso, en Chrome/Edge el navegador sube las notas al volver el internet
// AUNQUE la ventana de la app esté cerrada. Lo que el service worker sube se anota en «hechos» y aquí se quita de la cola.
// Si el navegador no tiene Background Sync, todo sigue funcionando como antes (se suben al abrir la app).
(function sincronizacionSegundoPlano() {
  const CLAVE_COLA = "polo-offline-cola";
  let temporizador = null;

  function abrirBD() {
    return new Promise((ok, mal) => {
      if (!window.indexedDB) { mal(new Error("Sin IndexedDB")); return; }
      const q = indexedDB.open("polo-sync", 1);
      q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains("kv")) q.result.createObjectStore("kv"); };
      q.onsuccess = () => ok(q.result);
      q.onerror = () => mal(q.error);
    });
  }
  function bdEscribir(db, clave, valor) {
    return new Promise((ok, mal) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(valor, clave);
      tx.oncomplete = () => ok();
      tx.onerror = () => mal(tx.error);
    });
  }
  // Lee y vacía «hechos» en una sola operación
  function bdTomarHechos(db) {
    return new Promise((ok, mal) => {
      const tx = db.transaction("kv", "readwrite");
      const st = tx.objectStore("kv");
      const g = st.get("hechos");
      let lista = [];
      g.onsuccess = () => { lista = Array.isArray(g.result) ? g.result : []; if (lista.length) st.delete("hechos"); };
      tx.oncomplete = () => ok(lista);
      tx.onerror = () => mal(tx.error);
    });
  }
  const leerCola = () => { try { return JSON.parse(localStorage.getItem(CLAVE_COLA)) || []; } catch (e) { return []; } };
  const leerSesion = () => {
    try { const u = JSON.parse(localStorage.getItem(CLAVE_SESION)); return u && u.credencial ? u : null; } catch (e) { return null; }
  };

  // Notas que el service worker ya subió: se quitan de la cola y se agregan a la copia de su lista
  async function reconciliar(db) {
    const hechos = await bdTomarHechos(db);
    if (!hechos.length) return 0;
    try { await ofListo; } catch (e) {}
    const ids = new Set(hechos.map((h) => String(h.payload && h.payload.id)));
    hechos.forEach((h) => { try { ofMezclarEnCache(h.accion, h.payload); } catch (e) {} });
    try {
      localStorage.setItem(CLAVE_COLA, JSON.stringify(leerCola().filter((x) => !(x.payload && ids.has(String(x.payload.id))))));
    } catch (e) {}
    return hechos.length;
  }

  function registrar() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready
      .then((reg) => { if (reg.sync) return reg.sync.register("polo-subir-cola"); })
      .catch(() => {});
  }

  async function espejo() {
    let db;
    try { db = await abrirBD(); } catch (e) { return 0; }
    let n = 0;
    try { n = await reconciliar(db); } catch (e) {}
    const u = leerSesion();
    const cola = leerCola();
    try {
      await bdEscribir(db, "estado", {
        url: CONFIG.APPS_SCRIPT_URL,
        token: CONFIG.TOKEN,
        cred: u ? u.credencial : "",
        exp: u ? u.exp : 0,
        cola: cola,
        act: Date.now(),
      });
    } catch (e) {}
    try { db.close(); } catch (e) {}
    if (n && window.poloActualizarPendientes) window.poloActualizarPendientes();
    if (cola.length) registrar();
    return n;
  }

  // Se llama cada vez que cambia la cola o la sesión (junta varios cambios seguidos en uno)
  window.poloEspejo = function () {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { espejo().catch(() => {}); }, 400);
  };

  if ("serviceWorker" in navigator && !ES_PANTALLA_EXTRA) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (!e.data || e.data.tipo !== "polo-cola-subida") return;
      espejo().then(() => {
        if (window.poloDecir) {
          const n = e.data.n || 0;
          window.poloDecir("✓ " + (n === 1 ? "1 nota hecha sin internet se subió" : (n || "Varias") + " notas hechas sin internet se subieron") + " en segundo plano. Vuelve a abrir la zona para verla.");
        }
      });
    });
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) window.poloEspejo(); });
  window.addEventListener("online", () => window.poloEspejo());
  setTimeout(() => window.poloEspejo(), 2500);
})();


// ---------- Notas hechas sin internet: se suben solas al volver la conexión ----------
// La versión «Sin internet» (sin-internet.html) guarda las notas en este dispositivo (cola «polo-offline-cola»).
// Aquí, con la app principal abierta y con sesión, se suben una por una a Google Drive/Sheets. Una nota solo se quita
// de la cola cuando el Apps Script confirma que ya quedó guardada. El «bloqueo» evita que la página sin internet
// y esta suban lo mismo a la vez.
(function subirPendientesSinInternet() {
  const CLAVE_COLA = "polo-offline-cola";
  const CLAVE_BLOQUEO = "polo-offline-bloqueo";
  let subiendo = false;
  let pildora = null; // botón «N notas sin subir»
  let panelPend = null; // lista que se abre al tocarlo

  const leer = () => {
    try { return JSON.parse(localStorage.getItem(CLAVE_COLA)) || []; } catch (e) { return []; }
  };
  const guardar = (c) => {
    try { localStorage.setItem(CLAVE_COLA, JSON.stringify(c)); } catch (e) {}
    try {
      actualizarInsignia();
      if (window.poloEspejo) window.poloEspejo();
    } catch (e) {}
  };
  const bloqueoLibre = () => Date.now() - (+localStorage.getItem(CLAVE_BLOQUEO) || 0) > 90000;
  const marcarBloqueo = () => { try { localStorage.setItem(CLAVE_BLOQUEO, String(Date.now())); } catch (e) {} };
  const soltarBloqueo = () => { try { localStorage.removeItem(CLAVE_BLOQUEO); } catch (e) {} };

  let aviso = null;
  let avisoTimer = null;
  function decir(texto, tipo) {
    if (!aviso) {
      aviso = document.createElement("div");
      aviso.className = "aviso-flotante";
      aviso.setAttribute("role", "status");
      document.body.appendChild(aviso);
    }
    aviso.textContent = texto;
    aviso.classList.toggle("error", tipo === "error");
    aviso.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { aviso.hidden = true; }, 7000);
  }

  // Una nota con error se vuelve a intentar (hasta 3 veces, cada 10 minutos): muchos errores son momentáneos
  // (Google ocupado, bloqueo de la hoja...). Los que siguen fallando se quedan guardados.
  // «enCurso»: la subida inmediata de esa nota está en marcha (no se duplica)
  const pendiente = (x) =>
    !(x.enCurso && Date.now() - x.enCurso < 45000) &&
    (!x.error || ((x.intentos || 0) < 5 && Date.now() - (x.errorEn || 0) > 60000));

  async function subir() {
    if (subiendo || !navigator.onLine) return;
    await ofListo;
    if (!leer().some(pendiente)) return;
    if (!credencialVigente()) return; // sin sesión no se puede subir; se intentará cuando haya
    if (!bloqueoLibre()) return;
    subiendo = true;
    marcarBloqueo();
    let subidas = 0;
    let conError = 0;
    try {
      while (true) {
        const it = leer().find(pendiente);
        if (!it) break;
        decir("Subiendo notas hechas sin internet… (" + (subidas + 1) + ")");
        try {
          await llamarNotasRed(it.accion, it.payload, 30000);
          ofMezclarEnCache(it.accion, it.payload);
          guardar(leer().filter((x) => x.payload.id !== it.payload.id));
          subidas++;
          marcarBloqueo();
        } catch (e) {
          if (!credencialVigente()) break; // la sesión se cerró: las notas se quedan guardadas
          if (e instanceof TypeError || (e && e.name === "AbortError")) break; // se cortó la conexión: se reintenta después
          // Google respondió una página en vez de datos (ocupado o tardó): no es un error de la nota, se reintenta en un rato
          if (e && /Google respondió una página/.test(String(e.message))) { decir("Google está tardando en responder; se reintentará en un minuto."); break; }
          const c = leer();
          const pos = c.findIndex((x) => x.payload.id === it.payload.id);
          if (pos !== -1) { c[pos].error = e.message || "Error desconocido"; c[pos].intentos = (c[pos].intentos || 0) + 1; c[pos].errorEn = Date.now(); guardar(c); }
          conError++;
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    } finally {
      subiendo = false;
      soltarBloqueo();
    }
    if (subidas) {
      try { if (notasCargadas) dibujarNotas(); } catch (e) {} // quita las marcas «⏳ sin subir»
      decir("✓ " + subidas + (subidas === 1 ? " nota guardada en el teléfono ya se subió" : " notas guardadas en el teléfono ya se subieron") +
        (conError ? " · " + conError + " con error (siguen guardadas en el teléfono)" : "") + ".");
    } else if (conError) {
      decir(conError + " nota(s) no se pudieron subir; siguen guardadas en «Sin internet».", "error");
    }
  }

  // ---- Insignia «N notas sin subir» (con lista) y número sobre el icono de la app instalada ----
  const zonaDe = (x) => String(x.zona || x.accion || "Nota");
  const nombreDe = (x) => {
    const p = x.payload || {};
    return String(p.nombre || p.texto || p.descripcion || p.informacion || "(sin nombre)").replace(/\s+/g, " ").trim().slice(0, 60);
  };

  function crearInsignia() {
    pildora = document.createElement("button");
    pildora.type = "button";
    pildora.className = "pend-insignia";
    pildora.hidden = true;
    pildora.setAttribute("aria-haspopup", "dialog");
    panelPend = document.createElement("div");
    panelPend.className = "pend-panel";
    panelPend.hidden = true;
    panelPend.setAttribute("role", "dialog");
    panelPend.setAttribute("aria-label", "Notas sin subir");
    document.body.appendChild(pildora);
    document.body.appendChild(panelPend);
    pildora.addEventListener("click", () => {
      panelPend.hidden = !panelPend.hidden;
      if (!panelPend.hidden) dibujarPanelPend();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panelPend.hidden) panelPend.hidden = true; });
  }

  function dibujarPanelPend() {
    const cola = leer();
    panelPend.textContent = "";
    const titulo = document.createElement("strong");
    titulo.textContent = "Notas guardadas en este teléfono";
    panelPend.appendChild(titulo);
    const estado = document.createElement("p");
    estado.className = "pend-estado";
    estado.textContent = !navigator.onLine
      ? "Sin internet: se subirán solas al volver la conexión."
      : credencialVigente()
        ? "Hay internet: se suben solas en unos segundos (o pulsa «Subir ahora»)."
        : "Hay internet, pero falta iniciar sesión con Google (menú ☰) para subirlas.";
    panelPend.appendChild(estado);
    const lista = document.createElement("ul");
    lista.className = "pend-lista";
    cola.forEach((x) => {
      const li = document.createElement("li");
      const t = document.createElement("span");
      t.textContent = zonaDe(x) + " · " + nombreDe(x);
      li.appendChild(t);
      if (x.error) {
        const er = document.createElement("small");
        er.className = "pend-error";
        er.textContent = "Error: " + x.error;
        li.appendChild(er);
      }
      lista.appendChild(li);
    });
    panelPend.appendChild(lista);
    const fila = document.createElement("div");
    fila.className = "pend-botones";
    const ahora = document.createElement("button");
    ahora.type = "button";
    ahora.textContent = "Subir ahora";
    ahora.addEventListener("click", () => {
      if (!navigator.onLine) { decir("Todavía no hay internet: se subirán al volver la conexión."); return; }
      if (!credencialVigente()) { decir("Inicia sesión con Google (menú ☰) para subirlas.", "error"); return; }
      // Un reintento manual también vuelve a intentar las que habían fallado
      const c = leer();
      c.forEach((x) => { delete x.error; delete x.intentos; delete x.errorEn; });
      guardar(c);
      subir();
    });
    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.className = "pend-cerrar";
    cerrar.textContent = "Cerrar";
    cerrar.addEventListener("click", () => { panelPend.hidden = true; });
    fila.appendChild(ahora);
    fila.appendChild(cerrar);
    panelPend.appendChild(fila);
  }

  // Sube YA una nota recién guardada. Devuelve la respuesta de Google si quedó subida, o null si se queda en la cola
  // (sin internet, Google tardó, sesión vencida). Si Google la rechaza de verdad, quita la nota de la cola y lanza el error.
  window.poloSubirYa = async function (id) {
    const sid = String(id);
    const esa = (x) => x.payload && String(x.payload.id) === sid;
    const marcar = (valor) => {
      const c = leer();
      const pos = c.findIndex(esa);
      if (pos === -1) return null;
      if (valor) c[pos].enCurso = valor; else delete c[pos].enCurso;
      guardar(c);
      return c[pos];
    };
    const it = marcar(Date.now());
    if (!it) return { ok: true }; // ya la subió el segundo plano
    if (!navigator.onLine || !credencialVigente()) { marcar(0); return null; }
    try {
      const j = await llamarNotasRed(it.accion, it.payload, 20000);
      guardar(leer().filter((x) => !esa(x)));
      return j;
    } catch (e) {
      marcar(0);
      if (!credencialVigente()) return null;
      if (ofSinRed(e) || e instanceof TypeError || (e && /Google respondió una página/.test(String(e.message)))) return null;
      guardar(leer().filter((x) => !esa(x))); // rechazo real: se le avisa a quien guardó (no se queda atascada)
      throw e;
    }
  };
  window.poloEsPendiente = (id) => leer().some((x) => x.payload && String(x.payload.id) === String(id));

  function actualizarInsignia() {
    const cola = leer();
    const n = cola.length;
    // Número sobre el icono de la app instalada (Chrome/Edge); donde no existe, simplemente no se hace nada
    try {
      if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {});
      else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    } catch (e) {}
    if (!pildora) {
      if (!document.body) return;
      crearInsignia();
    }
    if (!n) { pildora.hidden = true; panelPend.hidden = true; return; }
    const conError = cola.filter((x) => x.error).length;
    pildora.hidden = false;
    pildora.classList.toggle("error", conError > 0);
    pildora.textContent = (conError ? "⚠️ " : navigator.onLine ? "⏳ " : "📴 ") + n + (n === 1 ? " nota sin subir" : " notas sin subir");
    if (!panelPend.hidden) dibujarPanelPend();
  }
  window.poloDecir = decir;
  window.poloActualizarPendientes = actualizarInsignia;
  setTimeout(actualizarInsignia, 500);
  window.addEventListener("offline", actualizarInsignia);

  window.addEventListener("online", () => { actualizarInsignia(); setTimeout(subir, 300); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) subir(); });
  window.addEventListener("focus", subir);
  window.addEventListener("pageshow", subir);
  try { if (navigator.connection) navigator.connection.addEventListener("change", () => { if (navigator.onLine) subir(); }); } catch (e) {}
  setInterval(subir, 10000);
  setTimeout(subir, 1500);

  // La lista de notas también se refresca sola (la PC veía lo del celular solo al recargar): al volver a la ventana y cada 30 s
  function refrescarNotas() {
    try {
      if (ES_PANTALLA_EXTRA || document.hidden || !navigator.onLine || !sesionVigente() || !notasCargadas) return;
      const c = ofLeerLista("nota_listar");
      if (c && c.j) ofRevalidar("nota_listar", undefined, c.j);
    } catch (e) {}
  }
  setInterval(refrescarNotas, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescarNotas(); });
  window.addEventListener("focus", refrescarNotas);
})();


// ---------- Pantallas múltiples (hasta 10 a la vez, como las pestañas del navegador) ----------
// La pantalla 1 es la página principal. Cada pantalla nueva es esta misma app cargada en un marco (iframe) a pantalla completa,
// con su propio estado (qué zona tienes abierta, lo que estás escribiendo). Comparten el mismo almacenamiento del dispositivo y la misma sesión.
// Al cambiar de pantalla las otras no se cierran: siguen como las dejaste. Si recargas la página principal, las extra se cierran.
(function pantallasMultiples() {
  if (ES_PANTALLA_EXTRA) { document.body.classList.add("pantalla-extra"); return; }
  const MAX = 10;
  const btn = document.getElementById("btn-pantallas");
  const icono = document.getElementById("pt-insignia");
  const panel = document.getElementById("panel-pantallas");
  const capa = document.getElementById("pt-marcos");
  const lista = document.getElementById("pt-lista");
  const nueva = document.getElementById("pt-nueva");
  const contador = document.getElementById("pt-contador");
  const cerrar = document.getElementById("pt-cerrar");
  if (!btn || !icono || !panel || !capa || !lista || !nueva || !contador || !cerrar) return;

  const extra = []; // { id, marco }
  let activa = 1;   // 1 = la principal
  let siguiente = 2;

  function docDe(id) {
    try { return id === 1 ? document : (extra.find((p) => p.id === id) || {}).marco.contentDocument; } catch (e) { return null; }
  }

  // Un nombre corto de lo que hay abierto en esa pantalla
  function descripcion(id) {
    const d = docDe(id);
    if (!d || !d.body) return "Cargando…";
    try {
      const pa = d.querySelector(".panel-notas:not([hidden]) h2, .panel-notas:not([hidden]) h3");
      if (pa && pa.textContent.trim()) return pa.textContent.trim();
      const se = d.querySelector(".seccion:not([hidden])");
      if (se) {
        if (se.id === "calendario") return "Calendario";
        const t = se.querySelector("h2, h3");
        if (t && t.textContent.trim()) return t.textContent.trim();
        return se.id.replace(/^seccion-/, "").replace(/-/g, " ");
      }
    } catch (e) {}
    return "Inicio";
  }

  function lateralAbierto() {
    const d = docDe(activa);
    const el = d && d.getElementById("barra-lateral");
    return !!el && el.getAttribute("aria-hidden") === "false";
  }
  // El botón de pantallas se esconde mientras está abierto el menú lateral (para no taparlo)
  function recalcularBoton() { document.body.classList.toggle("pt-oculto", lateralAbierto()); }
  function vigilarLateral(d) {
    const el = d && d.getElementById("barra-lateral");
    if (el) new MutationObserver(recalcularBoton).observe(el, { attributes: true, attributeFilter: ["aria-hidden"] });
  }
  vigilarLateral(document);

  function dibujar() {
    const total = extra.length + 1;
    icono.textContent = String(total);
    contador.textContent = "(" + total + "/" + MAX + ")";
    nueva.disabled = total >= MAX;
    nueva.textContent = total >= MAX ? "Máximo de " + MAX + " pantallas" : "+ Nueva pantalla";
    lista.innerHTML = "";
    const ids = [1].concat(extra.map((p) => p.id));
    ids.forEach((id, i) => {
      const t = document.createElement("div");
      t.style.position = "relative";
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pt-tarjeta" + (id === activa ? " activa" : "");
      const n = document.createElement("strong");
      n.textContent = id === 1 ? "Pantalla 1 (principal)" : "Pantalla " + (i + 1);
      const s = document.createElement("span");
      s.textContent = descripcion(id);
      b.append(n, s);
      b.addEventListener("click", () => { mostrar(id); cerrarPanel(); });
      t.appendChild(b);
      if (id !== 1) {
        const x = document.createElement("button");
        x.type = "button";
        x.className = "pt-quitar";
        x.setAttribute("aria-label", "Cerrar esta pantalla");
        x.textContent = "×";
        x.addEventListener("click", () => quitar(id));
        t.appendChild(x);
      }
      lista.appendChild(t);
    });
  }

  function mostrar(id) {
    activa = id;
    extra.forEach((p) => { p.marco.hidden = p.id !== id; });
    capa.hidden = id === 1;
    recalcularBoton();
    dibujar();
  }

  function abrirPanel() {
    try { if (typeof cerrarLateral === "function") cerrarLateral(); } catch (e) {}
    dibujar();
    panel.hidden = false;
  }
  function cerrarPanel() { panel.hidden = true; }

  function crear() {
    if (extra.length + 1 >= MAX) return;
    const id = siguiente++;
    const marco = document.createElement("iframe");
    marco.className = "pt-marco";
    marco.title = "Pantalla " + id;
    marco.setAttribute("allow", "microphone; autoplay; fullscreen; clipboard-read; clipboard-write");
    marco.addEventListener("load", () => { vigilarLateral(marco.contentDocument); dibujar(); });
    extra.push({ id, marco });
    capa.appendChild(marco);
    marco.src = new URL("index.html?pantalla=" + id, location.href).href;
    mostrar(id);
    cerrarPanel();
  }

  function quitar(id) {
    if (!confirm("¿Cerrar esta pantalla? Lo que no hayas guardado en ella se perderá.")) return;
    const i = extra.findIndex((p) => p.id === id);
    if (i < 0) return;
    extra[i].marco.src = "about:blank";
    extra[i].marco.remove();
    extra.splice(i, 1);
    if (activa === id) mostrar(1); else dibujar();
  }

  btn.addEventListener("click", abrirPanel);
  cerrar.addEventListener("click", cerrarPanel);
  panel.addEventListener("click", (e) => { if (e.target === panel) cerrarPanel(); });
  nueva.addEventListener("click", crear);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) cerrarPanel(); });
  dibujar();
})();
