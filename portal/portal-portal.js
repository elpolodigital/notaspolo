// Portal (zona nueva e independiente: carpeta portal/). Por ahora solo muestra un aviso: se construirá más adelante.
(function () {
  "use strict";
  var raiz = document.getElementById("mp-raiz");
  if (!raiz) return;
  var caja = document.createElement("div");
  caja.className = "md-proximamente";
  var a = document.createElement("p");
  a.textContent = "🌐 Esta zona se está preparando.";
  caja.appendChild(a);
  raiz.appendChild(caja);
})();
