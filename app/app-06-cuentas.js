// ---------- Cuentas (zona dentro de Diario; hoja «Cuentas» de Google Sheets) ----------
// Cada cuenta es uno de tus correos: Foto | Nombre | Correo | Proyectos vinculados (Ids de Empresas/Proyectos).
// La foto se sube a imgbb igual que en Empresas/Proyectos (acción «proyecto_imagen»).
const cuSub = diEl("di-cuentas");
const cuVer = diEl("di-cu-ver");
const cuVerImagen = diEl("di-cu-ver-imagen");
const cuVerNombre = diEl("di-cu-ver-nombre");
const cuVerCorreo = diEl("di-cu-ver-correo");
const cuVerBotones = diEl("di-cu-ver-botones");
const cuVerEstado = diEl("di-cu-ver-estado");
let cuVerActual = null; // cuenta que se está viendo
const cuEstado = diEl("di-cu-estado");
const cuChips = diEl("di-cu-chips");
const cuForm = diEl("di-cu-form");
const cuFormTitulo = diEl("di-cu-form-titulo");
const cuVista = diEl("di-cu-vista");
const cuElegirImg = diEl("di-cu-elegir-img");
const cuQuitarImg = diEl("di-cu-quitar-img");
const cuArchivo = diEl("di-cu-archivo");
const cuUrlImg = diEl("di-cu-url-img");
const cuNombre = diEl("di-cu-nombre");
const cuCorreo = diEl("di-cu-correo"); // «Referencia del correo»: texto libre, no el correo real
const cuPersonales = diEl("di-cu-personales"); // Links de Proyectos Personales (uno por línea)
const cuPersonalesVista = diEl("di-cu-personales-vista");
const cuVerPersonales = diEl("di-cu-ver-personales");
const cuBtnClaudeLista = diEl("di-cu-claude-lista-btn"); // botón «Claude» de la barra de Cuentas
const cuBtnClaudeN = diEl("di-cu-claude-lista-n");
const cllPanel = diEl("di-cu-claude-lista");
const cllLista = diEl("di-cu-cll-lista");
const cllInfo = diEl("di-cu-cll-info");
const cuImgProy = diEl("di-cu-img-proyecto");
const cuListaProy = diEl("di-cu-proyectos");
const cuGuardar = diEl("di-cu-guardar");
const cuBorrar = diEl("di-cu-borrar");
const cuFormEstado = diEl("di-cu-form-estado");

let cuentas = []; // [{ id, nombre, correo, imagen, proyectos: [Id de empresa/proyecto] }]
let cuCargadas = false;
let cuEditando = null; // cuenta abierta en la ventana (null = nueva)
let cuImagenUrl = "";
let cuImagenNueva = null; // { base64, vista } cuando se eligió una imagen que aún no se sube
let cuSeleccion = new Set(); // Ids de proyectos marcados en la ventana
const CU_FILAS_POR_PAGINA = 40; // filas por página
const CU_FILA_MIN = 2, CU_FILA_MAX = 8, CU_FILA_INICIAL = 4; // opciones de «por fila» y valor de inicio
const CU_CLAVE_POR_FILA = "polo-cuentas-por-fila"; // la elección se recuerda en este dispositivo
let cuPorFila = CU_FILA_INICIAL;
try {
  const g = parseInt(localStorage.getItem(CU_CLAVE_POR_FILA), 10);
  if (g >= CU_FILA_MIN && g <= CU_FILA_MAX) cuPorFila = g;
} catch (e) {}
const cuPorPagina = () => cuPorFila * CU_FILAS_POR_PAGINA; // cuentas visibles a la vez
let cuPagina = 0; // página actual (empieza en 0)
let cuMoviendo = false; // modo «Mover»
// El orden también se guarda en este dispositivo: si el Apps Script publicado es una versión vieja (o no hay conexión),
// el orden se conserva aquí y se vuelve a intentar subir al actualizar.
const CU_CLAVE_ORDEN_LOCAL = "notas-polo-cuentas-orden-local";
const cuPags = diEl("di-cu-pags");
const cuPagInfo = diEl("di-cu-pag-info");

// Nombres de los proyectos vinculados que todavía existen en Empresas/Proyectos
function cuNombresProyectos(c) {
  const mapa = {};
  empresas.forEach((e) => { mapa[e.id] = e.nombre; });
  return (c.proyectos || []).map((id) => mapa[id]).filter(Boolean);
}

function dibujarCuentas() {
  cuChips.innerHTML = "";
  cuChips.style.setProperty("--cu-cols", String(cuPorFila));
  cuChips.dataset.cols = String(cuPorFila);
  cuChips.classList.toggle("em-moviendo", cuMoviendo);
  const paginas = Math.max(1, Math.ceil(cuentas.length / cuPorPagina()));
  cuPagina = Math.min(Math.max(0, cuPagina), paginas - 1);
  cuPags.hidden = paginas <= 1;
  cuPagInfo.textContent = (cuPagina + 1) + " de " + paginas;
  cuActualizarBotonClaude(); // cuántas cuentas esperan a Claude
  diEl("di-cu-prev").disabled = cuPagina === 0;
  diEl("di-cu-sig").disabled = cuPagina >= paginas - 1;
  cuentas.slice(cuPagina * cuPorPagina(), (cuPagina + 1) * cuPorPagina()).forEach((c, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    const conImg = imagenValida(c.imagen);
    b.className = "ej-chip" + (conImg ? " emp-chip-con-img" : "");
    const vinculos = cuNombresProyectos(c);
    b.title = c.nombre + (c.correo ? " · " + c.correo : "") + (vinculos.length ? "\nVinculada a: " + vinculos.join(", ") : "");
    b.setAttribute("aria-label", "Abrir " + c.nombre);
    if (conImg) {
      const img = document.createElement("img");
      img.className = "emp-chip-img";
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      img.src = c.imagen;
      img.addEventListener("error", () => img.remove());
      b.appendChild(img);
    }
    const n = document.createElement("span");
    n.className = "ej-chip-nombre";
    n.textContent = (conImg ? "" : "📧 ") + c.nombre;
    b.appendChild(n);
    if (vinculos.length) {
      const f = document.createElement("span");
      f.className = "ej-chip-fecha";
      f.textContent = "🔗 " + vinculos.length;
      b.appendChild(f);
    } else if (!conImg && c.correo) {
      const t = document.createElement("span");
      t.className = "ej-chip-desc";
      t.textContent = resumenCorto(c.correo, 40);
      b.appendChild(t);
    }
    if (cuMoviendo) { // modo mover: número de posición arriba a la izquierda; tocar la cuenta pide la posición nueva
      const num = document.createElement("span");
      num.className = "em-chip-num";
      num.textContent = String(cuPagina * cuPorPagina() + idx + 1);
      b.appendChild(num);
      b.setAttribute("aria-label", "Mover " + c.nombre + " (posición " + (cuPagina * cuPorPagina() + idx + 1) + ")");
      b.addEventListener("click", () => cuPreguntarPosicion(c));
    } else {
      b.addEventListener("click", () => abrirVerCu(c));
    }
    cuChips.appendChild(b);
  });
  if (!cuentas.length) {
    const p = document.createElement("p");
    p.className = "notas-estado";
    p.textContent = "Todavía no tienes cuentas. Usa «Añadir cuenta».";
    cuChips.appendChild(p);
  }
}

