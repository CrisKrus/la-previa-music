# Estado y decisiones — primera versión

## Objetivo

La Previa organiza una biblioteca de canciones original, ofrece propuestas revisables, prepara varias organizaciones por fiesta y copia selecciones a un directorio o dispositivo.

## Preferencias y restricciones del usuario

- Fuente actual: los MP3 existentes en `src/` del proyecto.
- Una canción puede tener varias funciones, géneros y pertenecer a varias listas.
- Las fiestas **y las listas** tienen fecha para organizar y filtrar. Se guarda además creación/modificación; las fechas de fiesta y lista son independientes.
- Clasificar la biblioteca inicial y futuras incorporaciones sin obligar a empezar de cero.
- Permitir verificar/corregir las propuestas y aprovechar esas decisiones.
- Aprender del contenido y orden de listas, distinguiendo contexto de género.
- Energía del 1 al 5, no deducida de los BPM; sesiones con olas flexibles, no un horario rígido ni una subida continua.
- Exportar significa **copiar**, conservando originales y evitando borrados y sobrescrituras.

## Decisiones de arquitectura

- **Local-first**: Node.js 24, SQLite integrada y frontend sin framework. La operación principal necesita acceso a rutas y dispositivos locales; no se publica como Site ni se suben archivos.
- `src/` conserva su significado de biblioteca musical. El código vive en `app/`, `web/` y `test/`; el estado mutable en `data/`.
- Fuentes externas y reconocimiento semántico de audio quedan fuera de esta entrega. En la ampliación se añaden mediciones locales de señal (no de género, letras o respuesta colectiva).
- Se separa la propuesta con evidencia de la clasificación verificada. Verificar y registrar historial se hace en una transacción, también en lotes.
- Primer aprendizaje interpretable: dos ejemplos distintos por artista/género, compatibilidad con intención y adyacencias de listas actuales. Nunca se transforma silenciosamente una pertenencia a lista en un género global.
- Exportación con plan efímero, comprobación de cambios/conflictos/espacio, copia exclusiva y manifiesto. No hay sobrescritura ni limpieza destructiva.

## Descubrimientos de la biblioteca

- Inventario inicial: **3.197 MP3**, 12.153.755.879 bytes (~11,32 GiB), sin subdirectorios.
- Primer análisis completado sin errores de lectura, sin archivos ausentes y sin duplicados exactos SHA-256.
- Lote v1: 2.535 temas con propuesta de género y 662 sin género. **Ampliación v2: 3.162 con género, 35 pendientes; 3.197 con energía/función propuestas; 59 con etiquetas especiales.**
- Hay metadatos útiles: título, artista, álbum, fecha, género y algunos TBPM. “Latino” y “Pop” suelen ser amplios; la etiqueta no garantiza el estilo correcto.
- `ffprobe` ya está instalado. `node:sqlite` está disponible en Node 24.14.0 y emite el aviso experimental esperado.
- Engram no está expuesto entre las herramientas disponibles en esta sesión; estas decisiones y restricciones se conservan en la documentación del repositorio.

## Accomplished

- Biblioteca real importada en `data/library.sqlite`; segundo análisis deja los 3.197 archivos sin cambios.
- Interfaz en español para biblioteca, revisión, fiestas, listas, exportación e historial.
- Fechas obligatorias y filtros por mes, ordenación por fecha y creación/modificación.
- Clasificación por lotes, edición, registro y deshacer protegido ante cambios posteriores.
- Reanálisis incremental que conserva verificaciones, identifica nuevas canciones y marca ausencias sin borrarlas.
- Exportación probada con MP3 sintéticos, incluyendo nombres numerados, M3U8 y manifiesto.
- Protección básica para servicio local: loopback, Host/Origin, token, CSP y rutas estáticas limitadas.
- **37 pruebas automatizadas pasan**, más `npm run check`: tests unitarios, API, persistencia, archivos y render aislado. La comprobación visual real está pendiente porque el host de navegador CUA no estaba disponible.

## Next Steps

1. Abrir `npm start`, revisar visualmente en escritorio y móvil, y ajustar la interfaz con feedback real.
2. Verificar una muestra variada de las propuestas iniciales con el usuario antes de aceptaciones masivas.
3. Probar el flujo con una fiesta real y una exportación pequeña al dispositivo elegido por el usuario.
4. Mejorar reconocimiento de cambios de ruta/renombrados conservando clasificación y pertenencia a listas.
5. Validar y mejorar las heurísticas de señal acústica (ahora confianza baja), reconocimiento por público y aprendizaje negativo antes de ampliar automatismos. Considerar enriquecimiento externo solo con decisión explícita de privacidad.
6. Considerar paginación del historial completo, cancelar/reanudar exportación e importación a Serato según uso real.

## Relevant Files

- `app/database.mjs` — esquema SQLite y transacciones.
- `app/scanner.mjs` — escaneo incremental, ffprobe y huellas SHA-256.
- `app/classifier.mjs` — vocabulario, propuestas conservadoras, validación.
- `app/catalog.mjs` — biblioteca, fechas, listas, preferencias e historial reversible.
- `app/exporter.mjs` — vista previa y copia segura al destino local.
- `app/server.mjs` — API local y frontend estático.
- `app/scan-cli.mjs` — importación desde terminal.
- `web/` — interfaz responsive y accesible en español.
- `test/` — pruebas aisladas y MP3 sintético, sin tocar la música del usuario.
- `README.md` — arranque, uso, límites, seguridad y copias de seguridad.

## Cierre de esta sesión

- La app se arranca con `npm start` y se abre en `http://127.0.0.1:4317`. El servidor de comprobación se detiene al finalizar.
- No se han creado fiestas de ejemplo ni aceptado propuestas en el catálogo real; las pruebas usan datos sintéticos aislados.
- Se han corregido y cubierto con tests la atomicidad de revisión por lotes, la aceptación obsoleta sobre correcciones verificadas, el invalidado del plan al cambiar la fecha, los conflictos M3U8 y los nombres Unicode largos.
- Próxima acción recomendada: abrir la interfaz y revisar una muestra de propuestas con el usuario; la revisión visual real sigue pendiente.

## Goal — ampliación de clasificación

El usuario pidió clasificar las canciones con todas las etiquetas disponibles y persistir el resultado en la app, no quedarse en una propuesta de implementación.

## Instructions

- Se aplica una clasificación inicial automática a toda la biblioteca como propuestas pendientes de revisión, sin fingir verificaciones humanas ni alimentar el aprendizaje con etiquetas automáticas.
- Se conservan MP3, correcciones humanas, fiestas, listas y orden existentes.

## Discoveries

- El mapeo v1 omitía `Electro` (306 archivos), Cumbia, Reggae y otros estilos. Se amplió el vocabulario y se corrigió el falso positivo de `reggae` dentro de `reggaeton`.
- La lectura muestreada con ffmpeg permite obtener medidas simples de señal localmente. Son evidencia orientativa, no una medida validada de energía de pista; la confianza de energía/funciones se mantiene baja.
- La caché se vincula a SHA-256, tamaño, mtime y versión del analizador. Repetir el lote reutiliza las mediciones en lugar de decodificar otra vez.
- El usuario ya tenía una fiesta y una lista en el catálogo al ampliar; no se sustituyeron ni se crearon ejemplos en sus datos.
- El host de navegador sigue no disponible; solo se ha comprobado la interfaz mediante tests de render aislado.

## Accomplished

- Ejecutado el lote sobre las **3.197 canciones**, con medidas acústicas disponibles en todas y propuestas `multilabel-v2` persistidas en SQLite.
- **3.162 con género, 35 sin género; 3.197 con energía y funciones; 59 con etiquetas especiales**. Etiquetas: 15 imprescindibles, 45 comodines, 50 para cantar, 18 picos, como candidaturas contextuales; hay solapamientos.
- Las 3.197 siguen pendientes de verificación humana. No se usaron como ejemplos confirmados.
- Copias de seguridad consistentes antes de cambiar la clasificación en `data/backups/`; informe completo en `data/classification-report.json` y en settings SQLite.
- UI actualizada con resumen de cobertura, energía propuesta, funciones/etiquetas visibles, filtro de etiquetas especiales y evidencia/confianza por campo en el editor.
- Nuevas importaciones usan el mismo motor. Actualizar propuestas reutiliza audio guardado y respeta las verificadas.
- Listas por intención reconocen ahora funciones y etiquetas (`Calentamiento`, `Comodines`, `Para cantar`, etc.), no solo géneros.
- 37 pruebas pasan; incluyen conservación de verificaciones durante un trabajo, caché, invariantes de audio, versiones, contexto, filtros y recomendaciones.
- Comprobados tamaños y mtimes: ningún original modificado.

## Next Steps

1. Reiniciar la app si estaba abierta y recargar; revisar una muestra variada de energía/funciones y las 35 sin género.
2. Validar candidatos a imprescindibles y comodines para el público real; no aceptarlos como universales.
3. Mejorar perfiles de canciones, estilos y heurísticas con feedback, no forzar cobertura de etiquetas sin evidencia.

## Relevant Files

- `app/audio-analysis.mjs` — extracción de hasta tres muestras y medidas simples de señal.
- `app/classification-rules.mjs` — perfiles editoriales por artista y canción, con público de referencia.
- `app/classifier.mjs` — motor multietiqueta v2, confianza/evidencia por campo.
- `app/enrichment.mjs` — lote incremental con caché y protección de revisiones humanas concurrentes.
- `app/classify-cli.mjs` — comando `npm run classify`, backup y reporte.
- `app/database.mjs` — migración v2 de la caché acústica.
- `app/scanner.mjs` — clasificación de nuevas incorporaciones.
- `app/catalog.mjs` — recuentos, filtros y sugerencias por funciones/etiquetas.
- `web/app.js`, `web/styles.css` — evidencia, resumen, filtros y etiquetas visibles.
- `test/classification.test.mjs` — regresiones del lote y motor ampliado.

## Comprobación final de persistencia

