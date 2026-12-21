"""Modos de salida con un ZIP por factura (medicina prepagada).

Todos los modos juntan los archivos de todos los ZIP subidos, los agrupan por factura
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

'sura' (portal de Seguros SURA, reglas de nombres en sura.py):
    RADICACION_SURA/ con una carpeta por paso del portal. Una sola factura incompleta le
        impide avanzar al lote entero, así que esas se apartan en PENDIENTES/ con sus
        nombres originales, para completarlas y volverlas a procesar.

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

from . import sura
from .modo_soporte_rips import ZipInvalido, _carpeta_factura
from .prefijos import detectar_omitir_epi, ordenar_prefijos, renombrar_stem

MODOS = ("zip_por_factura", "coomeva", "sura")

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
    tipo: str  # 'pdf' | 'excel' | 'rips' | 'cuv' | 'xml' | 'otro'
    tamano: int = 0
    es_factura: bool = False  # solo Sura: el PDF de la factura va aparte de los soportes


@dataclass
class FacturaPlan:
    archivos: list[ArchivoPlan] = field(default_factory=list)

    def tiene(self, tipo: str) -> bool:
        return any(a.tipo == tipo for a in self.archivos)

    def de_tipo(self, tipo: str) -> list[ArchivoPlan]:
        return [a for a in self.archivos if a.tipo == tipo]

    def soportes(self) -> list[ArchivoPlan]:
        return [a for a in self.archivos if a.tipo in ("pdf", "excel") and not a.es_factura]

    @property
    def reconocida(self) -> bool:
        """Un archivo suelto que no es soporte ni RIPS (notas.docx) no define una factura."""
        return any(a.tipo not in ("otro", "excel") for a in self.archivos)


@dataclass
class Plan:
    """Estado compartido entre los ZIP de un mismo lote."""

    modo: str
    mapeo: dict[str, str]
    nit: str = ""
    facturas: dict[str, FacturaPlan] = field(default_factory=dict)
    usados: dict[str, set[str]] = field(default_factory=dict)
    ejemplos: list[tuple[str, str]] = field(default_factory=list)
    duplicadas: set[str] = field(default_factory=set)  # facturas con archivos repetidos

    def reconocidas(self) -> list[tuple[str, FacturaPlan]]:
        return sorted((f, i) for f, i in self.facturas.items() if i.reconocida)

    def __post_init__(self) -> None:
        if self.modo not in MODOS:
            raise ValueError(f"Modo de salida no soportado: {self.modo}")
        if self.modo in ("coomeva", "sura") and not self.nit:
            raise ValueError("Esta aseguradora necesita el NIT del prestador para nombrar los archivos.")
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


def _nombre_sura(archivo: PurePath, tipo: str, factura: str, nuevo_stem: str, nit: str, es_factura: bool) -> str:
    if es_factura:
        return f"{sura.nombre_radicacion(nit, factura)}.pdf"
    if tipo == "rips":
        return f"{factura}.json"
    if tipo == "cuv":
        # El número de proceso se completa al procesar, cuando se puede leer el archivo
        return sura.nombre_cuv(factura)
    return f"{sura.limpiar_nombre(nuevo_stem)}{archivo.suffix.lower()}"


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
        es_factura = False

        if plan.modo == "zip_por_factura":
            nombre = _nombre_bolivar(ruta, tipo, factura, nuevo_stem)
        elif plan.modo == "sura":
            if tipo == "otro" and ruta.suffix.lower() in sura.EXTENSIONES_EXCEL:
                tipo = "excel"
            if tipo in ("xml", "otro"):
                omitidos += 1
                continue
            es_factura = tipo == "pdf" and sura.es_pdf_factura(ruta.stem, factura, plan.nit)
            nombre = _nombre_sura(ruta, tipo, factura, nuevo_stem, plan.nit, es_factura)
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
            plan.duplicadas.add(factura)

        plan.facturas.setdefault(factura, FacturaPlan()).archivos.append(
            ArchivoPlan(ruta, nombre, tipo, tamano, es_factura)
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
    if plan.modo in ("coomeva", "sura"):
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
    elif plan.modo == "sura":
        return _avisos_sura(plan, avisos)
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


def _avisos_sura(plan: Plan, avisos: dict[str, list[str]]) -> dict[str, list[str]]:
    avisos["facturas_duplicadas"] = []
    for factura, info in plan.reconocidas():
        if not any(a.es_factura for a in info.archivos):
            avisos["facturas_sin_fev"].append(factura)
        if not info.soportes():
            avisos["facturas_sin_soportes"].append(factura)
        if not info.tiene("rips"):
            avisos["facturas_sin_rips"].append(factura)
        if not info.tiene("cuv"):
            avisos["facturas_sin_cuv"].append(factura)
        if factura in plan.duplicadas:
            avisos["facturas_duplicadas"].append(factura)
    return avisos


def zips_a_generar(plan: Plan, avisos: dict[str, list[str]]) -> int:
    if plan.modo == "sura":
        apartadas = {factura for lista in avisos.values() for factura in lista}
        return sum(1 for factura, _ in plan.reconocidas() if factura not in apartadas)
    return sum(1 for _, info in plan.reconocidas() if plan.modo == "zip_por_factura" or info.tiene("pdf"))


def _escribir_zip(destino: Path, archivos: list[ArchivoPlan], carpeta: str = "") -> None:
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as zf:
        for archivo in archivos:
            zf.write(archivo.ruta, arcname=f"{carpeta}{archivo.nombre}")


def _escribir_sura(plan: Plan, avisos: dict[str, list[str]], contenedor: zipfile.ZipFile, paquetes: Path) -> int:
    """Arma las carpetas de cada paso del portal y aparta las facturas que lo frenarían."""
    apartadas = {factura for lista in avisos.values() for factura in lista}
    avisos["cuv_invalidos"] = []
    zips_generados = 0

    for factura, info in plan.reconocidas():
        for cuv in info.de_tipo("cuv"):
            try:
                nombre = sura.validar_cuv(Path(cuv.ruta), factura)
            except sura.CuvInvalido as error:
                avisos["cuv_invalidos"].append(f"{factura}: {error}")
                apartadas.add(factura)
            else:
                cuv.nombre = nombre

        if factura in apartadas:
            usados: set[str] = set()
            for archivo in info.archivos:
                original, _ = _sin_duplicar(archivo.ruta.name, usados)
                contenedor.write(archivo.ruta, f"{sura.PENDIENTES}/{factura}/{original}", zipfile.ZIP_DEFLATED)
            continue

        radicacion = sura.nombre_radicacion(plan.nit, factura)
        for archivo in info.archivos:
            if archivo.es_factura:
                contenedor.write(archivo.ruta, f"{sura.PASO_FACTURAS}/{archivo.nombre}", zipfile.ZIP_DEFLATED)
            elif archivo.tipo in ("rips", "cuv"):
                contenedor.write(
                    archivo.ruta, f"{sura.PASO_RIPS}/{radicacion}/{archivo.nombre}", zipfile.ZIP_DEFLATED
                )

        paquete = paquetes / f"{radicacion}.zip"
        _escribir_zip(paquete, info.soportes(), f"{radicacion}/")
        contenedor.write(paquete, f"{sura.PASO_SOPORTES}/{paquete.name}")
        paquete.unlink()
        zips_generados += 1

    return zips_generados


def procesar(
    entradas: list[tuple[str, BinaryIO]],
    mapeo: dict[str, str],
    destino: Path,
    modo: str,
    nit: str = "",
) -> dict:
    """Escribe en destino un ZIP con un ZIP por factura según el modo (ver MODOS)."""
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
            if modo == "sura":
                zips_generados = _escribir_sura(plan, avisos, contenedor, paquetes)

            for factura, info in plan.reconocidas() if modo != "sura" else ():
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