async function cargarCuentas() {
  setEstado(cuEstado, "Cargando…");
  try {
    const j = await llamarNotas("cuenta_listar");
    cuentas = Array.isArray(j.cuentas) ? j.cuentas : [];
    cuAplicarOrdenLocal();
    cuCargadas = true;
    setEstado(cuEstado, "");
    dibujarCuentas();
    cuClaudeSincronizar(cuentas); // mantiene al día los avisos de «Claude» (por si la hora se cambió desde otro dispositivo)
    return true;
  } catch (err) {
    setEstado(cuEstado, "Error: " + err.message, "error");
    return false;
  }
}

function abrirCuentasDi() {
  if (!sesionVigente()) { setEstado(diEstado, "Inicia sesión para ver tus cuentas", "error"); return; }
  cuSub.hidden = false;
  cuPagina = 0;
  dibujarCuentas();
  if (!cuCargadas) cargarCuentas();
  // Los proyectos se necesitan para vincular: si aún no se han leído, se leen ahora
  if (!emCargadas) cargarEmpresas().then(() => { if (!cuSub.hidden) dibujarCuentas(); });
}
function cerrarCuentasDi() {
  cllCerrar();
  cerrarFormCu();
  cerrarVerCu();
  if (cuMoviendo) cuPonerMover(false);
  cuSub.hidden = true;
}

// ----- Lista de proyectos para vincular -----
function cuLlenarSelectImagen() {
  cuImgProy.innerHTML = "";
  const con = empresas.filter((e) => imagenValida(e.imagen));
  cuImgProy.add(new Option(con.length ? "Elegir un proyecto…" : emCargadas ? "Ningún proyecto tiene imagen" : "Leyendo proyectos…", ""));
  con.forEach((e) => cuImgProy.add(new Option(e.nombre + " (" + (e.zona || "Proyectos") + ")", e.id)));
  cuImgProy.disabled = !con.length;
}
// Al elegir un proyecto, esta cuenta usa su misma imagen (se copia el link)
cuImgProy.addEventListener("change", () => {
  const e = empresas.find((x) => x.id === cuImgProy.value);
  if (!e) return;
  cuImagenUrl = e.imagen;
  cuImagenNueva = null;
  cuArchivo.value = "";
  cuUrlImg.value = "";
  cuDibujarVistaImagen();
  setEstado(cuFormEstado, "Imagen de «" + e.nombre + "» ✓", "ok");
  cuImgProy.value = "";
});

// La lista de proyectos para vincular se ve solo al desplegarla con su botón
const cuProyToggle = diEl("di-cu-proy-toggle");
const cuProyResumen = diEl("di-cu-proy-resumen");
const cuLinksCaja = diEl("di-cu-links");
function cuPonerListaAbierta(abierta) {
  cuListaProy.hidden = !abierta;
  cuProyToggle.setAttribute("aria-expanded", String(abierta));
  cuProyToggle.classList.toggle("abierto", abierta);
}
cuProyToggle.addEventListener("click", () => cuPonerListaAbierta(cuListaProy.hidden));
function cuActualizarResumenProy() {
  const n = cuSeleccion.size;
  cuProyResumen.textContent = n ? n + (n === 1 ? " vinculado" : " vinculados") : "ninguno";
}
// Zona con los links de los proyectos vinculados (los mismos que salen como recuadros en la zona de la cuenta)
function dibujarLinksCu() {
  cuLinksCaja.innerHTML = "";
  let total = 0;
  empresas.filter((e) => cuSeleccion.has(e.id)).forEach((e) => {
    const hrefs = cuLinksDeProyecto(e);
    if (!hrefs.length) return;
    total += hrefs.length;
    const bloque = document.createElement("div");
    bloque.className = "di-cu-links-bloque";
    const nom = document.createElement("p");
    nom.className = "di-cu-links-nombre";
    nom.textContent = e.nombre;
    bloque.appendChild(nom);
    hrefs.forEach((href) => {
      const red = emRedDeLink(href);
      const a = document.createElement("a");
      a.className = "di-cu-link-fila";
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      const r = document.createElement("span");
      r.className = "di-cu-link-red";
      r.textContent = red.nombre.replace(/ \(.*\)$/, "");
      const u = document.createElement("span");
      u.className = "di-cu-link-url";
      u.textContent = href;
      a.append(r, u);
      bloque.appendChild(a);
    });
    cuLinksCaja.appendChild(bloque);
  });
  if (!total) {
    const p = document.createElement("p");
    p.className = "di-cu-vacio";
    p.textContent = cuSeleccion.size
      ? (emCargadas ? "Los proyectos vinculados no tienen links." : "Leyendo tus proyectos…")
      : "Vincula un proyecto para ver aquí sus links.";
    cuLinksCaja.appendChild(p);
  }
}

function dibujarListaProyectosCu() {
  cuLlenarSelectImagen();
  cuListaProy.innerHTML = "";
  cuActualizarResumenProy();
  dibujarLinksCu();
  if (!empresas.length) {
    const p = document.createElement("p");
    p.className = "di-cu-vacio";
    p.textContent = emCargadas ? "Aún no tienes empresas o proyectos." : "Leyendo tus empresas y proyectos…";
    cuListaProy.appendChild(p);
    return;
  }
  empresas.forEach((e) => {
    const et = document.createElement("label");
    et.className = "di-cu-item";
    const ch = document.createElement("input");
    ch.type = "checkbox";
    ch.checked = cuSeleccion.has(e.id);
    ch.addEventListener("change", () => {
      if (ch.checked) cuSeleccion.add(e.id); else cuSeleccion.delete(e.id);
      cuActualizarResumenProy();
      dibujarLinksCu();
    });
    const t = document.createElement("span");
    t.textContent = e.nombre + " ";
    const z = document.createElement("small");
    z.textContent = "(" + (e.zona || "Proyectos") + ")";
    t.appendChild(z);
    et.append(ch, t);
    cuListaProy.appendChild(et);
  });
}

// ----- Imagen (la misma mecánica que Empresas/Proyectos) -----
function cuDibujarVistaImagen() {
  cuVista.innerHTML = "";
  const src = cuImagenNueva ? cuImagenNueva.vista : cuImagenUrl;
  if (src && (cuImagenNueva || imagenValida(src))) {
    const img = document.createElement("img");
    img.alt = "Foto de la cuenta";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { cuVista.textContent = "No se pudo cargar la imagen. Revisa el link."; });
    img.src = src;
    cuVista.appendChild(img);
  } else {
    cuVista.textContent = "Sin imagen";
  }
  cuQuitarImg.hidden = !(cuImagenNueva || cuImagenUrl);
  cuElegirImg.textContent = cuImagenNueva || cuImagenUrl ? "Cambiar imagen" : "Elegir imagen";
}
cuElegirImg.addEventListener("click", () => cuArchivo.click());
function cuUsarLinkImagen() {
  const u = cuUrlImg.value.trim();
  if (!u) { setEstado(cuFormEstado, "Pega primero el link de la imagen", "error"); return false; }
  if (!imagenValida(u) || u.length > 2000) { setEstado(cuFormEstado, "El link debe empezar con http:// o https://", "error"); return false; }
  if (/^https?:\/\/(www\.)?ibb\.co\//i.test(u)) {
    setEstado(cuFormEstado, "Ese es el link de la página de imgbb. Copia el «Enlace directo» (empieza con https://i.ibb.co/…)", "error");
    return false;
  }
  cuImagenUrl = u;
  cuImagenNueva = null;
  cuArchivo.value = "";
  cuUrlImg.value = "";
  cuDibujarVistaImagen();
  setEstado(cuFormEstado, "");
  return true;
}
diEl("di-cu-usar-url").addEventListener("click", cuUsarLinkImagen);
cuUrlImg.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); cuUsarLinkImagen(); }
});
cuQuitarImg.addEventListener("click", () => {
  cuImagenNueva = null;
  cuImagenUrl = "";
  cuArchivo.value = "";
  cuDibujarVistaImagen();
});
cuArchivo.addEventListener("change", async () => {
  const archivo = cuArchivo.files && cuArchivo.files[0];
  if (!archivo) return;
  setEstado(cuFormEstado, "Preparando imagen…");
  try {
    cuImagenNueva = await leerImagenReducida(archivo);
    cuDibujarVistaImagen();
    setEstado(cuFormEstado, "");
  } catch (err) {
    setEstado(cuFormEstado, "Error: " + err.message, "error");
  }
  cuArchivo.value = "";
});

