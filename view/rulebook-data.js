// Contenido del reglamento (view/rulebook.js), en español.
//
// Cada cifra y cada ejemplo se comprobó ejecutando el modelo (game/). Si cambia una regla
// en game/ o en docs/reglas/decisiones.md, cambia también su entrada aquí.
// Campos: name, tag (clave fija: Basics, Tile, Active, Passive; rulebook.js la muestra en español), sprite (ruta relativa a scenes/),
// text (qué hace), example (una jugada concreta y su resultado, como en las tarjetas de
// reglas del blackjack) y, opcional, rainbow (el sprite se dibuja con el arcoíris de la x2).

export const RULEBOOK = [
  {
    title: 'CÓMO SE JUEGA',
    intro: 'Gánale a la rata al dominó y quédate con su dinero.',
    entries: [
      {
        name: 'Objetivo',
        tag: 'Basics',
        sprite: '../sprites/objects/coin.png',
        text: 'Empiezas con 100$. Supera 3 apuestas: acaba una mano con al menos 200$, luego con 300$ y luego con 450$. Apostar no cuesta nada. Si acabas una mano con 0$, pierdes.',
        example: 'La apuesta 3 de 3 es de 450$ y tienes 420$. Ganas +35$ en una mano: con 455$ la superas y ganas la partida.',
      },
      {
        name: 'Jugar una ficha',
        tag: 'Basics',
        sprite: '../sprites/dados/dado24.png',
        text: 'Haz clic en una ficha que encaje con el extremo abierto de la cadena. Se une por ese número y sumas el número que queda abierto.',
        example: 'Extremo abierto: 4. Juegas una 2-4: el 4 se une, el 2 queda abierto y sumas +2. Una 3-5 no encaja.',
      },
      {
        name: 'Robar',
        tag: 'Basics',
        sprite: '../sprites/dados/dado11.png',
        text: 'En cada mano se reparten 7 fichas y 3 fichas ocultas. Haz doble clic en la mesa para robar una gratis. La mano acaba en cuanto vacías tu mano, aunque queden ocultas.',
        example: 'Extremo abierto: 4. Tu última ficha es una 2-4 y quedan 2 ocultas. La juegas: +2 y la mano acaba al instante. Las 2 ocultas se pierden; si las quieres, roba antes.',
      },
      {
        name: 'El timbre',
        tag: 'Basics',
        sprite: '../sprites/UI/buttons/timbre.png',
        text: '¿Atascado? Toca el timbre: la rata juega de 1 a 5 fichas y suma el número por el que se une cada una. Sigues jugando, pero el cobro de esta mano no se triplica.',
        example: 'Extremo abierto: 5. Tocas el timbre. La rata juega 5-1 (+5) y 1-2 (+1): ya tiene 6 puntos y el extremo pasa a ser 2.',
      },
      {
        name: 'Cobro de la mano',
        tag: 'Basics',
        sprite: '../sprites/rat/rat_siluete.png',
        text: 'Al vaciar tu mano cobras (tus puntos - los de la rata) x 0,5$, triplicado si no tocaste el timbre. Se redondea hacia arriba: las ganancias suben y las pérdidas bajan.',
        example: 'Sin timbre, la rata tiene 0. Has sumado 23: 23 x 0,5 x 3 = 34,5 y se redondea a +35$.\nCon timbre, tú 20 y la rata 27: -7 x 0,5 = -3,5 y se redondea a -3$.',
      },
    ],
  },
  {
    title: 'FICHAS ESPECIALES',
    intro: 'Las fichas con dibujo hacen algo extra al jugarlas.',
    entries: [
      {
        name: 'Ficha de fuego',
        tag: 'Tile',
        sprite: '../sprites/dados/dado03f.gif',
        text: 'Encaja en cualquier extremo. Su número pasa a ser el nuevo extremo y puntúa, aunque sea tu última ficha. Luego se quema 1 ficha al azar de tu mano y se pierde.',
        example: 'Extremo abierto: 4. Juegas un fuego 3: +3 puntos, el extremo pasa a 3 y se quema 1 ficha al azar de tu mano. Si así se vacía tu mano, la mano termina aunque queden fichas por robar.',
      },
      {
        name: 'TNT',
        tag: 'Tile',
        sprite: '../sprites/dados/dado00e.gif',
        text: 'Encaja en cualquier extremo y puntúa el número del extremo, que no cambia. La TNT desaparece y luego se quema la mitad de tus otras fichas (redondeando hacia abajo).',
        example: 'Extremo abierto 5 y otras 5 fichas en la mano. Juegas la TNT: +5 puntos, el extremo sigue en 5 y se queman 2 fichas al azar de tu mano. Si solo tienes otra ficha, no se quema ninguna.',
      },
      {
        name: 'Cerveza',
        tag: 'Tile',
        sprite: '../sprites/dados/dado00c.gif',
        text: 'Encaja en cualquier extremo. Se tira un dado (1 a 6) y va a la mesa una ficha que une el extremo anterior con el número que sale, que es el nuevo extremo y puntúa.',
        example: 'Extremo abierto: 2. Juegas una cerveza y sacas un 5: va a la mesa una ficha 2-5, el extremo pasa a 5, +5 puntos.',
      },
      {
        name: 'Imán azul',
        tag: 'Tile',
        sprite: '../sprites/dados/dado03n.gif',
        text: 'Encaja en cualquier extremo impar (1, 3, 5), aunque su número no coincida. Su número pasa a ser el nuevo extremo y puntúa. El objeto Polaridad lo vuelve rojo.',
        example: 'Extremo abierto: 5. Juegas un imán azul 3: el 5 es impar, así que encaja. El extremo pasa a 3, +3 puntos. Sobre un 4 no encajaría.',
      },
      {
        name: 'Imán rojo',
        tag: 'Tile',
        sprite: '../sprites/dados/dado04p.gif',
        text: 'Encaja en cualquier extremo par (2, 4, 6), aunque su número no coincida. Su número pasa a ser el nuevo extremo y puntúa. El objeto Polaridad lo vuelve azul.',
        example: 'Extremo abierto: 2. Juegas un imán rojo 4: el 2 es par, así que encaja. El extremo pasa a 4, +4 puntos. Sobre un 3 no encajaría.',
      },
      {
        name: 'Ficha de cristal',
        tag: 'Tile',
        sprite: '../sprites/dados/dado23t.gif',
        text: 'Encaja como una ficha normal (una mitad debe coincidir con el extremo), pero el extremo no cambia: el número que coincide sigue abierto y puntúa.',
        example: 'Extremo abierto: 3. Juegas un cristal 2-3: el 3 coincide, el extremo sigue en 3, +3 puntos. Sobre un 5 no encajaría.',
      },
      {
        name: 'Ficha arcoíris (x2)',
        tag: 'Tile',
        sprite: '../sprites/dados/dado45.png',
        rainbow: true,
        text: 'Cada ficha blanca normal que recibes, también al robar, tiene 1 posibilidad entre 10 de brillar en colores de arcoíris. Se juega igual, pero sus puntos cuentan doble.',
        example: 'Extremo abierto: 4. Juegas un arcoíris 4-5: el 4 coincide y el 5 queda abierto, así que 5 x2 = +10 puntos.',
      },
    ],
  },
  {
    title: 'OBJETOS',
    intro: 'Llevas un objeto. Los activos se usan con un clic; los pasivos actúan solos.',
    entries: [
      {
        name: 'Suerte',
        tag: 'Passive',
        sprite: '../sprites/objects/luck.png',
        text: 'Al tocar el timbre, la rata juega de 1 a 5 fichas. Con Suerte juega solo 1 ficha el 71% de las veces, en vez del 51%.',
        example: 'Tocas el timbre. Sin Suerte, la rata juega 2 fichas o más el 49% de las veces (2,1 de media); con Suerte, el 29% (1,6 de media). Por cada ficha, la rata suma el extremo.',
      },
      {
        name: 'Demonio',
        tag: 'Active',
        sprite: '../sprites/objects/demon.png',
        text: 'Haz clic: cada ficha de tu mano se vuelve un 6-6 normal (se pierde la x2) y el extremo pasa a ser 6. Las fichas por robar no cambian. Un solo uso.',
        example: 'Extremo abierto: 2. Tienes 1-2, fuego 3, TNT y un 3-5 x2. Usas Demonio: las cuatro se vuelven 6-6 y el extremo es 6. Las juegas todas: +24 puntos (la x2 se pierde).',
      },
      {
        name: 'Moneda',
        tag: 'Passive',
        sprite: '../sprites/objects/coin.png',
        text: 'Tras cada mano ganas el 10% de tu dinero, redondeado hacia arriba (mínimo 1$). Se suma antes de comprobar la apuesta, así que puede ayudarte a alcanzarla.',
        example: 'Acabas una mano con 145$. Moneda suma 15$ (el 10% de 145 es 14,5, redondeado hacia arriba). Ahora tienes 160$.',
      },
      {
        name: 'Ficha en blanco',
        tag: 'Active',
        sprite: '../sprites/objects/blank.png',
        text: 'Haz clic para poner una ficha en blanco: tu próxima ficha encaja en cualquier extremo. Si es normal o de cristal, deja abierta su cara mayor. Una vez por mano.',
        example: 'Extremo abierto: 1. Tienes un 3-5. Usas Ficha en blanco y juegas el 3-5: encaja y deja abierto el 5, +5 puntos. Ojo: si justo después juegas fuego, TNT o cerveza, también se gasta.',
      },
      {
        name: 'Última quema',
        tag: 'Passive',
        sprite: '../sprites/objects/lastBurn.png',
        text: 'Cuando te queda exactamente 1 ficha y nada por robar, se quema al instante (sin puntos) y la mano termina, sin tener que tocar el timbre.',
        example: 'Nada por robar, vas 16-0 y no has tocado el timbre. Extremo 4, tienes 4-5 y 6-6. Juegas el 4-5: +5. El 6-6 se quema y la mano acaba 21-0, con cobro triple: +32$.',
      },
      {
        name: 'Espejo',
        tag: 'Passive',
        sprite: '../sprites/objects/mirror1.png',
        text: 'Los dobles (1-1 a 6-6) se quitan de tu bolsa: nunca te reparten uno, ni siquiera como ficha por robar.',
        example: 'Sin Espejo te tocan unos 1,5 dobles por mano (contando las fichas por robar). Con Espejo, ninguno. La rata sí puede jugar dobles.',
      },
      {
        name: 'Polaridad',
        tag: 'Active',
        sprite: '../sprites/objects/magnetic.png',
        text: 'Haz clic para dar la vuelta a todos los imanes de tu mano: los azules se vuelven rojos y los rojos, azules. Las fichas por robar no cambian. Una vez por mano.',
        example: 'Extremo abierto: 4. Tu imán azul 5 solo se pega a extremos impares, así que no puedes jugarlo. Usas Polaridad: se vuelve rojo. Lo juegas: +5 puntos, extremo 5.',
      },
      {
        name: 'La caja',
        tag: 'Basics',
        sprite: '../sprites/UI/box/caixa19.png',
        text: 'Cada apuesta que alcanzas, salvo la que gana la partida, abre una caja con 3 objetos (nunca el tuyo) y sube la siguiente un 50%. Debes elegir uno: reemplaza al tuyo.',
        example: 'Llevas Moneda, acabas una mano con 225$ y la apuesta es 200$: sube a 300$ y la caja ofrece Suerte, Espejo y Última quema. Eliges Suerte: adiós Moneda. Dos apuestas a la vez: dos cajas.',
      },
    ],
  },
];
