"""Pruebas del modo Sura con datos inventados: cd backend && python -m unittest discover tests"""

import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path, PurePosixPath

sys.path.insert(0, str(Path(__file__).parent.parent))

from core import modo_por_factura, sura  # noqa: E402
from core.eps_config import obtener_eps  # noqa: E402
from core.previsualizar import previsualizar  # noqa: E402

NIT = "900472731"
BASE = "RADICACION_SURA"


def cuv(factura: str, **cambios) -> bytes:
    datos = {"ResultState": True, "ProcesoId": 123, "NumFactura": factura, "CodigoUnicoValidacion": "abc"}
    return json.dumps({**datos, **cambios}).encode()


def archivos(factura: str, **cambios) -> dict[str, bytes]:
    base = {
        f"{factura}.pdf": b"factura",
        f"HEV_{NIT}_{factura}.pdf": b"historia",
        f"CRC_{NIT}_{factura}.pdf": b"recibo",
        f"{factura}.json": b"{}",
        f"{factura}.xml": b"<xml/>",
        f"CUV_{factura}.json": cuv(factura),
    }
    return {n: c for n, c in {**base, **cambios}.items() if c is not None}


def zip_de(contenido: dict[str, bytes]) -> io.BytesIO:
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w") as zf:
        for nombre, datos in contenido.items():
            zf.writestr(nombre, datos)
    salida.seek(0)
    return salida


def procesar(*lotes: dict[str, bytes]) -> tuple[dict[str, bytes], dict]:
    eps = obtener_eps("sura")
    with tempfile.TemporaryDirectory() as tmp:
        destino = Path(tmp) / "salida.zip"
        entradas = [(f"{i}.zip", zip_de(lote)) for i, lote in enumerate(lotes)]
        resumen = modo_por_factura.procesar(entradas, eps.mapeo_default, destino, eps.modo_salida, eps.nit)
        with zipfile.ZipFile(destino) as zf:
            return {n: zf.read(n) for n in zf.namelist()}, resumen["resumenes"][0]


def previa(*lotes: dict[str, bytes]) -> dict:
    eps = obtener_eps("sura")
    datos = [
        {"nombre": f"{i}.zip", "entradas": [{"ruta": r, "tamano": len(c)} for r, c in lote.items()]}
        for i, lote in enumerate(lotes)
    ]
    return previsualizar(eps, eps.mapeo_default, datos)


class NombresSura(unittest.TestCase):
    def test_nombre_radicacion(self):
        self.assertEqual(sura.nombre_radicacion(NIT, "SI34153"), "900472731_SI_34153")
        self.assertEqual(sura.nombre_radicacion(NIT, "34153"), "900472731__34153")

    def test_limpiar_nombre(self):
        self.assertEqual(sura.limpiar_nombre("Autorización Nº 5"), "Autorizacion_No_5")
        self.assertEqual(sura.limpiar_nombre(f"HEV_{NIT}_SI1"), f"HEV_{NIT}_SI1")

    def test_pdf_factura(self):
        for stem in ("SI1", f"FEV_{NIT}_SI1", "FAC_SI1"):
            self.assertTrue(sura.es_pdf_factura(stem, "SI1", NIT), stem)
        for stem in (f"HEV_{NIT}_SI1", "SI12"):
            self.assertFalse(sura.es_pdf_factura(stem, "SI1", NIT), stem)


