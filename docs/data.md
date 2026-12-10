# Datos, bibliotecas y copias de seguridad

[Índice de documentación](README.md)

## Aplicación de escritorio

El catálogo se guarda en el directorio de datos del usuario que proporciona Electron, separado por carpeta de música. Abre **Archivo → Abrir carpeta de datos** para localizarlo; allí están `settings.json` y `catalogs/<hash-de-fuente>/` con SQLite y backups. No se guarda en el instalador ni dentro de la música.

Cambiar de fuente no borra el catálogo anterior. Si una unidad guardada está desconectada al arrancar, no se marca ausente su catálogo: conecta la unidad y vuelve a elegir su carpeta. El modo escritorio no importa automáticamente el catálogo de desarrollo de `data/`.

Para respaldar el escritorio, cierra la aplicación y copia **todo su directorio de datos**, además de tu carpeta de música. Conserva ambas cosas: SQLite no contiene los archivos musicales.

## Modo web desde el código

- `src/`: música original. Se trata como **solo lectura**. No contiene código de la aplicación.
- `data/library.sqlite`: inventario, medidas acústicas, propuestas, verificaciones, fiestas, listas y decisiones. El esquema v2 añadió la caché de audio; el v3 incorpora la relación muchos-a-muchos `event_playlists`, sin borrar datos existentes.
- La base de datos usa WAL; puede tener archivos `-wal` y `-shm` mientras la app está abierta.
- **Para hacer una copia de seguridad, detén la aplicación y copia `data/` junto con tu música.** No borres la base de datos: perderías la organización, no los MP3.
- Se ignoran archivos ocultos y enlaces simbólicos al importar. Las ausencias se marcan; no se eliminan tus listas ni verificaciones.
- La identidad inicial del archivo se basa en su ruta relativa. Al actualizar la biblioteca, los movimientos inequívocos se vinculan por SHA-256 completo si la huella aparece una sola vez en el catálogo y hay una única ruta nueva/modificada con esos bytes. Se conserva el ID y, por ello, verificaciones, historial y pertenencias a listas. Si hay huellas duplicadas o varios destinos candidatos, no se reasigna automáticamente por hash; cuando la ruta anterior ya no existe, esa entrada queda ausente y la nueva se importa por separado para que puedas revisarlas. Una copia idéntica añadida tras borrar la original no puede distinguirse de un movimiento solo por los bytes; si no estás seguro, conserva ambas entradas y verifica manualmente.
- La huella SHA-256 identifica duplicados **de archivo completo**; no detecta la misma grabación con diferentes etiquetas o calidad.

Para usar fuentes o catálogos alternativos en modo web, consulta [desarrollo y configuración](development.md#configuración).
