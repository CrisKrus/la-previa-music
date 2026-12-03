# Compilación, versiones y CI/CD

[Índice de documentación](README.md)

## Compilar un descargable autocontenido

Requiere Node.js 24, dependencias de desarrollo y una cadena de compilación nativa. Los usuarios de los descargables **no necesitan** esas herramientas.

```sh
npm ci
npm run media:fetch
bash scripts/build-ffmpeg.sh linux x64
npm run dist
```

Para Windows usa MSYS2 MINGW64 con `make`, `diffutils` y `mingw-w64-x86_64-gcc`, además de 7-Zip, y cambia la orden de compilación a `bash scripts/build-ffmpeg.sh win32 x64`. Empaqueta en el sistema de destino. La salida queda en `dist/`.

FFmpeg/ffprobe 8.1.3 se construyen de fuente oficial sin GPL/nonfree ni códecs externos, verificando un SHA-256 fijado. En CI se verifica también la firma PGP original y se comparte ese archivo entre las dos plataformas. Se incluyen licencias y configuración de compilación; la fuente exacta y firma acompañan a los binarios de cada release. Véanse los [avisos de terceros](third-party-notices.md).

El empaquetado solo incluye el código y recursos permitidos. `src/`, `data/`, backups, logs y documentación de sesiones quedan fuera. La documentación legal se copia desde `docs/third-party-notices.md` como `resources/THIRD_PARTY_NOTICES.md` dentro del paquete.

## Versiones SemVer

Tags y títulos de GitHub Releases usan **solo `vX.Y.Z`**, por ejemplo `v0.2.0`, sin «La Previa» delante. `package.json` contiene `X.Y.Z`, sin `v`. Se admite un sufijo SemVer como `v0.3.0-rc.1`; se publica como prerelease.

- **PATCH:** correcciones compatibles.
- **MINOR:** funcionalidad compatible nueva.
- **MAJOR:** cambios incompatibles. Durante `0.y.z` el producto sigue en desarrollo inicial; los cambios de formato/compatibilidad deben documentarse expresamente.
- No se sustituyen los binarios de una versión pública: cualquier cambio distribuido requiere una versión nueva.

Para publicar:

1. Actualiza `package.json`, `package-lock.json` y `pnpm-lock.yaml` a la versión elegida y documenta los cambios/requisitos en [las notas de distribución](release-notes.md).
2. Ejecuta `npm run check` y `npm test`; revisa y crea un commit atómico.
3. Sube el commit a `main`, crea un tag anotado coincidente y súbelo:

   ```sh
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin main
   git push origin vX.Y.Z
   ```

4. Espera los jobs de ambas plataformas y comprueba la release, sus archivos y `SHA256SUMS.txt`.

Los nombres de los descargables sí conservan producto, plataforma y arquitectura para evitar confusiones.

## GitHub Actions

El [workflow Build desktop](../.github/workflows/desktop.yml) se ejecuta con push a `main`, pull requests, tags `v*` y ejecución manual. Los tags inválidos o distintos de `package.json` fallan antes de descargar/compilar FFmpeg.

1. **sources:** valida SemVer, obtiene fuente FFmpeg, verifica SHA-256 y firma PGP.
2. **build:** compila en Windows Server 2022 y Ubuntu 22.04, comprueba sintaxis, pruebas y auditoría npm, genera los paquetes y verifica su contenido. Arranca el portable Windows y el AppImage Linux con una biblioteca temporal; importa, analiza y exporta audio sintético y comprueba el informe técnico sin datos del catálogo. Además decodifica dos MP3 en el renderer real y verifica progreso, pausa, búsqueda, navegación, anterior/siguiente, avance automático y parada/cierre; solo se silencia la ventana de pruebas para evitar tonos audibles.
3. **release:** solo para tags y si ambas plataformas pasan. Genera checksums, crea un borrador, sube archivos y finalmente lo publica con el título exacto del tag. Un reintento recupera un borrador; una release ya pública se conserva sin sobrescribir assets. Los errores distintos de HTTP 404 no se ignoran.

Las acciones están fijadas por SHA y el permiso de escritura se limita al job de publicación. Los artefactos de compilación se conservan 14 días; la fuente intermedia verificada, 7 días. La release pública no depende de esa caducidad.

La prueba de arranque no equivale a QA visual completo ni certifica todos los equipos, distribuciones o arquitecturas. Windows/Linux x64 son los objetivos actuales; no hay firma comercial ni binarios ARM/32 bits.

El [diagnóstico de los fallos históricos y la normalización Git](repository-maintenance.md) se mantiene separado de estas instrucciones.
