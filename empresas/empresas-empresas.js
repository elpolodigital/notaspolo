// Empresas (zona nueva e independiente: carpeta empresas/). Aquí irán tus 3 empresas, con sus notas y características.
// Por ahora solo muestra un aviso: se construirá en el siguiente paso.
(function () {
  "use strict";
  var raiz = document.getElementById("me-raiz");
  if (!raiz) return;
  var caja = document.createElement("div");
  caja.className = "md-proximamente";
  var a = document.createElement("p");
  a.textContent = "🏢 Esta zona se está preparando.";
  var b = document.createElement("p");
  b.textContent = "Aquí van a vivir tus 3 empresas, cada una con sus notas y características.";
  caja.appendChild(a);
  caja.appendChild(b);
  raiz.appendChild(caja);
})();
