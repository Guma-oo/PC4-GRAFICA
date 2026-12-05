# Validación de FC Explorer

## Horarios de salas 2 y 5 desde Excel · APK 1.5

- Libro leído sin modificaciones mediante openpyxl del runtime incluido. SHA-256: `f6dbb67e1629be5246071de3058093ad65999169d8b63f0c899ee7eff70651c2`.
- Sala 2: 20 sesiones, 50 horas semanales. Sala 5: 24 sesiones, 65 horas. Recuento independiente de menciones de aula en la columna D y contraste de curso, código/sección, docente y horas contra las celdas originales. No se detectaron solapamientos en estas dos salas.
- Celdas con modalidad sala/Zoom preservadas: D376, D392 y D400. Tipo de clase sin inferir cuando no aparece en el Excel.
- Los modelos generados contienen un nodo seleccionable para cada sesión. Vistas frontales y modelos 3D revisados; Sala 3 conserva sus 28 sesiones originales.
- Navegador: carga de Sala 2 y Sala 5, cambio de sala, selección desde lista y pulsación directa en el panel de Sala 2 comprobados sin errores de consola. La lista se actualiza al cambiar de sala y no conserva la sesión de la sala anterior.
- Fuente y auditoría: `analysis/horarios-2026-2.json`. Vigencia externa de los horarios y prueba en teléfono físico pendientes.
- Cámara sintética: detección del QR de cómputo y cambio de Sala 3 a Sala 2 y Sala 5 comprobados; carga de cada modelo y selección de una sesión de Sala 5 con su nota sala/Zoom verificadas sin errores de consola.
- APK 1.5 generado con la misma firma; esquemas v2/v3 y alineación verificados. Los modelos y JSON de las tres salas están incluidos para uso sin conexión.

## Página básica y visor con menos texto · APK 1.4

- Pantalla principal reducida a selector de lugar y Ver QR. Selección de Sala 3 y apertura de su tarjeta de cómputo verificadas en navegador.
- Panel QR reducido a tarjeta, indicación corta, Instalar app y Guardar QR.
- Visor con selector de lugar, Opciones y Volver; clases y controles secundarios plegados. Carga del modelo, apertura/cierre de Opciones y regreso al inicio comprobados sin errores de consola.
- Se conservan modelo, datos, cinco QR y suavizado de seguimiento. Los cambios de esta versión son de interfaz; no sustituyen las pruebas pendientes con cámara física.

## Simplificación y estabilidad · APK 1.3

- Web: navegación secundaria plegada, menos elementos simultáneos y panel QR con instrucciones breves. Apertura del panel QR comprobada en navegador.
- App: inicio reducido a dos acciones; controles secundarios en Más y clases en un desplegable. Vista revisada a 390 × 844, sin solapamientos en la cabecera ni entre controles y botones inferiores.
- Android: los insets se aplican a un FrameLayout exterior al WebView. Corrección de separación de las etiquetas 3D respecto a sus tarjetas para evitar que desaparezcan por precisión de profundidad.
- PoseSmoother probado con vibración sintética alternante: reduce el movimiento acumulado más del 80%, conserva el determinante de la transformación y converge tras un movimiento deliberado. Esto no cuantifica el rendimiento de una cámara física.
- Cámara sintética: detección de Sala 3, visualización del horario, cambio a Fotometría y regreso al inicio comprobados sin errores de consola.
- Falta validar la estabilidad y los márgenes nativos en el teléfono del usuario.

## Integración de Sala3_UNI_WebXR · 4 de diciembre de 2026

- Modelo `sala3.glb` y 28 sesiones de `horario.json` extraídos del ZIP proporcionado, sin alterar sus datos. El modelo es un panel 3D de horarios, no una reconstrucción del aula.
- Modelo renderizado en navegador; lectura de una sesión desde el selector y selección directa de otra clase mediante raycasting comprobadas. Alternancia entre horario y ficha, y cambio a Sala 2 verificados sin errores de consola.
- Cámara sintética: tarjeta de cómputo reconocida con MindAR y horario 3D de Sala 3 anclado. Cambio a la tarjeta de Ciencias comprobado: oculta el horario y muestra la ficha de Fotometría.
- APK 1.2 (código 3) generado con la misma clave; firma v2/v3 y alineación verificadas. Modelo, datos y bibliotecas incluidos para uso sin conexión; se conservan los cinco QR.
- Falta probar esta versión en un teléfono físico. No se verificó externamente la vigencia de los datos del horario proporcionado.

## Actualización de QR y Android AR

