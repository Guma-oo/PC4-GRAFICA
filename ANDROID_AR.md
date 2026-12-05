# FC Explorer AR: APK y cinco QR

## Salas 2 y 5 desde Excel (APK 1.5)

Las salas 2 y 5 tienen sus propios paneles 3D y sesiones seleccionables, con el mismo formato de Sala 3. Se extraen 20 sesiones (50 horas) de Sala 2 y 24 sesiones (65 horas) de Sala 5 del archivo proporcionado `HORARIO 2026-2.xlsx`, hoja `Hoja1`. Sala 3 conserva el modelo y las 28 sesiones del ZIP original. No se mezclan los datos entre salas.

Escanea la tarjeta existente de **Salas de cómputo** y elige **Sala 2**, **Sala 3** o **Sala 5**. Puedes tocar una clase para leer sus datos o abrir **Opciones → Clases**. Se mantienen la interfaz básica, el funcionamiento sin conexión y el límite de cinco QR.

Cada sesión nueva conserva las celdas de procedencia en `horario.json`. `analysis/horarios-2026-2.json` registra la huella del Excel, recuentos, horas y comprobación de solapamientos. Se incluyen las sesiones cuya celda combina sala y Zoom con una nota de modalidad. Cuando el Excel no indica teoría, práctica o laboratorio, el panel usa **Sesión** en vez de inventar un tipo. Las fotos aportadas identifican las salas; los datos de los dos paneles nuevos proceden del Excel. No se verificó externamente su vigencia.

Para regenerar estos dos paneles, sin modificar el Excel:

```powershell
python -m pip install --target .build/python -r tools/requirements-models.txt
$env:PYTHONPATH = "$PWD/.build/python"
python tools/extract_room_schedules.py 'C:/Users/erick/Downloads/HORARIO 2026-2.xlsx'
python tools/generate_room_model.py --room 2
python tools/generate_room_model.py --room 5
node tools/ar-build/build.mjs --skip-targets
python tools/build_android.py
```

La extracción resuelve las celdas combinadas y alinea días, horas, aulas y docentes. La generación reutiliza el diseño geométrico del script aportado en `Sala3_UNI_WebXR.zip`. Las dependencias npm del compilador deben estar instaladas como se indica más adelante.

## Pantalla básica (APK 1.4)

En la página principal, elige el lugar en la barra superior y pulsa **Ver QR**. El panel solo muestra la tarjeta, una indicación breve y las descargas. Se retiraron los menús y accesos duplicados de la pantalla principal.

En el visor, el contenido queda al centro. El selector de lugar y **Volver** son los controles principales. **Opciones** reúne las clases, ficha, fotografías, giro y tamaño. Las opciones permanecen cerradas al entrar. Se conservan el modelo de Sala 3, el seguimiento suavizado y los cinco QR existentes.

## Interfaz simple (APK 1.3)

La pantalla inicial ofrece **Escanear** y **Sin cámara**. Después de escanear, elige el lugar; en Sala 3, **Ver ficha** alterna con el horario. **Clases** abre las sesiones y **Más** reúne fotografías, giro y tamaño. Se redujeron los textos de estado y los controles visibles.

Los márgenes superior e inferior se adaptan al área segura del navegador. En Android se aplican los márgenes del sistema al contenedor, evitando desplazar el contenido interno de WebView. La pose AR suaviza posición, rotación y escala; el reconocimiento exige más fotogramas y no reconstruye la ficha cada vez que reaparece la misma tarjeta. Mantén visible la tarjeta completa. La estabilidad real depende también del enfoque y de la iluminación del teléfono.

## Horario 3D de Sala 3 (APK 1.2)

Se integran `sala3.glb` y las 28 sesiones de `horario.json` del archivo aportado `Sala3_UNI_WebXR.zip`. El panel del horario aparece como objeto 3D al escanear la tarjeta **Salas de cómputo** y elegir **Sala 3 · R2-328**. Las cinco tarjetas anteriores siguen siendo válidas.

Toca una clase del panel o abre **Consultar sesiones** para consultar curso, sección, tipo, docente y horas. **Ver ficha informativa / Ver horario 3D** alterna entre el modelo y la ficha anterior. Las fotografías siguen disponibles con Anterior/Siguiente. Los datos del ZIP se conservan tal como fueron proporcionados; su vigencia está pendiente de confirmación.

El modelo GLB es autocontenido y se distribuye con los datos dentro del APK para uso sin conexión. Se conserva el LEEME original junto al modelo en `dist/ar/models/sala3/`. El visor independiente del ZIP y su CDN no se incorporan: se usa el motor MindAR/Three.js existente del proyecto.

La web conserva el recorrido y sustituye las explicaciones de los ambientes por una tarjeta QR. El botón de Quark, el botón de información y el directorio llevan a la tarjeta de la zona correspondiente.

## Archivos de entrega