// ----- Ventana para añadir / editar -----
function abrirFormCu(c) {
  cuEditando = c;
  cuImagenUrl = c ? c.imagen || "" : "";
  cuImagenNueva = null;
  cuUrlImg.value = "";
  cuSeleccion = new Set(c && Array.isArray(c.proyectos) ? c.proyectos : []);
  cuPonerListaAbierta(false); // la lista de proyectos empieza cerrada
  cuFormTitulo.textContent = c ? "Editar cuenta" : "Nueva cuenta";
  cuNombre.value = c ? c.nombre : "";
  cuCorreo.value = c ? c.correo || "" : "";
  cuPersonales.value = c ? c.personales || "" : "";
  dibujarPersonalesForm();
  cuBorrar.hidden = !c;
  setEstado(cuFormEstado, "");
  cuDibujarVistaImagen();
  dibujarListaProyectosCu();
  cuForm.hidden = false;
  cuForm.scrollTop = 0;
  cuNombre.focus();
  if (!emCargadas) cargarEmpresas().then(() => { if (!cuForm.hidden) dibujarListaProyectosCu(); });
}
function cerrarFormCu() {
  cuForm.hidden = true;
  cuEditando = null;
  cuImagenNueva = null;
  cuImagenUrl = "";
  cuArchivo.value = "";
  cuUrlImg.value = "";
}

async function guardarCu() {
  const correo = cuCorreo.value.trim();
  const nombre = cuNombre.value.trim() || correo; // sin proyecto, el nombre es la misma referencia
  if (!nombre) { setEstado(cuFormEstado, "Escribe el nombre del proyecto o la referencia del correo", "error"); return; }
  if (cuUrlImg.value.trim() && !cuUsarLinkImagen()) return;
  cuGuardar.disabled = true;
  try {
    if (cuImagenNueva) {
      setEstado(cuFormEstado, "Subiendo imagen…");
      const j = await llamarNotas("proyecto_imagen", { imagen: cuImagenNueva.base64 });
      cuImagenUrl = j.url;
      cuImagenNueva = null;
    }
    setEstado(cuFormEstado, "Guardando…");
    const editando = cuEditando;
    const id = editando ? editando.id : String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
    // Si ya se leyeron los proyectos, solo se conservan los que todavía existen
    const existentes = new Set(empresas.map((e) => e.id));
    const proyectos = Array.from(cuSeleccion).filter((x) => !emCargadas || existentes.has(x));
    const c = {
      id, nombre, correo, imagen: cuImagenUrl, proyectos,
      personales: persLinksDeTexto(cuPersonales.value).join("\n"), // Links de Proyectos Personales (uno por línea)
      claudeDisponible: editando ? editando.claudeDisponible || "" : "", // la hora de Claude no se toca al editar la cuenta
      claudeRegistro: editando ? editando.claudeRegistro || [] : [],
    };
    await llamarNotas(editando ? "cuenta_editar" : "cuenta_agregar", c);
    const pos = editando ? cuentas.indexOf(editando) : -1;
    if (pos !== -1) cuentas[pos] = c;
    else cuentas.push(c);
    cuPagina = Math.floor(cuentas.indexOf(c) / cuPorPagina()); // se muestra la página donde quedó
    cerrarFormCu();
    if (!cuVer.hidden) { cuVerActual = c; dibujarVerCu(); }
    dibujarCuentas();
    setEstado(cuEstado, "Guardado ✓", "ok");
    // Se vuelve a leer la hoja para confirmar que de verdad quedó guardada
    cargarCuentas().then((leida) => {
      if (!leida) return;
      if (!cuentas.some((x) => x.id === id)) {
        setEstado(cuEstado, "⚠ El Apps Script dijo «guardado», pero la cuenta no aparece al volver a leer la hoja «Cuentas». " +
          "Revisa que el link del exec de config.js sea el de la implementación con el google-apps-script.gs más reciente y que esté ligada a tu mismo libro de Google Sheets.", "error");
      } else {
        cuPagina = Math.floor(cuentas.findIndex((x) => x.id === id) / cuPorPagina());
        dibujarCuentas();
        setEstado(cuEstado, "Guardado ✓", "ok");
      }
    });
  } catch (err) {
    setEstado(cuFormEstado, "Error: " + err.message, "error");
  } finally {
    cuGuardar.disabled = false;
  }
}

async function borrarCu() {
  const c = cuEditando;
  if (!c || !window.confirm("¿Eliminar la cuenta «" + c.nombre + "»? (la imagen seguirá en imgbb)")) return;
  cuBorrar.disabled = true;
  setEstado(cuFormEstado, "Eliminando…");
  try {
    await llamarNotas("cuenta_borrar", { id: c.id });
    cuentas = cuentas.filter((x) => x !== c);
    cerrarFormCu();
    cerrarVerCu();
    dibujarCuentas();
    cuClaudeSincronizar(cuentas);
    setEstado(cuEstado, "Eliminada", "ok");
  } catch (err) {
    setEstado(cuFormEstado, "Error: " + err.message, "error");
  } finally {
    cuBorrar.disabled = false;
  }
}

