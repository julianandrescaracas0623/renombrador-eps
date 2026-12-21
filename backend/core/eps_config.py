"""Registro de EPS soportadas. Agregar una EPS nueva = agregar una entrada aquí.

modo_salida:
  - "unico"         -> un solo ZIP renombrado (lógica de RENOMBRADOR-1.0.ipynb, sin EPS asignada hoy)
  - "carpetas"      -> un ZIP con soportes/ (PDF), rips/ (JSON) y cuv/, sin XML (usado por SOS)
  - "soporte_rips"  -> separa PDF en Sop.zip y JSON/XML en Rips.zip,
                       cada factura en una carpeta con solo el número
                       (lógica de RENOMBRADOR-2.0.ipynb, hoy usada por FOMAG)
  - "zip_por_factura" -> un ZIP plano FAC_<factura>.zip por factura (Seguros Bolívar)
  - "coomeva"       -> un ZIP <NIT>_<factura>.zip de PDF por factura y los RIPS JSON aparte
  - "sura"          -> una carpeta por paso del portal: facturas, soportes y RIPS con CUV

categoria agrupa las entidades en la interfaz: "eps" o "prepagada" (medicina prepagada).
estructura es una vista previa del resultado que la interfaz muestra tal cual.
"""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class EpsConfig:
    id: str
    nombre: str
    modo_salida: str
    categoria: str
    descripcion: str
    estructura: tuple[str, ...]
    mapeo_default: dict[str, str] = field(default_factory=dict)
    nit: str = ""


NIT_IPS = "900472731"


EPS_DISPONIBLES: dict[str, EpsConfig] = {
    "sos": EpsConfig(
        id="sos",
        nombre="SOS",
        modo_salida="carpetas",
        categoria="eps",
        descripcion="Un ZIP con los soportes PDF, los RIPS y los CUV en carpetas separadas. Sin XML.",
        estructura=(
            "soportes/",
            "  FEV_900472731_SI30230.pdf",
            "  HEV_900472731_SI30230.pdf",
            "rips/",
            "  SI30230.json",
            "cuv/",
            "  CUV_SI30230.json",
        ),
        mapeo_default={"SI": f"FEV_{NIT_IPS}_SI"},
    ),
    "fomag": EpsConfig(
        id="fomag",
        nombre="FOMAG",
        modo_salida="soporte_rips",
        categoria="eps",
        descripcion="Dos paquetes para Horus: Sop.zip con los PDF y Rips.zip con JSON y XML, una carpeta por factura.",
        estructura=(
            "Sop.zip",
            "  SI30230/",
            "    FEV_900472731_SI30230.pdf",
            "Rips.zip",
            "  SI30230/",
            "    CUV_SI30230.json",
            "    SI30230.json",
            "    SI30230.xml",
        ),
        mapeo_default={"SI": f"FEV_{NIT_IPS}_SI"},
    ),
    "bolivar": EpsConfig(
        id="bolivar",
        nombre="Seguros Bolívar",
        modo_salida="zip_por_factura",
        categoria="prepagada",
        descripcion="Un ZIP por factura (FAC_<factura>.zip) con todos sus archivos, reunidos en una sola carpeta para subirlos.",
        estructura=(
            "FACTURAS_BOLIVAR/",
            "  FAC_SI34030.zip",
            "    FAC_SI34030.pdf",
            "    HEV_900472731_SI34030.pdf",
            "    CRC_900472731_SI34030.pdf",
            "    RIPS_SI34030.json",
            "    SI34030.xml",
            "    SI34030_CUV.txt",
        ),
        mapeo_default={"SI": "FAC_SI", f"FEV_{NIT_IPS}_SI": "FAC_SI"},
    ),
    "coomeva": EpsConfig(
        id="coomeva",
        nombre="Coomeva",
        modo_salida="coomeva",
        categoria="prepagada",
        descripcion="Soportes clasificados en un ZIP <NIT>_<factura>.zip por factura y los RIPS JSON con su CUV aparte, para cargarlos primero.",
        estructura=(
            "RIPS_COOMEVA/",
            "  SI34030.json",
            "  CUV_SI34030.json",
            "SOPORTES_COOMEVA/",
            "  900472731_SI34030.zip",
            "    FEV_900472731_SI34030.pdf",
            "    HEV_900472731_SI34030.pdf",
            "    CRC_900472731_SI34030.pdf",
        ),
        mapeo_default={"SI": f"FEV_{NIT_IPS}_SI"},
        nit=NIT_IPS,
    ),
    "sura": EpsConfig(
        id="sura",
        nombre="Seguros Sura",
        modo_salida="sura",
        categoria="prepagada",
        descripcion="Una carpeta por cada paso del portal de Sura (facturas, soportes, RIPS y CUV). Las facturas incompletas quedan aparte.",
        estructura=(
            "RADICACION_SURA/",
            "  PASO_2_FACTURAS/",
            "    900472731_SI_34153.pdf",
            "  PASO_3_SOPORTES/",
            "    900472731_SI_34153.zip",
            "      900472731_SI_34153/",
            "        HEV_900472731_SI34153.pdf",
            "        CRC_900472731_SI34153.pdf",
            "  PASO_4_RIPS_Y_CUV/",
            "    900472731_SI_34153/",
            "      SI34153.json",
            "      ResultadosMSPS_SI34153_ID123456789_A_CUV.txt",
            "  PENDIENTES/",
            "    (facturas incompletas, con sus nombres originales)",
        ),
        mapeo_default={"SI": f"{NIT_IPS}_SI_", f"FEV_{NIT_IPS}_SI": f"{NIT_IPS}_SI_"},
        nit=NIT_IPS,
    ),
}


def obtener_eps(eps_id: str) -> EpsConfig | None:
    return EPS_DISPONIBLES.get(eps_id)


def listar_eps() -> list[EpsConfig]:
    return list(EPS_DISPONIBLES.values())
