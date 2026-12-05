# FC Explorer: Recorrido Virtual de la Facultad de Ciencias

**Actualización AR:** las explicaciones se consultan en el móvil mediante MindAR y cinco tarjetas QR. El APK está en `dist/downloads/FC-Explorer-AR.apk` y las cinco tarjetas en `dist/downloads/FC-Explorer-5-QR.zip`. Consulta [ANDROID_AR.md](ANDROID_AR.md) para instalación, uso y recompilación.

Aplicación de una sola pantalla con 28 vistas reales, 9 transiciones de video, flechas, panel de ambientes, mapa interactivo, directorio, horarios fotografiados, mascota Quark, guía y pasaporte científico persistente. Sin Railway, Docker, base de datos ni API de pago.

## Ejecutar desde PowerShell

Requiere Python 3.10 o posterior. La primera opción no necesita instalar dependencias:

```powershell
Set-Location -LiteralPath 'C:\Users\Arturo\Desktop\VideosMRD\Videos\Videos pc4\FC-Explorer'
python -m http.server 5050 --bind 127.0.0.1 --directory dist
```

Abre **http://127.0.0.1:5050**. Mantén la consola abierta; Ctrl+C detiene el servidor. No abras `index.html` con doble clic: la carga de JSON necesita HTTP.

Opción Flask + Waitress, con entorno aislado:

```powershell
Set-Location -LiteralPath 'C:\Users\Arturo\Desktop\VideosMRD\Videos\Videos pc4\FC-Explorer'
python -m venv .venv
& '.\.venv\Scripts\python.exe' -m pip install -r requirements.txt
& '.\.venv\Scripts\python.exe' -m waitress --listen=127.0.0.1:5050 app:app
```

También puedes ejecutar `./start.ps1` si tu política de ejecución permite scripts locales. No es necesario cambiar esa política: usa los comandos anteriores si PowerShell bloquea el script. Si el puerto está ocupado, usa `5051` y abre esa dirección.

## Uso

- **Flechas:** muestran únicamente conexiones documentadas mediante grabaciones continuas. Reproducen el video real y abren la fotografía del destino al terminar.
- **Omitir:** llega al destino inmediatamente. En Opciones puedes desactivar todas las transiciones y elegir velocidad 1×, 1.5× o 2×.
- **Ambientes y mapa:** permiten saltar directamente entre vistas. Los saltos no afirman una conexión física entre lugares.
- **Recorrido guiado:** activa el botón de siguiente parada. El botón distingue un trayecto de un salto entre zonas. No avanza automáticamente mientras lees.
- **Quark:** toca la mascota para mostrar u ocultar su diálogo. «Ver QR de este lugar» abre la tarjeta de la zona; el móvil muestra la explicación y la galería en 3D.
- **Directorio:** busca ambientes y abre su tarjeta QR. Las evidencias y los horarios fotografiados se consultan en la app; no se afirma que las clases fotografiadas sigan vigentes.
- **Pasaporte:** porcentaje de vistas visitadas y seis insignias. Se guarda con `localStorage`, sin cuenta ni transmisión a un servidor. Cambiar navegador, origen o puerto crea un progreso independiente.
- **Foto:** botones +/− y arrastre después de acercar; botón ▣ para ver la foto completa. Son fotografías convencionales, no panoramas 360°.
- **Teclado:** ↑/→ avanza por una conexión o por la guía; ← vuelve a la vista anterior; M mapa, D directorio, P pasaporte, F pantalla completa, +/− zoom; Espacio pausa video; Escape cierra panel u omite la transición.
- Todos los paneles se abren dentro de la pantalla. En móviles, el mapa completo se abre desde el botón del mapa; la miniatura flotante se oculta para liberar espacio.

## Archivos