// ----- Links de Proyectos Personales: las apps que más usas, con su logo (se ve en la zona de la cuenta) -----
// El nombre se reconoce por el dominio; el logo se pide al servicio de iconos de Google según el dominio del link,
// así que funciona con cualquier app sin tener que agregarla aquí. Si no carga (sin internet), sale la inicial.
const PERS_APPS = [
  { nombre: "Claude", hosts: ["claude.ai", "anthropic.com"] },
  { nombre: "Firebase", hosts: ["firebase.google.com", "firebase.com", "firebaseapp.com", "web.app"] },
  { nombre: "imgbb", hosts: ["imgbb.com", "ibb.co"] },
  { nombre: "GitHub", hosts: ["github.com", "github.io"] },
  { nombre: "Apps Script", hosts: ["script.google.com"] },
  { nombre: "Google Sheets", hosts: ["docs.google.com"] },
  { nombre: "Google Drive", hosts: ["drive.google.com"] },
  { nombre: "ChatGPT", hosts: ["chatgpt.com", "chat.openai.com", "openai.com"] },
  { nombre: "Gemini", hosts: ["gemini.google.com"] },
  { nombre: "Canva", hosts: ["canva.com"] },
  { nombre: "Figma", hosts: ["figma.com"] },
  { nombre: "Notion", hosts: ["notion.so", "notion.site"] },
  { nombre: "Vercel", hosts: ["vercel.com"] },
  { nombre: "Netlify", hosts: ["netlify.com", "netlify.app"] },
  { nombre: "Cloudflare", hosts: ["cloudflare.com", "pages.dev", "workers.dev"] },
];
// Links de un texto (uno por línea; con o sin «https://»), sin repetir
function persLinksDeTexto(texto) {
  const vistos = new Set();
  const lista = [];
  enlacesDeTexto(texto).forEach((l) => {
    emLinksDeLinea(l).forEach((href) => {
      if (!vistos.has(href)) { vistos.add(href); lista.push(href); }
    });
  });
  return lista.slice(0, 30);
}
function persInfoDeLink(href) {
  let host = "";
  try { host = new URL(href).hostname.toLowerCase().replace(/^(www|m)\./, ""); } catch (e) {}
  const app = PERS_APPS.find((x) => x.hosts.some((h) => host === h || host.endsWith("." + h)));
  let nombre = app ? app.nombre : "";
  if (!nombre) {
    // Sin app conocida: se usa la parte principal del dominio («midominio.com.mx» → «Midominio»)
    const partes = host.split(".").filter(Boolean);
    let i = partes.length - 2;
    if (i > 0 && partes[i].length <= 3 && partes[i + 1].length <= 3) i--; // «.com.mx», «.co.uk»
    const base = partes[Math.max(i, 0)] || "Enlace";
    nombre = base.charAt(0).toUpperCase() + base.slice(1);
  }
  return { host, nombre };
}
// Un recuadro con el logo de la app y su nombre
function persRecuadro(href) {
  const info = persInfoDeLink(href);
  const el = document.createElement("a");
  el.className = "em-red di-cu-red di-cu-pers";
  el.href = href;
  el.target = "_blank";
  el.rel = "noopener noreferrer";
  el.title = info.nombre + " · " + href;
  el.setAttribute("aria-label", "Abrir " + info.nombre);
  const ico = document.createElement("span");
  ico.className = "em-red-ico di-cu-pers-ico";
  ico.setAttribute("aria-hidden", "true");
  const inicial = () => { ico.textContent = info.nombre.charAt(0).toUpperCase(); };
  if (info.host) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { img.remove(); inicial(); });
    img.src = "https://www.google.com/s2/favicons?sz=128&domain=" + encodeURIComponent(info.host);
    ico.appendChild(img);
  } else {
    inicial();
  }
  const n = document.createElement("span");
  n.className = "di-cu-red-nombre";
  n.textContent = info.nombre;
  el.append(ico, n);
  return el;
}
// Zona «Mis apps» dentro de la cuenta (solo se ve si hay links)
function dibujarPersonalesVer() {
  const c = cuVerActual;
  cuVerPersonales.innerHTML = "";
  const hrefs = c ? persLinksDeTexto(c.personales) : [];
  cuVerPersonales.hidden = !hrefs.length;
  if (!hrefs.length) return;
  const t = document.createElement("p");
  t.className = "di-cu-pers-titulo";
  t.textContent = "Mis apps";
  const fila = document.createElement("div");
  fila.className = "di-cu-redes";
  hrefs.forEach((h) => fila.appendChild(persRecuadro(h)));
  cuVerPersonales.append(t, fila);
}
// Vista previa en el formulario: se ve el logo al pegar el link
function dibujarPersonalesForm() {
  cuPersonalesVista.innerHTML = "";
  persLinksDeTexto(cuPersonales.value).forEach((h) => cuPersonalesVista.appendChild(persRecuadro(h)));
}
cuPersonales.addEventListener("input", dibujarPersonalesForm);

// ----- Zona de una cuenta: imagen, nombre del proyecto, referencia del correo y botón al proyecto -----

function dibujarVerCu() {
  const c = cuVerActual;
  if (!c) return;
  // Imagen
  cuVerImagen.innerHTML = "";
  if (imagenValida(c.imagen)) {
    const img = document.createElement("img");
    img.alt = "Imagen de " + c.nombre;
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { cuVerImagen.textContent = "📧"; });
    img.src = c.imagen;
    cuVerImagen.appendChild(img);
  } else {
    cuVerImagen.textContent = "📧";
  }
  // Los dos únicos textos
  cuVerNombre.textContent = c.nombre;
  cuVerCorreo.textContent = c.correo || "";
  cuVerCorreo.hidden = !c.correo;
  dibujarClaudeBoton(); // botón «Claude», debajo del de «Ir al proyecto»
  // Botón(es) hacia el proyecto vinculado en Empresas/Proyectos
  // El botón «Claude» vuelve a su lugar original antes de limpiar (si no, se perdería al vaciar los botones)
  cuVerBotones.after(cuVerClaude);
  cuVerBotones.innerHTML = "";
  dibujarPersonalesVer(); // «Mis apps» (Links de Proyectos Personales)
  const mapa = {};
  empresas.forEach((e) => { mapa[e.id] = e; });
  const ids = (c.proyectos || []);
  const hayLeidos = emCargadas;
  const vigentes = hayLeidos ? ids.filter((id) => mapa[id]) : ids;
  if (!vigentes.length) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "notas-btn di-cu-ver-ir";
    b.disabled = true;
    b.textContent = hayLeidos ? "Esta cuenta no está vinculada a un proyecto" : "Leyendo proyectos…";
    cuVerBotones.appendChild(b);
    return;
  }
  vigentes.forEach((id) => {
    const e = mapa[id];
    const bloque = document.createElement("div");
    bloque.className = "di-cu-ver-bloque";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "notas-btn di-cu-ver-ir";
    // Con un solo proyecto el botón dice «Ir al proyecto»; con varios, lleva el nombre de cada uno
    b.textContent = vigentes.length === 1 ? "🏢 Ir al proyecto" : "🏢 " + (e ? e.nombre : "Ir al proyecto");
    b.addEventListener("click", () => irAProyectoDeCuenta(id));
    bloque.appendChild(b);
    // «Claude» va justo debajo del primer «Ir al proyecto» y arriba de las redes sociales
    if (cuVerBotones.children.length === 0) bloque.appendChild(cuVerClaude);
    // Debajo del botón: las redes de ese proyecto (recuadros chiquitos con el icono de cada red)
    if (e) {
      const redes = cuRedesDeProyecto(e);
      if (redes.length) {
        const fila = document.createElement("div");
        fila.className = "di-cu-redes";
        redes.forEach((r) => fila.appendChild(r));
        bloque.appendChild(fila);
      }
    }
    cuVerBotones.appendChild(bloque);
  });
}