- Se ha abierto una instancia nueva de la API contra el catálogo real y se han comprobado 3.197 energías/funciones, 15 candidatos a imprescindible, 18 energías 5 y 35 pendientes de género. Todos permanecen como propuestas, no verificaciones humanas.
- `npm test`: 37/37; `npm run check`: correcto. Los servidores temporales de comprobación se han cerrado.
- Para ver los cambios, reiniciar el proceso de la app si se había iniciado antes de editar el código y recargar el navegador.

## Decisión — listas compartidas entre fiestas (2026-11-28)

- Una lista es una entidad reutilizable: canciones y orden son comunes a todas las fiestas que la usan. No se crean copias al compartirla.
- Se usa `event_playlists` como relación muchos-a-muchos; su clave compuesta impide enlaces duplicados. Las fechas de lista y fiesta siguen siendo independientes.
- Quitar una lista de una fiesta solo elimina el enlace. Editar la lista modifica la selección compartida en todas las fiestas.
- Esquema v3: migra los antiguos `playlists.event_id` sin borrar canciones, metadatos, posiciones o clasificaciones; realiza backup consistente antes de migrar catálogos existentes.
- Se agregan canciones/duración antes de unir fiestas, evitando que una lista compartida multiplique sus recuentos.


## Goal — compartir listas entre fiestas

Permitir reutilizar una lista bien preparada en muchas fiestas sin reconstruir ni copiar su selección.

## Instructions

- Las listas son compartidas, no plantillas copiadas: el contenido y el orden son únicos y sus cambios se reflejan en todas las fiestas que las usan.
- Mantener fechas independientes de lista y fiesta. Quitar el uso en una fiesta no debe borrar la lista.

## Discoveries

- El modelo anterior `playlists.event_id` solo permitía una fiesta por lista.
- Unir canciones y fiestas simultáneamente en la consulta de listas multiplicaría canciones y duración. Se agregan las canciones antes de obtener por separado los enlaces a fiestas.
- El catálogo real tenía al iniciar esta sesión 3.197 canciones, 2 fiestas, 3 listas y 80 posiciones en listas.
- Engram no está disponible entre las herramientas de esta sesión; la continuidad se mantiene en esta documentación.

## Accomplished

- Migración v3 con copia de seguridad automática, tabla `event_playlists`, clave compuesta e índice inverso. Se rechaza abrir catálogos de esquemas futuros para evitar degradarlos.
- Migradas las 3 asociaciones existentes del catálogo real. Se compararon huellas lógicas completas de canciones/clasificaciones/audio e historial, metadatos de fiestas/listas y las 80 posiciones: todo conservado. `foreign_key_check` correcto.
- API para añadir varias listas a una fiesta, usar una lista en varias fiestas y quitar solo un enlace; operaciones atómicas e idempotentes.
- Metadatos editados sin especificar fiestas conservan enlaces. Una actualización heredada con `event_id` sobre una lista ya compartida se rechaza para no eliminar enlaces sin querer.
- UI: «Añadir lista existente» en fiesta, «Usar en fiestas» en lista, selector múltiple con búsqueda y opciones ya añadidas deshabilitadas, editor con varias fiestas y listado de usos/fechas.
- Exportación basada en las listas enlazadas: mismo orden en cada fiesta, sin multiplicar copias dentro de una fiesta y con invalidación de planes al quitar una lista del evento seleccionado.
- **48 pruebas automatizadas pasan**, además de `npm run check`: migración/backup/reinicio, recuentos, identidad compartida, edición, desvinculación, API, render y exportaciones reales en directorios temporales.
- El host de navegador CUA sigue no disponible. No se ha podido realizar una comprobación visual real ni se ha levantado un servidor de vista previa para ello.

## Next Steps

1. Reiniciar `npm start` si ya estaba abierto y recargar la página.
2. En una fiesta, usar «Añadir lista existente» para enlazar la selección deseada; no se han añadido listas arbitrariamente a fiestas del catálogo real.
3. Revisar visualmente los selectores y el aviso de edición compartida cuando esté disponible el navegador.
4. Si se necesita adaptar una selección sin cambiar otras fiestas, valorar una futura función explícita de duplicación; no es el comportamiento actual de compartir.

## Relevant Files

- `app/database.mjs` — backup y migración v3, relación muchos-a-muchos.
- `app/catalog.mjs` — asociaciones, validación, consultas y recuentos sin duplicación.
- `app/server.mjs` — endpoints de compartir/desvincular.
- `app/exporter.mjs` — selección por enlaces de la fiesta y firma independiente de otras fiestas.
- `web/app.js` — selectores de listas/fiestas y presentación de usos compartidos.
- `web/styles.css` — controles múltiples, relaciones y estados de selección.
- `test/sharing.test.mjs` — pruebas del modelo, migración y exportación compartida.
- `test/server.test.mjs`, `test/frontend.test.mjs` — API y render de las nuevas acciones.
- `README.md` — instrucciones de uso y actualización.


## Goal — explorador de listas dentro de la fiesta

Mostrar las listas de la fiesta en una zona superior y debajo otra zona visualmente similar para explorar y seleccionar listas ya creadas mediante scroll, sin cambiar el flujo de crear nuevas.

## Instructions

- El usuario prefiere navegar las listas existentes directamente en la pantalla de fiesta, no depender solo de un diálogo.
- Mantener «Nueva lista» y los controles previos tal como están.

## Discoveries

- Se reutiliza `playlistCard` para que las tarjetas del explorador y las de la fiesta mantengan la misma estructura visual.
- La selección pendiente es local a cada fiesta y temporal; solo confirmar «Añadir…» persiste los enlaces mediante la API existente. No se modifica el modelo ni la base de datos para este cambio.
- Evitar recalcular la disponibilidad de todas las listas dentro de cada tarjeta elimina un coste cuadrático; se depura la selección una sola vez al obtener los resultados.
- El navegador CUA sigue sin host disponible. No se ha verificado el aspecto mediante un navegador real.

## Accomplished

- Zona superior de listas actuales y debajo «Explorar listas creadas», con grid de tarjetas reutilizadas y scroll vertical acotado, también accesible con teclado.
- Búsqueda por nombre, intención y fecha; selección múltiple que se mantiene entre búsquedas y no se mezcla entre fiestas.
- Las listas ya enlazadas aparecen marcadas y no seleccionables. Se actualiza la zona superior tras añadir, sin duplicar contenido.
- Contador de selección y acciones para limpiar o añadir en lote. Guardas contra envíos repetidos y selección de más de 1.000 listas.
- Conservación del scroll del explorador y del anclaje de la zona inferior al crecer las listas de la fiesta. Los errores mantienen la selección para reintentar.
- Conservados «Nueva lista», editar, exportar, quitar y el selector modal existente.
- **54 pruebas pasan**, más `npm run check`; 6 pruebas nuevas de render/interacción cubren distribución, selección/búsqueda, petición por lotes, scroll, errores y estados vacíos.
- No se han alterado las asociaciones reales, clasificaciones ni archivos de música al desarrollar/probar la interfaz; las pruebas usan estado simulado y directorios temporales.

## Next Steps

1. Recargar la página de la app; este cambio solo afecta frontend y no requiere reiniciar el backend.
2. Revisar visualmente en escritorio y móvil cuando esté disponible el host del navegador.
3. Probar con muchas listas reales la altura del área de scroll y el flujo de selección.

## Relevant Files

- `web/app.js` — tarjetas compartidas, explorador, búsqueda, selección por fiesta y alta en lote.
- `web/styles.css` — scroll acotado, selección visible, contador y adaptación móvil.
- `test/frontend.test.mjs` — tests de render y eventos con API simulada.
- `README.md` — instrucciones para el nuevo explorador y continuidad de controles.

## Goal — versionado y commits atómicos

El usuario pidió crear commits atómicos con cada cambio y ajuste y preguntó si se había hecho hasta ahora.

## Instructions

- Crear un commit por cambio lógico terminado y validado, sin acumular cambios independientes al final.
- Mantener juntos implementación, pruebas y documentación relacionada; no crear commits artificiales que dejen la app rota.
- Revisar lo que se añade y no incluir música, catálogo real, backups o archivos generados.

## Discoveries

- La carpeta no era un repositorio Git: no existía `.git` ni había un repositorio padre. No se había creado ningún commit en las tareas anteriores.
- Git está usando automáticamente la identidad local de la cuenta del ordenador. No se ha modificado la configuración de identidad ni se ha configurado remoto.
- Engram no está disponible como herramienta en esta sesión; la preferencia se conserva en `AGENTS.md` y en esta documentación.

## Accomplished

- Inicializado Git localmente en la rama `main`.
- Creado el primer snapshot funcional `0165592` (`chore: registrar base funcional de La Previa`). Registra el estado actual: no pretende reconstruir commits históricos que nunca se hicieron.
- Validación previa al snapshot: `npm run check` y las 54 pruebas correctas.
- Añadida la política de commits atómicos a `AGENTS.md` como un cambio documental separado.
- La música, SQLite, backups, logs, informes y dependencias permanecen ignorados. El único MP3 versionado es el tono sintético de pruebas.
- No se ha hecho push ni publicado el proyecto.

## Next Steps

1. Aplicar la política a cada siguiente cambio o ajuste y comunicar su commit.
2. Confirmar la identidad de Git preferida antes de una eventual publicación si el usuario desea otra distinta de la automática local.
3. Configurar remoto y hacer push únicamente si el usuario lo solicita.

## Relevant Files

- `AGENTS.md` — regla persistente de commits atómicos y protección de datos locales.
- `.gitignore` — exclusión de música y estado generado (sin cambios en esta sesión).
- `docs/project-state.md` — registro honesto del inicio del versionado y la nueva preferencia.

## Decisión — publicación pública y escritorio Windows/Linux

