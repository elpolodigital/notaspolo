# Cambios: orden del proyecto + respaldos automáticos

## Qué subir a GitHub (conservando carpetas)
NUEVOS:
- `app/` (18 archivos)  ← reemplaza a `app.js`
- `respaldos/respaldos-respaldos.js`
- `herramientas/sellar-version.py`
- `.github/workflows/publicar.yml`   (carpeta oculta: si tu sistema la oculta, créala en GitHub con «Add file → Create new file» y escribe la ruta completa)
- `ignorar/respaldos.gs`
CAMBIADOS:
- `index.html`, `styles.css`, `sw.js`, `README.md`
- `ignorar/codigo.gs`  (solo se agregaron 2 líneas en `doPostInterno_`)
BORRAR:
- `app.js`  (ya no se usa; su contenido está repartido en `app/`)

## Orden recomendado (para no dejar la página a medias)
1. Apps Script: pega `respaldos.gs` (archivo nuevo) y `codigo.gs` completo. Ejecuta `instalarRespaldoDiario` y luego `respaldoAhora` (acepta el permiso de Drive). Publica NUEVA VERSIÓN. (Esto es compatible con la página actual: nada se rompe.)
2. GitHub: sube TODO lo de la lista de «NUEVOS» y «CAMBIADOS» en el mismo commit y borra `app.js` en ese mismo commit.
3. GitHub → Settings → Pages → Source: «GitHub Actions». Entra a la pestaña Actions y comprueba que «Publicar Notas Polo» termine en verde.
4. Abre la página, recarga con Ctrl+F5 y abre la barra lateral → «💾 Respaldos».

## Qué hace cada cambio
1. `app.js` (17,000 líneas) quedó dividido en 18 archivos por zona, en el mismo orden y sin cambiar su código (solo se cambió el texto del aviso de «archivos desactualizados»). Se comprobó que cada archivo es JavaScript válido, que juntos son idénticos al original y que la página carga con los mismos elementos y botones.
2. Versiones automáticas: `VERSION` (3 lugares), los `?v=` de `index.html` y el caché de `sw.js` los calcula `sellar-version.py`. Con la Opción A del README lo hace GitHub al publicar.
3. `sw.js`: lista `APP` con los 18 archivos (críticos) y el nuevo módulo de respaldos (opcional).
4. Respaldos: copia diaria del libro a Drive (solo si hubo cambios), con retención 14 diarios / 8 semanales / 12 mensuales / 5 manuales; botón «💾 Respaldos» en la barra lateral (solo administrador).
5. README al día (archivos, Firebase, `codigo.gs`, secciones nuevas).

## Por revisar (no lo cambié)
- `sw.js` y `manifest-principal.json` piden `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` y `apple-touch-icon.png` en la RAÍZ, pero en el zip están dentro de `imagenes/`. Revisa en tu repo si existen en la raíz; si no, el icono de «instalar app» falla.
- `voz.js` y `guiones.js` no los carga `index.html`.