| Archivo/carpeta | Uso |
|---|---|
| `dist/` | Sitio autónomo y listo para alojamiento estático |
| `dist/index.html`, `styles.css`, `app.js` | Interfaz sin compilación ni dependencias JavaScript externas |
| `dist/recorrido.json` | Datos que consume la aplicación |
| `dist/media/` | Fotografías WebP, fotogramas y cortes MP4 optimizados |
| `dist/assets/quark.svg` | Mascota vectorial reemplazable |
| `inventario.md` | Análisis visual de los 46 originales y límites |
| `recorrido.json` | Copia documental del recorrido entregado |
| `mapa.svg` | Esquema de conexiones, sin escala geográfica |
| `analysis/frames/` | 144 fotogramas independientes extraídos con FFmpeg |
| `analysis/*_sheet.jpg` | Hojas de contacto de los 12 videos y las 34 fotos |
| `analysis/metadata.json` | Duraciones, dimensiones y hashes SHA-256 originales |
| `tools/` | Scripts reproducibles de extracción y generación de datos/media |
| `app.py` | Servidor Flask opcional, con respuesta HTTP Range para video |
| `VALIDACION.md` | Comprobaciones y límites de la entrega |

## Editar escenas, conexiones y mascota

Edita `dist/recorrido.json`. Cada escena tiene `id`, `title`, `image`, `source`, `description`, `gallery`, `identification` y `map`. Las coordenadas de `map` son solo gráficas. Actualiza también la copia documental `recorrido.json` si cambias los datos.

Una conexión incluye `from`, `to`, `status: "confirmada"`, `video`, `evidence` con archivo/tiempos y `hotspot` en porcentajes. Añade rutas únicamente cuando el registro permita demostrarlas. Las hipótesis van en `pendingConnections` y no se habilitan como flechas. Los videos son dirigidos: el historial permite volver mediante un salto, no mediante un video invertido ficticio.

Para cambiar la mascota, sustituye `dist/assets/quark.svg` o modifica `mascot.image` en el JSON para apuntar a PNG, WebP o SVG. Conserva transparencia si quieres un personaje recortado. Quark es una ilustración de interfaz original, no una mascota oficial de UNI ni una copia del banner ACECOM.

## Reproducir el análisis

Los originales permanecen intactos en el directorio padre del proyecto. Las herramientas leen sus archivos y escriben derivados dentro de `analysis/` y `dist/media/`.

```powershell
python -m pip install Pillow
# FFmpeg y FFprobe deben estar en PATH.
python tools/analyze.py --source 'C:\Users\Arturo\Desktop\VideosMRD\Videos\Videos pc4'
python tools/build_content.py --source 'C:\Users\Arturo\Desktop\VideosMRD\Videos\Videos pc4'
```

El segundo comando regenera los datos editoriales y medios; reemplazará cambios manuales del JSON por la versión definida en el script. Revisa sus anotaciones antes de regenerar. La codificación usa H.264, AAC, píxeles yuv420p, CRF 26, 24 fps y faststart. No hace falta FFmpeg para ejecutar el sitio ya preparado.

## Despliegue público posterior

Sube **solo el contenido de `dist/`** a un alojamiento estático con HTTPS que admita MP4 y solicitudes HTTP Range. Mantén los nombres y rutas relativas. No hay build, claves ni variables de entorno. El tamaño multimedia está documentado en `VALIDACION.md`; no se descargan todos los videos al iniciar. El análisis y los originales no necesitan publicarse.

Si prefieres un servidor Python, instala `requirements.txt` y ejecuta Waitress con `app:app` detrás de HTTPS. `python app.py` es solo desarrollo local. Este proyecto no incluye configuración de Railway.

Antes de publicar, confirma nombres/conexiones pendientes, vigencia de horarios y autorización de las personas reconocibles. Esto no impide la revisión local actual.

## Procedencia y alcance

Se revisaron [WebXR-demo3](https://github.com/PeterTXS09/WebXR-demo3) y [WebXR-demo2](https://github.com/PeterTXS09/WebXR-demo2): usan Flask, MindAR y Three.js para AR con marcadores. Se tomó como referencia el esquema simple de servidor y pantalla completa. La experiencia fotográfica está implementada de forma independiente; no requiere webcam ni carga los modelos 3D o bibliotecas AR de esas demos. Los ejercicios de `WebGL (1).zip` se revisaron como material técnico, no como instrucciones del usuario ni diseño final.

No se encontró un inventario anterior en la carpeta ni se recibió una imagen de referencia de interfaz visible. El análisis se hizo mediante muestras distribuidas en cada video, no reproducción exhaustiva de cada fotograma. Las conexiones inciertas están marcadas expresamente.