- Petición explícita: repositorio público y descargables que arranquen en Windows o Linux sin preparar un entorno de desarrollo.
- Creado `https://github.com/CrisKrus/la-previa-music` público; el historial inicial y el ajuste multiplataforma se subieron por SSH, sin publicar música ni SQLite.
- Se elige Electron 45.5.0: comprobado su Node 24.22.3 y `node:sqlite` integrado. Se empaquetan ejecutables FFmpeg/ffprobe separados para no depender del PATH del usuario.
- FFmpeg 8.1.3 se compila de fuente oficial con SHA-256 fijado, sin GPL/nonfree ni librerías externas de códecs. Se publicará también la fuente exacta y los avisos de terceros. No se impone una licencia nueva al código propio sin una elección del usuario.
- Datos de escritorio en `userData/catalogs/<hash-de-fuente>`; selección de fuentes mediante diálogo nativo. La biblioteca y el catálogo del desarrollo permanecen excluidos del repositorio y del empaquetado.
- El renderer no recibe Node ni IPC arbitrario: sandbox, contextIsolation, validación de frame/origen, permiso denegado por defecto y navegación externa bloqueada.
- Objetivos iniciales: Windows x64 (instalador y portable), Linux x64 (AppImage y deb). No se promete compatibilidad universal con todas las arquitecturas/distribuciones.

## Corrección CI — nombres de arquitecturas en descargables

La primera compilación Linux generó correctamente AppImage y deb y verificó su contenido. Su prueba de arranque falló al buscar `x64.AppImage`: electron-builder usa `x86_64` para AppImage y `amd64` para deb. Las pruebas descubren ahora el único artefacto generado mediante su patrón, sin asumir esos alias. Se añade regresión para impedir que vuelva el nombre rígido.

## Corrección CI — fuente multimedia compartida

La fase de descarga/extracción de FFmpeg en el runner Windows se quedaba esperando; no se había determinado cuál de las dos operaciones era la lenta. Un job previo Linux verifica SHA-256 y firma PGP y entrega el mismo archivo a las dos compilaciones mediante un artefacto interno. Así Windows no depende de esa segunda conexión y ambas plataformas parten de los mismos bytes. La descarga de desarrollo queda acotada a 90 segundos.

El artefacto de fuentes autoriza archivos ocultos únicamente para las dos rutas públicas explícitas de `.build/ffmpeg/` (archivo y firma); de otro modo upload-artifact omitiría el directorio oculto. No se incluye el resto de `.build` ni logs locales.

## Corrección CI — extracción portable

Se elimina el nombre absoluto del archivo en la orden tar: con GNU tar una letra de unidad Windows puede interpretarse como una ubicación remota. Se fija el directorio de trabajo, se pasa solo el nombre relativo del archivo y se acota la extracción a tres minutos, con un mensaje de progreso antes de extraer. La regresión comprueba estos argumentos sin depender del sistema operativo local.

## Corrección CI — salida PCM de FFmpeg

El AppImage ya arrancaba su ventana y servidor, pero el análisis de audio fallaba: el nombre de componente de configuración del muxer es `pcm_f32le`, aunque su nombre de formato CLI es `f32le`. Se corrige la compilación, se comprueba la presencia del formato al construir/verificar el paquete y se añade una prueba que decodifica realmente el tono sintético a PCM. La prueba de arranque mantiene también esta comprobación, sin esconder fallos tras el fallback de clasificación.

Los paquetes Windows incluyen además los avisos de los runtimes de la cadena MinGW/GCC bajo `resources/media/toolchain-licenses`; el verificador exige que el directorio esté presente.

## Corrección CI — extractor Windows

El límite de tiempo confirmó que el bloqueo estaba en la extracción con tar, no en la descarga. El runner Windows usa ahora 7-Zip (preinstalado en GitHub) en dos fases xz/tar sin preguntas interactivas. Linux/macOS conservan tar. Se prueban los argumentos y las rutas Windows con espacios.

## Corrección CI — pruebas independientes del sistema

Windows ya compila FFmpeg y pasa el análisis real, pero dos aserciones de infraestructura suponían LF y el extractor Unix. Se normalizan saltos de línea al leer archivos de prueba, se inyecta explícitamente la plataforma del extractor probado y se añade `.gitattributes` para LF estable en el código y scripts. No se relajan las pruebas funcionales ni de arranque.

## Continuidad — validación nativa de la distribución

Repositorio público y cambios de empaquetado subidos hasta `eb91e41`. El AppImage ya superó arranque real, importación del MP3 sintético y análisis PCM en Ubuntu. Windows ya extrae y compila FFmpeg correctamente; se corrigieron dos supuestos de pruebas (LF/plataforma) y está en curso la ejecución `46138663884`. Aún no se ha creado el tag ni publicado la release: se espera primero la validación completa de ambas plataformas. No se ha publicado música ni catálogo real. Engram no está disponible; este documento conserva la continuidad.

## Goal — distribución pública autocontenida

Publicar el repositorio y una primera versión descargable que pueda abrirse en Windows o Linux sin instalar herramientas de desarrollo.

## Instructions

- Mantener los commits atómicos solicitados por el usuario y publicar únicamente código, infraestructura y recursos sintéticos.
- No incluir los MP3 originales, SQLite ni decisiones personales en repositorio, artefactos o releases.

## Discoveries

- Electron 45.5.0 incorpora Node 24.22.3 y SQLite suficiente para mantener el backend sin un proceso Node separado.
- La configuración de FFmpeg debe habilitar el componente `pcm_f32le`, aunque el formato de salida CLI se llame `f32le`.
- Los nombres de arquitectura generados por electron-builder no son uniformes entre AppImage y deb; las pruebas buscan el artefacto generado sin asumirlos.
- La extracción con tar en Windows se bloqueó; 7-Zip en dos fases xz/tar resolvió el problema, con límites de tiempo.
- La validación de escritorio en CI abre el descargable, carga la interfaz e importa/analiza audio sintético. No sustituye una revisión visual humana ni pruebas en todas las distribuciones/equipos.

## Accomplished

- Repositorio público: `https://github.com/CrisKrus/la-previa-music`, rama `main`, remoto SSH `origin`.
- Aplicación Electron autocontenida para Windows x64 (NSIS y portable) y Linux x64 (AppImage y deb), con selecciones nativas de carpetas y catálogos persistentes separados por biblioteca.
- Renderer con sandbox, aislamiento de contexto y Node desactivado; IPC limitado a selectores de carpeta con validación de origen/frame.
- FFmpeg/ffprobe compilados de fuente oficial 8.1.3, SHA-256 fijado y firma PGP verificada, sin componentes GPL/nonfree. Avisos y configuración incorporados; fuente exacta adjunta a la distribución.
- GitHub Actions con fuentes verificadas compartidas, compilación nativa en Windows Server 2022/Ubuntu 22.04, verificación de privacidad de paquetes y publicación condicionada a ambas plataformas.
- Ejecución `46138663884` completada correctamente: 67 pruebas en Windows y Linux, auditoría npm sin vulnerabilidades y arranque de portable/AppImage con importación y análisis real del tono sintético.
- Validación local final: `npm run check`, 67 pruebas y `npm audit --audit-level=moderate` correctos. La música y el catálogo reales no se han usado en las pruebas ni añadido a Git.
- Tag anotado `v0.2.0` creado sobre el commit validado `eb91e41` y subido; ejecución de publicación `46139281371` terminada correctamente en ambas plataformas y en el job de release.
- Release pública publicada: `https://github.com/CrisKrus/la-previa-music/releases/tag/v0.2.0`, con los cuatro descargables, dos configuraciones de compilación, fuente FFmpeg y firma, y `SHA256SUMS.txt`. Los ocho assets del manifiesto coinciden con los hashes SHA-256 informados por GitHub. El repositorio sigue siendo público (`isPrivate: false`).

## Next Steps

1. Descargar la versión desde GitHub Releases y seleccionar una carpeta de música local; no requiere instalar Node.js ni FFmpeg.
2. Probar interactivamente la experiencia completa en equipos de usuario (selector, clasificación, listas compartidas y exportación), sin desactivar protecciones del sistema.
3. Elegir una licencia para el código propio si se desea autorizar reutilización; sigue `UNLICENSED`. Firma comercial de binarios y arquitecturas ARM/32 bits no configuradas.

## Relevant Files

- `desktop/main.mjs`, `desktop/preload.cjs`, `desktop/settings.mjs` — aplicación nativa, seguridad y persistencia por fuente.
- `app/runtime.mjs` — resolución multiplataforma de herramientas y dispositivos.
- `web/app.js` — integración con selectores nativos sin romper modo web.
- `build/electron-builder.json` — formatos descargables y contenido permitido.
- `scripts/fetch-ffmpeg.mjs`, `scripts/build-ffmpeg.sh` — fuentes exactas y compilación de FFmpeg.
- `scripts/verify-package.mjs`, `scripts/smoke-desktop.mjs` — privacidad y arranque de binarios reales.
- `.github/workflows/desktop.yml` — construcción, pruebas y GitHub Releases automatizados.
- `THIRD_PARTY_NOTICES.md`, `docs/release-notes.md`, `README.md` — licencias, instrucciones y límites.
- `test/distribution.test.mjs`, `test/desktop.test.mjs` — regresiones de distribución y escritorio.
- `.gitattributes`, `.gitignore`, `package.json` y lockfiles — portabilidad, exclusiones y dependencias fijadas.

## Decisión — identidad única del propietario (2026-11-29)

**What:** normalizados los 15 commits iniciales y el tagger de `v0.2.0` a `Cristian Suarez <11683316+CrisKrus@users.noreply.github.com>`; fijada esa identidad solo en `.git/config` y añadido `.mailmap`.
**Why:** el usuario pidió eliminar la apariencia de dos autores; GitHub no asociaba el correo local anterior a `CrisKrus`.
**Where:** historial Git, `.mailmap`, `AGENTS.md`, `docs/repository-maintenance.md`; copia y mapa de hashes en `.build/identity-backup/` (no publicados).
**Learned:** todos los commits iniciales tenían una misma identidad local sin vínculo GitHub. Los árboles, mensajes y fechas se conservan; los hashes históricos de este documento son anteriores a esta corrección.

## Decisión — versiones y publicación recuperable (2026-11-29)

