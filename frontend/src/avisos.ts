import type { ResumenArchivo } from './api'

type CampoAviso =
  | 'facturas_sin_cuv'
  | 'facturas_sin_rips'
  | 'facturas_sin_fev'
  | 'facturas_sin_soportes'
  | 'facturas_sin_xml'
  | 'facturas_duplicadas'
  | 'cuv_invalidos'
  | 'zips_excedidos'
  | 'pdfs_excedidos'
  | 'pdfs_mal_nombrados'

export interface Aviso {
  campo: CampoAviso
  titulo: string
  ayuda: string
}

export const AVISOS: Aviso[] = [
  {
    campo: 'facturas_sin_cuv',
    titulo: 'Facturas sin CUV en el RIPS',
    ayuda:
      'Estas facturas no traían el archivo CUV dentro del ZIP subido. En Coomeva el CUV va en RIPS_COOMEVA/, junto al RIPS JSON. En Sura estas facturas quedan en PENDIENTES/, para que no frenen el lote. Revísalas antes de radicar.',
  },
  {
    campo: 'facturas_sin_rips',
    titulo: 'Facturas sin archivo RIPS',
    ayuda: 'Estas facturas tienen soportes pero no traían su JSON de RIPS.',
  },
  {
    campo: 'facturas_sin_fev',
    titulo: 'Facturas sin PDF de la factura (FEV/FAC)',
    ayuda: 'Estas facturas no traían el PDF de la factura (FEV_ o FAC_, según la aseguradora).',
  },
  {
    campo: 'facturas_sin_soportes',
    titulo: 'Facturas con RIPS pero sin soportes',
    ayuda: 'Estas facturas traían RIPS o CUV, pero ningún PDF de soporte.',
  },
  {
    campo: 'facturas_sin_xml',
    titulo: 'Facturas sin XML de la factura electrónica',
    ayuda: 'Estas facturas no traían su archivo XML. Agrégalo antes de radicar.',
  },
  {
    campo: 'cuv_invalidos',
    titulo: 'CUV que no sirve para radicar',
    ayuda:
      'El CUV no está aprobado, es de otra factura o no se pudo leer. Estas facturas quedaron en PENDIENTES/: descarga el CUV correcto y vuelve a procesarlas.',
  },
  {
    campo: 'facturas_duplicadas',
    titulo: 'Facturas con archivos repetidos',
    ayuda:
      'Venían en más de un ZIP y no se sabe cuál versión vale. Quedan en PENDIENTES/: deja un solo ZIP de cada una y vuelve a procesar.',
  },
  {
    campo: 'zips_excedidos',
    titulo: 'ZIP de factura de más de 1 GB',
    ayuda: 'El portal de Coomeva rechaza los ZIP de más de 1 GB. Reduce el tamaño de los soportes de estas facturas.',
  },
  {
    campo: 'pdfs_excedidos',
    titulo: 'PDF de más de 100 MB',
    ayuda: 'El portal de Coomeva rechaza los PDF de más de 100 MB. Comprímelos o divídelos antes de radicar.',
  },
  {
    campo: 'pdfs_mal_nombrados',
    titulo: 'PDF con nombre fuera del formato de Coomeva',
    ayuda:
      'El portal valida que cada PDF se llame ABREVIATURA_NIT_FACTURA (ej. FEV_900472731_SI34030.pdf). Corrígelos o ajusta el mapeo.',
  },
]

export function contarAvisos(resumen: ResumenArchivo[]): number {
  return AVISOS.reduce(
    (total, { campo }) => total + resumen.reduce((acc, r) => acc + (r[campo] ?? []).length, 0),
    0,
  )
}
