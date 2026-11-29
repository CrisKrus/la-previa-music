# Mantenimiento del repositorio

[Índice de documentación](README.md)

## Identidad de Git

Los commits de este repositorio pertenecen a **Cristian Suarez (`CrisKrus`)**, con el correo privado de GitHub `11683316+CrisKrus@users.noreply.github.com`.

Se ha fijado la identidad **solo en la configuración local de este repositorio**, sin cambiar la configuración global ni otros proyectos:

```sh
git config --local user.name "Cristian Suarez"
git config --local user.email "11683316+CrisKrus@users.noreply.github.com"
```

El 29 de noviembre de 2026 se normalizaron autor, committer y tagger de los 15 commits iniciales y del tag `v0.2.0`, a petición del propietario. Se conservaron árboles de archivos, mensajes, fechas y estructura del historial; cambiaron los hashes. Los hashes anteriores citados en el [registro histórico](project-state.md) corresponden a la historia anterior a esta normalización.

La copia de recuperación y el mapa de hashes se guardan exclusivamente en `.build/identity-backup/`, ignorado por Git. `.mailmap` también reconoce la identidad local anterior. No se han modificado los binarios ya publicados: su código fuente y versión no cambiaron.

Si tienes un clon anterior a la normalización, conserva primero cualquier trabajo local y vuelve a clonar el repositorio para evitar mezclar las dos historias. No fusiones la historia antigua sobre `main`.

Referencia: [correo privado y atribución de commits en GitHub](https://docs.github.com/en/account-and-profile/reference/email-addresses-reference).

## Diagnóstico de CI/CD (2026-11-29)

La ejecución fallida `46138284435` tenía dos aserciones Windows no portables: una esperaba LF en un checkout CRLF y otra esperaba el extractor Unix. Ambas se corrigieron después; las ejecuciones [de main](https://github.com/CrisKrus/la-previa-music/actions/runs/46138663884) y [de v0.2.0](https://github.com/CrisKrus/la-previa-music/actions/runs/46139281371) terminaron correctamente, incluyendo los descargables reales. No se ha borrado ni ocultado el historial de fallos.

Se refuerza el workflow con validación estricta SemVer previa a la compilación y publicación recuperable: primero se crea un borrador, se suben los archivos y después se hace público. Reintentar un borrador recupera la subida; reintentar una versión ya pública no sustituye sus binarios. Solo un HTTP 404 significa «release inexistente»: un error de autenticación o de servicio falla explícitamente.

Los tags y títulos de release usan únicamente `vX.Y.Z` (o un sufijo SemVer de prerelease); el título de la release existente se ha corregido a `v0.2.0`. Los nombres de los ejecutables siguen incluyendo el producto, plataforma y arquitectura para identificar las descargas.

Durante la normalización de identidad se deshabilitó temporalmente el workflow para no reconstruir una release existente y se reactivó inmediatamente tras el push protegido con `--force-with-lease`.
