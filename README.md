# Renombrador EPS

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

Por dentro, la herramienta está hecha con Python (Flask) en el servidor y React en la página web, y se publica con Docker.

## EPS disponibles

| EPS | Resultado |
| --- | --- |
| **SOS** | Un ZIP con tres carpetas: `soportes/` (PDF renombrados), `rips/` (JSON) y `cuv/`. Los XML no se incluyen. |
| **FOMAG** | Un ZIP con dos paquetes: `Sop.zip` (soportes en PDF) y `Rips.zip` (JSON y XML), con una carpeta por factura. |

Agregar una EPS nueva no requiere reescribir la herramienta: se define como una configuración.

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
