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
