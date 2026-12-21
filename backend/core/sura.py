"""Reglas de nombres del portal de radicación de Seguros SURA (RIPS > Póliza).

El portal carga los archivos en tres pasos. Cada uno pide el nombre
NIT (sin dígito de verificación)_ALFA_NUMERO, con el prefijo separado del número:

    Paso 2  900472731_SI_34153.pdf              factura
    Paso 3  900472731_SI_34153.zip              soportes, dentro de una carpeta con el mismo
                                                nombre (con los PDF sueltos lo rechaza)
    Paso 4  900472731_SI_34153/                 carpeta sin comprimir con el RIPS y el CUV

Si la factura no tiene prefijo van dos guiones bajos: 900472731__34153.

El CUV debe llevar el nombre que le da el validador del Ministerio,
ResultadosMSPS_<factura>_ID<proceso>_A_CUV.txt: con 'CUV_SI34153.json' el portal
responde "sin CUV". El número de proceso solo está dentro del archivo.
"""

import json
import re
import unicodedata
from pathlib import Path

CARPETA = "RADICACION_SURA"
PASO_FACTURAS = f"{CARPETA}/PASO_2_FACTURAS"
PASO_SOPORTES = f"{CARPETA}/PASO_3_SOPORTES"
PASO_RIPS = f"{CARPETA}/PASO_4_RIPS_Y_CUV"
PENDIENTES = f"{CARPETA}/PENDIENTES"

# El paso 3 solo admite estas extensiones dentro del ZIP
EXTENSIONES_EXCEL = (".xlsx", ".xls")


class CuvInvalido(ValueError):
    pass


def nombre_radicacion(nit: str, factura: str) -> str:
    """'SI34153' pasa a '900472731_SI_34153'."""
    partes = re.fullmatch(r"(.*?)[\s_-]*(\d+)", factura)
    prefijo, numero = partes.groups() if partes else ("", factura)
    return f"{nit}_{prefijo}_{numero}"


def es_pdf_factura(stem: str, factura: str, nit: str) -> bool:
    """La factura llega como 'SI34153', 'FEV_900472731_SI34153' o 'FAC_SI34153'."""
    patron = rf"(?:(?:FEV|FAC)_(?:{re.escape(nit)}_)?)?{re.escape(factura)}"
    return re.fullmatch(patron, stem.strip(), re.IGNORECASE) is not None


def limpiar_nombre(stem: str) -> str:
    """El portal no admite tildes ni caracteres especiales en los soportes."""
    sin_tildes = unicodedata.normalize("NFKD", stem).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9_-]+", "_", sin_tildes).strip("_") or "SOPORTE"


def nombre_cuv(factura: str, proceso: object = "...") -> str:
    """Sin proceso (previsualización, que no abre los archivos) deja 'ID...'."""
    return f"ResultadosMSPS_{factura}_ID{proceso}_A_CUV.txt"


def validar_cuv(archivo: Path, factura: str) -> str:
    """Nombre final del CUV, después de comprobar que está aprobado y es de esta factura."""
    contenido = archivo.read_bytes()
    codificacion = "utf-16" if contenido[:2] in (b"\xff\xfe", b"\xfe\xff") else "utf-8-sig"
    try:
        datos = json.loads(contenido.decode(codificacion))
    except ValueError as error:
        raise CuvInvalido("el archivo no se pudo leer") from error

    if not isinstance(datos, dict):
        raise CuvInvalido("el archivo no se pudo leer")
    if datos.get("ResultState") is not True or not datos.get("CodigoUnicoValidacion"):
        raise CuvInvalido("no está aprobado por el Ministerio")

    numero = str(datos.get("NumFactura") or "").strip()
    if numero.upper() != factura.upper():
        raise CuvInvalido(f"es de la factura {numero or 'sin número'}")

    proceso = str(datos.get("ProcesoId") or "")
    if not proceso.isdigit():
        raise CuvInvalido("no trae el número de proceso")
    return nombre_cuv(factura, proceso)
