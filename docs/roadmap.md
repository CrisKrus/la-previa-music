# Roadmap

[Índice de documentación](README.md)

Estado del producto tras `v0.4.0`. Las capacidades entregadas y el trabajo futuro se distinguen a continuación; no son fechas ni funcionalidades comprometidas.

## Seguimiento y orden de trabajo

El [issue índice #1](https://github.com/CrisKrus/la-previa-music/issues/1), fijado en GitHub, agrupa los 13 pendientes originales desglosados en 17 issues, más la nueva reproducción integrada: **18 issues accionables**. Cada uno define objetivo, alcance, criterios de aceptación, dependencias y referencias de implementación. GitHub Issues es la fuente del estado operativo; estas casillas se actualizarán al revisar el roadmap, no automáticamente.

- **P1:** completar validaciones reales cuando haya equipos/personas disponibles y resolver la decisión de licencia. Estas validaciones no bloquean el desarrollo.
- **P2:** robustez y mejoras respaldadas por evidencia.
- **P3:** exploraciones futuras, sin compromiso de implementación.

Los tres milestones son grupos temáticos, **no versiones ni fechas de entrega**. Su numeración no sustituye la siguiente tarea explícita. El orden recomendado está en el índice; se puede avanzar en paralelo cuando no haya dependencias. No se han asignado responsables ni plazos arbitrarios. La licencia (P1) puede decidirse en paralelo a la validación, aunque esté agrupada en el tercer hito.

## Incidencias de la beta en curso

La petición del 01/12/2026 abre una intervención puntual antes de continuar el backlog: [#20](https://github.com/CrisKrus/la-previa-music/issues/20) (bloqueo Windows y claridad de exportación) y [#21](https://github.com/CrisKrus/la-previa-music/issues/21) (informes técnicos locales y reportes guiados). Las correcciones y los informes están publicados en [v0.3.0](https://github.com/CrisKrus/la-previa-music/releases/tag/v0.3.0), con pruebas y smoke nativos Windows/Linux. Quedan la revisión visual/manual y el contraste del equipo afectado. No se consideran resueltos los issues de validación #2/#4 ni se cambia el orden relativo del backlog anterior.

El usuario de Windows aún no ha podido probar la aplicación. #2, #4, #19, #20 y #21 siguen abiertos para la evidencia humana correspondiente, pero no bloquean el desarrollo. Las tareas #6 y #7 están en PR; #8 está en implementación/PR. #8 está en PR; #9 es la siguiente tarea y ya está en implementación, apilada sobre #8. #10–#12 se retomarán tras revisar propuestas de clasificación (#3). La decisión de licencia (#13) puede trabajarse en paralelo.

## Reproducción integrada · Publicada en v0.4.0; pendiente QA humana

- [ ] **P1 · Publicada; pendiente validar salida/uso en equipos Windows/Linux** · [#19](https://github.com/CrisKrus/la-previa-music/issues/19) — Reproducir canciones dentro de la aplicación con un reproductor integrado.

Solicitado expresamente el 01/12/2026: escuchar desde biblioteca y listas, con play/pausa, parada, búsqueda, volumen y navegación por el orden de la lista, manteniendo acceso local seguro y originales intactos. Pertenece al hito 02, pero se aborda **antes de las validaciones y mejoras pendientes**, sin bloqueos previos. El reproductor está disponible en [v0.4.0](https://github.com/CrisKrus/la-previa-music/releases/tag/v0.4.0). Pasó pruebas automatizadas y smoke de los descargables reales Windows/Linux, incluida decodificación MP3 y controles; además, revisión interactiva en macOS. Sigue pendiente confirmar salida física de audio y experiencia en los equipos de prueba. Seguimiento/evidencia en #19; no se cierra la validación solo por pasar CI.

## Entregado

- [x] Catálogo local e importación incremental sin modificar los originales.
- [x] Clasificación propuesta con evidencia, verificación humana y decisiones reversibles.
- [x] Fiestas y listas con fecha, listas reutilizables entre fiestas y orden persistente.
- [x] Sugerencias iniciales por intención, artista y adyacencia, sin verificar géneros implícitamente.
- [x] Exportación por copia, vista previa, M3U8 y protección contra sobrescrituras.
- [x] Informes técnicos beta locales revisables, sin telemetría ni datos del catálogo, y bloqueos de exportación con motivos diferenciados.
- [x] Descargables Windows/Linux x64 y publicación automatizada con pruebas de arranque.
- [x] Reproductor local de MP3 con controles, cola de listas y acceso de solo lectura seguro, publicado en v0.4.0; la escucha física/QA humana sigue en #19, #2 y #5.

## 01 · Validación con uso real

[Ver milestone](https://github.com/CrisKrus/la-previa-music/milestone/1)

- [ ] **P1** · [#2](https://github.com/CrisKrus/la-previa-music/issues/2) — Validar visualmente los descargables en equipos Windows y Linux.
- [ ] **P1** · [#3](https://github.com/CrisKrus/la-previa-music/issues/3) — Revisar una muestra representativa de propuestas de clasificación.
- [ ] **P1** · [#4](https://github.com/CrisKrus/la-previa-music/issues/4) — Validar una fiesta completa y una exportación a un dispositivo real.
- [ ] **P1** · [#5](https://github.com/CrisKrus/la-previa-music/issues/5) — Auditar accesibilidad y navegación de listas largas en distintos tamaños.

## 02 · Biblioteca y flujos robustos

La reproducción integrada [#19](https://github.com/CrisKrus/la-previa-music/issues/19) pertenece también a este hito; está publicada y pendiente solo de QA humana.

[Ver milestone](https://github.com/CrisKrus/la-previa-music/milestone/2)

- [ ] **P2** · [#6](https://github.com/CrisKrus/la-previa-music/issues/6) — Conservar identidad, clasificaciones y listas al renombrar o mover canciones.
- [ ] **P2** · [#7](https://github.com/CrisKrus/la-previa-music/issues/7) — Añadir paginación estable al historial completo de decisiones.
- [ ] **P2** · [#8](https://github.com/CrisKrus/la-previa-music/issues/8) — Permitir cancelar una exportación sin borrar ni sobrescribir archivos.
- [ ] **P2** · [#9](https://github.com/CrisKrus/la-previa-music/issues/9) — Reanudar exportaciones incompletas con verificación de origen y destino.
- [ ] **P2** · [#10](https://github.com/CrisKrus/la-previa-music/issues/10) — Validar y ajustar las estimaciones de energía con evidencia revisada.
- [ ] **P2** · [#11](https://github.com/CrisKrus/la-previa-music/issues/11) — Definir y validar reconocimiento de canciones por contexto de público.
- [ ] **P2** · [#12](https://github.com/CrisKrus/la-previa-music/issues/12) — Añadir señales negativas explícitas y reversibles al aprendizaje.

## 03 · Distribución e integraciones

[Ver milestone](https://github.com/CrisKrus/la-previa-music/milestone/3)

- [ ] **P1** · [#13](https://github.com/CrisKrus/la-previa-music/issues/13) — Elegir y documentar la licencia del código propio.
- [ ] **P2** · [#14](https://github.com/CrisKrus/la-previa-music/issues/14) — Definir e implantar firma y verificación de las descargas.
- [ ] **P2** · [#15](https://github.com/CrisKrus/la-previa-music/issues/15) — Diseñar una actualización verificable y segura para los datos locales.
- [ ] **P3** · [#16](https://github.com/CrisKrus/la-previa-music/issues/16) — Evaluar integración nativa con Serato frente a la exportación M3U8.
- [ ] **P3** · [#17](https://github.com/CrisKrus/la-previa-music/issues/17) — Evaluar plataformas y arquitecturas adicionales según demanda.
- [ ] **P3** · [#18](https://github.com/CrisKrus/la-previa-music/issues/18) — Evaluar enriquecimiento externo con privacidad y consentimiento explícitos.

## Dependencias principales

- La reanudación de exportaciones requiere resolver primero su cancelación segura.
- La mejora de energía, la decisión sobre reconocimiento por público y el aprendizaje negativo requieren la auditoría de clasificación.
- El diseño de actualización verificable requiere resolver la estrategia de firma/confianza.
- La prueba de fiesta/exportación se beneficia de la validación de escritorio y de la muestra revisada; no es un bloqueo para preparar el escenario.

El [índice de GitHub](https://github.com/CrisKrus/la-previa-music/issues/1) y los propios issues contienen las referencias concretas. Las decisiones pueden terminar en seguir, aplazar o descartar con motivos; diseñar una funcionalidad no significa haberla implementado.

Para capacidades y limitaciones actuales, consulta la [guía de uso](usage.md), [clasificación](classification.md) y [distribución](release-notes.md). El [registro de decisiones](project-state.md) conserva el contexto histórico.
