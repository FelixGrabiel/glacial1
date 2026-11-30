# Reporte diario: imagen nítida en WhatsApp (30/11/2026)

Problema: la imagen del Reporte diario es muy alta (~1080 × 2200). WhatsApp la achica a 1600 px por el lado largo, así que llegaba a ~790 px de ancho y las letras chicas (ejes, leyendas, fechas) se veían pixeladas.

Arreglo (`js/produccion/62b-reporte-diario.js`):
- Letras más grandes en todo el reporte: tablas 14 px, ejes y leyendas de gráficos 12 px, valores de barras 13,5 px, títulos más grandes; filas y gráficos un poco más altos para que entren.
- «Enviar por WhatsApp» desde el celular manda **2 imágenes** casi cuadradas (`partes()`): la 1.ª con encabezado, datos del turno, producción y la primera fila de gráficos; la 2.ª con el resto. Cada una llega a WhatsApp unas 2 veces más nítida. Cada imagen lleva una franja «Imagen 1 de 2 / 2 de 2». Si el teléfono no deja compartir varias, va la imagen entera como antes.
- «Exportar PNG» (descarga) sigue siendo una sola imagen completa.
