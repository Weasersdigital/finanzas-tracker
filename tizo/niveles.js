// Los cuatro niveles de la Costa de Cuerdas. «y» crece hacia abajo; el suelo normal está en la fila 11.
// S(x, ancho, y, alto) suelo · T tablón · K cuerda elástica · C cajas · J(x, y, qué) cántaro · Q(x, y, cuántas, arco) chispas
// E(bicho, x, y) enemigo · F farol · B botella · P(x, y, ancho, dx, dy, segundos) plataforma móvil · U púas · pozo(x, y, destino x, destino y) · fin faro
globalThis.NIVELES = [
{ nombre: 'Playa de las Cuerdas', tema: 'playa', W: 226, tiempo: 240, zonas: [{ x0: 0, x1: 190 }, { x0: 196, x1: 226, cueva: true }],
  pistas: [[5, 7, ['iz', 'de'], 'moverte'], [14, 6, ['salto'], 'saltar. Mantén para subir más'], [37.5, 6, ['corre'], 'mantén para correr'], [64, 5, ['salto'], 'sobre una gota, mantén para rebotar alto'], [74, 5, ['ab'], 'bajar al pozo'], [84, 3.4, ['salto'], 'mantén al caer en la cuerda'], [97, 3.4, ['salto'], 'otra vez en el aire: Fogonazo, 3 chispas']],
  botes: ['«El farero se marchó una noche sin luna. Nadie volvió a subir.»', '«Las cuerdas de tender aguantan más de lo que parecen. Palabra de lavandera.»', '«A las polillas no les gustas tú. Les gusta la luz.»'],
  hace({ S, T, K, C, J, Q, E, F, B, pozo, fin }) {
    // presentar: encender, saltar y pisar, con sitio de sobra
    S(0, 30); F(9); Q(14, 9, 3, 1); E('gota', 21); Q(23, 10, 2); J(26, 7, 'pina');
    S(30, 4, 13); Q(31, 11, 2);
    // una duna en terrazas y un tablón alto que pide mantener el salto
    S(34, 44); S(39, 15, 10); S(43, 7, 9); E('gota', 47, 9); T(45, 5, 4); Q(45, 3, 4);
    // desarrollar: dos seguidos, primer pozo
    E('gota', 59); E('gota', 61); F(66); C(69, 7, 3); Q(69, 5, 3); pozo(73, 11, 199, 11);
    Q(78, 8, 3, 1); S(81, 15); K(85, 9, 4); T(89, 4, 4); B(91, 2); Q(86, 5, 2);
    // dar la vuelta: postes sobre el mar
    S(99, 2, 10); S(104, 2, 8); S(109, 2, 10); S(114, 2, 7); for (const [x, y] of [[96, 8], [101, 7], [106, 6], [111, 6]]) Q(x, y, 3, 1);
    S(119, 24); F(121); J(124, 7, 'pina'); E('caracol', 130); T(129, 4, 3); T(135, 4, 3); Q(135, 2, 3); E('gota', 136); E('gota', 138); T(141, 4, 3); Q(141, 2, 3);
    // rematar: la polilla y el faro
    S(147, 43); Q(143, 8, 4, 1); E('polilla', 157, 7); F(161); T(155, 7, 3); T(159, 4, 3); B(160, 1); E('gota', 168); S(172, 2, 10); fin(180);
    // la cueva del pozo: un paso estrecho y una botella
    S(196, 30); S(196, 30, 0, 3); S(196, 2, 0); S(224, 2, 0); Q(201, 9, 3, 1); S(205, 3, 9); S(210, 4, 3, 7); Q(210, 10, 4); E('erizo', 217); T(217, 7, 3); B(218, 5); J(215, 6); Q(214, 9, 2); pozo(221, 11, 92, 11);
  } },
{ nombre: 'Tejados de la Lonja', tema: 'tejados', W: 236, tiempo: 260, zonas: [{ x0: 0, x1: 200 }, { x0: 206, x1: 236, cueva: true }],
  botes: ['«La lonja cerró cuando se apagó el faro. Los peces, encantados.»', '«Si un caracol resopla, aprovecha el viento.»', '«Desde aquí arriba se veía la luz de las cuatro islas.»'],
  hace({ S, T, K, C, J, Q, E, F, B, P, U, pozo, fin }) {
    S(0, 16); J(10, 7); S(18, 9, 9); E('gota', 23, 9); S(30, 8, 7); Q(27, 6, 3, 1); E('gota', 34, 7);
    K(39, 11, 4); Q(40, 5, 2); S(44, 10, 5); E('caracol', 50, 5); B(50, -2); J(46, 1, 'pina');
    S(57, 7, 8); K(65, 11, 3); S(69, 9, 6); E('gota', 74, 6); F(71, 6); Q(65, 6, 3);
    P(79, 7, 3, 7, 0, 5); Q(81, 5, 6); S(90, 12, 8); U(95, 7, 1); E('gota', 99, 8); pozo(100, 8, 209, 11);
    K(103, 11, 3); K(108, 11, 3); K(113, 11, 3); Q(106, 5, 2); Q(111, 5, 2); S(117, 9, 7); F(119, 7); J(122, 3, 'pina'); E('polilla', 128, 4);
    P(127, 8, 3, 0, -4, 4); S(131, 7, 4); Q(131, 2, 5); E('erizo', 135, 4); S(140, 6, 7); C(143, 3, 3); B(144, 1); S(148, 8, 9); E('gota', 151, 9); E('gota', 153, 9);
    P(157, 9, 3, 5, -2, 4.5); S(166, 8, 7); F(168, 7); E('caracol', 171, 7); T(173, 1, 4); Q(173, -1, 4); S(176, 24, 10); E('polilla', 180, 5); E('gota', 183, 10); fin(192, 10);
    S(206, 30); S(206, 30, 0, 3); S(206, 2, 0); S(234, 2, 0); K(213, 10, 3); T(217, 6, 4); Q(217, 4, 4); B(222, 4); T(221, 6, 3); E('gota', 220); J(226, 7, 'sal'); pozo(230, 11, 119, 7);
  } },
{ nombre: 'Muelle de las Anguilas', tema: 'muelle', W: 222, tiempo: 280, zonas: [{ x0: 0, x1: 222 }],
  botes: ['«Campanón se metió en la campana del barco y ya no quiso salir.»', '«La anguila se hincha antes de escupir. Cuenta hasta uno.»', '«Encendí el último farol del muelle. Subo al faro. No me esperéis.»'],
  hace({ S, T, K, C, J, Q, E, F, B, P, U, fin }) {
    S(0, 18); E('gota', 14); J(8, 7, 'pina'); P(19, 11, 4, 6, 0, 6); Q(21, 9, 6); S(30, 10); E('erizo', 35); E('anguila', 41, 12.3);
    S(43, 5, 10); Q(44, 8, 3); E('anguila', 50, 11.7, { fase: 2 }); S(53, 12, 10); F(55, 10); E('caracol', 60, 10); T(60, 3, 3); B(61, 1);
    P(66, 10, 3, 5, 0, 4.5); P(75, 8, 3, 0, -3, 4); S(80, 9, 6); E('polilla', 84, 3); E('gota', 86, 6); J(83, 2, 'sal'); Q(89, 7, 4, 1);
    S(93, 14); E('erizo', 97); E('erizo', 101, 11, { fase: 3 }); Q(96, 8, 8); F(104); K(108, 11, 3); Q(109, 5, 2); T(111, 5, 4); E('anguila', 113, 11.2); S(116, 3, 9); S(121, 3, 8);
    E('anguila', 125, 11.5, { fase: 1 }); S(127, 12, 10); C(131, 6, 4); B(132, 4); E('gota', 134, 10); E('gota', 136, 10); J(129, 6, 'pina');
    P(140, 10, 3, 6, -2, 5); P(151, 8, 3, 6, 2, 5); Q(143, 6, 3); Q(154, 6, 3); S(161, 10); F(163); U(166, 10, 2); E('polilla', 168, 6); K(172, 11, 3); S(176, 4, 8); K(181, 11, 3); Q(182, 5, 2); B(182, 3); S(185, 4, 8);
    E('anguila', 190, 11.7); S(192, 30); J(194, 7, 'rayo'); E('erizo', 197); E('gota', 201); E('gota', 203); E('gota', 205); fin(212);
  } },
{ nombre: 'El Faro Viejo', tema: 'faro', W: 28, H: 78, tiempo: 300, agua: 200, zonas: [{ x0: 0, x1: 28 }], jefe: { y: 13, cierra: [[12, 4]] },
  botes: ['«Ciento doce escalones. La mitad ya no están.»', '«Huele a mecha vieja. Falta poco.»', '«Cuando se estrelle, salta encima. Es lo único que entiende.»'],
  hace({ S, T, K, C, J, Q, E, F, B, P, U, fin, ini }) {
    S(0, 2, 0); S(26, 2, 0); S(2, 24, 76); ini(5, 76); J(9, 72, 'pina'); T(13, 73, 5); T(20, 70, 5); E('gota', 22, 70); T(12, 67, 5); T(4, 64, 6); E('caracol', 7, 64); Q(6, 58, 3); B(3, 57);
    T(12, 61, 4); S(18, 8, 58, 2); F(23, 58); E('erizo', 20, 58); P(12, 58, 3, -6, -4, 5); S(2, 8, 52, 2); E('gota', 6, 52); Q(3, 50, 5); K(12, 51, 4); Q(13, 45, 2);
    T(18, 45, 6); E('polilla', 20, 41); J(22, 41, 'pina'); T(11, 42, 5); S(2, 7, 39, 2); F(4, 39); U(7, 38, 1); T(11, 36, 4); P(17, 35, 3, 4, -5, 5); B(24, 28); T(23, 30, 3); S(12, 5, 28, 2); E('caracol', 14, 28);
    Q(13, 22, 3); T(4, 25, 6); E('gota', 6, 25); T(11, 22, 4); T(18, 20, 6); F(20, 20); J(23, 16, 'sal'); T(12, 17, 4); B(3, 19); T(2, 21, 3);
    S(2, 24, 13, 1); for (let x = 12; x < 16; x++) T(x, 13, 1); // la arena, con una trampilla que se cierra al entrar
    K(4, 9, 3); K(21, 9, 3); fin(14, 13);
  } }
];
