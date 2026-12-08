#!/usr/bin/env python3
"""
Sella las versiones de Notas Polo para que NUNCA tengas que subirlas a mano.

Qué actualiza (todo se calcula del CONTENIDO de los archivos, así que si no cambió nada, no cambia nada):
  1. VERSION del control de versión, en sus 3 lugares:
       - app/app-01-base.js         ->  const VERSION = "..."
       - index.html                 ->  <meta name="app-version" content="...">
       - styles.css                 ->  --app-version: "...";
  2. Los «?v=...» de cada script, estilo e icono de index.html (para que el navegador no use copias viejas).
  3. El nombre del caché del service worker en sw.js (const CACHE = "polo-app-...").
Además revisa que todo script/estilo de index.html esté en las listas de sw.js (si falta uno, la app no funciona sin internet).

Uso:
  python herramientas/sellar-version.py                 # sella en su lugar (la raíz es la carpeta de arriba)
  python herramientas/sellar-version.py --verificar     # no escribe nada: avisa si algo está desactualizado (código de salida 1)
  python herramientas/sellar-version.py --raiz _site    # sella otra carpeta (así lo usa GitHub Actions al publicar)

Solo usa la biblioteca estándar de Python 3.8 o más nuevo.
"""
import argparse
import hashlib
import re
import sys
from pathlib import Path

RE_ASSET = re.compile(r'((?:src|href)=")([^"?#:]+)\?v=([^"]*)(")')
RE_META = re.compile(r'(<meta\s+name="app-version"\s+content=")([^"]*)(")')
RE_CSS = re.compile(r'(--app-version:\s*")([^"]*)(")')
RE_JS = re.compile(r'(const VERSION = ")([^"]*)(")')
RE_CACHE = re.compile(r'(const CACHE = ")([^"]*)(")')


def sha(datos: bytes) -> str:
    return hashlib.sha1(datos).hexdigest()


def leer(ruta: Path) -> str:
    # newline="" conserva los saltos de línea tal cual (no mezcla Windows y Linux)
    with open(ruta, encoding="utf-8", newline="") as f:
        return f.read()


def escribir(ruta: Path, texto: str) -> None:
    with open(ruta, "w", encoding="utf-8", newline="") as f:
        f.write(texto)


def archivos_app(raiz: Path):
    lista = []
    if (raiz / "app.js").is_file():
        lista.append(raiz / "app.js")
    lista += sorted((raiz / "app").glob("*.js"))
    return lista


def normalizado(texto: str) -> str:
    """El texto sin los números de versión, para que la versión no dependa de sí misma."""
    texto = RE_ASSET.sub(r"\1\2?v=\4", texto)
    texto = RE_META.sub(r"\1\3", texto)
    texto = RE_CSS.sub(r"\1\3", texto)
    texto = RE_JS.sub(r"\1\3", texto)
    return texto


def lista_sw(texto_sw: str):
    """Archivos que el service worker guarda (APP + CRITICOS + OPCIONALES)."""
    nombres = set()
    for m in re.finditer(r"const (?:APP|CRITICOS|OPCIONALES) = \[(.*?)\];", texto_sw, re.S):
        nombres.update(re.findall(r'"([^"]+)"', m.group(1)))
    m = re.search(r'const PAGINA_OFFLINE = "([^"]+)"', texto_sw)
    if m:
        nombres.add(m.group(1))
    return nombres