- `dist/downloads/FC-Explorer-AR.apk`: aplicación Android instalable, firmada con una clave local de demostración. Requiere Android 8.0 o posterior, cámara, WebGL y Android System WebView actualizado. No es una publicación en Google Play.
- `dist/downloads/FC-Explorer-5-QR.zip`: exactamente cinco tarjetas PNG, listas para mostrar o imprimir.
- `dist/ar/cards.html`: catálogo de las cinco tarjetas, con descargas e impresión.
- `dist/ar/index.html`: visor móvil con MindAR 1.2.5 y Three.js, también incluido dentro del APK.
- `dist/downloads/FC-Explorer-AR.sha256`: huella del APK entregado.

## Cómo usarlo

1. Copia el APK al teléfono e instálalo mediante el instalador de Android. Android puede pedir autorización para instalar desde la aplicación que abre el archivo.
2. Muestra una tarjeta en la computadora o imprímela completa, sin recortar, preferiblemente de 12 a 16 cm de ancho y en papel mate.
3. Abre **FC Explorer AR**, pulsa **Escanear tarjeta** y concede permiso de cámara.
4. Enfoca la tarjeta completa, incluyendo la fotografía y el QR, con buena luz. La lectura del QR selecciona la zona y MindAR calcula la posición de la tarjeta para anclar la ficha 3D.
5. Elige un lugar de esa zona. Usa **Anterior/Siguiente** para consultar la explicación y las fotografías; **Girar ficha** y **Tamaño** permiten ajustar la vista.
6. Si pierdes el seguimiento, vuelve a enfocar la tarjeta. **Detener y volver** libera la cámara. La app también la detiene al pasar a segundo plano.

La consulta **en 3D sin cámara** es un modo adicional de lectura; no simula estar siguiendo una tarjeta.

El APK incluye bibliotecas, datos, reconocimiento y fotografías. No necesita Internet, servidor de PC, cuenta ni dirección IP compartida. La cámara no se transmite a un servidor. El código nativo bloquea solicitudes hacia orígenes externos.

Los QR contienen enlaces `fc-explorer://ar/<zona>`, registrados por el APK. Algunos lectores externos pueden ofrecer abrir la app; para evitar depender de esa compatibilidad, utiliza el escáner incorporado. No son enlaces a una web pública. MindAR sigue la **tarjeta completa**, no únicamente el cuadrado QR recortado.

## Las cinco zonas

| Tarjeta | Lugares |
|---|---|
| Campus y bienvenida | Jardines, fachada, acceso exterior, vestíbulo de Ciencias, corredor junto al jardín y plano |
| Salas de cómputo | Sala 3, Sala 2, Sala 5 y pasillo de salas |
| Ciencias e investigación | Fotometría, Estadística, Astronomía, vestíbulo moderno y sala de lectura |
| Servicios y gestión | Decanato, departamentos, sala acristalada, comercio, cafetería y quiosco |
| Pasillos y recorridos | Entrada, escalera, subida, corredor elevado, acceso al ala interior, corredor de ladrillo y salida |

La agrupación mantiene las 28 vistas dentro del límite de cinco QR. Por ello se elige el ambiente en el selector del móvil después de escanear la zona. No se genera un QR distinto para cada vista.

La información se presenta mediante tarjetas con volumen y texturas de contenido, acompañadas de un átomo tridimensional animado. No se afirma que sean reconstrucciones 3D de los edificios. Los horarios fotografiados conservan su advertencia de vigencia pendiente.

## Recompilar

Los originales de `MinAR/` se conservan como referencia y no se modifican.

```powershell
Push-Location tools/ar-build
npm.cmd ci --ignore-scripts --no-audit --no-fund
Pop-Location
node tools/ar-build/build.mjs
node tools/ar-build/verify.mjs
python tools/build_android.py
```

Después de cambios solo en `tools/ar-build/mobile.js`, se puede reutilizar `targets.mind`:

```powershell
node tools/ar-build/build.mjs --skip-targets
python tools/build_android.py
```

Si cambias las tarjetas, la tipografía o las fotografías de portada, ejecuta la compilación completa de los objetivos y vuelve a distribuir los PNG. El reconocimiento debe corresponder exactamente a las tarjetas entregadas.

La herramienta Android usa JDK 22 y Android SDK Build Tools 35.0.0, plataforma Android 35. Acepta `ANDROID_HOME` y `JAVA_HOME`; por defecto busca el SDK en el perfil del usuario y el JDK en `C:/Program Files/Java/jdk-22`. Genera y conserva la clave de demostración en `android/signing/`, excluida de Git. Conserva esa clave para instalar futuras actualizaciones sobre esta versión.

El visor web requiere HTTPS o localhost para usar cámara. Abrir la IP de la computadora por HTTP desde el teléfono no cumple ese requisito; usa el APK sin conexión o publica el sitio por HTTPS.

Referencias: [MindAR](https://hiukim.github.io/mind-ar-js-doc/installation/), [permisos de WebView en Android](https://developer.android.com/reference/android/webkit/WebChromeClient#onPermissionRequest(android.webkit.PermissionRequest)).