class SalidaSura(unittest.TestCase):
    def test_factura_completa(self):
        salida, resumen = procesar(archivos("SI1"))
        self.assertEqual(
            set(salida),
            {
                f"{BASE}/PASO_2_FACTURAS/900472731_SI_1.pdf",
                f"{BASE}/PASO_3_SOPORTES/900472731_SI_1.zip",
                f"{BASE}/PASO_4_RIPS_Y_CUV/900472731_SI_1/SI1.json",
                f"{BASE}/PASO_4_RIPS_Y_CUV/900472731_SI_1/ResultadosMSPS_SI1_ID123_A_CUV.txt",
            },
        )
        with zipfile.ZipFile(io.BytesIO(salida[f"{BASE}/PASO_3_SOPORTES/900472731_SI_1.zip"])) as zf:
            self.assertEqual(
                set(zf.namelist()),
                {f"900472731_SI_1/HEV_{NIT}_SI1.pdf", f"900472731_SI_1/CRC_{NIT}_SI1.pdf"},
            )
        self.assertEqual(resumen["zips_generados"], 1)

    def assert_apartada(self, lote, campo, mensaje=None):
        """La incompleta va a PENDIENTES con sus nombres originales y la completa sigue."""
        salida, resumen = procesar(archivos("SI1"), lote)
        pendientes = {n for n in salida if "/PENDIENTES/" in n}
        self.assertEqual(
            pendientes, {f"{BASE}/PENDIENTES/SI2/{n}" for n in lote if not n.endswith(".xml")}
        )
        self.assertFalse([n for n in salida if n not in pendientes and "SI_2" in n])
        self.assertIn(f"{BASE}/PASO_2_FACTURAS/900472731_SI_1.pdf", salida)
        self.assertEqual(resumen[campo], [mensaje or "SI2"])

    def test_incompletas(self):
        self.assert_apartada(archivos("SI2", **{"CUV_SI2.json": None}), "facturas_sin_cuv")
        self.assert_apartada(archivos("SI2", **{"SI2.json": None}), "facturas_sin_rips")
        self.assert_apartada(archivos("SI2", **{"SI2.pdf": None}), "facturas_sin_fev")
        self.assert_apartada(
            archivos("SI2", **{f"HEV_{NIT}_SI2.pdf": None, f"CRC_{NIT}_SI2.pdf": None}), "facturas_sin_soportes"
        )

    def test_cuv_invalido(self):
        casos = {
            cuv("SI9"): "SI2: es de la factura SI9",
            cuv("SI2", ResultState=False): "SI2: no está aprobado por el Ministerio",
            cuv("SI2", ProcesoId=None): "SI2: no trae el número de proceso",
            b"no es json": "SI2: el archivo no se pudo leer",
        }
        for contenido, mensaje in casos.items():
            with self.subTest(mensaje):
                self.assert_apartada(archivos("SI2", **{"CUV_SI2.json": contenido}), "cuv_invalidos", mensaje)

    def test_factura_en_dos_zip_se_aparta(self):
        salida, resumen = procesar(archivos("SI1"), archivos("SI1"))
        self.assertEqual(resumen["facturas_duplicadas"], ["SI1"])
        self.assertTrue(salida and all("/PENDIENTES/SI1/" in n for n in salida))

    def test_archivos_de_una_factura_repartidos_en_dos_zip(self):
        todo = archivos("SI1")
        salida, resumen = procesar(
            {n: c for n, c in todo.items() if n.endswith(".pdf")},
            {n: c for n, c in todo.items() if not n.endswith(".pdf")},
        )
        self.assertEqual(resumen["zips_generados"], 1)
        self.assertFalse([n for n in salida if "/PENDIENTES/" in n])

    def test_pendiente_completada_se_puede_reprocesar(self):
        salida, _ = procesar(archivos("SI2", **{"CUV_SI2.json": None}))
        carpeta = {str(PurePosixPath(n).relative_to(f"{BASE}/PENDIENTES")): c for n, c in salida.items()}
        salida, resumen = procesar({**carpeta, "SI2/CUV_SI2.json": cuv("SI2")})
        self.assertEqual(resumen["zips_generados"], 1)

    def test_excel_es_soporte(self):
        salida, _ = procesar(archivos("SI1", **{"DETALLE_SI1.xlsx": b"x"}))
        with zipfile.ZipFile(io.BytesIO(salida[f"{BASE}/PASO_3_SOPORTES/900472731_SI_1.zip"])) as zf:
            self.assertIn("900472731_SI_1/DETALLE_SI1.xlsx", zf.namelist())


class PreviaSura(unittest.TestCase):
    def test_coincide_con_el_proceso(self):
        lote = archivos("SI2", **{"CUV_SI2.json": None})
        datos = previa(archivos("SI1"), lote)
        _, resumen = procesar(archivos("SI1"), lote)
        self.assertEqual(datos["zips_a_generar"], resumen["zips_generados"])
        self.assertEqual(datos["avisos"], {"facturas_sin_cuv": ["SI2"]})
        self.assertIn({"antes": "SI1.pdf", "despues": "900472731_SI_1.pdf"}, datos["ejemplos"])


if __name__ == "__main__":
    unittest.main()
