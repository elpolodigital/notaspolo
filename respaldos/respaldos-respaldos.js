// Respaldos (barra lateral): lista los respaldos del libro de Google Sheets, pide uno al momento y descarga una copia en Excel.
// Archivo independiente: solo usa llamarNotasRed() y la variable «usuario» de app/. El lado del servidor es ignorar/respaldos.gs.
// Se carga DESPUÉS de la carpeta app/. Solo lo ve el administrador (no las cuentas colaboradoras).
(function () {
  "use strict";
  if (typeof ES_PANTALLA_EXTRA !== "undefined" && ES_PANTALLA_EXTRA) return;

  const contenedor = document.getElementById("cuenta-con-sesion");
  const panelDisp = document.getElementById("disp-panel");
  if (!contenedor || !panelDisp) return;

  const ETIQUETA = { diario: "Diario", semanal: "Semanal", mensual: "Mensual", manual: "Manual" };
  const dos = (n) => String(n).padStart(2, "0");
  const fechaHora = (ms) => {
    const d = new Date(ms);
    return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
  };
  const urlSegura = (u) => (/^https:\/\/(docs|drive)\.google\.com\//.test(String(u || "")) ? u : null);

  // ----- Elementos -----
  const boton = document.createElement("button");
  boton.id = "cuenta-respaldos";
  boton.type = "button";
  boton.className = "btn-salir btn-dispositivos";
  boton.textContent = "💾 Respaldos";
  boton.hidden = true;

  const panel = document.createElement("div");
  panel.id = "resp-panel";
  panel.className = "disp-panel";
  panel.hidden = true;

  const estado = document.createElement("p");
  estado.className = "disp-estado";
  const lista = document.createElement("ul");
  lista.className = "disp-lista";

  const hacer = (texto, fondo) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-salir";
    b.style.marginTop = "6px";
    if (fondo) b.style.background = fondo;
    b.textContent = texto;
    return b;
  };
  const enlace = (texto) => {
    const a = document.createElement("a");
    a.className = "btn-salir";
    a.style.cssText = "display:block;margin-top:6px;text-align:center;text-decoration:none";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = texto;
    a.hidden = true;
    return a;
  };
  const btnAhora = hacer("Respaldar ahora", "rgba(122,68,214,0.9)");
  const enlExcel = enlace("⬇ Descargar copia en Excel");
  const enlCarpeta = enlace("📁 Abrir carpeta en Drive");
  panel.append(estado, lista, btnAhora, enlExcel, enlCarpeta);
  panelDisp.after(boton, panel);

  // ----- Visibilidad: solo con sesión de administrador -----
  function actualizar() {
    let admin = false;
    try { admin = !!(typeof usuario !== "undefined" && usuario && usuario.rol !== "colaborador"); } catch (e) {}
    const conSesion = !contenedor.hidden;
    boton.hidden = !(admin && conSesion);
    if (boton.hidden) panel.hidden = true;
  }
  new MutationObserver(actualizar).observe(contenedor, { attributes: true, attributeFilter: ["hidden"] });
  actualizar();
  setTimeout(actualizar, 1500); // por si la sesión se restaura justo después de cargar

  // ----- Lista -----
  function dibujar(j) {
    lista.innerHTML = "";
    const avisos = [];
    if (!j.automatico) {
      avisos.push("⚠️ El respaldo diario NO está activado. En el Apps Script ejecuta «instalarRespaldoDiario» (ver README).");
    }
    const r = j.respaldos || [];
    if (!r.length) {
      avisos.push("Todavía no hay respaldos.");
    } else {
      avisos.push("Último respaldo: " + fechaHora(r[0].creado) + ".");
      if (j.automatico && Date.now() - r[0].creado > 4 * 86400000) {
        avisos.push("Hace varios días que no se copia nada: si no editaste nada es normal; si sí, revisa «Ejecuciones» en el Apps Script.");
      }
    }
    if (j.automatico) avisos.push("Automático: cada día cerca de las " + j.hora + ":00, solo si hubo cambios.");
    estado.textContent = avisos.join(" ");

    r.forEach((x) => {
      const li = document.createElement("li");
      li.className = "disp-item";
      const txt = document.createElement("div");
      txt.className = "disp-texto";
      const n = document.createElement("strong");
      n.textContent = (ETIQUETA[x.tipo] || x.tipo) + " · " + fechaHora(x.creado);
      txt.append(n);
      li.append(txt);
      const u = urlSegura(x.url);
      if (u) {
        const a = document.createElement("a");
        a.className = "disp-cerrar";
        a.style.cssText = "background:rgba(122,68,214,0.9);text-decoration:none";
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.href = u;
        a.textContent = "Abrir";
        li.append(a);
      }
      lista.append(li);
    });

    const ue = urlSegura(j.exportarUrl);
    enlExcel.hidden = !ue;
    if (ue) enlExcel.href = ue;
    const uc = urlSegura(j.carpetaUrl);
    enlCarpeta.hidden = !uc;
    if (uc) enlCarpeta.href = uc;
  }

  async function cargar() {
    estado.textContent = "Cargando…";
    try {
      const j = await llamarNotasRed("respaldo_listar", {}, 30000);
      dibujar(j);
    } catch (e) {
      estado.textContent = "No se pudo leer: " + (e && e.message ? e.message : e) +
        " (¿publicaste la nueva versión del Apps Script con respaldos.gs?)";
    }
  }

  boton.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) cargar();
  });

  btnAhora.addEventListener("click", async () => {
    btnAhora.disabled = true;
    estado.textContent = "Copiando el libro… puede tardar un momento.";
    try {
      const j = await llamarNotasRed("respaldo_ahora", {}, 120000);
      if (j.omitido) estado.textContent = j.mensaje || "Sin cambios.";
      await cargar();
    } catch (e) {
      estado.textContent = "No se pudo respaldar: " + (e && e.message ? e.message : e);
    } finally {
      btnAhora.disabled = false;
    }
  });
})();
