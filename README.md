# Radi

**Cuentas médicas listas para radicar.** Antes se llamaba Renombrador EPS.

Herramienta web que permite a las IPS renombrar y organizar los archivos de soporte que se necesitan para **radicar cuentas médicas ante las EPS**.

Actualmente la IPS la usa en su día a día para optimizar la radicación en el área de facturación.

## El problema

Cada EPS pide los soportes de las facturas (PDF, RIPS en JSON y XML, CUV) con nombres y una organización específicos. Preparar eso a mano implica:

- Renombrar decenas o cientos de archivos uno por uno.
- Separar los soportes de los RIPS en paquetes distintos.
- Agrupar todo por factura.
- Descubrir tarde que a alguna factura le falta un archivo y que la radicación será rechazada.

Es un trabajo repetitivo, lento y propenso a errores de digitación.

## Qué hace

1. Se elige la EPS.
2. Se suben los archivos (uno o varios ZIP).
3. La herramienta los renombra y organiza según las reglas de esa EPS.
4. Se descarga el resultado listo para radicar.

Además avisa cuando detecta facturas incompletas (por ejemplo, sin su archivo CUV), para corregirlas antes de enviar.

## Cómo funciona

La herramienta renombra cada archivo cambiando el prefijo de su nombre según las reglas de la EPS. Por ejemplo, con la regla `SI → FEV_900472731_SI`, el archivo `SI30230.pdf` queda como `FEV_900472731_SI30230.pdf`. Cada EPS trae sus reglas predefinidas, y se pueden ajustar en pantalla antes de procesar.

Al procesar un lote, la herramienta:

1. **Identifica la factura** de cada archivo por su número (por ejemplo `SI30230`), aunque sus archivos vengan en ZIP distintos.
2. **Clasifica los archivos por tipo**: soportes en PDF, RIPS y CUV.
3. **Revisa que cada factura esté completa** y avisa si le falta algún archivo obligatorio, como el CUV.
4. **Arma el ZIP final** con los nombres y la estructura de carpetas que exige la EPS.

Los resultados quedan en un historial y se pueden volver a descargar durante 24 horas.

Por dentro, la herramienta está hecha con Python (Flask) en el servidor y React con Tailwind CSS en la página web, y se publica con Docker.

## EPS disponibles

| EPS | Resultado |
| --- | --- |
| **SOS** | Un ZIP con tres carpetas: `soportes/` (PDF renombrados), `rips/` (JSON) y `cuv/`. Los XML no se incluyen. |
| **FOMAG** | Un ZIP con dos paquetes: `Sop.zip` (soportes en PDF) y `Rips.zip` (JSON y XML), con una carpeta por factura. |

### Medicina prepagada

| Entidad | Resultado |
| --- | --- |
| **Seguros Bolívar** | Una carpeta `FACTURAS_BOLIVAR/` con un ZIP plano por factura, `FAC_SI34030.zip`, que contiene `FAC_SI34030.pdf` (la factura), los demás soportes PDF, `RIPS_SI34030.json`, `SI34030.xml` y `SI34030_CUV.txt`. Avisa si a una factura le falta la factura PDF, el RIPS, el XML o el CUV. |
| **Coomeva** | Según el manual del portal PRED WEB MUNDIAL: `RIPS_COOMEVA/` con los RIPS JSON y sus CUV (se cargan primero, para validar las facturas) y `SOPORTES_COOMEVA/` con un ZIP por factura, `900472731_SI34030.zip`, con los PDF tipificados (`FEV_900472731_SI34030.pdf`, `HEV_…`). El XML no se incluye. Avisa si falta el FEV, el RIPS o el CUV, si un PDF no sigue el formato `ABREVIATURA_NIT_FACTURA` con una de las abreviaturas del anexo técnico 2 de la Resolución 2284, si un PDF pasa de 100 MB o si un ZIP pasa de 1 GB. |
| **Seguros Sura** | Según el portal de Sura (RIPS > Póliza): `RADICACION_SURA/` con una carpeta por paso. `PASO_2_FACTURAS/` trae las facturas (`900472731_SI_34153.pdf`); `PASO_3_SOPORTES/`, un ZIP por factura con los soportes dentro de una carpeta del mismo nombre; y `PASO_4_RIPS_Y_CUV/`, una carpeta por factura con el RIPS y el CUV, este con el nombre del Ministerio (`ResultadosMSPS_SI34153_ID123456789_A_CUV.txt`). El XML no se incluye. Las facturas incompletas, repetidas o con un CUV no aprobado o de otra factura se apartan en `PENDIENTES/`, porque una sola le impide avanzar al lote entero. |

Apenas se eligen los ZIP, la página lee su índice (sin subirlos) y muestra un **resumen real del lote**: facturas detectadas, archivos por tipo, facturas incompletas y los avisos que saldrán al procesar.

Agregar una entidad nueva no requiere reescribir la herramienta: se define como una configuración en `backend/core/eps_config.py`.

## Calculadora de copagos

En la ruta `/copagos` hay una calculadora para la medicina prepagada: con el valor del servicio y el valor que paga el paciente calcula el porcentaje de copago (`copago ÷ servicio × 100`, con tres decimales), igual que el Excel que se usaba antes.

## Uso

La herramienta está publicada en **https://renombrador.juliancaracas.dev** y se usa desde el navegador, sin instalar nada.

## Despliegue

El sitio corre en un VPS de Hostinger administrado con **Coolify**. Coolify construye la aplicación a partir del `Dockerfile` de este repositorio y la publica con HTTPS automático (Let's Encrypt).

```
navegador ──HTTPS──> Traefik (proxy de Coolify) ──> contenedor renombrador-eps (gunicorn + Flask)
```

El mismo contenedor sirve la API y la página web. El historial de resultados se guarda en un volumen persistente, así que no se pierde al redesplegar.

**Para publicar una nueva versión:**

1. Si cambió la interfaz, genera el build (`cd frontend && npm install && npm run build`) e inclúyelo en el commit. La carpeta `frontend/dist` se versiona a propósito.
2. Sube los cambios a `Develop`, abre un PR y mergéalo en `inicio`.
3. En el panel de Coolify, pulsa **Redeploy**. Tarda alrededor de un minuto y la versión anterior sigue en línea hasta que la nueva está lista.

Los detalles del servidor, los logs y la solución de problemas están en [DESPLIEGUE.md](DESPLIEGUE.md).
