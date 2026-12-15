"""Resumen previo de un lote a partir solo de los nombres y tamaños de sus archivos.

El navegador lee el índice (directorio central) de cada ZIP y manda la lista de rutas;
aquí se aplican las mismas reglas que al procesar para anticipar qué facturas hay, qué
se va a renombrar y qué avisos saldrán, sin subir los archivos.
"""

from pathlib import PurePosixPath

from . import modo_carpetas, modo_por_factura
from .eps_config import EpsConfig
from .modo_soporte_rips import _carpeta_factura
from .prefijos import detectar_omitir_epi, ordenar_prefijos, renombrar_stem

RAIZ = PurePosixPath(".")
MAX_ENTRADAS = 200_000

FALTANTES = {
    "facturas_sin_fev": "Factura PDF",
    "facturas_sin_soportes": "Soportes PDF",
    "facturas_sin_rips": "RIPS",
    "facturas_sin_cuv": "CUV",
    "facturas_sin_xml": "XML",
}


class EntradaInvalida(ValueError):
    pass


def _leer_archivos(archivos: object) -> list[tuple[str, list[tuple[PurePosixPath, int]]]]:
    if not isinstance(archivos, list):
        raise EntradaInvalida("'archivos' debe ser una lista.")

    leidos = []
    total = 0
    for archivo in archivos:
        if not isinstance(archivo, dict) or not isinstance(archivo.get("entradas"), list):
            raise EntradaInvalida("Cada archivo debe traer 'nombre' y 'entradas'.")
        rutas = []
        for entrada in archivo["entradas"]:
            if not isinstance(entrada, dict) or not isinstance(entrada.get("ruta"), str):
                raise EntradaInvalida("Cada entrada debe traer 'ruta' y 'tamano'.")
            ruta = entrada["ruta"].replace("\\", "/").strip("/")
            if not ruta or ruta.endswith("/"):
                continue
            tamano = entrada.get("tamano", 0)
            rutas.append((PurePosixPath(ruta), tamano if isinstance(tamano, int) else 0))
        total += len(rutas)
        if total > MAX_ENTRADAS:
            raise EntradaInvalida(f"El lote tiene más de {MAX_ENTRADAS} archivos.")
        leidos.append((str(archivo.get("nombre", "")), sorted(rutas)))
    return leidos


def _por_factura(eps: EpsConfig, mapeo: dict[str, str], zips) -> dict:
    plan = modo_por_factura.Plan(eps.modo_salida, mapeo, eps.nit)
    pdfs_a_renombrar = 0
    conteo = {"pdf": 0, "rips": 0, "cuv": 0, "xml": 0, "otros": 0}

    for _, rutas in zips:
        resumen = modo_por_factura.planificar_zip(plan, rutas, RAIZ)
        pdfs_a_renombrar += resumen["pdfs_renombrados"]
        conteo["pdf"] += resumen["soporte_archivos"]
        conteo["rips"] += resumen["rips_archivos"]
        conteo["cuv"] += resumen["cuv_archivos"]
        conteo["xml"] += resumen["xml_archivos"]
        conteo["otros"] += resumen["otros_archivos"]

    facturas = {
        factura: {t: len(info.de_tipo(t)) for t in ("pdf", "rips", "cuv", "xml")}
        for factura, info in plan.reconocidas()
    }
    zips_a_generar = sum(
        1
        for _, info in plan.reconocidas()
        if eps.modo_salida == "zip_por_factura" or info.tiene("pdf")
    )
    return {
        "facturas": facturas,
        "conteo": conteo,
        "pdfs_a_renombrar": pdfs_a_renombrar,
        "ejemplos": plan.ejemplos,
        "avisos": modo_por_factura.calcular_avisos(plan),
        "zips_a_generar": zips_a_generar,
    }


