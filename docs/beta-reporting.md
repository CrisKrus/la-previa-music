# Reportar problemas durante la beta

[Índice de documentación](README.md)

## Desde la aplicación

1. Reproduce el problema sin cambiar ni borrar tu música. Anota los pasos y el mensaje; no es necesario repetir una copia grande.
2. Antes de cerrar o cambiar de biblioteca, pulsa **Reportar un problema** en la cabecera (también disponible desde la vista previa de exportación).
3. Revisa el informe que aparece. Pulsa **Descargar informe revisado** para guardar `la-previa-diagnostico.json` o selecciona y copia su texto.
4. Envíalo al equipo por el canal habitual, explicando qué esperabas y qué sucedió. Si tienes cuenta de GitHub, puedes usar **abre una incidencia en GitHub**, que abre una plantilla guiada. No se crea ni se envía ningún issue automáticamente.

Indica si utilizas instalador/portable/AppImage/deb o una compilación local, la versión y sistema, si ocurre siempre y si la biblioteca/destino son disco local, USB, red o carpeta sincronizada. No incluyas rutas personales. El enlace de GitHub abre el navegador del sistema en escritorio; no concede navegación externa general a la aplicación.

Si tu versión todavía no tiene el botón o la app no abre, envía versión (en **Ayuda → Acerca de La Previa**), sistema, formato de descarga, pasos y mensaje al equipo o usa la [plantilla pública](https://github.com/CrisKrus/la-previa-music/issues/new?template=bug_report.yml). No desactives protecciones del sistema para reproducir un problema.

## Qué contiene el informe

- Versión real del paquete (también se muestra en la interfaz), plataforma, arquitectura, versión numérica del sistema y runtimes Node/Electron/Chromium, cuando están disponibles.
- Identificador aleatorio del informe y fechas de generación, inicio de sesión y eventos. No hay identificador permanente de usuario/instalación.
- Hasta **100 eventos recientes por biblioteca abierta**: inicio/resultado agregado del análisis, categorías de errores de API, bloqueos de exportación por motivo/código y resultado de la copia con contadores.
- Códigos como `ENOENT` (ruta no encontrada), `EACCES`/`EPERM` (acceso denegado), `EBUSY` (ocupado), `ENOSPC` (sin espacio) o `UNKNOWN` si no existe un código permitido. Los errores lógicos de exportación tienen códigos propios, por ejemplo `EXPORT_SELECTION_CHANGED`. Un código es evidencia técnica, no prueba de una causa externa concreta.

Solo se conservan campos permitidos, nunca mensajes/stacks sin filtrar. **No contiene audio, SQLite, rutas, nombres de canciones/artistas/listas/fiestas, hashes de audio, IDs del catálogo, tokens ni contenido de peticiones.** No es el manifiesto JSON de exportación: ese otro archivo sí incluye nombres de canciones/listas y no debe enviarse como diagnóstico.

## Privacidad y límites

No hay telemetría ni subidas automáticas. Los eventos viven en memoria y se pierden al cerrar/reiniciar o cambiar de biblioteca; no se escriben logs al disco. Abrir la pantalla de reporte consulta únicamente el servidor local autenticado; compartir el archivo o abrir GitHub es una acción explícita. Los campos del entorno, horarios y contadores también son información: revisa el JSON antes de compartirlo y recuerda que GitHub es público.

Este MVP no captura fallos anteriores al arranque ni todos los errores del navegador. Los errores API sin código conocido figuran como `UNKNOWN`; describe siempre los pasos y el mensaje revisado. No registra cada acción exitosa ni inspecciona el sistema de archivos del usuario para el informe. No permite diagnosticar retrospectivamente una sesión cerrada.

Seguimiento: [bloqueo Windows #20](https://github.com/CrisKrus/la-previa-music/issues/20), [reportes beta #21](https://github.com/CrisKrus/la-previa-music/issues/21). Disponible desde [v0.3.0](https://github.com/CrisKrus/la-previa-music/releases/tag/v0.3.0). Los usuarios de versiones anteriores deben descargar la actualización para disponer del botón y las correcciones.
