# Exportar listas y fiestas

[Índice de documentación](README.md)

Ejemplo al exportar una fiesta:

```text
2026-12-31 - Nochevieja/
  2026-12-31 - Calentamiento [identificador]/
    001 - Artista - Tema [identificador].mp3
    002 - Otro artista - Otro tema [identificador].mp3
    La Previa.m3u8
  2026-12-31 - Electrónica [identificador]/
    ...
  la-previa-identificador.json
```

- Copia archivos completos, sin recodificación ni escritura de etiquetas.
- Incluye una M3U8 por lista y un manifiesto con la fecha de exportación.
- Los identificadores evitan confundir títulos iguales. Los nombres se sanean para directorios y dispositivos comunes; el orden se conserva con prefijos numéricos.
- Un mismo tema en varias listas implica varias copias; el cálculo de espacio las incluye.
- **No sobrescribe, no borra y no mueve nada**. Los conflictos bloquean la exportación: elige una carpeta nueva.
- Rechaza exportar dentro de la fuente, enlaces simbólicos en las carpetas de salida, archivos ausentes o modificados desde el análisis y planes cuya selección ha cambiado.
- Si se desconecta el dispositivo o hay un error, la copia se detiene y se conservan las copias ya completadas. No hay reanudación automática ni borrado de parciales: revisa el destino y usa una carpeta nueva para repetir.
- La M3U8 facilita importar el orden en herramientas compatibles; **no se escriben crates nativos de Serato**.

En escritorio puedes elegir el destino mediante el diálogo nativo. En el modo web, el selector muestra unidades Windows, puntos de montaje Linux o `/Volumes` en macOS. La fuente original nunca es un destino válido de exportación.
