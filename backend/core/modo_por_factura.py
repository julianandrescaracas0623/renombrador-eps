"""Modos de salida con un ZIP por factura (medicina prepagada).

Ambos modos juntan los archivos de todos los ZIP subidos, los agrupan por factura
(SI34030) aunque vengan en ZIP distintos y arman un ZIP plano por cada una.

'zip_por_factura' (Seguros Bolívar, ver guia/seguros bolivar guia/SI34030):
    FACTURAS_BOLIVAR/FAC_SI34030.zip con
        FAC_SI34030.pdf                 (factura, el PDF 'SI34030.pdf' o 'FEV_..._SI34030.pdf')
        HEV_900472731_SI34030.pdf, CRC_900472731_SI34030.pdf, ...  (demás soportes)
        RIPS_SI34030.json               (RIPS)
        SI34030.xml                     (factura electrónica)
        SI34030_CUV.txt                 (CUV)

'coomeva' (manual PRED WEB MUNDIAL, cargue de soportes clasificados):
    SOPORTES_COOMEVA/900472731_SI34030.zip con los PDF tipificados
        (FEV_900472731_SI34030.pdf, HEV_900472731_SI34030.pdf, ...). Debe traer FEV,
        pesar menos de 1 GB y cada PDF menos de 100 MB.
    RIPS_COOMEVA/  con los RIPS JSON y sus CUV, que se cargan antes y aparte para
        validar las facturas. El XML no se carga en el portal, así que no se incluye.

La decisión de qué nombre lleva cada archivo y qué avisos genera el lote se toma solo
con los nombres (planificar_zip, calcular_avisos), así que la previsualización del lote
(previsualizar.py) usa exactamente las mismas reglas que el procesamiento real.
"""

import re
import shutil
import tempfile
import zipfile
from dataclasses import dataclass, field
from pathlib import Path, PurePath
from typing import BinaryIO

from .modo_soporte_rips import ZipInvalido, _carpeta_factura
from .prefijos import detectar_omitir_epi, ordenar_prefijos, renombrar_stem

MODOS = ("zip_por_factura", "coomeva")

CARPETA_BOLIVAR = "FACTURAS_BOLIVAR"
CARPETA_SOPORTES_COOMEVA = "SOPORTES_COOMEVA"
CARPETA_RIPS_COOMEVA = "RIPS_COOMEVA"

LIMITE_ZIP_COOMEVA = 1024 * 1024 * 1024
LIMITE_PDF_COOMEVA = 100 * 1024 * 1024

# Anexo técnico 2 de la Resolución 2284, tal como lo lista el manual de Coomeva
ABREVIATURAS_COOMEVA = frozenset(
    "FEV HEV EPI PDX DQX RAN CRC TAP TNA FAT FMO OPF LDP HAU HAO HAM PDE RSE AUT".split()
)


@dataclass
class ArchivoPlan:
    ruta: PurePath  # en disco al procesar; la ruta dentro del ZIP al previsualizar
    nombre: str  # nombre final dentro del ZIP de la factura
    tipo: str  # 'pdf' | 'rips' | 'cuv' | 'xml' | 'otro'
    tamano: int = 0


@dataclass
class FacturaPlan:
    archivos: list[ArchivoPlan] = field(default_factory=list)

    def tiene(self, tipo: str) -> bool:
        return any(a.tipo == tipo for a in self.archivos)

    def de_tipo(self, tipo: str) -> list[ArchivoPlan]:
        return [a for a in self.archivos if a.tipo == tipo]

    @property
    def reconocida(self) -> bool:
        """Un archivo suelto que no es soporte ni RIPS (notas.docx) no define una factura."""
        return any(a.tipo != "otro" for a in self.archivos)


@dataclass
class Plan:
    """Estado compartido entre los ZIP de un mismo lote."""

    modo: str
    mapeo: dict[str, str]
    nit: str = ""
    facturas: dict[str, FacturaPlan] = field(default_factory=dict)
    usados: dict[str, set[str]] = field(default_factory=dict)
    ejemplos: list[tuple[str, str]] = field(default_factory=list)

    def reconocidas(self) -> list[tuple[str, FacturaPlan]]:
        return sorted((f, i) for f, i in self.facturas.items() if i.reconocida)

    def __post_init__(self) -> None:
        if self.modo not in MODOS:
            raise ValueError(f"Modo de salida no soportado: {self.modo}")
        if self.modo == "coomeva" and not self.nit:
            raise ValueError("Coomeva necesita el NIT del prestador para nombrar los ZIP.")
        self.prefijos_ordenados = ordenar_prefijos(self.mapeo)
        self.prefijos_id = _prefijos_factura(self.mapeo)


def _prefijos_factura(mapeo: dict[str, str]) -> list[str]:
    """Prefijos del número de factura: de 'FEV_900472731_SI' se usa 'SI'."""
    prefijos = {origen.rsplit("_", 1)[-1] for origen in mapeo if origen.rsplit("_", 1)[-1]}
    return sorted(prefijos, key=len, reverse=True)