// Links de un proyecto: su link principal y los de la zona de links (sin repetir; solo direcciones válidas)
function cuLinksDeProyecto(d) {
  const vistos = new Set();
  const lista = [];
  [d.link].concat(enlacesDeTexto(d.links)).forEach((l) => {
    emLinksDeLinea(l).forEach((href) => {
      if (!vistos.has(href)) { vistos.add(href); lista.push(href); }
    });
  });
  return lista;
}
// Recuadros de redes de un proyecto (los mismos links, como cuadritos con el icono de cada red)
function cuRedesDeProyecto(d) {
  const lista = cuLinksDeProyecto(d);
  return lista.map((href) => {
    const red = emRedDeLink(href);
    const el = document.createElement("a");
    el.className = "em-red di-cu-red";
    el.dataset.red = red.id;
    el.href = href;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    el.title = red.nombre + " · " + href;
    el.setAttribute("aria-label", "Abrir " + red.nombre);
    const n = document.createElement("span");
    n.className = "di-cu-red-nombre";
    n.textContent = red.nombre.replace(/ \(.*\)$/, ""); // «X (Twitter)» → «X»
    el.append(emIconoRed(red.id, red.glifo), n);
    return el;
  });
}

function abrirVerCu(c) {
  cuVerActual = c;
  setEstado(cuVerEstado, "");
  dibujarVerCu();
  cuVer.hidden = false;
  cuVer.scrollTop = 0;
  // Los proyectos se necesitan para el botón: si aún no se han leído, se leen ahora
  if (!emCargadas) cargarEmpresas().then(() => { if (!cuVer.hidden) dibujarVerCu(); });
}
function cerrarVerCu() {
  cuClaudeCerrar();
  cuVer.hidden = true;
  cuVerActual = null;
}

// ----- «Claude»: anotar la hora en que vuelve la sesión de una cuenta y recibir un aviso -----
// La hora se guarda en la hoja «Cuentas» (columnas F y G) junto con el registro de cuándo se cambió, así que se ve
// igual en todos tus dispositivos. El aviso: en la app de Android se programa como notificación del sistema (suena con la
// app cerrada); en el navegador solo llega mientras Notas Polo esté abierta o en segundo plano.
const cuVerClaude = diEl("di-cu-ver-claude");
const clPanel = diEl("di-cu-claude");
const clCuenta = diEl("di-cu-cl-cuenta");
const clHora = diEl("di-cu-cl-hora");
const clCuando = diEl("di-cu-cl-cuando");
const clDiaRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="di-cu-cl-dia"]'));
let clDiaManual = false; // true cuando tú eliges «Hoy» o «Mañana»; si no, se propone según la hora
const clGuardar = diEl("di-cu-cl-guardar");
const clQuitar = diEl("di-cu-cl-quitar");
const clEstado = diEl("di-cu-cl-estado");
const clInfo = diEl("di-cu-cl-info");
const clRegistro = diEl("di-cu-cl-registro");
const CL_CLAVE_ESPEJO = "polo-claude-pendientes"; // [{ id, nombre, disponible }] de las cuentas con hora pendiente
const CL_CLAVE_AVISADAS = "polo-claude-avisadas";  // avisos del navegador que ya salieron
const CL_CLAVE_NATIVAS = "polo-claude-nativas";    // ids de las notificaciones programadas en el celular
const CL_FORMATO = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

