# Distribución de escritorio

[Índice de documentación](https://github.com/CrisKrus/la-previa-music/blob/main/docs/README.md) · [Compilar y publicar](https://github.com/CrisKrus/la-previa-music/blob/main/docs/distribution.md)

## Descargar y abrir

Edición inicial de escritorio de La Previa, para **Windows x64** y **Linux x64**. No incluye canciones ni catálogos personales. No necesita instalar Node.js, npm ni FFmpeg.

- **Windows:** `*-Setup.exe` instala la aplicación por usuario. `*-Portable.exe` se abre sin instalación.
- **Linux:** instala el `.deb` en un escritorio compatible, o da permiso de ejecución al `.AppImage` y ábrelo. AppImage necesita un entorno gráfico y soporte de sandbox/user namespaces de Chromium; si tu distribución lo restringe, utiliza el paquete `.deb`. No desactives las protecciones del sistema para abrirlo.
- Abre **Elegir carpeta de música** y luego **Actualizar biblioteca**. Los datos se guardan localmente en el perfil del usuario, separados por carpeta de música.
- Los binarios no tienen firma comercial de código; Windows puede mostrar avisos de reputación. Comprueba la procedencia de la descarga y su SHA-256. No se promete compatibilidad con todas las versiones de Windows ni distribuciones Linux ni con ARM/32 bits.

Los paquetes se construyen y prueban en GitHub Actions en Windows Server 2022 y Ubuntu 22.04, incluyendo arranque del portátil Windows y del AppImage Linux e importación de un MP3 sintético. Esto no equivale a una certificación en todos los equipos.

## Terceros

Esta aplicación utiliza ejecutables **FFmpeg/ffprobe bajo LGPL 2.1 o posterior**. Se incluyen las licencias y se adjuntan a esta misma release el código fuente exacto de FFmpeg 8.1.3 sin modificar, su firma original y la configuración de compilación de cada plataforma. Electron, Chromium y Node.js conservan sus propias licencias. El código propio del repositorio no tiene asignada todavía una licencia de redistribución.

`SHA256SUMS.txt` permite comprobar todas las descargas. La aplicación no sube música ni metadatos a servicios externos.

Consulta los [avisos completos de terceros](https://github.com/CrisKrus/la-previa-music/blob/main/docs/third-party-notices.md) y las [copias de seguridad](https://github.com/CrisKrus/la-previa-music/blob/main/docs/data.md) antes de trasladar o actualizar tu biblioteca.
