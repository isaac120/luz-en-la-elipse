# Luz en la elipse

Simulación animada en el navegador: una bolita de luz con estela sale de un foco de una elipse,
rebota en ella y pasa por el otro foco (propiedad reflectora de la elipse). Cada vez que una
bolita cruza un foco, se duplica.

## Cómo usarlo

Abre `index.html` en cualquier navegador moderno (necesita WebGL). No hay que instalar nada.

## Funciones

- **Límite** (potencias de 2): al alcanzarlo, las bolitas se dividen entre dos en cada paso por un
  foco hasta quedar una, y el ciclo vuelve a empezar.
- **Sin límite**: crecen hasta que el equipo deja de ir fluido (tope automático cuando baja de ~28 fps)
  o hasta el tope de memoria de 2 097 152 bolitas.
- **Sonido** (Web Audio): campana al duplicarse, nota descendente al dividirse y un zumbido de fondo
  que se abre con el número de bolitas.
- Controles de velocidad, excentricidad, dispersión, estela y volumen.
- Clic sobre la elipse para lanzar una bolita nueva desde el foco más cercano. Barra espaciadora para pausar.

## Rendimiento

- Simulación en arreglos tipados con rebotes calculados de forma exacta (sin pasos pequeños).
- Dibujo con WebGL; las estelas son una capa que se desvanece, así que su costo no depende de su largo.
  La capa usa 16 bits por canal cuando el navegador lo permite, con un ajuste de tono que conserva los
  colores aunque haya muchísimas bolitas.
- En pausa no se redibuja nada.
- En una laptop de prueba: ~60 fps hasta ~85 000 bolitas; el modo sin límite se detiene solo cerca de
  100 000–130 000 para mantener 30–45 fps. Calcular la física en la GPU (pendiente) permitiría millones.
- Sin WebGL usa un modo básico en canvas 2D con un tope de 4 096 bolitas.
- En pantallas angostas los ajustes se pliegan bajo el botón «Ajustes».
