# Guía de uso

[Índice de documentación](README.md)

1. **Biblioteca:** buscar sin distinguir acentos; filtrar por género, década, energía, función, etiqueta especial y verificación, incidencias y duplicados exactos. Seleccionar hasta 100 canciones para añadirlas a una lista o aceptar sus propuestas.
2. **Por revisar:** consultar la propuesta, su evidencia y confianza. Aceptar o corregir géneros, energía, funciones, etiquetas y notas. Los campos sin evidencia permanecen vacíos.
3. **Fiestas:** crear y editar celebraciones con **fecha obligatoria**, público y notas.
4. **Mis listas:** crear y editar listas independientes o compartidas entre varias fiestas, sin duplicarlas. Cada lista tiene **su propia fecha obligatoria**, intención y notas. Se puede filtrar por mes y ordenar por fecha. Una canción puede aparecer en varias listas sin duplicarse en la fuente.
5. **Orden:** añadir, quitar y subir/bajar temas. Los cambios se guardan y pueden deshacerse.
6. **Exportación:** elegir un directorio existente o un dispositivo montado (en macOS, `/Volumes`). Puedes crear una carpeta desde el selector. Revisar estructura, copias, espacio y conflictos antes de confirmar la copia.
7. **Aprendizaje:** consultar todas las decisiones en páginas de hasta 50 y deshacer cambios. Usa **Cargar más decisiones** para seguir recorriendo el historial; cada página está ordenada de más reciente a más antigua. Las decisiones nuevas que aparezcan durante la navegación se mostrarán al volver a cargar el historial. Deshaz primero los cambios posteriores del mismo tema o lista.

### Reutilizar una lista en varias fiestas

- **Desde una fiesta:** arriba se muestran sus listas actuales. Debajo está **Explorar listas creadas**, con tarjetas similares, scroll propio y búsqueda por nombre, intención o fecha. Marca una o varias y pulsa **Añadir listas a la fiesta**. Las ya añadidas aparecen marcadas y deshabilitadas para no duplicarlas.
- La selección se mantiene mientras buscas y navegas dentro de la app, separada por fiesta. Se conserva la posición del explorador al añadir listas. Si falla el guardado, no se descarta la selección y puedes reintentar. Las casillas aún no confirmadas son temporales; solo «Añadir…» guarda la asociación.
- Se mantienen los controles anteriores: **Nueva lista**, editar, exportar y el selector modal **Añadir lista existente** siguen disponibles.
- **Desde una lista:** pulsa **Usar en fiestas** y selecciona las celebraciones donde quieras utilizarla. También puedes elegir varias fiestas al crear o editar una lista.
- Es **la misma lista**: sus canciones, orden, nombre, fecha e intención son comunes. Si la mejoras, el cambio se verá en todas las fiestas que la usan. No se generan copias de la lista ni nuevas decisiones de aprendizaje solo por compartirla.
- **Quitar de esta fiesta** elimina únicamente el enlace. La lista sigue en **Mis listas**, con sus canciones y su orden, y sigue disponible en las demás fiestas.
- Las fechas de lista y fiesta siguen siendo independientes; al exportar una fiesta, su carpeta raíz lleva la fecha de esa fiesta y se incluyen las listas enlazadas en su estado actual.
- Al actualizar desde el esquema antiguo se migran las asociaciones existentes al esquema v3. Antes se crea automáticamente una copia consistente en `data/backups/`. No se modifican las canciones, su clasificación ni el orden de tus listas.
- En modo web, reinicia el servidor después de actualizar el código para que API e interfaz utilicen el mismo modelo.

Consulta cómo [revisar la clasificación](classification.md), [exportar](export.md) y [proteger tus datos](data.md).

## Escuchar mientras preparas la selección

Pulsa **Escuchar** en una canción o **Escuchar lista** dentro de una lista. El reproductor persiste al cambiar de vista y no modifica etiquetas ni originales. Consulta [controles, orden de listas y errores](playback.md).
