// Vértice: el primero. Un triángulo, el cubo y la nave. Enseña sin explicar: cada cosa aparece antes donde fallar cuesta poco.
// Cada salto es una nota de la melodía. Subir es la idea del nivel: la escala que sube antes de cada golpe de la canción son peldaños.
{
const toques = [
  4, 5.5, 8, 9.5, 12, 13.5,                           // entrada: «do do LA»: se salta en la primera y en la aguda
  16, 17, 18, 20, 21, 22, 24, 25.5, 28, 29.5,         // estrofa: tres notas que suben, otras tres, y luego la primera y la aguda
  32, 33.5, 34.5, 36, 37.5, 38.5, 40, 41.5, 42.5, 44, 45.5, 46.5, // larga, corta, corta
  48, 49.5, 52, 53.5, 56, 57, 58, 59, 60, 61, 62, 63, // subida: una escala entera, peldaño a peldaño
  /*nave1*/ [64, 65], [65.875, 66.125], [66.375, 66.625], [66.875, 67.125], [67.5, 67.875], [68.125, 68.75], [69.25, 69.5], [70.25, 70.625], [70.875, 71.125], [71.625, 72.375], [72.625, 72.875], [73.25, 73.5], [74.25, 74.75], [75.125, 75.375], [75.75, 76.125], [76.5, 76.875], [77.375, 77.875], [78.5, 78.875], [79.25, 79.625], [79.875, 80.375], [80.75, 81], [81.375, 81.625], [82.375, 82.875], [83.25, 83.5], [83.75, 84.125], [84.375, 85], [85.75, 86], [86.5, 87], [87.625, 88.375], [88.625, 89], [89.625, 89.875], [90.5, 91], [91.375, 91.75], [92.375, 92.75], [93.125, 93.625], [94, 94.375], [94.875, 95.25], /*fin*/
  97.5, 98.5, 100, 101.5, 102.5, 104, 105.5, 106.5, 108, 109.5, 110.5, // calma: la melodía sola, entre islas
  112, 113.5, 114.5, 116, 117.5, 118.5, 120, 121.5, 122.5, 124, 125.5, 126.5, // segundo golpe: el mismo dibujo, con más en juego
  /*nave2*/ [127.5, 128.5], [129.25, 129.5], [129.875, 130.125], [130.375, 130.75], [131, 131.375], [131.625, 131.875], [132.625, 132.875], [133.25, 133.75], [134.125, 134.75], /*fin*/
  136, 137, 138, 139, 140, 141, 142, 143.5            // la pirámide
];
Niveles.registra({
  id: 'n1', nombre: 'Vértice', lados: 3, cancion: 'c1', bpm: 130, fin: 144, demo: 56, demoFin: 128, toques,
  hace(N) {
    const { x, bloque, pincho, moneda } = N;
    // plataforma a la que se llega saltando en «b» y que se deja saltando en «b2»: hasta el suelo, o isla suelta
    const pl = (b, h, b2, o = {}) => bloque(x(b) + 2.5, o.isla ? h - 1 : o.y ?? 0, x(b2) + (o.mas ?? .9) - x(b) - 2.5, o.isla ? 1 : h - (o.y ?? 0)), isla = (b, h, b2, o) => pl(b, h, b2, { isla: 1, ...o }), pin = (b, h = 0, n = 1) => pincho(x(b) + 2 - n / 2, h, n);
    // entrada
    N.texto(4.4, 3.9, 'Haz clic o pulsa espacio', { tactil: 'Toca la pantalla' }); for (const b of [4, 5.5, 8, 9.5, 12]) pin(b); pl(13.5, 1, 15, { mas: 0 });
    // estrofa: una escalera, tres islas sin nada debajo (si te caes, sigues corriendo), dos pinchos sueltos y dos peldaños
    N.texto(15.3, 4.4, 'Mantén pulsado y seguirás saltando'); pl(16, 1, 17, { mas: 2.5 }); pl(17, 2, 18, { mas: 2.5 }); pl(18, 3, 20, { mas: 1.6 }); moneda(x(19) + 2, 5.7);
    isla(20, 3, 21, { mas: 1.6 }); isla(21, 4, 22, { mas: 1.6 }); pin(24); pin(25.5); pl(28, 1, 29.5, { mas: 2.5 }); pl(29.5, 2, 31.1, { mas: 0 });
    // estrofa 2: cada vez un suelo distinto
    pl(32, 1, 33.5, { mas: 2.5 }); pl(33.5, 2, 34.5, { mas: 2.5 }); pl(34.5, 3, 37.5); pin(36, 3); isla(37.5, 3, 38.5); isla(38.5, 2, 40); pincho(x(37.5) + 1, 0, 15);
    isla(40, 2, 41.5); isla(41.5, 3, 42.5); isla(42.5, 4, 44); pincho(x(41) + 1, 0, 11); pl(44, 3, 45.5); pl(45.5, 2, 46.5); pl(46.5, 1, 48, { mas: -2 });
    // subida
    pin(48); pin(49.5); pincho(x(52) + 1.3, 0, 2, { s: .7 }); pin(53.5); for (let i = 0; i < 7; i++) pl(56 + i, i + 1, 57 + i, { mas: 2.5 });
    // la nave: sube a la nota aguda y baja hasta la siguiente frase. Columnas abajo donde se sube, colgando donde se baja
    N.forma(63.5, 'nave', [4, 14]); N.texto(65.5, 12.9, 'Mantén para subir, suelta para bajar');
    const col = (b, y, arriba, ancho = 2) => { const X = Math.round(x(b)) - ancho / 2, h = Math.round(y); if (arriba) { if (h + ancho < 14) bloque(X, h + ancho, ancho, 14 - h - ancho); pincho(X, h + ancho, 1, { r: 2, s: ancho }); } else { if (h - ancho > 4) bloque(X, 4, ancho, h - ancho - 4); pincho(X, h - ancho, 1, { s: ancho }); } };
    for (const [b, y, a] of [[68, 9.6, 1], [69.75, 8, 0], [72, 9.6, 1], [73.75, 8.6, 0], [76, 11.8, 1], [79.75, 9.4, 1], [81.75, 7.6, 0], [84, 9.4, 1], [85.75, 8, 0], [88, 9.6, 1], [89.75, 9, 0], [93.75, 10, 1]]) col(b, y, a); moneda(x(78), 12.4);
    for (const b of [71, 75, 83, 87]) pincho(x(b) - 1.5, 4, 3);
    // calma: por las islas, o dejándose caer a por la moneda
    N.forma(96, 'cubo', null); pin(97.5); pl(98.5, 1, 100); isla(100, 2, 101.5); isla(101.5, 3, 102.5); isla(102.5, 4, 104); isla(104, 4, 105.5); isla(105.5, 5, 106.5); isla(106.5, 4, 108); pincho(x(104) + 1, 0); moneda(x(106), .5); pincho(x(107), 0); isla(108, 3, 109.5); isla(109.5, 2, 110.5); pl(110.5, 1, 112);
    // segundo golpe
    isla(112, 2, 113.5); isla(113.5, 3, 114.5); isla(114.5, 4, 116); pincho(x(112) + 1, 0, 15); pl(116, 3, 119); pin(117.5, 3); pl(118.5, 2, 120, { mas: .9 }); isla(120, 3, 121.5); isla(121.5, 4, 122.5); isla(122.5, 4, 124); pincho(x(120) + 1, 0, 15); pl(124, 3, 126.5); pin(125.5, 3);
    N.forma(127, 'nave', [1, 12]); for (const [b, y, a] of [[129, 4, 0], [130.75, 7.6, 1], [132.25, 5, 0], [134, 7, 1]]) col(b, y, a);
    // la pirámide
    N.forma(135, 'cubo', null); for (let i = 0; i < 7; i++) pl(136 + i, i + 1, i < 6 ? 137 + i : 153, { mas: 2.5 });
  }
});
}