- Las fichas de información, el botón de Quark y el directorio muestran tarjetas QR en la web. Comprobada visualmente la ficha de Sala 3.
- Cinco tarjetas PNG para cinco zonas, con cobertura de las 28 vistas. Cada vista pertenece a una sola zona.
- Los cinco QR se decodifican a 480 × 600 píxeles y enlazan mediante el esquema de la app `fc-explorer://ar/<zona>`.
- Objetivos `targets.mind` compilados con MindAR 1.2.5 a partir de las tarjetas completas entregadas.
- Prueba independiente del detector y matcher de MindAR: 143, 182, 206, 165 y 160 correspondencias para campus, cómputo, ciencias, servicios y recorridos, respectivamente. El QR selecciona el objetivo para evitar confusión por los encabezados comunes.
- Prueba completa en navegador con cámara sintética de 480 × 600: QR leído, tarjeta reconocida y ficha 3D anclada para las cinco zonas, cambiando de una a otra en la misma sesión. Sin errores de consola. La cámara física del equipo no se usó.
- Vista 3D de consulta sin cámara: selección de Sala 3 y Sala 2, cambio de página de fotografía y regreso al inicio comprobados. Distribución revisada también a ancho móvil.
- APK firmado con esquemas v2/v3; firma y alineación verificadas. Instalación correcta y actividad principal iniciada en un emulador Android 36.1 temporal. No hubo errores de arranque de la aplicación en el registro consultado.
- Bibliotecas, fotografías, datos y objetivos incluidos en el APK; no se incluyen videos del recorrido ni la cámara sintética de pruebas. Android sirve los recursos de un origen HTTPS interno y bloquea solicitudes externas.
- Límite: falta verificar cámara, enfoque, iluminación y rendimiento en un teléfono físico. La prueba de cámara sintética no sustituye esa comprobación.

Instrucciones y recompilación: [ANDROID_AR.md](ANDROID_AR.md). Las comprobaciones de la entrega original aparecen a continuación y describen su estado anterior a esta actualización.

Fecha: 3 de diciembre de 2026.

## Integridad y análisis multimedia

- 46 originales analizados: 34 fotografías y 12 videos.
- 144 fotogramas de muestra generados con FFmpeg y examinados visualmente en hojas de contacto. Fotografías también examinadas; plano y horarios ampliados.
- SHA-256 de los 46 originales recalculados al terminar: todos coinciden con el inventario inicial. Ningún original modificado, eliminado o renombrado.
- No existen duplicados binarios. Las redundancias visuales y tomas descartadas están documentadas por recurso.
- 28 vistas, 9 conexiones dirigidas confirmadas y 7 hipótesis pendientes.

## Recursos y servidor

- `node --check dist/app.js`: correcto.
- `tools/validate.py --source ...`: correcto; escenas, referencias, códecs, duraciones, hashes y sincronización de ambos JSON.
- Las 47 referencias a recursos del grafo existen.
- Las 9 transiciones son H.264 / yuv420p con metadatos de reproducción rápida; sus duraciones corresponden a los cortes documentados.
- Recursos multimedia publicados en `dist/media`: aproximadamente 122.21 MiB. Los videos se asignan al reproductor solo al iniciar un trayecto, con `preload="none"`; las miniaturas usan carga diferida.
- Servidor Flask local iniciado en `127.0.0.1:5050` y consultado realmente.
- 41 solicitudes HTTP HEAD (página, estilos, código, mascota, 28 imágenes de escena y 9 videos): respuesta 200.
- Solicitud Range `bytes=0-1023` de video: respuesta 206 y Content-Range correcto.

## Interfaz comprobada en navegador

- Escenario real, listado de ambientes, diálogos de Quark y paneles renderizados.
- Transición Jardines → Fachada reproducida y llegada automática a la foto de destino comprobada.
- Omisión de transición Pasillo de entrada → Escalera tras la reja comprobada.
- Recorrido guiado: siguiente vista mediante salto explícito desde la escalera al inicio de subida.
- Directorio filtrado por Sala 3 y horario fotografiado ampliado.
- Pasaporte con porcentaje e insignias y persistencia de la escena/progreso después de recargar.
- Mapa: selección del punto Pasillo de entrada comprobada después de ampliar la zona de clic de los nodos SVG.
- Zoom de fotografía comprobado (1× → 1.3× mostrado).
- Teclado M abre mapa; Escape cierra panel.
- Distribución revisada a 1440×900, ancho intermedio y 390×844. En móvil se pliega el listado y se usa mapa en panel.
- Consola del navegador sin errores registrados durante la inspección.

## Límites

- Prueba móvil mediante viewport, no en un teléfono físico; no se afirma una matriz completa de navegadores/dispositivos.
- La API de pantalla completa está implementada con manejo de rechazo; el navegador integrado no confirmó entrada al modo completo en esta prueba. Su disponibilidad depende del navegador.
- No se escuchó ni transcribió el audio completo. El botón controla el audio original de los videos; no se añade narración sintetizada.
- Los 12 videos se inspeccionaron mediante muestras distribuidas, no fotograma a fotograma. Los horarios se presentan como documentos sin vigencia garantizada.
- No se publicó el sitio. La carpeta `dist/` está preparada para alojamiento estático; los originales y el análisis no necesitan subirse.
