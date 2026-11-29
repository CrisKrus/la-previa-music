# Roadmap

[Índice de documentación](README.md)

Estado del producto tras `v0.2.0`. Esta lista orienta el trabajo; no son fechas de entrega ni funcionalidades ya disponibles por estar aquí.

## Entregado

- [x] Catálogo local e importación incremental sin modificar los originales.
- [x] Clasificación propuesta con evidencia, verificación humana y decisiones reversibles.
- [x] Fiestas y listas con fecha, listas reutilizables entre fiestas y orden persistente.
- [x] Sugerencias iniciales por intención, artista y adyacencia, sin verificar géneros implícitamente.
- [x] Exportación por copia, vista previa, M3U8 y protección contra sobrescrituras.
- [x] Descargables Windows/Linux x64 y publicación automatizada con pruebas de arranque.

## Prioridad: validar con uso real

- [ ] Revisión visual e interactiva completa en equipos Windows y Linux de usuario.
- [ ] Verificar una muestra variada de clasificaciones antes de aceptaciones masivas.
- [ ] Probar una fiesta real y una exportación pequeña a un dispositivo real.
- [ ] Revisar accesibilidad y comportamiento de las listas largas en distintos tamaños de pantalla.

## Mejoras funcionales pendientes

- [ ] Reconocer renombrados/cambios de ruta conservando identidad, etiquetas y listas.
- [ ] Validar/mejorar señales de energía, reconocimiento por público y aprendizaje negativo.
- [ ] Paginación del historial completo.
- [ ] Cancelación y reanudación seguras de exportaciones, sin limpieza destructiva.
- [ ] Evaluar integración nativa con Serato según necesidades; hoy se exporta M3U8, no crates nativos.

## Distribución y decisiones abiertas

- [ ] Elegir una licencia para el código propio; actualmente `UNLICENSED`.
- [ ] Firma comercial de los binarios y una estrategia de actualización verificable.
- [ ] Evaluar nuevas plataformas/arquitecturas según demanda; no están comprometidas.
- [ ] Considerar enriquecimiento externo solo con una decisión explícita de privacidad.

Para capacidades y limitaciones actuales, consulta la [guía de uso](usage.md), [clasificación](classification.md) y [distribución](release-notes.md). El [registro de decisiones](project-state.md) conserva el contexto histórico.