function clLeer(clave, defecto) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return v === null || v === undefined ? defecto : v; } catch (e) { return defecto; }
}
function clEscribir(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
}
const clDos = (n) => String(n).padStart(2, "0");
function clParsear(txt) { // «AAAA-MM-DD HH:MM» -> Date (hora local) o null
  const m = CL_FORMATO.exec(String(txt || ""));
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null;
}
function clTexto(d) {
  return d.getFullYear() + "-" + clDos(d.getMonth() + 1) + "-" + clDos(d.getDate()) + " " + clDos(d.getHours()) + ":" + clDos(d.getMinutes());
}
function clHora12(d) {
  const h = d.getHours();
  return (h % 12 || 12) + ":" + clDos(d.getMinutes()) + " " + (h < 12 ? "am" : "pm");
}
function clDiaTexto(d) { // «hoy», «mañana» o la fecha
  const hoy = new Date();
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dif = Math.round((dia(d) - dia(hoy)) / 86400000);
  if (dif === 0) return "hoy";
  if (dif === 1) return "mañana";
  if (dif === -1) return "ayer";
  return "el " + clDos(d.getDate()) + "/" + clDos(d.getMonth() + 1) + "/" + d.getFullYear();
}
// La próxima vez que el reloj marque esa hora (si ya pasó hoy, es mañana)
function clProxima(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ""));
  if (!m) return null;
  const ahora = new Date();
  const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), +m[1], +m[2]);
  if (d.getTime() <= ahora.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

// Día elegido en el selector: «hoy» o «manana» ("" si no hay)
function clDiaElegido() {
  const r = clDiaRadios.find((x) => x.checked);
  return r ? r.value : "";
}
function clPonerDia(valor) {
  clDiaRadios.forEach((x) => { x.checked = x.value === valor; });
}
// Propone «Hoy» si esa hora todavía no llegó, o «Mañana» si ya pasó (tú puedes cambiarlo)
function clProponerDia(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ""));
  if (!m) return;
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), +m[1], +m[2]);
  clPonerDia(hoy.getTime() > ahora.getTime() ? "hoy" : "manana");
}
// Fecha y hora exactas según la hora escrita y el día elegido (hoy o mañana)
function clFechaElegida(hhmm, dia) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ""));
  if (!m || !dia) return null;
  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + (dia === "manana" ? 1 : 0), +m[1], +m[2]);
}
function clFechaLarga(d) { // «martes, 27 de octubre de 2026»
  try { return d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
  catch (e) { return clDos(d.getDate()) + "/" + clDos(d.getMonth() + 1) + "/" + d.getFullYear(); }
}

function dibujarClaudeBoton() {
  cuVerClaude.innerHTML = "";
  const c = cuVerActual;
  if (!c) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "notas-btn di-cu-ver-ir di-cu-ver-claude";
  const t = document.createElement("span");
  t.textContent = "✳ Claude";
  b.appendChild(t);
  const f = clParsear(c.claudeDisponible);
  if (f) {
    const sub = document.createElement("span");
    sub.className = "di-cu-ver-claude-sub";
    sub.textContent = (f.getTime() > Date.now() ? "Vuelve " : "Disponible desde ") + clDiaTexto(f) + " a las " + clHora12(f);
    b.appendChild(sub);
  }
  b.addEventListener("click", abrirClaudeCu);
  cuVerClaude.appendChild(b);
}

function clVistaPrevia() {
  const f = clFechaElegida(clHora.value, clDiaElegido());
  if (!f) { clCuando.textContent = ""; return; }
  const pasada = f.getTime() <= Date.now();
  clCuando.textContent = pasada
    ? "⚠️ Esa hora de hoy ya pasó: elige «Mañana»."
    : "Te aviso " + clDiaTexto(f) + " (" + clFechaLarga(f) + ") a las " + clHora12(f);
}
function dibujarRegistroClaude() {
  const c = cuVerActual;
  clRegistro.innerHTML = "";
  const reg = c && Array.isArray(c.claudeRegistro) ? c.claudeRegistro : [];
  if (!reg.length) {
    const li = document.createElement("li");
    li.className = "di-cu-cl-vacio";
    li.textContent = "Aún no hay cambios.";
    clRegistro.appendChild(li);
    return;
  }
  reg.forEach((r) => {
    const li = document.createElement("li");
    const f = clParsear(r.disponible);
    li.textContent = f ? "Disponible " + clDiaTexto(f) + " a las " + clHora12(f) : "Aviso quitado";
    const sm = document.createElement("small");
    sm.textContent = "Anotado el " + r.cuando;
    li.appendChild(sm);
    clRegistro.appendChild(li);
  });
}
function abrirClaudeCu() {
  const c = cuVerActual;
  if (!c) return;
  clCuenta.textContent = c.nombre;
  const f = clParsear(c.claudeDisponible);
  clHora.value = f ? clDos(f.getHours()) + ":" + clDos(f.getMinutes()) : "";
  clPonerDia("");
  clDiaManual = false;
  if (f && f.getTime() > Date.now()) {
    // Alarma ya guardada: se marca su día (hoy o mañana)
    const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dif = Math.round((dia(f) - dia(new Date())) / 86400000);
    if (dif === 0) { clPonerDia("hoy"); clDiaManual = true; }
    else if (dif === 1) { clPonerDia("manana"); clDiaManual = true; }
  }
  clQuitar.hidden = !(f && f.getTime() > Date.now());
  setEstado(clEstado, "");
  clInfo.textContent = "";
  clVistaPrevia();
  dibujarRegistroClaude();
  clPanel.hidden = false;
  clPanel.scrollTop = 0;
}
function cuClaudeCerrar() {
  if (clPanel) clPanel.hidden = true;
}

// ----- Botón «Claude» de la barra de Cuentas: las cuentas que tienen anotada la hora en que vuelve su sesión -----
function cuConHoraClaude() {
  return cuentas.map((c) => ({ c, f: clParsear(c.claudeDisponible) })).filter((x) => x.f);
}
// El número del botón = cuentas que todavía esperan (su hora no ha llegado)
function cuActualizarBotonClaude() {
  const ahora = Date.now();
  const n = cuConHoraClaude().filter((x) => x.f.getTime() > ahora).length;
  cuBtnClaudeN.textContent = n ? String(n) : "";
  cuBtnClaudeN.hidden = !n;
}
function cllFila(x, enEspera) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "di-cu-cll-fila" + (enEspera ? "" : " disponible");
  b.setAttribute("aria-label", "Abrir la zona de Claude de " + x.c.nombre);
  const ico = document.createElement("span");
  ico.className = "di-cu-cll-ico";
  if (imagenValida(x.c.imagen)) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { img.remove(); ico.textContent = "📧"; });
    img.src = x.c.imagen;
    ico.appendChild(img);
  } else {
    ico.textContent = "📧";
  }
  const txt = document.createElement("span");
  txt.className = "di-cu-cll-txt";
  const n = document.createElement("b");
  n.textContent = x.c.nombre;
  txt.appendChild(n);
  if (x.c.correo) {
    const r = document.createElement("small");
    r.textContent = x.c.correo;
    txt.appendChild(r);
  }
  const cuando = document.createElement("span");
  cuando.className = "di-cu-cll-cuando";
  cuando.textContent = (enEspera ? "⏳ Vuelve " : "✅ Disponible desde ") + clDiaTexto(x.f) + " a las " + clHora12(x.f);
  txt.appendChild(cuando);
  b.append(ico, txt);
  // Al tocarla se abre la cuenta y su zona de Claude (para cambiar la hora o quitar el aviso)
  b.addEventListener("click", () => {
    cllCerrar();
    abrirVerCu(x.c);
    abrirClaudeCu();
  });
  return b;
}
function dibujarListaClaude() {
  cllLista.innerHTML = "";
  const ahora = Date.now();
  const todas = cuConHoraClaude();
  const espera = todas.filter((x) => x.f.getTime() > ahora).sort((p, q) => p.f - q.f); // la que vuelve primero, arriba
  const listas = todas.filter((x) => x.f.getTime() <= ahora).sort((p, q) => q.f - p.f); // la más reciente, arriba
  cllInfo.textContent = todas.length
    ? ""
    : "Ninguna cuenta tiene anotada una hora de Claude. Abre una cuenta, toca «Claude» y guarda la hora en que vuelve tu sesión.";
  const seccion = (titulo, lista, enEspera) => {
    if (!lista.length) return;
    const t = document.createElement("h4");
    t.className = "di-cu-cll-titulo";
    t.textContent = titulo + " (" + lista.length + ")";
    cllLista.appendChild(t);
    lista.forEach((x) => cllLista.appendChild(cllFila(x, enEspera)));
  };
  seccion("En espera", espera, true);
  seccion("Ya disponibles", listas, false);
}
function cllAbrir() {
  dibujarListaClaude();
  cllPanel.hidden = false;
  cllPanel.scrollTop = 0;
}
function cllCerrar() {
  cllPanel.hidden = true;
}
cuBtnClaudeLista.addEventListener("click", cllAbrir);
diEl("di-cu-cll-volver").addEventListener("click", cllCerrar);
setInterval(cuActualizarBotonClaude, 30000); // el número baja solo cuando llega la hora

// Permiso para avisar (se pide al tocar el botón, que es cuando el navegador lo permite)
async function cuClaudePermiso() {
  try {
    if (esAppNativa()) return await nativoPermisoNotif();
    if ("Notification" in window) return Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  } catch (e) {}
  return "";
}
function clMensajeAviso(permiso, hayHora) {
  if (!hayHora) return "";
  if (esAppNativa()) {
    return permiso === "granted"
      ? "🔔 Aviso programado en este celular: llegará a la hora aunque la app esté cerrada. Si no llega, en Ajustes del celular → Apps → Notas Polo → Batería, elige «Sin restricciones»."
      : "⚠️ Falta el permiso de notificaciones: actívalo en Ajustes del celular → Apps → Notas Polo → Notificaciones.";
  }
  if (permiso === "granted") {
    return "🔔 Aviso listo. En el navegador solo llega mientras Notas Polo esté abierta o en segundo plano. Para que llegue con el celular bloqueado, abre una vez la app de Android de Notas Polo: ahí se programa como notificación del sistema.";
  }
  return "⚠️ Este navegador no tiene permiso para avisar (" + (permiso || "no disponible") + "). La hora sí se guardó.";
}

