# Escuchar canciones dentro de La Previa

[Índice de documentación](README.md)

## Disponibilidad

El reproductor está incluido en [v0.4.0 para Windows y Linux](https://github.com/CrisKrus/la-previa-music/releases/tag/v0.4.0). CI ejecuta pruebas automatizadas y un smoke del reproductor empaquetado con audio sintético; todavía conviene verificar volumen/salida física en cada equipo.

## Empezar a escuchar

- En **Biblioteca** o **Por revisar**, pulsa **Escuchar** junto a una canción. Solo se reproduce ese tema; buscar, filtrar o seleccionar casillas no inicia audio.
- Dentro de una lista, pulsa **Escuchar lista** para empezar por el primer tema disponible, o **Escuchar** junto al que quieras. **Anterior**, **Siguiente** y el final de canción siguen el orden de esa lista, omitiendo los temas marcados como ausentes/con error. No hay repetición automática al terminar la lista.
- El reproductor inferior muestra canción, artista, estado, progreso y duración. Usa **Pausar/Reproducir**, **Detener**, el control de posición y **Volumen**. Los botones y controles funcionan con teclado.
- Puedes navegar por las vistas mientras suena. Cerrar el reproductor, cambiar de biblioteca o cerrar/recargar la aplicación detiene el audio; al abrir no se reproduce automáticamente.

## Si editas una lista durante la escucha

El tema actual no salta al reordenar. Antes de avanzar se vuelve a leer la lista, y se usa su orden vigente. Si quitas la canción que suena, se detiene al actualizar esa lista o al intentar avanzar; debes elegir otra. La selección de casillas no es una cola de reproducción y no se mantiene una copia obsoleta de la lista para avanzar.

## Archivos y errores

El MVP reproduce **MP3 locales ya importados**. No mezcla temas, aplica efectos, edita audio ni conecta servicios externos. La decodificación depende del navegador/Electron y de que el MP3 sea válido. No basta con renombrar cualquier archivo a `.mp3`.

Si un archivo está ausente, inaccesible, tiene otro tamaño o no puede decodificarse, el reproductor muestra un error. Conecta la unidad, descarga el archivo si estaba solo en la nube, comprueba permisos y **Actualiza la biblioteca** antes de reintentar. No se salta automáticamente un error de reproducción a una cadena de temas sin tu intervención. Si el navegador bloquea el audio, pulsa **Reproducir** para autorizarlo.

## Privacidad y seguridad

- Se lee el original, sin copiarlo entero a memoria, recodificarlo, escribir ID3 ni modificarlo. Escuchar no verifica etiquetas, no añade decisiones al historial y no alimenta el aprendizaje.
- El backend local emite una dirección temporal de audio para una sola canción autorizada del catálogo. No admite rutas arbitrarias ni comparte tu biblioteca en la red; el token general de la API no aparece en esa dirección.
- Las peticiones parciales permiten buscar en el tema sin descargarlo entero. La dirección deja de valer al detener/cerrar, cambiar de pista/fuente o reiniciar; también caduca a las ocho horas. Si caduca, vuelve a pulsar **Escuchar**.
- No se permite reproducir mediante enlaces simbólicos en la ruta de la canción. Mantén los archivos reales dentro de la carpeta de música elegida.
- Los permisos/sandbox de Electron no cambian. Audio y metadatos permanecen locales, sin telemetría ni subidas.

La validación automatizada no certifica el dispositivo físico de sonido. En equipos Windows/Linux conviene confirmar volumen, salida de audio, búsqueda y navegación de listas con la versión descargada. Seguimiento: [#19](https://github.com/CrisKrus/la-previa-music/issues/19).
