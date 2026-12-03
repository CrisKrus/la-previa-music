# Arquitectura y seguridad

[Índice de documentación](README.md)

## Backend y frontend

Aplicación local-first: backend HTTP y SQLite integrada de Node.js 24, herramientas ffprobe/ffmpeg y frontend HTML/CSS/JS sin framework. El backend no tiene dependencias npm de producción. La variante web usa Node y herramientas instaladas; Electron incorpora esos runtimes en los descargables.

El código vive en `app/`, `web/` y `desktop/`. `src/` es exclusivamente música original de solo lectura; no es un directorio de código. El estado mutable vive en `data/` en modo web o en el directorio de datos de Electron en escritorio.

## Acceso local

Solo se escucha en `127.0.0.1`: puerto 4317 configurable en modo web y puerto aleatorio en escritorio. Se validan Host/Origin y un token por ejecución para la API, con CSP y rutas estáticas limitadas. No se publica un servicio en la red. El acceso de reproducción usa una capacidad aleatoria limitada a una canción y a la sesión local, sin rutas arbitrarias ni token general en la URL. La interfaz no carga fuentes, scripts o imágenes externos; la clasificación no envía audio ni metadatos a servicios externos.

## Escritorio

Electron ejecuta el backend dentro de su proceso principal, aprovechando su Node.js/SQLite integrado. El renderer mantiene sandbox, aislamiento de contexto y Node desactivado. Se deniegan permisos, ventanas externas y navegación fuera del origen esperado; el puente IPC solo permite selectores nativos de carpetas con validación de frame/origen.

Los catálogos se separan por una huella de la ruta de origen. El empaquetado usa una lista explícita: no incluye música, SQLite, backups, tests ni el registro de sesiones. Las licencias de terceros necesarias sí acompañan a la aplicación.

## Modelo y operaciones

- Propuestas con evidencia separadas de clasificaciones humanas verificadas; revisión e historial en transacciones.
- Listas compartidas mediante `event_playlists` (muchos-a-muchos), sin duplicar canciones, orden ni señales de aprendizaje.
- Aprendizaje inicial interpretable por artista/género, intención y adyacencias; pertenecer a una lista no verifica un género global.
- Exportación por plan efímero, validación de cambios/conflictos/espacio y copia exclusiva, sin sobrescritura ni limpieza destructiva.

Consulta [clasificación](classification.md), [datos y migraciones](data.md), [exportación](export.md) y el [registro histórico de decisiones](project-state.md).

Referencias: [SQLite de Node.js](https://nodejs.org/api/sqlite.html), [ffprobe](https://ffmpeg.org/ffprobe.html), [ffmpeg](https://ffmpeg.org/ffmpeg.html) y [VACUUM INTO de SQLite](https://www.sqlite.org/lang_vacuum.html).
