# Luz en la elipse

[![Pruebas de la física](https://github.com/isaac120/luz-en-la-elipse/actions/workflows/pruebas.yml/badge.svg)](https://github.com/isaac120/luz-en-la-elipse/actions/workflows/pruebas.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-yellow.svg)](LICENSE)

Bolitas de luz que rebotan en una elipse y se **duplican cada vez que pasan por un foco**.
Como todo rayo que sale de un foco de una elipse rebota y pasa por el otro, la población crece
sin parar… hasta millones, calculadas en la tarjeta gráfica.

**▶ Pruébalo: <https://isaac120.github.io/luz-en-la-elipse/>**

![Animación: una bolita sale del foco F₁, rebota y se va duplicando](img/demo.gif)

## Qué se puede hacer

- **Figuras**: elipse (arrastra un foco para cambiar su forma), círculo (los focos se juntan en el
  centro) y dos parábolas con el foco en común (el rayo sale paralelo al eje y vuelve al foco).
- **Límite** en potencias de 2. Al alcanzarlo, a elegir:
  dividirse entre dos hasta quedar 1, oscilar entre la mitad y el límite, o mantenerse desviándose.
- **Sin límite**: crece hasta que tu equipo deja de ir fluido (~28 fps) o hasta 2 097 152 bolitas.
- **Modo explicación**: un rayo guía muestra la normal, la tangente, los ángulos iguales θ y que
  PF₁ + PF₂ = 2a.
- **Sonido** (Web Audio): campana al duplicarse, nota que baja al dividirse y un zumbido de fondo;
  en estéreo (F₁ a la izquierda, F₂ a la derecha), con escalas pentatónica, mayor, menor o japonesa,
  y notas opcionales en cada rebote.
- **Resplandor**, **destellos** en los rebotes, **gráfica en vivo** (escala logarítmica) y
  **colores**: arcoíris, fuego, hielo o uno solo.
- **Escenas** listas y **Copiar enlace**: toda la configuración viaja en la dirección
  (por ejemplo `#fe-e75-v60-d25-t45-l8-m1-u0-x0-c0`).
- Clic para lanzar otra bolita, barra espaciadora para pausar, tecla F para pantalla completa.

## Cómo está hecho

```
index.html          la página: interfaz, dibujo con WebGL, física en la GPU (GLSL) y sonido
js/fisica.js        la física: figura, rebotes, cruces de foco y población (CPU y pruebas)
tests/              pruebas de la física (node --test)
img/                GIF y vista previa
```

### Física en la GPU (WebGL2)

Las bolitas viven juntas en los casilleros 0…N−1 de unas texturas de punto flotante. En cada cuadro:

1. Un shader mueve cada bolita (rebotes exactos, cruces de foco) y marca si sigue viva y si tuvo hija.
2. Una pirámide de sumas (mipmaps) cuenta vivas e hijas.
3. Cada casillero nuevo baja por la pirámide para saber qué bolita le toca: primero las madres,
   después las hijas (*histopyramid*). Si nadie murió, las madres se copian directo.
4. El procesador solo lee 1 píxel con los totales.

El dibujo lee las texturas directamente; con más de 150 000 bolitas cada cuadro dibuja la estela de
una parte (rotando cuál) con el brillo compensado.

En una laptop con gráficos Intel Iris Xe: **1 048 576 bolitas a ~42 fps** y el tope de 2 097 152 a
~30 fps. Sin WebGL2 (o con la casilla «Física en la GPU» apagada) la física corre en la CPU con
`js/fisica.js`; sin WebGL hay un modo básico en canvas 2D.

## Pruebas

Requieren Node 22 o más nuevo, sin dependencias:

```
npm test
```

Comprueban la propiedad de la elipse (todo rayo de F₁ pasa por F₂, y PF₁ + PF₂ = 2a) para varias
excentricidades, el círculo y las parábolas, que las bolitas nunca salen de la figura, que cada
paso por un foco duplica (bolitas = pasos + 1) y los tres modos del límite. Corren solas en cada
cambio con GitHub Actions.

## Licencia

[MIT](LICENSE)
