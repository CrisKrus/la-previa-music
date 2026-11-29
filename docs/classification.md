# Clasificación, verificación y aprendizaje

[Índice de documentación](README.md)

- Propone **géneros, energía de 1 a 5, funciones y etiquetas especiales**. Se guarda evidencia por campo, confianza, versión del motor y mediciones de señal por separado de la clasificación verificada.
- Los géneros se orientan por metadatos, perfiles por artista y versiones explícitas (por ejemplo, `Salsa Mix` prevalece sobre el estilo habitual del artista). Las reglas editoriales están en `app/classification-rules.mjs`; **no son reconocimiento semántico del audio ni una garantía**.
- La energía es una **estimación de baja confianza**, no una predicción de la respuesta colectiva. Combina perfiles editoriales específicos y/o perfiles de estilo con señales de hasta tres muestras de 12 segundos: RMS, dinámica, variación de amplitud y contenido relativo de frecuencias. La compresión y el volumen de masterización pueden confundirla. **Nunca se calcula únicamente a partir de BPM**.
- Las funciones orientativas (calentar, activar, mantener, levantar, respiro y cerrar) parten de esa propuesta. Deben validarse escuchando la canción y según la fiesta.
- `Imprescindible`, `Comodín`, `Para cantar` y `Pico de energía` solo se sugieren cuando existe un perfil de canción concreto, con un público de referencia y confianza baja. **No todas las canciones deben llevar etiquetas especiales**. Una candidatura no afirma reconocimiento ni éxito en tu evento.
- Un remix, instrumental, karaoke o versión acústica no hereda automáticamente las etiquetas del original. Los perfiles que contemplan expresamente una versión son excepciones identificadas en las reglas.
- Los **BPM y la tonalidad solo se leen si ya están etiquetados**: no se detectan. No se inventan reconocimiento del público, letras, intros, estribillos o puntos de salida.
- Si falta evidencia para un género, queda sin asignar, aunque pueda haber energía/función orientativas. Silencio, muestras demasiado cortas o errores de ffmpeg se registran; no bloquean los metadatos ni generan datos acústicos falsos.
- “Pop”, “Latino” y otros datos del archivo pueden ser genéricos o incorrectos. La fecha de publicación puede corresponder a una reedición.
- Todo el proceso es **local**: no se envía música ni metadatos a servicios externos, no se recodifica el archivo original y no se escriben etiquetas ID3.
- Aceptar una propuesta verifica sus campos actuales; los campos vacíos siguen sin asignar. Puedes corregir cualquier etiqueta en el editor.

Las cifras del análisis de desarrollo están en el [registro histórico](project-state.md). Una instalación nueva empieza sin música ni catálogo.

### Aprendizaje inicial, explícito y reversible

- Dos canciones distintas verificadas con el mismo artista y género permiten orientar propuestas de otras canciones de ese artista. Las copias idénticas no cuentan como ejemplos diferentes.
- Pulsa **Actualizar propuestas** para aplicar esas preferencias a canciones pendientes. Al importar canciones nuevas se consultan las preferencias existentes. Nunca se sobrescribe una clasificación verificada.
- En una lista se sugieren canciones compatibles con la intención (por ejemplo, `Electrónica`, `Calentamiento` o `Para cantar`), artistas que ya has incluido y sucesores del último tema en otras listas con la misma intención.
- Las sugerencias indican el motivo y distinguen géneros propuestos de verificados. Añadir o reordenar un tema **no confirma ni cambia su género**. Quitar/deshacer una disposición elimina esa señal de las sugerencias contextuales actuales.
- Es un motor inicial de reglas y preferencias, **no un modelo entrenado ni una recomendación automática adaptada a la reacción de la pista**.