def _clasificar(archivo: PurePath) -> str:
    ext = archivo.suffix.lower()
    if ext == ".pdf":
        return "pdf"
    if ext in (".json", ".txt") and "cuv" in archivo.stem.lower():
        return "cuv"
    if ext == ".json":
        return "rips"
    if ext == ".xml":
        return "xml"
    return "otro"


def _nombre_bolivar(archivo: PurePath, tipo: str, factura: str, nuevo_stem_pdf: str) -> str:
    if tipo == "pdf":
        return f"{nuevo_stem_pdf}{archivo.suffix.lower()}"
    if tipo == "rips":
        return f"RIPS_{factura}.json"
    if tipo == "cuv":
        # La guía de Bolívar lo trae como .txt aunque el contenido sea JSON
        return f"{factura}_CUV.txt"
    if tipo == "xml":
        return f"{factura}.xml"
    return archivo.name


def _sin_duplicar(nombre: str, usados: set[str]) -> tuple[str, bool]:
    if nombre.lower() not in usados:
        usados.add(nombre.lower())
        return nombre, False

    stem, punto, ext = nombre.rpartition(".")
    if not punto:
        stem, ext = nombre, ""
    contador = 1
    while True:
        candidato = f"{stem}_DUPLICADO{contador}{'.' + ext if ext else ''}"
        if candidato.lower() not in usados:
            usados.add(candidato.lower())
            return candidato, True
        contador += 1


def planificar_zip(plan: Plan, archivos: list[tuple[PurePath, int]], raiz: PurePath) -> dict:
    """Decide factura y nombre final de los archivos de un ZIP y los suma al plan.

    archivos son (ruta, tamaño); raiz es la carpeta desde la que cuentan las rutas.
    Devuelve el resumen de ese ZIP.
    """
    pdfs = [ruta for ruta, _ in archivos if ruta.suffix.lower() == ".pdf"]
    omitir_epi = detectar_omitir_epi([pdf.stem for pdf in pdfs])

    renombrados = 0
    pdfs_renombrados = 0
    conflictos = 0
    omitidos = 0
    conteo = {"pdf": 0, "rips": 0, "cuv": 0, "xml": 0, "otro": 0}

    for ruta, tamano in archivos:
        factura = _carpeta_factura(ruta, raiz, plan.prefijos_id)
        tipo = _clasificar(ruta)
        conteo[tipo] += 1
        nuevo_stem = renombrar_stem(ruta.stem, plan.prefijos_ordenados, omitir_epi)

        if plan.modo == "zip_por_factura":
            nombre = _nombre_bolivar(ruta, tipo, factura, nuevo_stem)
        elif tipo == "pdf":
            nombre = f"{nuevo_stem}{ruta.suffix.lower()}"
        elif tipo in ("rips", "cuv"):
            nombre = ruta.name
        else:
            # Coomeva solo recibe PDF tipificados, RIPS JSON y CUV
            omitidos += 1
            continue

        if nombre != ruta.name:
            renombrados += 1
            if tipo == "pdf":
                pdfs_renombrados += 1
            if len(plan.ejemplos) < 5:
                plan.ejemplos.append((ruta.name, nombre))

        # Los RIPS y CUV de Coomeva van todos a una misma carpeta, no por factura
        espacio = "__rips__" if plan.modo == "coomeva" and tipo in ("rips", "cuv") else factura
        nombre, duplicado = _sin_duplicar(nombre, plan.usados.setdefault(espacio, set()))
        if duplicado:
            conflictos += 1

        plan.facturas.setdefault(factura, FacturaPlan()).archivos.append(
            ArchivoPlan(ruta, nombre, tipo, tamano)
        )

    resumen = {
        "pdfs_totales": len(pdfs),
        "pdfs_renombrados": pdfs_renombrados,
        "archivos_renombrados": renombrados,
        "epi_omitidos": omitir_epi,
        "conflictos_duplicados": conflictos,
        "soporte_archivos": conteo["pdf"],
        "rips_archivos": conteo["rips"],
        "cuv_archivos": conteo["cuv"],
        "xml_archivos": conteo["xml"],
        "otros_archivos": conteo["otro"],
    }
    if plan.modo == "coomeva":
        resumen["archivos_omitidos"] = omitidos
    return resumen


def nombre_zip_factura(plan: Plan, factura: str) -> str:
    return f"FAC_{factura}.zip" if plan.modo == "zip_por_factura" else f"{plan.nit}_{factura}.zip"


