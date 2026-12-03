# Instrucciones para trabajar en La Previa

## Commits atómicos — instrucción explícita del usuario

- **Crear un commit al terminar cada cambio o ajuste lógico**, después de validarlo. No acumular cambios independientes hasta el final de la sesión.
- Cada commit debe tener un único propósito y ser coherente por sí mismo. Incluir en él la implementación, sus pruebas y la documentación directamente relacionada.
- No dividir artificialmente por archivos si eso deja commits rotos o incompletos. No inventar ni reconstruir un historial de cambios que no se registró.
- Antes de commitear, revisar `git status`, el diff y lo que se va a añadir. Añadir rutas o fragmentos explícitos; no incluir cambios ajenos sin revisarlos.
- Para cambios de código, ejecutar `npm run check` y `npm test`. Para cambios solo de documentación, ejecutar al menos `git diff --check`. Indicar cualquier verificación que no haya sido posible.
- Usar mensajes claros con un tipo como `feat`, `fix`, `refactor`, `test`, `docs` o `chore` y una descripción concreta del propósito.
- No reescribir commits existentes, cambiar la identidad de Git ni hacer push salvo que el usuario lo solicite.
- Antes de cerrar una tarea, comprobar y comunicar los commits creados y si queda trabajo pendiente de commitear.

## Datos locales y seguridad

- `src/` es la biblioteca musical original, no código. No modificarla ni añadirla a Git.
- No versionar SQLite, backups, informes de la biblioteca, logs ni `node_modules/`; respetar `.gitignore`.
- `test/fixtures/tone.mp3` y `test/fixtures/playback.mp3` son muestras sintéticas de pruebas y sí forman parte del código versionado.
- Las pruebas deben usar datos simulados o directorios temporales, no alterar las listas o clasificaciones reales del usuario.

## Contexto del proyecto

- Consultar `README.md` para ejecutar y probar la aplicación.
- Consultar `docs/project-state.md` para las decisiones previas, limitaciones conocidas y continuidad del trabajo.

## Identidad del propietario

- La identidad canónica de este repositorio es `Cristian Suarez <11683316+CrisKrus@users.noreply.github.com>` (`CrisKrus`). Mantenerla en los commits del propietario; no volver al correo inferido del ordenador.
- El 29/11/2026 el usuario solicitó explícitamente unificar la autoría histórica. Esa normalización es una excepción puntual: no autoriza futuras reescrituras de historial sin petición.
