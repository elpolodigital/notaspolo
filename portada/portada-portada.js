// Portada: pantalla de inicio con «Personal» | «Trabajo» y, debajo, «Empresas», «Redes sociales» y «Portal».
// Archivo independiente: no toca app.js. Solo envuelve mostrarSeccion (de app.js) para saber cuándo hay una zona abierta.
(function () {
  "use strict";
  var body = document.body;
  var portada = document.getElementById("portada");
  if (!portada) return;

  // Zonas nuevas, cada una con su carpeta (redes-sociales/, empresas/, portal/)
  var MODULOS = ["seccion-mis-empresas", "seccion-redes", "seccion-portal"];
  var enPersonal = false; // true si se llegó a una zona desde el menú de «Personal» (así «regresar» vuelve a ese menú)

  function zonaAbierta() { return window.navSec || ""; }

  // Trabajo y Deudas son mundos aparte de «Personal»: no muestran su menú (Notas, Tareas, Calendario…) y cada una tiene su propio color
  function sincronizar() {
    var s = zonaAbierta();
    if (s) body.classList.remove("en-portada");
    body.classList.toggle("en-modulo", MODULOS.indexOf(s) >= 0);
    var aparte = !!s && !enPersonal && (s === "trabajo" || s === "seccion-deudas");
    body.classList.toggle("zona-aparte", aparte);
    body.classList.toggle("tema-trabajo", aparte && s === "trabajo");
    body.classList.toggle("tema-deudas", aparte && s === "seccion-deudas");
  }

  // Si la app ya abrió una zona sola (por ejemplo desde un aviso de tareas), no se muestra la portada
  if (zonaAbierta()) { enPersonal = true; sincronizar(); }

  var original = window.mostrarSeccion;
  if (typeof original === "function") {
    window.mostrarSeccion = function () {
      var r = original.apply(this, arguments);
      sincronizar();
      return r;
    };
  }

  function mostrarPortada() {
    enPersonal = false;
    body.classList.remove("en-modulo", "zona-aparte", "tema-trabajo", "tema-deudas");
    body.classList.add("en-portada");
    window.scrollTo(0, 0);
  }

  // «Personal»: lo primero que se abre es el Calendario (con Notas, Tareas Obligatorias Diarias y Tareas por Terminar arriba)
  function abrirPersonal() {
    enPersonal = true;
    body.classList.remove("en-portada");
    if (typeof window.mostrarSeccion === "function") window.mostrarSeccion("calendario");
    if (zonaAbierta() !== "calendario") {
      // No se pudo abrir (había algo sin guardar): se queda donde estaba
      if (!zonaAbierta()) body.classList.add("en-portada");
    }
    sincronizar();
    window.scrollTo(0, 0);
  }

  function abrirZona(id) {
    enPersonal = false;
    body.classList.remove("en-portada");
    if (typeof window.mostrarSeccion === "function") window.mostrarSeccion(id);
    if (zonaAbierta() !== id) body.classList.add("en-portada"); // no se pudo abrir (había algo sin guardar): se queda la portada
    sincronizar();
  }

  // Vuelve a la portada desde el menú de «Personal» o desde cualquier zona
  function irInicio() {
    if (zonaAbierta()) {
      if (typeof window.mostrarMenuPrincipal === "function") window.mostrarMenuPrincipal();
      if (zonaAbierta()) return; // el usuario decidió no salir (hay una nota sin guardar)
    }
    mostrarPortada();
  }

  portada.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-ir]");
    if (!b) return;
    var ir = b.getAttribute("data-ir");
    if (ir === "personal") abrirPersonal();
    else abrirZona(ir);
  });

  // Botón «‹ Inicio» del menú de «Personal»
  var volver = document.createElement("button");
  volver.id = "btn-volver-portada";
  volver.className = "btn-volver-menu";
  volver.type = "button";
  volver.textContent = "\u2039 Inicio";
  volver.addEventListener("click", irInicio);
  var menu = document.querySelector(".encabezado .menu");
  if (menu && menu.parentNode) menu.parentNode.insertBefore(volver, menu);

  // Los botones de los lados y los 3 grandes de Personal: desde ahí, «‹ Menú principal» vuelve al menú de Personal
  if (menu) menu.addEventListener("click", function (ev) { if (ev.target.closest(".btn-menu")) enPersonal = true; }, true);

  // «‹ Menú principal» en una zona abierta desde la pantalla de inicio (Trabajo, Deudas…): vuelve a la pantalla de inicio
  var btnMenuPrincipal = document.getElementById("btn-volver-menu");
  if (btnMenuPrincipal) {
    btnMenuPrincipal.addEventListener("click", function (ev) {
      if (enPersonal) return; // dentro de Personal sigue funcionando como siempre
      ev.stopImmediatePropagation();
      irInicio();
    }, true);
  }

  // Los botones «‹ Inicio» de las zonas nuevas
  document.querySelectorAll("[data-portada-inicio]").forEach(function (b) { b.addEventListener("click", irInicio); });

  // Botón «regresar» del navegador/celular: la primera entrada del historial es la portada (si no se vino de «Personal»)
  window.addEventListener("popstate", function (ev) {
    var s = ev.state;
    if (!zonaAbierta() && s && s.polo && !s.n && !enPersonal) mostrarPortada();
    else sincronizar();
  });

  // Cuenta colaboradora (por ejemplo tu mamá): solo ve la pantalla de inicio con «Deudas» y entra directo ahí.
  // (El Apps Script también le niega todo lo demás: esto solo esconde lo que no puede usar.)
  function aplicarRol() {
    var colab = false;
    try { colab = !!(typeof usuario !== "undefined" && usuario && usuario.rol === "colaborador" && sesionVigente()); } catch (e) {}
    var estaba = body.classList.contains("rol-colaborador");
    body.classList.toggle("rol-colaborador", colab);
    if (colab && zonaAbierta() !== "seccion-deudas") abrirZona("seccion-deudas");
    if (!colab && estaba) irInicio(); // se cerró la sesión de la cuenta colaboradora
  }
  aplicarRol();

  window.poloPortada = { mostrar: mostrarPortada, irInicio: irInicio, aplicarRol: aplicarRol };
  window.poloAplicarRol = aplicarRol;
})();
