# Exportar listas y fiestas

[Índice de documentación](README.md)

Ejemplo al exportar una fiesta:

```text
2026-12-31 - Nochevieja/
  2026-12-31 - Calentamiento [identificador]/
    001 - Artista - Tema [identificador].mp3
    002 - Otro artista - Otro tema [identificador].mp3
    La Previa.m3u8
  2026-12-31 - Electrónica [identificador]/
    ...
  la-previa-identificador.json
```

- Copia archivos completos, sin recodificación ni escritura de etiquetas.
- Incluye una M3U8 por lista y un manifiesto con la fecha de exportación.
- Los identificadores evitan confundir títulos iguales. Los nombres se sanean para directorios y dispositivos comunes; el orden se conserva con prefijos numéricos.
- Un mismo tema en varias listas implica varias copias; el cálculo de espacio las incluye.
- **No sobrescribe, no borra y no mueve nada**. Los conflictos bloquean la exportación: elige una carpeta nueva.
- Rechaza exportar dentro de la fuente, enlaces simbólicos en las carpetas de salida, archivos ausentes o modificados desde el análisis y planes cuya selección ha cambiado.
- Si se desconecta el dispositivo o hay un error, la copia se detiene y se conservan las copias ya completadas. No hay reanudación automática ni borrado de parciales: revisa el destino y usa una carpeta nueva para repetir.
- Si una copia cancelada se interrumpe, la aplicación conserva un registro oculto de progreso en el destino. Al volver a generar la vista previa, ofrece reanudar solo si coinciden selección, fuente y estructura; vuelve a verificar la huella de cada archivo completado. Archivos parciales, ajenos o modificados se bloquean y nunca se sobrescriben: revísalos/elíminalos manualmente o elige otro destino. El registro local incluye la ruta del destino para impedir reanudar si cambió el dispositivo; no se envía en diagnósticos ni se comparte automáticamente.
- Durante la copia puedes pulsar **Cancelar copia**. La aplicación termina como máximo el archivo que ya estaba copiándose, no empieza el siguiente ni genera el manifiesto de éxito. Si la cancelación llega después de crear una M3U8, esa lista auxiliar también se conserva; no se borra ningún archivo. Al finalizar indica cuántas canciones quedaron y debes revisar el destino. Si ya está creando el manifiesto, la cancelación llega tarde y la copia termina normalmente.
- La M3U8 facilita importar el orden en herramientas compatibles; **no se escriben crates nativos de Serato**.

En escritorio puedes elegir el destino mediante el diálogo nativo. En el modo web, el selector muestra unidades Windows, puntos de montaje Linux o `/Volumes` en macOS. La fuente original nunca es un destino válido de exportación.

## Qué son los archivos auxiliares

La **lista de reproducción `.m3u8`** es un archivo de texto con los nombres de las canciones en su orden; puedes abrirlo con reproductores compatibles. El **registro de exportación `.json`** (manifiesto) guarda la fecha, las listas y qué archivos se copiaron. No son errores ni exigen configuración adicional. No son crates nativos de Serato. El manifiesto contiene nombres de canciones y listas: no lo publiques como si fuera un informe técnico anónimo.

## Si una canción bloquea la exportación

La vista previa indica el motivo de cada canción; el bloqueo no implica que la hayas cambiado tú:

- **No se encuentra:** comprueba que la unidad siga conectada y el archivo conserve su ubicación. Después usa **Actualizar biblioteca**. Un renombrado todavía no se reconcilia automáticamente con las listas (seguimiento #6).
- **Permisos/ocupado/lectura:** revisa acceso y otras aplicaciones; si usas archivos en la nube, asegúrate de descargarlos localmente. No desactives protecciones del sistema. Con el acceso recuperado, vuelve a generar la vista previa.
- **Tamaño o contenido distintos:** actualiza la biblioteca y revisa la canción. La app no modifica los originales.
- **Fecha distinta:** se compara la huella SHA-256 si el tamaño coincide. Los mismos bytes pueden exportarse sin reanalizar; contenido distinto o sin huella bloquea hasta actualizar la biblioteca. Esta lectura adicional puede tardar en unidades lentas. No se ignoran diferencias con una tolerancia arbitraria ni se actualiza el catálogo durante la exportación.
- **Análisis fallido o antigua marca de ausencia:** actualiza la biblioteca y revisa las incidencias. No se omite silenciosamente ninguna canción.

Reporte Windows en investigación: [#20](https://github.com/CrisKrus/la-previa-music/issues/20). Se han reproducido dos falsos bloqueos: fecha distinta con contenido idéntico y selección de la raíz de una unidad como biblioteca (por ejemplo `E:\`). La comprobación de rutas anterior duplicaba el separador final y rechazaba sus canciones. Ambos están corregidos en código; todavía no está confirmado cuál afecta al equipo que lo reportó. Si toda la unidad es la fuente, el destino debe estar en otra unidad: sigue prohibido exportar dentro de la biblioteca. La fecha y su precisión dependen del sistema de archivos: [documentación de Node.js](https://nodejs.org/docs/latest-v24.x/api/fs.html#stat-time-values). La copia conserva la comprobación de tamaño/fecha entre vista previa y lectura; no es una instantánea atómica frente a escrituras externas simultáneas.

Si el bloqueo persiste, genera un [informe técnico revisable](beta-reporting.md) antes de cerrar y envíalo al equipo. No envíes el manifiesto JSON de la exportación ni el catálogo.
