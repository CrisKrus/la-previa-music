# La Previa

Una aplicación local para organizar tu biblioteca musical, preparar fiestas con fecha y copiar selecciones a carpetas o dispositivos. No es un reproductor ni modifica los MP3.

## Descargar para Windows o Linux

Descarga la última versión desde [GitHub Releases](https://github.com/CrisKrus/la-previa-music/releases/latest):

- **Windows x64:** instalador `Setup.exe` o ejecutable `Portable.exe` sin instalación.
- **Linux x64:** `AppImage` (con permiso de ejecución) o paquete `.deb` para distribuciones compatibles.

Incluyen Node.js y FFmpeg: no necesitas instalar herramientas de desarrollo. Abre la app, pulsa **Elegir carpeta de música** y después **Actualizar biblioteca**. Las descargas no incluyen canciones ni catálogos personales. Consulta los [requisitos y avisos de la distribución](docs/release-notes.md).

## Ejecutar desde el código fuente

Requisitos: **Node.js 24.x**, **ffprobe** y **ffmpeg** en el `PATH`. Están disponibles en el entorno donde se ha desarrollado esta primera versión. Node 24 puede mostrar un aviso de que su módulo SQLite es experimental; es esperado.

```sh
npm start
```

Abre **http://127.0.0.1:4317**. Para parar, `Ctrl+C` en la terminal. No hay dependencias npm de ejecución ni es necesario ejecutar un proceso de build.

La biblioteca de este ordenador ya está importada. En una instalación nueva, añade música a `src/` y pulsa **Actualizar biblioteca**. También puedes importar desde terminal:

```sh
npm run scan
```

Para reconstruir la clasificación inicial de canciones ya importadas (mide el audio solo cuando no hay caché válida):

```sh
npm run classify
```

Este comando crea una copia de seguridad del catálogo en `data/backups/`, conserva las clasificaciones verificadas y guarda un informe en `data/classification-report.json` además de las propuestas por canción en SQLite. Las nuevas incorporaciones reciben la misma clasificación durante el escaneo normal.

No ejecutes el importador/clasificador de terminal y el análisis de la interfaz a la vez. La app impide dos análisis dentro de su propio proceso.

## Qué puedes hacer

1. **Biblioteca:** buscar sin distinguir acentos; filtrar por género, década, energía, función, etiqueta especial y verificación, incidencias y duplicados exactos. Seleccionar hasta 100 canciones para añadirlas a una lista o aceptar sus propuestas.
2. **Por revisar:** consultar la propuesta, su evidencia y confianza. Aceptar o corregir géneros, energía, funciones, etiquetas y notas. Los campos sin evidencia permanecen vacíos.
3. **Fiestas:** crear y editar celebraciones con **fecha obligatoria**, público y notas.
4. **Mis listas:** crear y editar listas independientes o compartidas entre varias fiestas, sin duplicarlas. Cada lista tiene **su propia fecha obligatoria**, intención y notas. Se puede filtrar por mes y ordenar por fecha. Una canción puede aparecer en varias listas sin duplicarse en la fuente.
5. **Orden:** añadir, quitar y subir/bajar temas. Los cambios se guardan y pueden deshacerse.
6. **Exportación:** elegir un directorio existente o un dispositivo montado (en macOS, `/Volumes`). Puedes crear una carpeta desde el selector. Revisar estructura, copias, espacio y conflictos antes de confirmar la copia.
7. **Aprendizaje:** consultar las últimas 100 decisiones y deshacer cambios. El historial completo permanece en SQLite; deshaz primero los cambios posteriores del mismo tema o lista.

### Reutilizar una lista en varias fiestas

- **Desde una fiesta:** arriba se muestran sus listas actuales. Debajo está **Explorar listas creadas**, con tarjetas similares, scroll propio y búsqueda por nombre, intención o fecha. Marca una o varias y pulsa **Añadir listas a la fiesta**. Las ya añadidas aparecen marcadas y deshabilitadas para no duplicarlas.
- La selección se mantiene mientras buscas y navegas dentro de la app, separada por fiesta. Se conserva la posición del explorador al añadir listas. Si falla el guardado, no se descarta la selección y puedes reintentar. Las casillas aún no confirmadas son temporales; solo «Añadir…» guarda la asociación.
- Se mantienen los controles anteriores: **Nueva lista**, editar, exportar y el selector modal **Añadir lista existente** siguen disponibles.
- **Desde una lista:** pulsa **Usar en fiestas** y selecciona las celebraciones donde quieras utilizarla. También puedes elegir varias fiestas al crear o editar una lista.
- Es **la misma lista**: sus canciones, orden, nombre, fecha e intención son comunes. Si la mejoras, el cambio se verá en todas las fiestas que la usan. No se generan copias de la lista ni nuevas decisiones de aprendizaje solo por compartirla.
- **Quitar de esta fiesta** elimina únicamente el enlace. La lista sigue en **Mis listas**, con sus canciones y su orden, y sigue disponible en las demás fiestas.
- Las fechas de lista y fiesta siguen siendo independientes; al exportar una fiesta, su carpeta raíz lleva la fecha de esa fiesta y se incluyen las listas enlazadas en su estado actual.
- Al actualizar desde el esquema antiguo se migran las asociaciones existentes al esquema v3. Antes se crea automáticamente una copia consistente en `data/backups/`. No se modifican las canciones, su clasificación ni el orden de tus listas.
- Si tenías el servidor iniciado antes de esta actualización, **detén ese proceso, vuelve a ejecutar `npm start` y recarga la página** para que API e interfaz utilicen el mismo modelo.

### Clasificación: lo que hace y lo que no hace

- Propone **géneros, energía de 1 a 5, funciones y etiquetas especiales**. Se guarda evidencia por campo, confianza, versión del motor y mediciones de señal por separado de la clasificación verificada.
- Los géneros se orientan por metadatos, perfiles por artista y versiones explícitas (por ejemplo, `Salsa Mix` prevalece sobre el estilo habitual del artista). Las reglas editoriales están en `app/classification-rules.mjs`; **no son reconocimiento semántico del audio ni una garantía**.
- La energía es una **estimación de baja confianza**, no una predicción de la respuesta colectiva. Combina perfiles editoriales específicos y/o perfiles de estilo con señales de hasta tres muestras de 12 segundos: RMS, dinámica, variación de amplitud y contenido relativo de frecuencias. La compresión y el volumen de masterización pueden confundirla. **Nunca se calcula únicamente a partir de BPM**.
- Las funciones orientativas (calentar, activar, mantener, levantar, respiro y cerrar) parten de esa propuesta. Deben validarse escuchando la canción y según la fiesta.
- `Imprescindible`, `Comodín`, `Para cantar` y `Pico de energía` solo se sugieren cuando existe un perfil de canción concreto, con un público de referencia y confianza baja. **No todas las canciones deben llevar etiquetas especiales**. Una candidatura no afirma reconocimiento ni éxito en tu evento.
- Un remix, instrumental, karaoke o versión acústica no hereda automáticamente las etiquetas del original. Los perfiles que contemplan expresamente una versión son excepciones identificadas en las reglas.
- Los **BPM y la tonalidad solo se leen si ya están etiquetados**: no se detectan. No se inventan reconocimiento del público, letras, intros, estribillos o puntos de salida.
- Si falta evidencia para un género, queda sin asignar, aunque pueda haber energía/función orientativas. Silencio, muestras demasiado cortas o errores de ffmpeg se registran; no bloquean los metadatos ni generan datos acústicos falsos.
- “Pop”, “Latino” y otros datos del archivo pueden ser genéricos o incorrectos. La fecha de publicación puede corresponder a una reedición.
- Todo el proceso es **local**: no se envía música ni metadatos a servicios externos, no se recodifica el archivo original y no se escriben etiquetas ID3.
- Aceptar una propuesta verifica sus campos actuales; los campos vacíos siguen sin asignar. Puedes corregir cualquier etiqueta en el editor.

**Resultado del lote inicial ampliado:** 3.197 canciones con energía y función propuestas; 3.162 con género y 35 pendientes de género. Hay 59 canciones con etiquetas especiales (pueden coincidir varias): 15 candidatas a imprescindible, 45 a comodín, 50 para cantar y 18 a pico. Ninguna se ha marcado como verificada por ti automáticamente.

### Aprendizaje inicial, explícito y reversible

- Dos canciones distintas verificadas con el mismo artista y género permiten orientar propuestas de otras canciones de ese artista. Las copias idénticas no cuentan como ejemplos diferentes.
- Pulsa **Actualizar propuestas** para aplicar esas preferencias a canciones pendientes. Al importar canciones nuevas se consultan las preferencias existentes. Nunca se sobrescribe una clasificación verificada.
- En una lista se sugieren canciones compatibles con la intención (por ejemplo, `Electrónica`, `Calentamiento` o `Para cantar`), artistas que ya has incluido y sucesores del último tema en otras listas con la misma intención.
- Las sugerencias indican el motivo y distinguen géneros propuestos de verificados. Añadir o reordenar un tema **no confirma ni cambia su género**. Quitar/deshacer una disposición elimina esa señal de las sugerencias contextuales actuales.
- Es un motor inicial de reglas y preferencias, **no un modelo entrenado ni una recomendación automática adaptada a la reacción de la pista**.

### Exportación segura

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
- La M3U8 facilita importar el orden en herramientas compatibles; **no se escriben crates nativos de Serato**.

## Datos y copias de seguridad

- `src/`: música original. Se trata como **solo lectura**. No contiene código de la aplicación.
- `data/library.sqlite`: inventario, medidas acústicas, propuestas, verificaciones, fiestas, listas y decisiones. El esquema v2 añadió la caché de audio; el v3 incorpora la relación muchos-a-muchos `event_playlists`, sin borrar datos existentes.
- La base de datos usa WAL; puede tener archivos `-wal` y `-shm` mientras la app está abierta.
- **Para hacer una copia de seguridad, detén la aplicación y copia `data/` junto con tu música.** No borres la base de datos: perderías la organización, no los MP3.
- Se ignoran archivos ocultos y enlaces simbólicos al importar. Las ausencias se marcan; no se eliminan tus listas ni verificaciones.
- La identidad inicial del archivo se basa en su ruta relativa. Si lo renombras o mueves a otra subcarpeta, actualmente se importa como una entrada nueva y la anterior queda ausente. La detección y vinculación automática de renombrados queda pendiente.
- La huella SHA-256 identifica duplicados **de archivo completo**; no detecta la misma grabación con diferentes etiquetas o calidad.

Configuración opcional:

```sh
PORT=4318 npm start
MUSIC_SOURCE="/ruta/a/mi/musica" DATA_DIR="/ruta/a/otro/catalogo" npm start
```

Una base de datos queda vinculada a una fuente. Para otra biblioteca usa otro `DATA_DIR`. La fuente predeterminada `src/` se resuelve con respecto al proyecto, no a la terminal.

## Validación

```sh
npm run check
npm test
```

Las pruebas usan directorios temporales y un tono MP3 sintético en `test/fixtures/`; **no utilizan ni modifican tu biblioteca**. Cubren clasificación, aprendizaje, undo, fechas, escaneo real con ffprobe, persistencia, API, seguridad local y exportaciones reales de prueba. Los tests de interfaz verifican el HTML generado en un entorno aislado; no sustituyen una comprobación visual en navegador.

## Arquitectura

Aplicación local sin dependencias externas de ejecución: HTTP y SQLite de Node.js, ffprobe/ffmpeg instalados y frontend HTML/CSS/JS. Solo escucha en `127.0.0.1`, comprueba Host/Origin y usa un token por ejecución para la API. No publica un servicio de red ni sirve los archivos de música por HTTP. La interfaz no carga fuentes, scripts o imágenes externos.

Consulta [decisiones y estado del proyecto](docs/project-state.md) para continuar el desarrollo.

Referencias técnicas: [SQLite de Node.js](https://nodejs.org/api/sqlite.html) y [ffprobe](https://ffmpeg.org/ffprobe.html), [ffmpeg](https://ffmpeg.org/ffmpeg.html) y [copias SQLite con VACUUM INTO](https://www.sqlite.org/lang_vacuum.html).

### Herramientas multimedia y dispositivos

`FFMPEG_PATH` y `FFPROBE_PATH` permiten indicar los ejecutables multimedia explícitamente, también en rutas con espacios. Si no se especifican se usan las herramientas del `PATH`. El selector de exportación muestra unidades en Windows, puntos de montaje en Linux y `/Volumes` en macOS.

## Aplicación de escritorio

La edición de escritorio usa Electron con Node.js/SQLite incorporados y ejecutables FFmpeg/ffprobe empaquetados: el usuario final no necesita instalar Node.js, npm ni FFmpeg. Se elige una carpeta de música con **Elegir carpeta de música** y después **Actualizar biblioteca**. Los catálogos se guardan en el directorio de datos del usuario, separados por fuente; nunca dentro del instalador ni de la música original. Cambiar de fuente no borra el catálogo anterior.

Desarrollo:

```sh
npm ci
npm run desktop
```

En desarrollo se pueden utilizar ffmpeg/ffprobe del PATH. Para fabricar un paquete autocontenido hay que compilar las herramientas incluidas y después empaquetar en el sistema de destino:

```sh
npm run media:fetch
bash scripts/build-ffmpeg.sh linux x64  # win32 x64 en MSYS2 para Windows, con 7-Zip instalado
npm run dist
```

La descarga de FFmpeg verifica un SHA-256 fijado; el código se compila sin componentes GPL/nonfree ni códecs externos. Sus avisos se incluyen en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). No se ha asignado una licencia al código propio por el mero hecho de publicar el repositorio.

El empaquetado usa una lista explícita de archivos: no incluye `src/`, `data/`, backups, tests o documentación de sesiones. La aplicación abre un servidor únicamente en loopback con puerto aleatorio; el renderer tiene sandbox, aislamiento de contexto, Node desactivado y un puente limitado a los selectores nativos de carpetas.

### Descargas públicas y compilación automática

Repositorio: https://github.com/CrisKrus/la-previa-music. Las versiones descargables se publican en **GitHub Releases** al subir un tag `v<versión>` coincidente con `package.json`. El workflow `Build desktop` también construye y prueba los paquetes con cada push a `main` y con pull requests; los artefactos de esas ejecuciones se conservan 14 días.

La release contiene instalador y portátil Windows x64, AppImage y deb Linux x64, SHA-256, fuente exacta de FFmpeg y configuración de compilación. El job que publica solo se ejecuta si las dos plataformas han construido, pasado los tests y arrancado su descargable real con una biblioteca sintética. Véase [información y límites de la distribución](docs/release-notes.md). Los binarios iniciales no están firmados comercialmente; no desactives SmartScreen ni el sandbox de Linux.