def _clasico(eps: EpsConfig, mapeo: dict[str, str], zips) -> dict:
    """SOS ('carpetas') y FOMAG ('soporte_rips'), con las reglas de sus módulos."""
    prefijos_ordenados = ordenar_prefijos(mapeo)
    prefijos = [origen for origen, _ in prefijos_ordenados]
    facturas: dict[str, dict] = {}
    conteo = {"pdf": 0, "rips": 0, "cuv": 0, "xml": 0, "otros": 0}
    ejemplos: list[tuple[str, str]] = []
    pdfs_a_renombrar = 0

    for _, rutas in zips:
        omitir_epi = detectar_omitir_epi([r.stem for r, _ in rutas if r.suffix.lower() == ".pdf"])

        for ruta, _ in rutas:
            factura = _carpeta_factura(ruta, RAIZ, prefijos)
            ext = ruta.suffix.lower()
            info = facturas.setdefault(
                factura, {"pdf": 0, "rips": 0, "cuv": 0, "xml": 0, "tipos": set()}
            )
            es_cuv = ruta.stem[:4].lower() == "cuv_"
            # SOS acepta RIPS/CUV en .json o .txt; FOMAG solo en .json
            ext_rips = (".json", ".txt") if eps.modo_salida == "carpetas" else (".json",)

            if ext == ".pdf":
                nuevo_stem = renombrar_stem(ruta.stem, prefijos_ordenados, omitir_epi)
                if nuevo_stem != ruta.stem:
                    pdfs_a_renombrar += 1
                    if len(ejemplos) < 5:
                        ejemplos.append((ruta.name, f"{nuevo_stem}{ruta.suffix}"))
                info["pdf"] += 1
                info["tipos"].add(nuevo_stem.split("_", 1)[0].upper())
                conteo["pdf"] += 1
            elif ext == ".xml":
                info["xml"] += 1
                conteo["xml"] += 1
            elif es_cuv and ext in ext_rips:
                info["cuv"] += 1
                conteo["cuv"] += 1
            elif ext in ext_rips:
                info["rips"] += 1
                conteo["rips"] += 1
            else:
                conteo["otros"] += 1

    # Archivos que no son ni soporte ni RIPS no definen una factura (en SOS, el XML tampoco)
    cuenta_xml = eps.modo_salida != "carpetas"
    facturas = {
        f: i for f, i in facturas.items() if i["pdf"] or i["rips"] or i["cuv"] or (cuenta_xml and i["xml"])
    }

    if eps.modo_salida == "carpetas":
        avisos = modo_carpetas._avisos(
            {
                f: {"soportes": i["pdf"], "tipos": i["tipos"], "rips": i["rips"], "cuv": i["cuv"]}
                for f, i in facturas.items()
            }
        )
    else:
        # FOMAG solo avisa del CUV, entre las facturas que traen RIPS o XML
        avisos = {
            "facturas_sin_cuv": sorted(
                f for f, i in facturas.items() if (i["rips"] or i["cuv"] or i["xml"]) and not i["cuv"]
            )
        }

    return {
        "facturas": {f: {k: i[k] for k in ("pdf", "rips", "cuv", "xml")} for f, i in facturas.items()},
        "conteo": conteo,
        "pdfs_a_renombrar": pdfs_a_renombrar,
        "ejemplos": ejemplos,
        "avisos": avisos,
        "zips_a_generar": None,
    }


def previsualizar(eps: EpsConfig, mapeo: dict[str, str], archivos: object) -> dict:
    zips = _leer_archivos(archivos)

    if eps.modo_salida in modo_por_factura.MODOS:
        datos = _por_factura(eps, mapeo, zips)
    elif eps.modo_salida in ("carpetas", "soporte_rips"):
        datos = _clasico(eps, mapeo, zips)
    else:
        raise EntradaInvalida(f"La previsualización no está disponible para {eps.nombre}.")

    avisos = {campo: lista for campo, lista in datos["avisos"].items() if lista}
    faltantes_por_factura: dict[str, list[str]] = {}
    for campo, etiqueta in FALTANTES.items():
        for factura in avisos.get(campo, []):
            faltantes_por_factura.setdefault(factura, []).append(etiqueta)

    return {
        "facturas_totales": len(datos["facturas"]),
        "conteo": datos["conteo"],
        "pdfs_a_renombrar": datos["pdfs_a_renombrar"],
        "ejemplos": [{"antes": a, "despues": d} for a, d in datos["ejemplos"]],
        "zips_a_generar": datos["zips_a_generar"],
        "facturas": [
            {"factura": factura, **conteos, "faltantes": faltantes_por_factura.get(factura, [])}
            for factura, conteos in sorted(datos["facturas"].items())
        ],
        "avisos": avisos,
    }