**What:** tags/títulos únicamente SemVer `vX.Y.Z`, título existente corregido a `v0.2.0`, validación temprana y publicación primero como borrador con reintentos seguros.
**Why:** petición del usuario y revisión de CI/CD; la última ejecución real ya era correcta, pero el publicador anterior fallaba al intentar crear otra vez una release existente.
**Where:** `.github/workflows/desktop.yml`, `scripts/release.mjs`, pruebas de release/distribución, `docs/repository-maintenance.md` y metadatos GitHub.
**Learned:** el último fallo histórico era de dos aserciones Windows ya corregidas, no un fallo de los descargables de `v0.2.0`. Se conservan los binarios publicados, sin reconstruir ni sobrescribir esa versión.

## Decisión — documentación por temas (2026-11-29)

**What:** README reducido a descripción, descarga y primeros pasos; detalles separados en guías dentro de `docs/`, con índice y roadmap explícito.
**Why:** el usuario pidió información mínima de uso/funcionamiento en la portada y el resto navegable por temas.
**Where:** `README.md`, `docs/README.md`, guías de uso/clasificación/exportación/datos/desarrollo/arquitectura/distribución/roadmap y avisos de terceros; mapeo del aviso legal en electron-builder y verificador de paquetes.
**Learned:** el aviso de terceros sigue siendo necesario en el paquete; su fuente se mueve a `docs/` y se copia a `resources/THIRD_PARTY_NOTICES.md`, sin incluir el registro histórico ni toda la documentación en los descargables.

La comprobación local de empaquetado detectó que un FileSet de archivo individual no aparecía en el ASAR con esta versión de electron-builder. El aviso legal se incorpora mediante `extraResources`, cuyo copiado de archivos individuales sí se verificó, y el verificador exige contenido FFmpeg/LGPL.

## Goal — mantenimiento público del repositorio (2026-11-29)

Versiones con nombre SemVer sin prefijo de producto, README mínimo y documentación temática, una sola identidad Git del propietario y revisión de CI/CD.

## Instructions

- Tags y títulos de release exclusivamente `vX.Y.Z`; la versión del paquete no lleva `v`.
- Mantener en README solo uso/funcionamiento esencial; detalles y roadmap dentro de `docs/` con navegación.
- Usar la identidad Git canónica del propietario y continuar con commits atómicos.

## Discoveries

- Los 15 commits iniciales usaban el mismo correo local no asociado a GitHub; la API devolvía autor/committer sin cuenta. Tras la normalización, todos los commits de la rama pública están asociados a `CrisKrus`.
- El fallo histórico señalado era de dos aserciones Windows ya corregidas. Las ejecuciones posteriores ya eran correctas; se ha comprobado además una nueva ejecución sobre los cambios de esta sesión.
- El publicador necesitaba distinguir HTTP 404 de errores reales y permitir recuperar borradores sin sustituir versiones públicas.
- La documentación legal movida a `docs/` debe copiarse explícitamente como recurso y verificarse dentro del paquete.

## Accomplished

