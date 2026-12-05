# Aula Sala 3 — Facultad de Ciencias, UNI

## Abrir el visor
Abre `visor.html` con Chrome, Edge o Firefox, con conexión a Internet para cargar Three.js 0.170.0 desde jsDelivr. El modelo, sus texturas y los datos se encuentran incorporados en el HTML, por lo que no hace falta instalar software ni iniciar un servidor para este visor. Si WebGL o la CDN no están disponibles, aparecerá una vista frontal estática y la lista de clases. El visor permite rotar, acercar, alejar y seleccionar una sesión.

## Archivos
- `sala3.glb`: modelo GLB autocontenido, 1.80 × 1.20 × 0.0792 m, 5674 triángulos, eje Y arriba y Z frontal. Cada tarjeta tiene un nodo con identificador único y una etiqueta como hija.
- `horario.json`: 28 sesiones con todos los datos proporcionados.
- `vista_frontal.png`: vista del diseño en alta resolución, no es un render del modelo.
- `generar_modelo.py`: fuente editable para regenerar geometría, textos, materiales y JSON. Requiere Python, Pillow, NumPy y trimesh. Usa fuentes del sistema, con alternativa DejaVu Sans. Para modificar los nombres u horarios, edita DATA en el script y vuelve a ejecutarlo.

## Integración con A-Frame/MindAR
Copia `sala3.glb` y `horario.json` en el directorio de recursos de tu proyecto. Dentro de la escena existente, añade el asset y coloca el modelo como hijo de tu target de MindAR (ajusta la escala y posición al marcador real):

```html
<a-assets>
  <a-asset-item id="horario-sala3" src="./assets/sala3.glb"></a-asset-item>
</a-assets>
<a-entity mindar-image-target="targetIndex: 0">
  <a-gltf-model id="panel-sala3" src="#horario-sala3"
                position="0 0 0.05" rotation="0 0 0"
                scale="0.5 0.5 0.5"></a-gltf-model>
</a-entity>
```

No dupliques el bloque a-assets ni el target si ya existen. Sustituye targetIndex por el índice real de Sala 3. Para detectar qué tarjeta se ha pulsado, usa el objeto de intersección del raycaster de A-Frame, sube por sus padres hasta encontrar un nombre que coincida con el campo `id` de horario.json. Luego muestra curso, docente, tipo y horas en una ficha HTML. La interactividad del visor de escritorio no se incorpora automáticamente al GLB; esta parte requiere integrar el controlador de clic en la escena AR existente.

## Edición
En Blender: File → Import → glTF 2.0 (.glb). Para editar las etiquetas, regenera el modelo desde el script: los textos son texturas rasterizadas, no curvas tipográficas editables de Blender. El material frontal simula vidrio tintado y no es vidrio físicamente transparente para garantizar contraste. No se han modificado ni verificado externamente los datos del prompt.

Instalación opcional de dependencias para regenerar el modelo:

```sh
python -m pip install pillow numpy trimesh
python generar_modelo.py
```

El HTML incluye una copia del modelo y los datos originales; si se regenera el GLB, se debe actualizar el contenido embebido del visor o cargar el modelo externo desde el servidor web.