def calcular_avisos(plan: Plan) -> dict[str, list[str]]:
    """Avisos del lote que se pueden saber solo con los nombres y tamaños de los archivos."""
    avisos: dict[str, list[str]] = {
        "facturas_sin_fev": [],
        "facturas_sin_rips": [],
        "facturas_sin_cuv": [],
        "facturas_sin_soportes": [],
    }
    if plan.modo == "zip_por_factura":
        avisos["facturas_sin_xml"] = []
        prefijo_factura = "FAC_"
    else:
        avisos["pdfs_excedidos"] = []
        avisos["pdfs_mal_nombrados"] = []
        prefijo_factura = f"FEV_{plan.nit}_"

    for factura, info in plan.reconocidas():
        pdfs = info.de_tipo("pdf")

        if not pdfs:
            avisos["facturas_sin_soportes"].append(factura)
        elif not any(a.nombre.upper().startswith(prefijo_factura) for a in pdfs):
            avisos["facturas_sin_fev"].append(factura)
        if not info.tiene("rips"):
            avisos["facturas_sin_rips"].append(factura)
        if not info.tiene("cuv"):
            avisos["facturas_sin_cuv"].append(factura)

        if plan.modo == "zip_por_factura":
            if not info.tiene("xml"):
                avisos["facturas_sin_xml"].append(factura)
            continue

        patron = re.compile(
            rf"^([A-Z]{{3}})_{re.escape(plan.nit)}_{re.escape(factura)}(_[A-Z]{{2}}\d+)?\.pdf$"
        )
        for pdf in pdfs:
            if pdf.tamano > LIMITE_PDF_COOMEVA:
                avisos["pdfs_excedidos"].append(pdf.nombre)
            coincide = patron.match(pdf.nombre)
            if not coincide or coincide.group(1) not in ABREVIATURAS_COOMEVA:
                avisos["pdfs_mal_nombrados"].append(pdf.nombre)

    return avisos


def _escribir_zip(destino: Path, archivos: list[ArchivoPlan]) -> None:
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as zf:
        for archivo in archivos:
            zf.write(archivo.ruta, arcname=archivo.nombre)


def procesar(
    entradas: list[tuple[str, BinaryIO]],
    mapeo: dict[str, str],
    destino: Path,
    modo: str,
    nit: str = "",
) -> dict:
    """Escribe en destino un ZIP con un ZIP por factura según el modo ('zip_por_factura' o 'coomeva')."""
    plan = Plan(modo, mapeo, nit)
    resumenes = []

    with tempfile.TemporaryDirectory(dir=destino.parent) as tmp:
        tmp_path = Path(tmp)
        trabajo = tmp_path / "extraido"
        paquetes = tmp_path / "paquetes"
        trabajo.mkdir()
        paquetes.mkdir()

        for indice, (nombre_zip, origen) in enumerate(entradas):
            extraido = trabajo / str(indice)

            try:
                with zipfile.ZipFile(origen) as z:
                    z.extractall(extraido)
            except zipfile.BadZipFile as error:
                raise ZipInvalido(nombre_zip) from error

            archivos = sorted(
                (f, f.stat().st_size) for f in extraido.rglob("*") if f.is_file()
            )
            resumenes.append({"archivo": nombre_zip, **planificar_zip(plan, archivos, extraido)})

        avisos = calcular_avisos(plan)
        if modo == "coomeva":
            avisos["zips_excedidos"] = []
        zips_generados = 0

        with zipfile.ZipFile(destino, "w", zipfile.ZIP_STORED) as contenedor:
            for factura, info in plan.reconocidas():
                paquete = paquetes / nombre_zip_factura(plan, factura)

                if modo == "zip_por_factura":
                    _escribir_zip(paquete, info.archivos)
                    contenedor.write(paquete, f"{CARPETA_BOLIVAR}/{paquete.name}")
                    paquete.unlink()
                    zips_generados += 1
                    continue

                # Coomeva: RIPS y CUV aparte, soportes en <NIT>_<factura>.zip
                for archivo in info.archivos:
                    if archivo.tipo in ("rips", "cuv"):
                        contenedor.write(
                            archivo.ruta, f"{CARPETA_RIPS_COOMEVA}/{archivo.nombre}", zipfile.ZIP_DEFLATED
                        )

                pdfs = info.de_tipo("pdf")
                if not pdfs:
                    continue

                _escribir_zip(paquete, pdfs)
                if paquete.stat().st_size > LIMITE_ZIP_COOMEVA:
                    avisos["zips_excedidos"].append(paquete.name)
                contenedor.write(paquete, f"{CARPETA_SOPORTES_COOMEVA}/{paquete.name}")
                paquete.unlink()
                zips_generados += 1

        shutil.rmtree(trabajo, ignore_errors=True)

    # Los avisos son del lote completo; van en el primer resumen (igual que en modo carpetas)
    resumenes[0].update(avisos)
    resumenes[0]["facturas_totales"] = len(plan.reconocidas())
    resumenes[0]["zips_generados"] = zips_generados
    resumenes[0]["soportes_por_factura"] = {
        f: len(i.de_tipo("pdf")) for f, i in plan.reconocidas()
    }

    return {"resumenes": resumenes}