- Unificados autor, committer y tagger con copia de recuperación local, árboles/mensajes/fechas conservados y push protegido con leases. Configuración limitada al repositorio y `.mailmap` persistente. No se alteraron datos musicales.
- Corregido el título público de `v0.2.0` y sus enlaces de documentación; las descargas publicadas permanecen intactas.
- Añadidos validador SemVer y publicador por borrador con reintentos seguros, con regresiones automatizadas.
- README reducido a 25 líneas y documentación separada por uso, clasificación, exportación, datos, desarrollo, arquitectura, distribución, mantenimiento y roadmap, con índice navegable y pruebas de enlaces.
- Commits de implementación: `7cf310f` (identidad), `eba2434` (SemVer/publicación), `7cb167d` (documentación y avisos empaquetados).
- `npm run check`, 76 pruebas locales y auditoría npm sin vulnerabilidades correctos. Empaquetado local y verificación de recursos/privacidad correctos.
- [CI 46281539495](https://github.com/CrisKrus/la-previa-music/actions/runs/46281539495) completada correctamente sobre `7cb167d`: 76 pruebas en cada plataforma, cero vulnerabilidades, paquetes verificados, arranque e importación/análisis del MP3 sintético en portable Windows y AppImage Linux. El job de publicación se omite correctamente por ser un push a `main`, no un tag nuevo.
- Workflow activo tras la normalización y repositorio público. Los fallos históricos no se han borrado ni ocultado.

## Next Steps

- No queda implementación pendiente de esta petición. Este cierre documental no necesita recompilar los binarios y se registra con `[skip ci]`.
- Para clones anteriores a la normalización, conservar primero cualquier trabajo local y volver a clonar, sin mezclar las dos historias.
- Las siguientes versiones usarán el workflow actualizado; las ejecuciones históricas conservan la definición de workflow de su propio commit.
- El trabajo funcional pendiente y las decisiones abiertas continúan en [roadmap](roadmap.md).

## Relevant Files

- `README.md`, `docs/README.md` y guías temáticas — portada mínima y navegación completa.
- `docs/roadmap.md`, `docs/repository-maintenance.md` — prioridades, identidad y diagnóstico histórico de CI.
- `.mailmap`, `AGENTS.md`, `.git/config` (local) — identidad canónica; backup ignorado en `.build/identity-backup/`.
- `.github/workflows/desktop.yml`, `scripts/release.mjs` — validación y publicación segura.
- `docs/third-party-notices.md`, `build/electron-builder.json`, `scripts/verify-package.mjs` — avisos legales incluidos y comprobados en los paquetes.
- `test/release.test.mjs`, `test/distribution.test.mjs`, `test/documentation.test.mjs` — regresiones de versiones, publicación y enlaces.

## Decisión — backlog operativo en GitHub (2026-11-29)

**What:** los 13 pendientes del roadmap se desglosan en 17 issues accionables, agrupados en tres milestones temáticos y un issue índice, con prioridad, área, tipo, alcance, aceptación y dependencias.
**Why:** el usuario pidió trasladar todo el trabajo pendiente a GitHub de forma organizada, definida y ordenada.
**Where:** GitHub Issues/milestones/labels de `CrisKrus/la-previa-music` y enlaces de `docs/roadmap.md`; ficheros de preparación en `.build/roadmap/`, ignorados por Git.
**Learned:** las tres entradas compuestas se separan en energía/público/aprendizaje negativo, cancelación/reanudación y firma/actualización. Los hitos no representan fechas ni versiones; las exploraciones no comprometen implementación. No se inventan responsables ni fechas y no se marca trabajo como completado por crear sus issues.

## Goal — trasladar los pendientes del roadmap a GitHub Issues

Crear un backlog completo, organizado, definido y ordenado a partir de todo lo que permanecía pendiente en el roadmap.

## Instructions

- Cubrir todos los pendientes, sin duplicarlos ni marcar capacidades como terminadas por haber creado sus issues.
- Mantener commits atómicos y documentación navegable, sin tocar música, catálogo ni código de la aplicación.

## Discoveries

- No había issues ni milestones previos. El roadmap contenía 13 entradas pendientes; tres eran compuestas y se desglosaron para obtener 17 unidades accionables.
- La validación requiere evidencias y puede generar defectos separados; las exploraciones requieren una decisión y no equivalen a compromiso de implementar.
- Las dependencias necesarias son: reanudación tras cancelación; energía/público/aprendizaje negativo tras auditoría de clasificación; actualización verificable tras resolver firma/confianza.

## Accomplished

- Creado y fijado el [issue índice #1](https://github.com/CrisKrus/la-previa-music/issues/1), con los 17 issues enlazados y orden recomendado.
- Creados los issues #2–#18, todos abiertos, con objetivo, trazabilidad al roadmap, alcance, criterios de aceptación, dependencias, referencias y condiciones de cierre.
- Organizados en tres milestones sin fechas: [validación con uso real](https://github.com/CrisKrus/la-previa-music/milestone/1) (4 issues), [biblioteca y flujos robustos](https://github.com/CrisKrus/la-previa-music/milestone/2) (7) y [distribución e integraciones](https://github.com/CrisKrus/la-previa-music/milestone/3) (6).
- Añadidas 15 etiquetas para roadmap, prioridades P1/P2/P3, tipos y áreas, conservando las existentes. No se asignaron responsables ni plazos arbitrarios.
- Actualizados `docs/roadmap.md` y el índice documental con seguimiento y enlaces. GitHub Issues es la fuente del estado operativo; las casillas del documento no se sincronizan automáticamente.
- Verificación por API: cobertura de los 13/13 pendientes originales, 17 issues accionables + índice, todos abiertos, sin duplicados, con labels y milestone correctos; índice fijado y milestones sin fechas.
- `npm run check`, 76 pruebas y `git diff --check` correctos. Ningún archivo musical ni catálogo real fue utilizado o modificado.

## Next Steps

- Empezar por las validaciones P1 del primer milestone; la decisión de licencia puede avanzar en paralelo.
- Mantener estados, dependencias y evidencias en los issues; revisar las casillas del índice/roadmap al cerrar trabajo.
- No queda pendiente la creación/organización solicitada; la implementación de los issues no formaba parte de esta tarea.

## Relevant Files

- `docs/roadmap.md` — pendientes accionables enlazados, prioridades, milestones y dependencias.
- `docs/README.md` — entrada al roadmap y seguimiento en GitHub.
- `docs/project-state.md` — decisión y cierre de la sesión.
- `.build/roadmap/` — preparación y verificación local ignoradas por Git, sin datos de la biblioteca.

## Decisión — reproducción integrada como siguiente tarea (2026-12-01)

**What:** creada la tarea [#19](https://github.com/CrisKrus/la-previa-music/issues/19) para reproducir canciones en la propia aplicación y situada en el orden 01 del roadmap y del índice #1, con prioridad P1.
**Why:** el usuario pidió comprobar si existía y, si no, añadirla como la siguiente tarea; no estaba entre los 17 issues anteriores.
**Where:** GitHub Issue #19, índice #1, orden de #2–#18, etiqueta `area:playback`, descripción del hito 02 y `docs/roadmap.md`.
**Learned:** pertenecer a un hito temático no fija el orden de ejecución. La reproducción va antes de las validaciones previas, sin bloqueos; los anteriores issues pasan a los puestos 02–18 conservando prioridades y dependencias. Esta petición organiza trabajo, no implementa todavía un reproductor; README y arquitectura siguen describiendo las capacidades reales actuales.

## Goal — añadir reproducción como próxima tarea del roadmap

Comprobar si la reproducción dentro de La Previa estaba contemplada y, al faltar, crearla como siguiente tarea.

## Instructions

- Priorizar explícitamente esta tarea por delante del backlog anterior, sin implementarla todavía.
- Conservar el resto de issues y dependencias y registrar el ajuste en un commit atómico.

## Discoveries

- Los 17 issues previos no incluían un reproductor integrado. La app publicada sigue sin reproducir audio; no se cambia esa descripción hasta implementar y validar la función.

## Accomplished

- Creado [#19](https://github.com/CrisKrus/la-previa-music/issues/19), P1, tipo feature y área playback, con alcance MVP, criterios de aceptación, seguridad de acceso al audio, errores, accesibilidad y pruebas Windows/Linux.
- Marcado como «Siguiente a implementar», orden 01, tanto en el índice #1 como en `docs/roadmap.md`. Se mantiene en el hito temático 02, sin que este retrase su ejecución.
- Desplazado el orden de #2–#18 a 02–18, sin cambiar sus prioridades ni dependencias. El backlog suma 18 tareas accionables más el índice.
- Comprobación por API correcta: tarea #19 primera, 18 órdenes únicos, issues abiertos e índice/labels/hito coherentes. `npm run check`, 76 pruebas y `git diff --check` correctos.

## Next Steps

- Abordar la implementación del reproductor siguiendo #19 cuando se solicite; esta sesión solo añade y prioriza la tarea.
- No queda pendiente la organización solicitada. No se modificaron código, originales musicales ni catálogo.

## Relevant Files

- `docs/roadmap.md` — sección de siguiente tarea, enlace a #19 y prioridades actualizadas.
- `docs/project-state.md` — preferencia de prioridad, decisión y cierre.
- `.build/playback-roadmap/` — preparación y verificación ignoradas por Git.

## Decisión — diagnóstico de exportación beta (2026-12-01)

**What:** creados #20 (bloqueo Windows/explicación de auxiliares) y #21 (reportes beta locales); se separan causas de indisponibilidad y se verifica SHA-256 ante diferencias solo de fecha.
**Why:** un usuario Windows no puede exportar sin cambios voluntarios y confunde M3U8/manifiesto con un error. No hay evidencia suficiente para atribuir su caso a una causa concreta.
**Where:** `app/exporter.mjs`, `app/export-validation.mjs`, `web/app.js`, pruebas y `docs/export.md`; issues públicos sin datos personales.
**Learned:** el catch anterior descartaba códigos del sistema y la igualdad estricta de mtime bloqueaba bytes idénticos. No se relajan rutas/no sobrescritura, no se cambian datos del catálogo, y los cambios reales/no verificables siguen bloqueando. Engram no está disponible en las herramientas de esta sesión; este registro conserva la continuidad.


## Decisión — informes beta sin telemetría (2026-12-01)

**What:** informe JSON voluntario con versión/runtime/plataforma y 100 eventos técnicos en memoria por biblioteca; proyección por campos/códigos permitidos, revisión previa y descarga o copia manual.
**Why:** el reporte Windows evidencia que un mensaje genérico no permite investigar con precisión; se necesita contexto sin subir música ni datos personales.
**Where:** `app/diagnostics.mjs`, servidor/exportador, interfaz, apertura externa limitada en escritorio, `.github/ISSUE_TEMPLATE/bug_report.yml`, pruebas y `docs/beta-reporting.md`.
**Learned:** se excluyen mensajes y stacks en lugar de intentar anonimizar rutas mediante regex. No se guardan logs al disco ni hay identidad permanente. El manifiesto de exportación contiene nombres y no debe confundirse con el informe seguro. Los fallos de arranque y errores de navegador no están cubiertos por este MVP.

## Validación — informes beta locales

- Informe y flujo de revisión/descarga probados con datos sintéticos, junto con autenticación, proyección de privacidad, límite de memoria y fallos API/análisis/copia.
- `npm run check` y suite automatizada correctos; smoke de Electron de desarrollo en macOS arm64 correcto: importación, análisis, exportación real de un MP3 sintético e informe de diagnóstico sin datos del catálogo. La prueba nativa que ya ejecuta CI en Windows/Linux exige ahora también exportación y diagnóstico.
- No se pudo hacer revisión visual mediante CUA: el host de navegador no está disponible. Las pruebas de render/descarga aisladas y el smoke no sustituyen esa revisión ni la validación del equipo Windows afectado.
- Los issues #20/#21 y el índice #1 contienen el seguimiento público; permanecen abiertos. No hay push, tag ni nueva release en esta sesión; los binarios existentes aún no incorporan estos cambios.

## Descubrimiento — raíces de unidad rechazadas por el confinamiento

**What:** el helper anterior comprobaba `root + separador`; para una raíz `E:\` construía `E:\\` y rechazaba `E:\tema.mp3`, aunque el archivo estuviera intacto dentro de la biblioteca. También fallaba con `/` y raíces UNC terminadas en separador.
**Why:** investigación del reporte Windows #20; es una segunda causa reproducible, más específica que la diferencia de fecha, sin confirmar aún la ubicación elegida por el usuario.
**Where:** confinamiento en `app/exporter.mjs` y protección de creación de directorios en `app/server.mjs`.
**Learned:** las raíces ya terminan en separador. Debe usarse la relación de rutas, distinguir volúmenes/servidores y probar raíces y prefijos hermanos sin acceder a música real.

## Corrección — confinamiento portable de raíces (2026-12-01)

**What:** sustituida la concatenación de prefijos por `path.relative` en un helper común para origen/destino y creación de carpetas. Se admiten archivos dentro de raíces de disco/UNC y se conservan los bloqueos entre volúmenes, servidores, prefijos hermanos y traversal.
**Why:** falso bloqueo reproducible en #20 al elegir toda una unidad como biblioteca; el mismo defecto omitía la protección de destinos dentro de una fuente raíz.
**Where:** `app/path-safety.mjs`, exportador, servidor, pruebas portables Windows/POSIX y guía de exportación.
**Learned:** elegir toda una unidad como fuente implica que el destino debe estar en otra unidad; permitir sus canciones no autoriza exportar dentro de esa misma biblioteca. Las pruebas no escanean raíces ni modifican bibliotecas reales.

## Goal

Investigar el bloqueo de exportación reportado por un usuario Windows, abrir issues accionables y mejorar los reportes de errores de la beta.

## Instructions

- Commits atómicos tras validar, sin push ni reescritura. Identidad canónica del propietario conservada.
- No tocar `src/`, el catálogo ni las clasificaciones reales. Todas las pruebas con datos sintéticos/temporales.
- La mejora de soporte debe aportar precisión sin subir música ni datos personales automáticamente.

## Discoveries

- El aviso anterior mezclaba ausencia, errores de análisis/acceso y cambios de fecha/contenido, perdiendo los códigos del sistema.
- Reproducidos dos falsos bloqueos: bytes idénticos con fecha distinta y raíces de unidad/UNC rechazadas al duplicar el separador final.
- La causa concreta del reporte original sigue sin confirmarse; se ha pedido versión y si la carpeta fuente era raíz o subcarpeta, sin rutas personales.
- El manifiesto de exportación incluye nombres; no es un informe de diagnóstico anónimo. Engram no estaba disponible y la continuidad se conserva aquí.

## Accomplished

- Creados #20 y #21, P1 en validación con uso real, y enlazados desde #1 y el roadmap. Checklists de implementación actualizados; los issues siguen abiertos con publicación/validación pendientes.
- `00e3e3b`: causas de bloqueo diferenciadas, comprobación SHA-256 cuando solo cambia la fecha y explicación de M3U8/JSON.
- `26daaaa`: informe JSON local revisable/descargable, 100 eventos permitidos por biblioteca, sin audio/rutas/nombres/IDs/tokens/mensajes crudos; plantilla de bug y documentación. Versión de UI sincronizada con paquete.
- Corregido además el confinamiento para raíces Windows/UNC/POSIX con pruebas de volúmenes distintos, prefijos hermanos y traversal; commit independiente asociado a #20.
- Validación final: `npm run check`, 96 pruebas y `git diff --check` correctos. `npm run smoke:desktop` correcto en Electron de desarrollo macOS arm64 con importación, análisis, exportación real sintética e informe sin datos del catálogo. CI exigirá lo mismo al probar los paquetes Windows/Linux, pero no se ha ejecutado CI remoto en esta sesión.
- No se ha modificado la música original, creado un tag ni publicado una release. No hay revisión visual manual: el host CUA no estaba disponible.

## Next Steps

- Confirmar versión/configuración del usuario afectado y contrastar el motivo real con el nuevo diagnóstico; no dar su fallo por resuelto todavía.
- Cuando el propietario lo solicite, subir los commits, ejecutar CI Windows/Linux y publicar una versión nueva; los descargables de v0.2.0 siguen sin cambios.
- Validar visualmente reporte/descarga en Windows/Linux y la exportación en el equipo afectado antes de cerrar #20/#21. Mantener #2/#4 abiertos.
- Después de esta intervención beta se conserva el orden previo del backlog, con #19 como siguiente tarea funcional.

## Relevant Files

- `app/export-validation.mjs`, `app/exporter.mjs`, `app/path-safety.mjs` — comprobaciones de origen, copia segura y confinamiento portable.
- `app/diagnostics.mjs`, `app/server.mjs` — eventos permitidos en memoria e informe autenticado.
- `web/app.js`, `web/index.html` — mensajes explicativos, soporte y descarga revisable, versión real.
- `desktop/main.mjs`, `desktop/settings.mjs`, `scripts/smoke-desktop.mjs` — enlace externo fijo de soporte y prueba nativa de exportación/diagnóstico.
- `.github/ISSUE_TEMPLATE/bug_report.yml`, `docs/beta-reporting.md`, `docs/export.md` — reporte guiado, privacidad y recuperación.
- `test/*test.mjs` — regresiones sintéticas de fechas/raíces/ausencia/permisos, privacidad, API, render/descarga y distribución.
- `.build/beta-issues/` — preparación y resultados locales ignorados por Git, sin biblioteca real.

## Corrección — dependencia de compilación cross-spawn (2026-12-01)

**What:** actualizada únicamente `cross-spawn` de 7.0.6 a 7.1.2 en los lockfiles npm/pnpm, con regresión de versión/integridad.
**Why:** la auditoría previa a v0.3.0 bloqueó la publicación por el nuevo aviso crítico [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), corregido desde 7.1.0. La dependencia procede de electron-builder, no del runtime musical empaquetado.
**Where:** `package-lock.json`, `pnpm-lock.yaml`, `test/distribution.test.mjs`; sin cambiar dependencias directas ni omitir la auditoría.
**Learned:** `pnpm import` normalizaba otras resoluciones no relacionadas; se conserva el grafo existente y solo se trasladan la versión y la integridad obtenidas del registro npm para cross-spawn.

## Decisión — publicar v0.3.0 (2026-12-01)

**What:** versión menor `v0.3.0`, con las correcciones de exportación y el nuevo soporte beta, mediante tag anotado y workflow nativo existente.
**Why:** el usuario pide explícitamente hacer push y sacar una nueva versión; se elige MINOR por incorporar una función nueva compatible, sin sobrescribir v0.2.0.
**Where:** `package.json`, versión raíz en `package-lock.json`, notas de distribución y GitHub Actions/Releases. La actualización de cross-spawn y de ambos lockfiles se registra en su commit independiente anterior; pnpm no guarda la versión del paquete raíz.
**Learned:** se mantienen abiertos #20/#21 hasta validar el flujo en equipos reales; una publicación con smoke automatizado no equivale a confirmar la causa del reporte original. Engram sigue sin herramientas disponibles; este documento mantiene la continuidad.


## Publicación — v0.3.0 verificada (2026-12-01)

**What:** subidos `main` y el tag anotado `v0.3.0` sobre `de9d466`; release pública publicada automáticamente con Windows Setup/Portable y Linux AppImage/deb x64, fuentes/configuración FFmpeg y checksums.
**Why:** petición explícita del usuario de hacer push y sacar una nueva versión con las correcciones y el soporte beta.
**Where:** [v0.3.0](https://github.com/CrisKrus/la-previa-music/releases/tag/v0.3.0), [CI del tag](https://github.com/CrisKrus/la-previa-music/actions/runs/46642280002), [CI de main](https://github.com/CrisKrus/la-previa-music/actions/runs/46642279729), notas, guía beta y roadmap.
**Learned:** 97 pruebas y cero vulnerabilidades en ambas plataformas; los descargables reales superaron importación, análisis, exportación sintética e informe sin datos del catálogo. Los ocho assets del manifiesto coinciden con los digests SHA-256 de GitHub. Las descargas de v0.2.0 conservan IDs, tamaños, hashes y fechas de actualización. No equivale a QA visual ni a confirmar el caso del usuario.

## Goal

Hacer push de los cambios y publicar una versión descargable nueva de La Previa.

## Instructions

- Push y publicación autorizados expresamente por el usuario; conservar commits atómicos y versiones existentes.
- No tocar ni publicar la biblioteca o el catálogo reales. No omitir comprobaciones de seguridad para publicar.

## Discoveries

- La auditoría encontró un aviso crítico nuevo en cross-spawn 7.0.6, dependencia de compilación. Se corrigió a 7.1.2 en un commit independiente antes de publicar, sin actualizar dependencias no relacionadas.
- Corresponde MINOR v0.3.0 porque los reportes beta son funcionalidad compatible nueva, además de los fixes.
- El workflow existente publicó correctamente por borrador tras superar ambas plataformas; no hizo falta editar el workflow ni publicar manualmente.
- Engram no está disponible en esta sesión; este documento conserva el cierre y las evidencias.

## Accomplished

- Commit `94955be`: cross-spawn corregido en los dos lockfiles y prueba de regresión; `npm ci`, check, 97 pruebas, auditoría y smoke local correctos.
- Commit `de9d466`: versión 0.3.0 y notas de distribución. Push normal de cinco commits desde el estado remoto anterior (incluye las tres correcciones/funciones de la sesión previa), sin reescritura; tag anotado y autoría canónica.
- Main CI `46642279729` y publicación/tag CI `46642280002` completados correctamente: 97 pruebas por plataforma, auditoría sin vulnerabilidades, privacidad de paquetes y smoke real Windows portable/Linux AppImage con exportación y diagnóstico.
- Release pública v0.3.0 con nueve assets: cuatro descargables, dos configuraciones de compilación, fuente FFmpeg y firma, más SHA256SUMS.txt. Ocho hashes del manifiesto contrastados con digests GitHub; v0.2.0 intacta.
- Guías y seguimiento #1/#20/#21 actualizados para distinguir distribución completada de validación humana pendiente. Los issues de reporte siguen abiertos, sin afirmar que el caso original esté resuelto.

## Next Steps

- El usuario Windows debe descargar v0.3.0 y probar su exportación. Si falla, generar el informe técnico antes de cerrar/cambiar biblioteca y compartirlo tras revisarlo.
- Confirmar la versión/configuración original, revisar visualmente en equipos Windows/Linux y cerrar #20/#21 solo con esa evidencia. #2/#4 siguen abiertos.
- No queda publicación pendiente; la siguiente tarea funcional del backlog continúa siendo #19.

## Relevant Files

- `package.json`, `package-lock.json`, `pnpm-lock.yaml` — versión 0.3.0 y dependencia de compilación corregida.
- `test/distribution.test.mjs` — regresión de versión/integridad de cross-spawn.
- `docs/release-notes.md`, `docs/distribution.md` — novedades y validación nativa ampliada.
- `docs/beta-reporting.md`, `docs/roadmap.md` — disponibilidad en v0.3.0 y validaciones humanas pendientes.
- `.build/release-v0.3.0/` — evidencia de auditoría, pruebas, CI y metadatos/checksums; ignorada por Git, sin biblioteca real.

## Decisión — acceso local de audio para #19 (2026-12-03)

**What:** streaming MP3 con GET/HEAD y rangos simples, autorizado mediante una capacidad aleatoria limitada a una sola canción, emitida por POST autenticado y revocable al parar/cambiar/cerrar. La capacidad dura como máximo ocho horas; el token general de la API nunca va en la URL de audio.
**Why:** HTMLAudioElement necesita cargar/buscar audio sin exponer acceso arbitrario al disco ni descargar todo el tema como Blob en memoria.
**Where:** `app/playback.mjs`, rutas de `app/server.mjs`, pruebas de reproducción HTTP.
**Learned:** se valida fuente canónica estable, pertenencia al catálogo, MP3, tamaño, ausencia de enlaces simbólicos y descriptor de solo lectura; los streams se cierran al revocar o terminar. No se toca la música, clasificación ni historial. El renderer conserva sandbox y Node desactivado; no se amplía IPC. Engram no está disponible y esta documentación conserva las decisiones.

## Decisión — reproductor persistente y cola vigente (#19)

**What:** un HTMLAudioElement fuera del contenido de cada vista, controles etiquetados de audio y controlador independiente; biblioteca reproduce un tema y las listas avanzan con su orden actual. Las emisiones de capacidad se serializan y las respuestas antiguas se ignoran con una generación de intención.
**Why:** navegar/filtrar no debe reiniciar ni iniciar audio; pulsaciones rápidas, reordenación o borrado de un tema no deben arrancar otro incorrecto.
**Where:** `web/player.js`, integración en `web/app.js`, panel de `web/index.html`, estilos y pruebas unitarias/render aislado; guía `docs/playback.md`.
**Learned:** el bloqueo de autoplay conserva el audio preparado para reanudar con un gesto sin repetir la petición. Detener descarga el elemento y revoca el backend; no se convierte escuchar en una decisión de clasificación. El fixture existente dura solo 0,15 segundos: se añade otro tono sintético de cinco segundos para comprobar progreso/búsqueda reales, sin usar la música del usuario.

La revisión interactiva de Chrome en macOS, mediante CUA nativo (el host de pestañas no estaba disponible), comprobó con biblioteca temporal sintética: escucha individual, pausa, búsqueda con teclado, navegación entre vistas conservando estado, inicio de lista, siguiente, reordenación sin reiniciar y retirada de la canción activa con parada inmediata. Inspección visual del panel de escritorio correcta; se cerró la pestaña de prueba. No prueba salida física ni experiencia nativa de Windows/Linux. Check y 122 pruebas correctos antes del commit de interfaz.

## Decisión — validar el decodificador y controles reales antes de publicar

**What:** el smoke de los descargables usa dos MP3 sintéticos de cinco segundos, entra en una lista y verifica desde el renderer real el progreso del audio, pausa, búsqueda, navegación, anterior/siguiente, avance al final y parada/cierre. Se mantiene la exportación sintética y diagnóstico seguro.
**Why:** un GET de bytes correcto o un mock de audio no demuestran que Chromium/Electron decodifique ni que los controles y la cola funcionen en cada sistema.
**Where:** `desktop/playback-smoke.mjs`, integración de `desktop/main.mjs`, runner y verificador de paquetes, regresión de distribución y guía de CI.
**Learned:** se silencia la ventana de pruebas, no se deshabilitan sandbox, CSP ni políticas de autoplay; `executeJavaScript(..., true)` aporta el gesto de usuario de la prueba de integración. El smoke local de Electron macOS arm64 superó todas las comprobaciones; 123 pruebas y check correctos. No certifica la salida física ni sustituye escucha humana Windows/Linux.

## Corrección — auditoría de herramientas antes de v0.4.0

**What:** fijadas `minimatch` 11.0.10 y `tar` 8.0.2 para las dependencias de empaquetado, con integridades en npm/pnpm y regresión de configuración. No se actualizan las dependencias directas de Electron/builder ni se añaden dependencias de producción.
**Why:** la auditoría previa a publicar detectó avisos nuevos de severidad alta en minimatch 11.0.1 y tar 7.5.24. No se ignora la auditoría ni se publican herramientas conocidas como vulnerables.
**Where:** `package.json`, lockfiles, `pnpm-workspace.yaml`, pruebas de distribución.
**Learned:** pnpm 11 ya no lee `pnpm.overrides` de package.json; requiere configuración de workspace. Se escoge tar 8.0.2, corregido según la auditoría y con antigüedad suficiente, en lugar de la publicación reciente 8.1.0: se elimina la excepción de minimumReleaseAge que pnpm import proponía, manteniendo la política de suministro. La importación alinea también deduplicaciones de tipos/semver con el lock npm, sin nuevas versiones ajenas al grafo fijado.

Con las herramientas corregidas se verificaron instalación npm reproducible, lock pnpm congelado sin excepciones de antigüedad, auditoría con cero vulnerabilidades, 124 pruebas y empaquetado local macOS arm64. El paquete ASAR no contiene música/catálogos ni docs de sesión y sí contiene reproductor/backend/helper; su ejecutable real superó decodificación, controles y cola además de exportación/diagnóstico. Se conserva Electron 45.5.0 y electron-builder 26.18.0.

## Decisión — publicar v0.4.0 con reproducción integrada

**What:** nueva versión menor 0.4.0, con commit de versión independiente y publicación por tag SemVer mediante el workflow Windows/Linux existente.
**Why:** el usuario pide implementar y desplegar #19; es una nueva función compatible, sin migración del catálogo ni sobrescritura de versiones anteriores.
**Where:** versiones raíz de `package.json`/`package-lock.json`, notas, documentación de distribución/roadmap y GitHub Releases. El lock pnpm no contiene la versión del paquete raíz.
**Learned:** se publicará solo después de comprobar ambos descargables reales con el smoke ampliado. La prueba interactiva local es macOS/Chrome, no una escucha física Windows/Linux; esa parte de #19 y #2/#5 seguirá explícita como validación humana pendiente. La licencia sigue UNLICENSED: no se mezcla esa decisión jurídica todavía abierta con esta implementación.

## Corrección — intención del botón Escuchar lista

**What:** el inicio de lista reserva su generación dentro del controlador antes de obtener las canciones, igual que la escucha individual; el primer tema disponible se elige dentro de esa operación serializada.
**Why:** la revisión detectó que un GET lento del botón de lista podía terminar después de otra elección y pisar la intención más reciente del usuario.
**Where:** `web/player.js`, acción `play-list` y regresiones de carga concurrente/lista vacía.
**Learned:** la protección contra respuestas antiguas debe incluir la petición previa de la lista, no solo la emisión de la dirección de audio. No se toca el backend ni el catálogo.

## Corrección — rechazar archivos especiales antes de abrir audio

**What:** se comprueba que la entrada de audio sea un archivo regular antes de abrirla y se añade O_NONBLOCK cuando está disponible, además de O_RDONLY/O_NOFOLLOW.
**Why:** un archivo sustituido localmente por un FIFO con extensión MP3 no debe dejar una apertura esperando indefinidamente ni bloquear el cierre del servidor.
**Where:** `app/playback.mjs` y prueba temporal de directorio/FIFO (la parte FIFO solo en POSIX).
**Learned:** comprobar isFile después de open no basta para archivos especiales. No se crean enlaces, pipes ni archivos en la biblioteca real; la regresión usa únicamente el workspace temporal.

## Corrección CI — flags de lectura portables

La ejecución `47132298330` pasó Linux, incluido su AppImage y reproducción real, pero Windows rechazó las aperturas de audio en las pruebas HTTP antes de empaquetar. Se restringen O_NOFOLLOW/O_NONBLOCK a POSIX: Node solo documenta un subconjunto de flags disponible en Windows. Se conservan en Windows las comprobaciones lstat/realpath, archivo regular y descriptor, con apertura solo lectura. La regresión inyecta constantes de plataforma; si una apertura de fixture Windows falla, las pruebas aportan únicamente booleanos de contrato (sin rutas ni audio) para distinguir flags, raíz e identidad. No se relajan las aserciones de reproducción.

Se unifica además la raíz inicial con `realpathSync.native`, el equivalente síncrono de la resolución nativa usada por las promesas de filesystem y por el escáner. La comparación anterior mezclaba implementaciones de canonicalización (relevante para nombres cortos 8.3/casing Windows). Se prueba el contrato de igualdad de raíz explícitamente, manteniendo el rechazo a cambios de fuente; no se sustituye por una comparación permisiva de prefijos.

## Corrección — progreso con el control de posición enfocado

**What:** el slider refleja el tiempo actual también cuando conserva el foco después de buscar; no se sustituye el nodo ni se pierde el foco.
**Why:** usar el foco como señal de arrastre hacía que el indicador quedase congelado mientras el audio continuaba, con value y aria-valuetext incoherentes.
**Where:** `web/app.js` y regresión de render/estado con el input enfocado.
**Learned:** el foco por teclado no equivale a interacción de arrastre. La prueba nativa de main `47133891740` ya pasó Windows/Linux con decodificación y todos los controles; el tag de publicación volverá a exigirlos sobre esta corrección final.


## Goal

Implementar y desplegar el reproductor integrado (#19) en descargables públicos Windows/Linux, manteniendo originales y datos locales intactos.

## Instructions

- Commits atómicos por cambio lógico; check y tests obligatorios para código.
- `src/` contiene música original: no modificar ni versionar. Las pruebas usan MP3 sintéticos y directorios temporales.
- No reescribir historial ni cambiar identidad Git; push/release sí solicitados explícitamente.
- Licencia no se cambia en este alcance; la licencia comercial/no comercial sigue pendiente de decisión separada.

## Discoveries

- CI en descargables empaquetados verificó decodificación MP3 real y pausa, búsqueda, navegación, orden/cola y parada en Windows y Linux. Esto no sustituye comprobar salida física y experiencia humana en los equipos de prueba.
- La capacidad de audio es efímera y limitada a una pista del catálogo; el endpoint no expone rutas arbitrarias ni el token general. El reproductor no escribe originales ni modifica historial/clasificación.
- El tag `v0.4.0` apunta a `a485bdb9b91c62101eb58625a721089258bd164b`; el release quedó público con 9 assets, checksum de los 8 assets comparado con los digests de GitHub. Se comprobó que los 9 assets anteriores de v0.3.0 mantienen IDs, tamaños, digests y marcas de actualización.
- El índice Engram no está habilitado en las herramientas de esta sesión; este documento guarda la continuidad.

## Accomplished

- Implementación backend/web, controles persistentes, integración UI, documentación y pruebas del reproductor.
- Reforzadas dependencias de empaquetado `minimatch`/`tar`; `npm audit` sin vulnerabilidades. `npm run check` y `npm test`: 130 pruebas pasan.
- Publicado `v0.4.0` con instalador/portable Windows, AppImage/deb Linux, fuentes/configuración FFmpeg y SHA256SUMS. CI tag `47135729584` y CI main `47135721929` finalizaron correctamente.
- Commits de implementación (en orden): `3d47aa2`, `58251a3`, `8be706c`, `870f15b`, `364dcea`, `dca8c05`, `3f46f24`, `f0bced9`, `830975c`, `a485bdb`.
- Publicación: https://github.com/CrisKrus/la-previa-music/releases/tag/v0.4.0.

## Next Steps

- Mantener #19 abierto únicamente para completar QA humana de salida de sonido/controles en equipos Windows/Linux; los descargables ya están publicados.
- Continuar con validación en uso real (#2, #5) y no cerrar #20/#21 hasta contar con evidencia del usuario Windows sobre el caso original.
- Resolver la licencia en una tarea separada; no quedó modificada en v0.4.0.

## Relevant Files

- `app/playback.mjs`, `app/server.mjs` — streaming local de solo lectura y autorización efímera.
- `web/player.js`, `web/app.js`, `web/index.html`, `web/styles.css` — controlador, controles persistentes e interfaz.
- `desktop/playback-smoke.mjs`, `test/playback-http.test.mjs`, `test/player.test.mjs`, `test/fixtures/playback.mp3` — verificación real con audio sintético.
- `docs/playback.md`, `docs/roadmap.md`, `docs/project-state.md` — guía, estado del roadmap y continuidad de proyecto.

## Goal

Continuar el desarrollo sin esperar a la prueba externa de Windows; abordar el siguiente pendiente técnico del roadmap (#6: identidad al mover/renombrar pistas).

## Instructions

- El usuario de Windows todavía no ha podido probar la app; seguir desarrollando mientras llega esa evidencia.
- Las validaciones humanas #2, #4, #19, #20 y #21 permanecen abiertas y no bloquean tareas de código.
- Cada cambio lógico lleva su propio commit tras `npm run check` y `npm test`; no modificar ni versionar `src/` ni datos musicales.
- No hacer push ni publicar una versión sin solicitud explícita; la implementación queda local hasta decidir el siguiente paso de publicación.

## Discoveries

- SHA-256 completo permite reconocer una ruta nueva como movimiento solo cuando el hash es único en el catálogo y hay una única ruta nueva/modificada con el mismo contenido.
- Para evitar atribuciones incorrectas, un hash duplicado en el catálogo o múltiples destinos candidatos no dispara una reconciliación automática. Un movimiento con ruta reutilizada y un intercambio de rutas requieren staging transaccional para respetar `UNIQUE(path)`.
- Si se reutiliza el ID determinista asociado a la ruta anterior después de mover esa pista, la nueva canción que ocupa esa ruta necesita UUID para evitar colisión de ID.
- Node 20 está en `/usr/local/bin` en este entorno y no soporta `node:sqlite`; usar Node 24 explícitamente con `PATH="$HOME/.nvm/versions/node/v24.14.0/bin:$PATH"` para pruebas.
- Engram no está habilitado en las herramientas de esta sesión; esta nota conserva la continuidad.

## Accomplished

- `app/scanner.mjs` detecta movimientos inequívocos por hash, conserva ID/relaciones, y reconcilia ciclos de rutas en transacción.
- Pruebas cubren conservación de clasificación/listas/historial, hashes duplicados y varios destinos, contenido cambiado, ruta reutilizada e intercambio de rutas.
- `docs/data.md` documenta los criterios y limitaciones; `docs/roadmap.md` refleja que #6 sigue aunque la beta esté pendiente.
- `npm run check` correcto; `npm test`: 136 pasan, 0 fallan.

## Next Steps

- Revisar el diff, crear el commit atómico de #6 y comprobar estado limpio. No hacer push todavía sin autorización explícita.
- Tras integrar #6, continuar con #7; luego #8 antes de #9. #13 se puede investigar aparte y #10–#12 esperan revisión de clasificación #3.
- Mantener #2/#4/#19/#20/#21 abiertos hasta recibir pruebas reales; no interpretar silencio como aprobación.

## Relevant Files

- `app/scanner.mjs` — escaneo incremental y reconciliación conservadora de rutas por SHA-256.
- `test/scanner.test.mjs` — casos sintéticos de movimiento, duplicados, cambios y rutas reutilizadas.
- `docs/data.md`, `docs/roadmap.md` — límites de identidad y orden de trabajo mientras continúa la beta.

## Goal

Continuar el backlog con PRs pequeñas por issue; implementar paginación completa y estable del historial (#7) después de preparar la PR #6.

## Instructions

- El usuario pidió crear PRs por cambio y documentar cada issue resuelto; autorización para subir ramas y abrir PRs.
- Mantener una PR por issue; la PR #7 se apila sobre #6 mientras #6 no esté fusionada y deberá retargetearse a `main` tras su merge.
- No cerrar issues hasta que el cambio esté fusionado; añadir a cada issue un comentario con PR, alcance y pruebas.
- `npm run check` y `npm test` para cada cambio de código; commits atómicos y mensajes específicos.
- No esperar la prueba de Windows para avanzar con desarrollo; los issues de validación humana permanecen abiertos.

## Discoveries

- El orden `(created_at DESC, rowid DESC)` aporta desempate estable incluso cuando muchas decisiones comparten el mismo instante.
- Un cursor de keyset por sí solo no congela los resultados si el reloj de sistema cambia o se insertan filas retrodatadas; incluir el `snapshotRowid` inicial excluye toda inserción posterior durante esa navegación.
- `Catalog.history()` tenía consumidores internos/tests que esperan un array; se conserva ese contrato para llamadas sin opciones y se añade respuesta paginada para la API con opciones explícitas.
- Engram no está habilitado; la continuidad queda registrada aquí.

## Accomplished

- PR #22 creada para #6: https://github.com/CrisKrus/la-previa-music/pull/22. Incluye reconciliación conservadora de rutas por SHA-256, documentación y pruebas; comentario de avance añadido al issue #6. PR pendiente de revisión/merge.
- #7 implementado localmente: API y catálogo con cursor limitado, orden estable, snapshot por rowid y validación de límites/cursor; UI «Cargar más decisiones» con estado de carga/error accesible.
- Documentación de uso y pruebas de 1.205 filas sintéticas, inserciones concurrentes/retrodatadas, API y UI actualizadas.
- `npm run check` correcto; `npm test`: 140 pruebas pasan, 0 fallan antes de ampliar el fixture del historial a 1.205.

## Next Steps

- Reejecutar `npm run check` y `npm test` tras el último ajuste del fixture, revisar diff y crear commit #7.
- Subir rama apilada y abrir PR #23 para #7 contra la rama de #6; comentar el issue #7 con la PR y pruebas.
- Revisar checks de #22/#23. Tras fusionar #22, cambiar base de #23 a `main`; no fusionar sin aprobación del propietario.
- Después de #7, seguir #8; luego #9. #13 se puede decidir en paralelo; #10–#12 tras revisar clasificación #3.

## Relevant Files

- `app/catalog.mjs`, `app/server.mjs` — paginación de keyset y endpoint de historial.
- `web/app.js`, `web/styles.css` — navegación por páginas en la vista Aprendizaje.
- `test/catalog.test.mjs`, `test/server.test.mjs`, `test/frontend.test.mjs` — pruebas de orden, API y UI.
- `docs/usage.md` — guía actualizada del historial paginado.
## Corrección de CI — glob en herramientas de empaquetado (2026-12-10)

**What:** fijado `glob@14.0.6` mediante overrides de npm/pnpm para resolver `GHSA-c6wh-w8c3-cv3g`, que hizo fallar la auditoría de la PR #22 al afectar `glob@7.2.3` transitivo de las herramientas. La versión corregida indicada por el mantenedor es 14.0.6; mantener la auditoría, no ignorarla.
**Why:** el workflow ejecuta `npm audit --audit-level=moderate`; el nuevo advisory apareció después de la publicación v0.4.0 y bloqueaba las PRs aunque el código de aplicación no añadiera dependencias.
**Where:** `package.json`, `package-lock.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` y regresión de `test/distribution.test.mjs`.
**Learned:** el cambio es de versión mayor respecto al glob antiguo; `npm ci`, las pruebas, el empaquetado local Electron y smoke real con audio comprobaron que los consumidores actuales siguen funcionando. Auditoría local: 0 vulnerabilidades.


## Goal

Continuar el backlog con una PR por issue; implementar cancelación segura de exportaciones (#8) y documentar alcance, límites y pruebas en su issue y en la guía del producto.

## Instructions

- El usuario pidió crear PRs por cambio y documentar cada issue resuelto. Las PRs #22 (#6), #23 (#7) y la nueva #8 son secuenciales; no fusionar sin autorización.
- Mantener abiertas las validaciones humanas Windows/Linux pendientes; seguir con desarrollo en paralelo.
- Ejecutar `npm run check` y `npm test` con Node 24, crear commit atómico y abrir PR por issue.

## Discoveries

- Cancelar durante un archivo debe permitir que esa operación concluya; nunca borrar el posible parcial ni continuar con la siguiente pista. Un fallo concurrente prevalece sobre la etiqueta cancelada, pero las copias anteriores y parciales se conservan.
- Los mensajes de error del sistema de archivos pueden contener rutas personales; la interfaz debe mostrar códigos estables y texto genérico, no `Error.message`.
- Las PRs #22 y #23 tienen builds Linux y fuentes en verde; builds Windows aún pendientes en Actions al revisar.

## Accomplished

- Implementada cancelación desde API/UI, con doble orden idempotente, cancelación previa al inicio, límites seguros, sin M3U/manifiesto engañoso, y diagnóstico sin datos sensibles.
- Documentado el comportamiento en `docs/export.md`; añadidas pruebas de exporter, API, interfaz y fallo concurrente.
- `npm run check` correcto; `npm test`: 145 pasan, 0 fallan; `git diff --check` correcto.
- PR #8 aún por crear desde `feat/8-export-cancel`, apilada sobre `feat/7-history-pagination`.

## Next Steps

- Revisar y commitear los cambios #8, subir rama, crear PR contra `feat/7-history-pagination` y comentar #8 con alcance/pruebas.
- Comprobar checks en PR #22 y #23; builds Windows seguían en curso. Tras integrar el padre, retargetear los siguientes PRs a `main`; no cerrar issues antes del merge.
- Luego continuar con #9; mantener #2/#4/#19/#20/#21 abiertos hasta recibir evidencia de beta humana.

## Relevant Files

- `app/exporter.mjs`, `app/server.mjs`, `app/diagnostics.mjs` — estado y operación segura de cancelación.
- `web/app.js` — botón y estados de cancelar copia.
- `test/exporter.test.mjs`, `test/server.test.mjs`, `test/frontend.test.mjs` — regresiones.
- `docs/export.md`, `docs/roadmap.md` — semántica y orden de trabajo.


## Goal

Implementar la reanudación verificada de exportaciones interrumpidas (#9), con registro local en destino, vista previa explícita y sin sobrescribir ni borrar archivos.

## Instructions

- El usuario pidió continuar con la tarea siguiente. Mantener PR por issue, documentación y comentario en GitHub; commits atómicos tras validación.
- #9 depende de #8; la rama #9 se apila sobre `feat/8-export-cancel` mientras PR #24 espera CI/revisión. No fusionar PRs sin aprobación.
- No versionar audio ni datos reales; probar solo con fixtures temporales.

## Discoveries

- Reanudar con seguridad requiere un marcador de progreso en el propio destino, con rutas relativas, firma de selección, destino y hashes; antes de omitir archivos existentes se recalcula y compara su SHA-256 con la fuente registrada.
- Parciales no registrados, salidas alteradas y cambios de selección deben seguir siendo conflictos para revisión manual; nunca se limpian automáticamente.
- PR #24 build Linux pasó; Windows estaba pendiente al inicio de #9.

## Accomplished

- En rama `feat/9-resume-export` se implementa checkpoint versionado en destino, revalidación de coincidencia fuente/selección y huellas de copias completas, UI de vista previa y botón Reanudar, documentación y prueba de reinicio/corrupción posterior.
- `npm run check` y pruebas de `test/exporter.test.mjs` pasan; falta ampliar regresiones, ejecutar suite completa y revisar/commitear.

## Next Steps

- Revisar edge cases de M3U/errores/selección y añadir pruebas de reanudación bloqueada por parciales o por checkpoint ajeno; luego ejecutar toda la suite.
- Actualizar `docs/export.md` y roadmap final; commit #9, push, abrir PR contra #8, comentar issue #9.
- Al integrar #8, retargetear #9 a `main`; dejar issue #9 abierto hasta merge.

## Relevant Files

- `app/exporter.mjs` — checkpoint persistente, validación de outputs y omisión segura de archivos verificados.
- `web/app.js` — vista previa y acción de reanudar.
- `test/exporter.test.mjs` — cancelación, reinicio y verificación de huellas.
- `docs/export.md`, `docs/roadmap.md` — semántica y orden.