async function guardarClaudeCu(quitar) {
  const c = cuVerActual;
  if (!c) return;
  let f = null;
  if (!quitar) {
    if (!clHora.value) { setEstado(clEstado, "Elige primero la hora", "error"); return; }
    if (!clDiaElegido()) { setEstado(clEstado, "Elige si es hoy o mañana", "error"); return; }
    f = clFechaElegida(clHora.value, clDiaElegido());
    if (!f || f.getTime() <= Date.now()) {
      setEstado(clEstado, "Esa hora ya pasó. Elige «Mañana» o cambia la hora.", "error");
      return;
    }
    // Confirmación: se muestra la fecha y la hora exactas en que sonará el aviso
    const pregunta = "¿Confirmas el aviso de Claude para «" + c.nombre + "»?\n\n" +
      "📅 " + clFechaLarga(f) + "\n" +
      "⏰ " + clHora12(f) + "\n\n" +
      "Te avisaré ese día a esa hora.";
    if (!window.confirm(pregunta)) { setEstado(clEstado, "Aviso cancelado (no se guardó nada)"); return; }
  }
  const cuando = selloFechaHora();
  const disponible = f ? clTexto(f) : "";
  clGuardar.disabled = true;
  clQuitar.disabled = true;
  setEstado(clEstado, "Guardando…");
  try {
    const permiso = f ? await cuClaudePermiso() : "";
    await llamarNotas("cuenta_claude_guardar", { id: c.id, disponible, cuando });
    c.claudeDisponible = disponible;
    c.claudeRegistro = [{ cuando, disponible }].concat(Array.isArray(c.claudeRegistro) ? c.claudeRegistro : []).slice(0, 20);
    cuClaudeSincronizar(cuentas);
    dibujarRegistroClaude();
    dibujarClaudeBoton();
    cuActualizarBotonClaude();
    clQuitar.hidden = !f;
    clVistaPrevia();
    setEstado(clEstado, f ? "Guardado ✓" : "Aviso quitado ✓", "ok");
    clInfo.textContent = clMensajeAviso(permiso, !!f);
  } catch (err) {
    setEstado(clEstado, "Error: " + err.message, "error");
  } finally {
    clGuardar.disabled = false;
    clQuitar.disabled = false;
  }
}
clGuardar.addEventListener("click", () => guardarClaudeCu(false));
clQuitar.addEventListener("click", () => guardarClaudeCu(true));
clHora.addEventListener("input", () => {
  if (!clDiaManual) clProponerDia(clHora.value); // mientras no elijas tú, se propone hoy/mañana según la hora
  clVistaPrevia();
});
clDiaRadios.forEach((r) => r.addEventListener("change", () => { clDiaManual = true; clVistaPrevia(); }));
diEl("di-cu-cl-volver").addEventListener("click", cuClaudeCerrar);

// Lista de cuentas con hora pendiente (se guarda en este dispositivo para revisarla sin abrir Cuentas)
function cuClaudeEspejo(lista) {
  clEscribir(CL_CLAVE_ESPEJO, (lista || []).filter((c) => clParsear(c.claudeDisponible)).map((c) => ({ id: c.id, nombre: c.nombre, disponible: c.claudeDisponible })));
}
const clIdNativo = (cuentaId) => nativoIdNumerico("claude-" + cuentaId);
function clIdsNativos() { return clLeer(CL_CLAVE_NATIVAS, []); }
let clNativoOcupado = false;
// App de Android: deja programada UNA notificación del sistema por cada cuenta con hora pendiente (y quita las que ya no valen)
async function cuClaudeNativasSync(lista) {
  if (!esAppNativa() || clNativoOcupado) return;
  clNativoOcupado = true;
  try {
    const ahora = Date.now();
    const deseadas = (lista || []).map((c) => ({ c, f: clParsear(c.claudeDisponible) })).filter((x) => x.f && x.f.getTime() > ahora);
    const idsDeseados = deseadas.map((x) => clIdNativo(x.c.id));
    const previos = clIdsNativos().filter((id) => idsDeseados.indexOf(id) === -1);
    if (previos.length) await nativo("LocalNotifications", "cancel", { notifications: previos.map((id) => ({ id })) });
    if (deseadas.length && (await nativoPermisoNotif()) === "granted") {
      await nativo("LocalNotifications", "createChannel", {
        id: NATIVO_CANAL, name: "Avisos de tareas", description: "Notificaciones diarias de Notas Polo",
        importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#7A44D6",
      });
      await nativo("LocalNotifications", "schedule", {
        notifications: deseadas.map((x) => ({
          id: clIdNativo(x.c.id),
          title: "✳ Claude ya está disponible",
          body: "Ya puedes volver a usar tu sesión de Claude en «" + x.c.nombre + "».",
          channelId: NATIVO_CANAL,
          smallIcon: "ic_stat_polo",
          largeIcon: "polo_loto",
          iconColor: "#D97757",
          autoCancel: true,
          schedule: { at: x.f.toISOString(), allowWhileIdle: true },
          extra: { destino: "cuentas", cuenta: x.c.id },
        })),
      });
      clEscribir(CL_CLAVE_NATIVAS, idsDeseados);
    } else {
      clEscribir(CL_CLAVE_NATIVAS, deseadas.length ? clIdsNativos().filter((id) => idsDeseados.indexOf(id) !== -1) : []);
    }
  } catch (e) {
    console.warn("No se pudo programar el aviso de Claude:", nativoMensaje(e));
  } finally {
    clNativoOcupado = false;
  }
}
// Un solo punto de entrada: actualiza el espejo local y los avisos del celular
function cuClaudeSincronizar(lista) {
  cuClaudeEspejo(lista);
  cuClaudeNativasSync(lista);
}
// Navegador (app abierta o en segundo plano): cuando llega la hora, sale el aviso una sola vez
async function cuClaudeRevisarWeb() {
  const espejo = clLeer(CL_CLAVE_ESPEJO, []);
  if (!espejo.length) return;
  const ahora = Date.now();
  const avisadas = clLeer(CL_CLAVE_AVISADAS, {});
  const vigentes = {};
  let cambio = false;
  for (const e of espejo) {
    const f = clParsear(e.disponible);
    if (!f) continue;
    const clave = e.id + "|" + e.disponible;
    if (avisadas[clave]) { vigentes[clave] = 1; continue; }
    if (ahora < f.getTime()) continue;
    vigentes[clave] = 1;
    cambio = true;
    if (esAppNativa()) continue; // en la app de Android ya avisa la notificación del sistema
    if (ahora - f.getTime() > 12 * 3600 * 1000) continue; // pasó hace mucho: ya no tiene caso avisar
    const texto = "Ya puedes volver a usar tu sesión de Claude en «" + e.nombre + "».";
    ofAviso("✳ " + texto, true);
    try {
      if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification("✳ Claude ya está disponible", {
            body: texto,
            icon: new URL("imagenes/perfil.webp", document.baseURI).href,
            tag: "polo-claude-" + e.id,
            renotify: true,
            vibrate: [200, 100, 200],
            data: { destino: "cuentas" },
          });
        }
      }
    } catch (err) {}
  }
  if (cambio || Object.keys(avisadas).length !== Object.keys(vigentes).length) {
    Object.keys(vigentes).forEach((k) => { vigentes[k] = 1; });
    clEscribir(CL_CLAVE_AVISADAS, vigentes);
  }
}
// App de Android: al abrir (y cada 10 minutos) lee las cuentas para programar los avisos aunque la hora se haya puesto en otro dispositivo
let clUltimaLectura = 0;
async function cuClaudeLeerParaAvisos() {
  if (!esAppNativa() || !sesionVigente() || Date.now() - clUltimaLectura < 10 * 60 * 1000) return;
  clUltimaLectura = Date.now();
  try {
    const j = await llamarNotas("cuenta_listar");
    cuClaudeSincronizar(Array.isArray(j.cuentas) ? j.cuentas : []);
  } catch (e) {}
}
if (!ES_PANTALLA_EXTRA) setInterval(() => { cuClaudeRevisarWeb().catch(() => {}); cuClaudeLeerParaAvisos(); }, 15000);