def main() -> int:
    ap = argparse.ArgumentParser(description="Sella las versiones de Notas Polo.")
    ap.add_argument("--raiz", default=None, help="carpeta de la app (por omisión, la de arriba de herramientas/)")
    ap.add_argument("--verificar", action="store_true", help="solo comprobar; no escribe nada")
    args = ap.parse_args()

    raiz = Path(args.raiz).resolve() if args.raiz else Path(__file__).resolve().parent.parent
    f_index, f_css, f_sw = raiz / "index.html", raiz / "styles.css", raiz / "sw.js"
    for f in (f_index, f_css, f_sw):
        if not f.is_file():
            print(f"ERROR: no encuentro {f}")
            return 2
    f_apps = archivos_app(raiz)
    if not f_apps:
        print("ERROR: no encuentro app.js ni la carpeta app/")
        return 2

    pendientes = {}  # ruta -> texto nuevo
    texto = {f: leer(f) for f in [f_index, f_css, f_sw] + f_apps}

    # ---------- 1) VERSION (3 lugares) ----------
    fuentes = [f_index, f_css] + f_apps
    resumen = hashlib.sha1()
    for f in fuentes:
        resumen.update(f.relative_to(raiz).as_posix().encode())
        resumen.update(normalizado(texto[f]).encode("utf-8"))
    version = resumen.hexdigest()[:8]

    texto[f_index] = RE_META.sub(lambda m: m.group(1) + version + m.group(3), texto[f_index])
    texto[f_css] = RE_CSS.sub(lambda m: m.group(1) + version + m.group(3), texto[f_css])
    n_js = 0
    for f in f_apps:
        nuevo, n = RE_JS.subn(lambda m: m.group(1) + version + m.group(3), texto[f])
        if n:
            texto[f] = nuevo
            n_js += n
    if n_js != 1:
        print(f"AVISO: encontré {n_js} veces «const VERSION = ...» (debería ser 1).")

    # ---------- 2) ?v= de index.html ----------
    avisos = []
    cambios_v = []

    def sellar_asset(m):
        ruta = m.group(2)
        f = raiz / ruta
        if not f.is_file():
            avisos.append(f"index.html apunta a «{ruta}» y ese archivo no existe.")
            return m.group(0)
        # index.html no se sella a sí mismo; los demás por su contenido final
        contenido = texto.get(f)
        datos = contenido.encode("utf-8") if contenido is not None else f.read_bytes()
        nuevo = sha(datos)[:8]
        if nuevo != m.group(3):
            cambios_v.append(ruta)
        return m.group(1) + ruta + "?v=" + nuevo + m.group(4)

    texto[f_index] = RE_ASSET.sub(sellar_asset, texto[f_index])

    # ---------- 3) Revisar sw.js: scripts y estilos de index.html deben estar en sus listas ----------
    guardados = lista_sw(texto[f_sw])
    for m in re.finditer(r'(?:src|href)="([^"?#:]+\.(?:js|css))(?:\?[^"]*)?"', texto[f_index]):
        if m.group(1) not in guardados:
            avisos.append(f"«{m.group(1)}» está en index.html pero NO en las listas de sw.js (no funcionaría sin internet).")
    for nombre in sorted(guardados):
        if not (raiz / nombre).is_file():
            avisos.append(f"sw.js guarda «{nombre}» pero ese archivo no existe (se ignora si es opcional).")

    # ---------- 4) Caché del service worker ----------
    huella = hashlib.sha1()
    for nombre in sorted(guardados):
        f = raiz / nombre
        if not f.is_file():
            continue
        contenido = texto.get(f)
        huella.update(nombre.encode())
        huella.update(contenido.encode("utf-8") if contenido is not None else f.read_bytes())
    cache = "polo-app-" + huella.hexdigest()[:8]
    texto[f_sw] = RE_CACHE.sub(lambda m: m.group(1) + cache + m.group(3), texto[f_sw])

    # ---------- Escribir (o solo comprobar) ----------
    distintos = [f for f in texto if texto[f] != leer(f)]
    print(f"Versión: {version}   Caché: {cache}")
    for a in avisos:
        print("AVISO:", a)
    if not distintos:
        print("Todo estaba al día. No cambió nada.")
        return 1 if (args.verificar and avisos) else 0
    if args.verificar:
        print("Desactualizado (correría el sellado en):")
        for f in distintos:
            print("  -", f.relative_to(raiz).as_posix())
        return 1
    for f in distintos:
        escribir(f, texto[f])
    print("Archivos actualizados:")
    for f in distintos:
        print("  -", f.relative_to(raiz).as_posix())
    if cambios_v:
        print(f"({len(cambios_v)} «?v=» renovados en index.html)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
