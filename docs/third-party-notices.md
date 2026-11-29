# Componentes de terceros

[Índice de documentación](README.md)

La Previa no reclama derechos sobre los componentes de terceros ni sobre la música del usuario.

- **Electron, Chromium y Node.js**: el empaquetado de Electron incluye sus textos de licencia y avisos. Véase https://www.electronjs.org y https://github.com/electron/electron/blob/main/LICENSE.
- **FFmpeg y ffprobe**: se distribuyen como ejecutables separados, compilados del código oficial FFmpeg 8.1.3 sin componentes GPL ni nonfree ni librerías externas de códecs. FFmpeg está bajo GNU LGPL 2.1 o posterior. Sus licencias y configuración de compilación se incluyen en `resources/media`.
- **Herramientas Windows**: los ejecutables multimedia Windows también incluyen avisos de sus runtimes MinGW/GCC, copiados desde los paquetes de la cadena de compilación a `resources/media/toolchain-licenses`.
- El código fuente exacto de FFmpeg, sin modificaciones, y la configuración de compilación se publican como archivos descargables en la misma [GitHub Release](https://github.com/CrisKrus/la-previa-music/releases) que los binarios. El archivo original corresponde a https://ffmpeg.org/releases/ffmpeg-8.1.3.tar.xz; los scripts reproducibles están en `scripts/` del repositorio.
- FFmpeg puede sustituirse recompilando los mismos ejecutables desde el código fuente publicado. No se impone ninguna restricción adicional de ingeniería inversa sobre esos componentes.

No se ha elegido una licencia de distribución para el código propio de La Previa: que el repositorio sea público no cambia las licencias de terceros ni otorga derechos sobre canciones.
