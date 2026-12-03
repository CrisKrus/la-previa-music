# Distribución de escritorio

[Índice de documentación](https://github.com/CrisKrus/la-previa-music/blob/main/docs/README.md) · [Compilar y publicar](https://github.com/CrisKrus/la-previa-music/blob/main/docs/distribution.md)

## v0.4.0 · Reproductor integrado

- Nuevo botón **Escuchar** en biblioteca y revisión, y **Escuchar lista** dentro de cada lista. Reproducción MP3 local sin abrir otra aplicación.
- Panel persistente con play/pausa, parada, búsqueda de posición, progreso/duración y volumen. Navegar por la interfaz no reinicia el tema. No hay reproducción automática al abrir ni al filtrar.
- Anterior/siguiente y avance al terminar siguen el orden vigente de la lista; no se repite al final. Reordenar no interrumpe el tema y retirar la canción activa detiene esa escucha al actualizar o avanzar.
- Audio de solo lectura y con acceso temporal limitado a la canción autorizada, sin rutas arbitrarias ni token general en la URL. Se conservan las protecciones locales y el sandbox; escuchar no verifica etiquetas ni crea decisiones de aprendizaje.
- Errores de archivo/unidad/decodificación recuperables y guía de [reproducción y controles](https://github.com/CrisKrus/la-previa-music/blob/main/docs/playback.md).
- Prueba nativa ampliada: los paquetes deben decodificar MP3 y superar progreso, pausa, búsqueda, navegación, anterior/siguiente, avance automático y parada/cierre en el renderer real. Los tonos se silencian durante CI; no es una certificación de la salida física del equipo.
- Corregidos avisos nuevos de seguridad en herramientas de empaquetado (`minimatch` 11.0.10 y `tar` 8.0.2); sin omitir auditorías ni políticas de antigüedad de paquetes.

Conserva el catálogo y su formato; no requiere reimportarlo ni modifica los originales. Las descargas de versiones anteriores permanecen intactas. Seguimiento de escucha/QA en equipos reales: [#19](https://github.com/CrisKrus/la-previa-music/issues/19), [#2](https://github.com/CrisKrus/la-previa-music/issues/2) y [#5](https://github.com/CrisKrus/la-previa-music/issues/5).

## v0.3.0 · Exportación y soporte beta

- Corregidos falsos bloqueos al elegir una raíz de unidad como biblioteca (incluidas rutas UNC) y al cambiar solo la fecha de un archivo cuyo contenido sigue siendo idéntico. Se mantienen las protecciones de origen/destino y contra sobrescritura.
- La vista previa distingue archivos ausentes, problemas de lectura/permisos, errores de análisis y cambios de contenido, con pasos de recuperación. Explica las listas de reproducción M3U8 y el registro JSON de la copia.
- Nuevo botón **Reportar un problema**: informe técnico local con versión, entorno y hasta 100 eventos recientes. Permite revisar, copiar o descargar el JSON antes de compartirlo; no envía nada automáticamente ni incluye música, rutas o datos del catálogo. Genera el informe antes de cerrar o cambiar de biblioteca.
- Actualizada la dependencia de compilación `cross-spawn` a 7.1.2 para corregir el aviso de seguridad GHSA-ghv9-86vm-4v8m; no se omite la auditoría.
- La versión mostrada en la interfaz coincide con la del paquete. Las pruebas nativas incluyen exportación sintética y comprobación del informe, además de importación y análisis de audio.

La actualización conserva el formato del catálogo y no requiere reimportarlo. No modifica los originales. La causa del reporte Windows inicial sigue pendiente de confirmación en el equipo afectado; estas correcciones no sustituyen esa validación. Seguimiento: [#20](https://github.com/CrisKrus/la-previa-music/issues/20), [#21](https://github.com/CrisKrus/la-previa-music/issues/21). [Guía de reportes y privacidad](https://github.com/CrisKrus/la-previa-music/blob/main/docs/beta-reporting.md).

## Descargar y abrir

Edición de escritorio de La Previa, para **Windows x64** y **Linux x64**. No incluye canciones ni catálogos personales. No necesita instalar Node.js, npm ni FFmpeg.

- **Windows:** `*-Setup.exe` instala la aplicación por usuario. `*-Portable.exe` se abre sin instalación.
- **Linux:** instala el `.deb` en un escritorio compatible, o da permiso de ejecución al `.AppImage` y ábrelo. AppImage necesita un entorno gráfico y soporte de sandbox/user namespaces de Chromium; si tu distribución lo restringe, utiliza el paquete `.deb`. No desactives las protecciones del sistema para abrirlo.
- Abre **Elegir carpeta de música** y luego **Actualizar biblioteca**. Los datos se guardan localmente en el perfil del usuario, separados por carpeta de música.
- Los binarios no tienen firma comercial de código; Windows puede mostrar avisos de reputación. Comprueba la procedencia de la descarga y su SHA-256. No se promete compatibilidad con todas las versiones de Windows ni distribuciones Linux ni con ARM/32 bits.

Los paquetes se construyen y prueban en GitHub Actions en Windows Server 2022 y Ubuntu 22.04, incluyendo arranque del portátil Windows y del AppImage Linux e importación, análisis, exportación y comprobación del diagnóstico, además de reproducción real y controles con dos MP3 sintéticos. Esto no equivale a una certificación en todos los equipos.

## Terceros

Esta aplicación utiliza ejecutables **FFmpeg/ffprobe bajo LGPL 2.1 o posterior**. Se incluyen las licencias y se adjuntan a esta misma release el código fuente exacto de FFmpeg 8.1.3 sin modificar, su firma original y la configuración de compilación de cada plataforma. Electron, Chromium y Node.js conservan sus propias licencias. El código propio del repositorio no tiene asignada todavía una licencia de redistribución.

`SHA256SUMS.txt` permite comprobar todas las descargas. La aplicación no sube música ni metadatos a servicios externos.

Consulta los [avisos completos de terceros](https://github.com/CrisKrus/la-previa-music/blob/main/docs/third-party-notices.md) y las [copias de seguridad](https://github.com/CrisKrus/la-previa-music/blob/main/docs/data.md) antes de trasladar o actualizar tu biblioteca.
