# Desarrollo y configuración

[Índice de documentación](README.md)

Requisitos: **Node.js 24.x**, **ffprobe** y **ffmpeg** en el `PATH`. Node 24 puede mostrar un aviso de que su módulo SQLite es experimental; es esperado.

```sh
npm start
```

Abre **http://127.0.0.1:4317**. Para parar, `Ctrl+C` en la terminal. No hay dependencias npm de ejecución ni es necesario ejecutar un proceso de build.

Una instalación nueva empieza vacía. Añade tu música a `src/` (ignorado por Git) y pulsa **Actualizar biblioteca**. También puedes importar desde terminal:

```sh
npm run scan
```

Para reconstruir la clasificación inicial de canciones ya importadas (mide el audio solo cuando no hay caché válida):

```sh
npm run classify
```

Este comando crea una copia de seguridad del catálogo en `data/backups/`, conserva las clasificaciones verificadas y guarda un informe en `data/classification-report.json` además de las propuestas por canción en SQLite. Las nuevas incorporaciones reciben la misma clasificación durante el escaneo normal.

No ejecutes el importador/clasificador de terminal y el análisis de la interfaz a la vez. La app impide dos análisis dentro de su propio proceso.

## Escritorio en desarrollo

```sh
npm ci
npm run desktop
```

Se pueden utilizar ffmpeg/ffprobe del PATH. Para fabricar descargables autocontenidos, consulta [compilación y publicación](distribution.md).

## Configuración

```sh
PORT=4318 npm start
MUSIC_SOURCE="/ruta/a/mi/musica" DATA_DIR="/ruta/a/otro/catalogo" npm start
```

Una base de datos queda vinculada a una fuente. Para otra biblioteca usa otro `DATA_DIR`. La fuente predeterminada `src/` se resuelve con respecto al proyecto, no a la terminal.

`FFMPEG_PATH` y `FFPROBE_PATH` permiten elegir ejecutables multimedia explícitamente, incluidas rutas con espacios. Sin estas variables se usa el PATH. En los paquetes de escritorio se seleccionan los ejecutables incluidos.

Los ejemplos de variables anteriores usan sintaxis de shell Unix; en PowerShell configura `$env:NOMBRE = "valor"` antes de `npm start`.

## Validación

```sh
npm run check
npm test
```

Las pruebas usan directorios temporales y un tono MP3 sintético en `test/fixtures/`; **no utilizan ni modifican tu biblioteca**. Cubren clasificación, aprendizaje, undo, fechas, escaneo real con ffprobe, persistencia, API, seguridad local y exportaciones reales de prueba. Los tests de interfaz verifican el HTML generado en un entorno aislado; no sustituyen una comprobación visual en navegador.

Los cambios se registran mediante [commits atómicos e identidad canónica](repository-maintenance.md); consulta también las instrucciones de [AGENTS.md](../AGENTS.md).

### Lockfiles y herramientas de empaquetado

CI utiliza `npm ci`; conserva también `pnpm-lock.yaml` cuando cambies dependencias. Los overrides de seguridad se fijan en `package.json` para npm y en `pnpm-workspace.yaml` para pnpm (pnpm 11 no lee `pnpm.overrides` de package.json). No añadas exclusiones de antigüedad de paquetes ni omitas auditorías para forzar una publicación. Comprueba ambos grafos y el empaquetado real cuando cambie una herramienta de compilación.