// Redirige a la ficha del proyecto en Empresas/Proyectos
async function irAProyectoDeCuenta(id) {
  setEstado(cuVerEstado, "");
  if (!emCargadas) {
    setEstado(cuVerEstado, "Leyendo proyectos…");
    const ok = await cargarEmpresas();
    if (ok === false && !emCargadas) { setEstado(cuVerEstado, "No se pudieron leer los proyectos. Intenta de nuevo.", "error"); return; }
    setEstado(cuVerEstado, "");
  }
  const d = empresas.find((x) => x.id === id);
  if (!d) { setEstado(cuVerEstado, "Ese proyecto ya no existe en Empresas/Proyectos.", "error"); return; }
  const retorno = { id: cuVerActual ? cuVerActual.id : null, pagina: cuPagina };
  mostrarSeccion("seccion-empresas");
  if (document.getElementById("seccion-empresas").hidden) return; // el usuario decidió no salir
  abrirDetalleEm(d);
  cuRetorno = retorno.id ? retorno : null; // después de abrir (abrir/cerrar la ficha lo reinicia)
}

// Vuelve a la zona de Cuentas, con la misma cuenta abierta y en la misma página de la lista
async function cuRestaurarCuenta(r) {
  if (!r) return;
  if (navSec !== "seccion-diario") mostrarSeccion("seccion-diario");
  if (navSec !== "seccion-diario") return; // el usuario decidió no salir
  abrirCuentasDi();
  if (cuSub.hidden) return; // sin sesión
  if (!cuentas.length || !cuentas.some((x) => x.id === r.id)) await cargarCuentas();
  cuPagina = r.pagina || 0;
  dibujarCuentas();
  const c = cuentas.find((x) => x.id === r.id);
  if (c) abrirVerCu(c);
}

// Botón «‹ Volver» (y Esc) de la ficha de un proyecto
function volverDeProyecto() {
  if (!cuRetorno) { cerrarDetalleEm(); return; }
  const r = cuRetorno;
  // Se usa el historial para que «regresar» del celular quede consistente; si no hay historial, se va directo
  if (navN > 0) { history.back(); return; }
  cuRetorno = null;
  cuRestaurarCuenta(r);
}

diEl("di-cu-ver-volver").addEventListener("click", cerrarVerCu);
// El engrane abre el panel con toda la información de la cuenta (el de siempre)
diEl("di-cu-ver-ajustes").addEventListener("click", () => { if (cuVerActual) abrirFormCu(cuVerActual); });

// ----- Mover cuentas (reposicionar) -----
function cuOrdenLocal() {
  try { const o = JSON.parse(localStorage.getItem(CU_CLAVE_ORDEN_LOCAL)); return o && Array.isArray(o.ids) ? o : null; } catch (e) { return null; }
}
function cuGuardarOrdenLocal(ids, pendiente) {
  try { localStorage.setItem(CU_CLAVE_ORDEN_LOCAL, JSON.stringify({ ids: ids, p: !!pendiente })); } catch (e) {}
}
// Si hay un orden que aún no se pudo subir a la hoja, se respeta; si no, manda el orden de la hoja
function cuAplicarOrdenLocal() {
  const loc = cuOrdenLocal();
  if (!loc || !loc.p) return;
  const pos = {};
  loc.ids.forEach((id, i) => { if (!(id in pos)) pos[id] = i + 1; });
  cuentas = cuentas
    .map((c, i) => ({ c, i, k: pos[c.id] || Infinity }))
    .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k - b.k))
    .map((x) => x.c);
  cuSubirOrden().catch(() => {}); // se reintenta subir
}
async function cuSubirOrden() {
  const ids = cuentas.map((c) => c.id);
  cuGuardarOrdenLocal(ids, true);
  await llamarNotas("cuenta_orden_guardar", { orden: ids });
  cuGuardarOrdenLocal(ids, false);
}
const cuBtnMover = diEl("di-cu-mover");
const cuMoverAyuda = diEl("di-cu-mover-ayuda");
function cuPonerMover(activo) {
  cuMoviendo = !!activo;
  cuBtnMover.setAttribute("aria-pressed", String(cuMoviendo));
  cuBtnMover.textContent = cuMoviendo ? "✔ Terminar de mover" : "↕ Mover";
  cuMoverAyuda.hidden = !cuMoviendo;
  dibujarCuentas();
}
function cuPreguntarPosicion(c) {
  const total = cuentas.length;
  const desde = cuentas.indexOf(c);
  if (desde === -1) return;
  if (total < 2) { setEstado(cuEstado, "Hace falta al menos otra cuenta para poder mover.", "error"); return; }
  const r = window.prompt("«" + c.nombre + "» está en la posición " + (desde + 1) + " de " + total + ".\n¿A qué posición la quieres mover? (1 a " + total + ")", String(desde + 1));
  if (r === null) return;
  const n = parseInt(String(r).trim(), 10);
  if (!(n >= 1 && n <= total)) { setEstado(cuEstado, "Escribe un número del 1 al " + total + ".", "error"); return; }
  cuMoverA(c, n - 1);
}
async function cuMoverA(c, destino) {
  const desde = cuentas.indexOf(c);
  if (desde === -1 || desde === destino) return;
  cuentas.splice(desde, 1);
  cuentas.splice(destino, 0, c);
  cuPagina = Math.floor(destino / cuPorPagina()); // se muestra la página donde quedó
  dibujarCuentas();
  setEstado(cuEstado, "Guardando orden…");
  try {
    await cuSubirOrden();
    setEstado(cuEstado, "Orden guardado ✓", "ok");
  } catch (err) {
    setEstado(cuEstado, "El orden quedó guardado solo en este dispositivo (" + err.message + "). Se volverá a intentar al actualizar.", "error");
  }
}
cuBtnMover.addEventListener("click", () => cuPonerMover(!cuMoviendo));

// ----- Selector: cuántas cuentas se ven por fila -----
const cuSelPorFila = diEl("di-cu-por-fila");
for (let n = CU_FILA_MIN; n <= CU_FILA_MAX; n++) cuSelPorFila.add(new Option(String(n), String(n)));
cuSelPorFila.value = String(cuPorFila);
cuSelPorFila.addEventListener("change", () => {
  const n = parseInt(cuSelPorFila.value, 10);
  if (!(n >= CU_FILA_MIN && n <= CU_FILA_MAX)) return;
  cuPorFila = n;
  try { localStorage.setItem(CU_CLAVE_POR_FILA, String(n)); } catch (e) {}
  cuPagina = 0;
  dibujarCuentas();
});

diEl("di-cuentas-abrir").addEventListener("click", abrirCuentasDi);
diEl("di-cu-volver").addEventListener("click", cerrarCuentasDi);
diEl("di-cu-nueva").addEventListener("click", () => abrirFormCu(null));
diEl("di-cu-prev").addEventListener("click", () => { cuPagina--; dibujarCuentas(); });
diEl("di-cu-sig").addEventListener("click", () => { cuPagina++; dibujarCuentas(); });
cuGuardar.addEventListener("click", guardarCu);
diEl("di-cu-cancelar").addEventListener("click", cerrarFormCu);
cuBorrar.addEventListener("click", borrarCu);
// Esc cierra primero la ventana y luego la zona de Cuentas
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || panelDi.hidden) return;
  if (!cuForm.hidden) cerrarFormCu();
  else if (!cllPanel.hidden) cllCerrar();
  else if (!clPanel.hidden) cuClaudeCerrar();
  else if (!cuVer.hidden) cerrarVerCu();
  else if (!cuSub.hidden) cerrarCuentasDi();
});

