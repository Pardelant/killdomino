// Contenido del reglamento (view/rulebook.js), en inglés como el resto de la interfaz.
//
// Cada cifra y cada ejemplo se comprobó ejecutando el modelo (game/). Si cambia una regla
// en game/ o en docs/reglas/decisiones.md, cambia también su entrada aquí.
// Campos: name, tag (Basics, Tile, Active, Passive), sprite (ruta relativa a scenes/),
// text (qué hace), example (una jugada concreta y su resultado, como en las tarjetas de
// reglas del blackjack) y, opcional, rainbow (el sprite se dibuja con el arcoíris de la x2).

export const RULEBOOK = [
  {
    title: 'HOW TO PLAY',
    intro: 'Beat the rat at dominoes and win its money.',
    entries: [
      {
        name: 'Goal',
        tag: 'Basics',
        sprite: '../sprites/objects/coin.png',
        text: 'You start with $100. Beat 3 bets by having at least $200, then $300, then $450 when a hand ends. Bets cost nothing. End a hand at $0 and you lose.',
        example: 'Bet 3 of 3 is $450 and you have $420. You win a hand for +$35: $455 beats it and you win the game.',
      },
      {
        name: 'Playing a tile',
        tag: 'Basics',
        sprite: '../sprites/dados/dado24.png',
        text: 'Click a tile that matches the open end of the chain. It connects by that number, and you score the number left open.',
        example: 'Open end 4. You play a 2-4 tile: the 4 connects, 2 is left open and you score +2. A 3-5 tile doesn\'t fit.',
      },
      {
        name: 'Drawing',
        tag: 'Basics',
        sprite: '../sprites/dados/dado11.png',
        text: 'Each hand deals 7 tiles plus 3 face-down spares. Double-click the table to draw a spare for free. The hand ends as soon as your hand is empty.',
        example: 'Open end 4, your last tile is a 2-4 and 2 spares are left. Play it: +2 and the hand ends at once. The 2 spares are lost, so draw first if you want them.',
      },
      {
        name: 'The bell',
        tag: 'Basics',
        sprite: '../sprites/UI/buttons/timbre.png',
        text: 'Stuck? Ring the bell: the rat plays 1 to 5 tiles and scores the number each one connects to. You keep playing, but this hand\'s payout isn\'t tripled.',
        example: 'Open end 5. You ring the bell. The rat plays 5-1 (+5) and 1-2 (+1): the rat has 6 points and the open end is now 2.',
      },
      {
        name: 'Hand payout',
        tag: 'Basics',
        sprite: '../sprites/rat/rat_siluete.png',
        text: 'When your hand is empty you get (your points - rat\'s points) x $0.5, tripled if you never rang the bell. Rounded up: wins grow, losses shrink.',
        example: 'No bell, so the rat has 0. You scored 23: 23 x 0.5 x 3 = 34.5, so +$35.\nBell rung, you 20 vs rat 27: -7 x 0.5 = -3.5, so -$3.',
      },
    ],
  },
  {
    title: 'SPECIAL TILES',
    intro: 'Tiles with a picture do something extra when you play them.',
    entries: [
      {
        name: 'Fire tile',
        tag: 'Tile',
        sprite: '../sprites/dados/dado03f.gif',
        text: 'Fits any open end. Its number becomes the new end and scores, even as your last tile. Then 1 random tile in your hand burns and is lost.',
        example: 'Open end 4. You play a fire 3: +3 points, the end becomes 3, and 1 random tile in your hand burns. If that empties your hand, the hand ends, even with tiles left to draw.',
      },
      {
        name: 'TNT',
        tag: 'Tile',
        sprite: '../sprites/dados/dado00e.gif',
        text: 'Fits any open end and scores that number. The end stays the same and the TNT vanishes. Then half the other tiles in your hand (rounded down) burn.',
        example: 'Open end 5, with 5 other tiles in hand. You play the TNT: +5 points, the end stays 5, and 2 random tiles in your hand burn. With only 1 other tile, none burn.',
      },
      {
        name: 'Beer',
        tag: 'Tile',
        sprite: '../sprites/dados/dado00c.gif',
        text: 'Fits any open end. Rolls a die (1 to 6): a tile from the old end to the rolled number goes on the table. The rolled number is the new end and scores.',
        example: 'Open end 2. You play a beer and roll a 5: a 2-5 tile goes on the table, the end becomes 5, +5 points.',
      },
      {
        name: 'Blue magnet',
        tag: 'Tile',
        sprite: '../sprites/dados/dado03n.gif',
        text: 'Fits any odd end (1, 3, 5), whatever its own number. Its number becomes the new end and scores. The Magnet item turns it red.',
        example: 'Open end 5. You play a blue magnet 3: 5 is odd, so it fits. The end becomes 3, +3 points. On a 4 it would not fit.',
      },
      {
        name: 'Red magnet',
        tag: 'Tile',
        sprite: '../sprites/dados/dado04p.gif',
        text: 'Fits any even end (2, 4, 6), whatever its own number. Its number becomes the new end and scores. The Magnet item turns it blue.',
        example: 'Open end 2. You play a red magnet 4: 2 is even, so it fits. The end becomes 4, +4 points. On a 3 it would not fit.',
      },
      {
        name: 'Glass tile',
        tag: 'Tile',
        sprite: '../sprites/dados/dado23t.gif',
        text: 'Fits like a normal tile (one half must match the end), but the end does not change: the matched number stays open and scores.',
        example: 'Open end 3. You play a glass 2-3: the 3 matches, the end stays 3, +3 points. On a 5 it would not fit.',
      },
      {
        name: 'Rainbow tile (x2)',
        tag: 'Tile',
        sprite: '../sprites/dados/dado45.png',
        rainbow: true,
        text: 'Every plain white tile you get, drawn ones included, has a 1 in 10 chance to flash in rainbow colors. It plays as usual, but its points count double.',
        example: 'Open end 4. You play a rainbow 4-5: the 4 matches and the 5 is left open, so 5 x2 = +10 points.',
      },
    ],
  },
  {
    title: 'ITEMS',
    intro: 'You carry one item. Active items are used by clicking them; passive ones always work.',
    entries: [
      {
        name: 'Luck',
        tag: 'Passive',
        sprite: '../sprites/objects/luck.png',
        text: 'When you ring the bell, the rat plays 1 to 5 tiles. With Luck it plays just 1 tile 71% of the time instead of 51%.',
        example: 'You ring the bell. Without Luck the rat plays 2+ tiles 49% of the time (2.1 on average); with Luck, 29% (1.6 on average). Each rat tile scores the open end for the rat.',
      },
      {
        name: 'Demon',
        tag: 'Active',
        sprite: '../sprites/objects/demon.png',
        text: 'Click it: every tile in your hand becomes a plain 6-6 (x2 is lost) and the open end becomes 6. Tiles left to draw don\'t change. One use only.',
        example: 'Open end 2. You hold 1-2, fire 3, TNT and an x2 3-5. Use Demon: all four become 6-6 and the end is 6. Play them all: +24 points (the x2 is gone).',
      },
      {
        name: 'Coin',
        tag: 'Passive',
        sprite: '../sprites/objects/coin.png',
        text: 'After each hand you gain 10% of your cash, rounded up (min $1). It\'s added before the bet check, so it can help you reach the bet.',
        example: 'You end a hand with $145. Coin adds $15 (10% of 145 is 14.5, rounded up). You now have $160.',
      },
      {
        name: 'Blank Tile',
        tag: 'Active',
        sprite: '../sprites/objects/blank.png',
        text: 'Click it to lay a blank tile: the next tile you play fits any open end. A normal or glass tile leaves its higher face open. Once per hand.',
        example: 'Open end 1. You hold a 3-5. Use Blank, then play the 3-5: it fits and leaves the 5 open, +5 points. Careful: a fire, TNT or beer played next uses up the blank too.',
      },
      {
        name: 'Last Burn',
        tag: 'Passive',
        sprite: '../sprites/objects/lastBurn.png',
        text: 'When you have exactly 1 tile left and nothing to draw, it burns at once (no points) and the hand ends, no bell needed.',
        example: 'Nothing left to draw, score 16-0, no bell. Open end 4, you hold 4-5 and 6-6. Play 4-5: +5. The 6-6 burns and the hand ends 21-0, clean: +$32.',
      },
      {
        name: 'Mirror',
        tag: 'Passive',
        sprite: '../sprites/objects/mirror1.png',
        text: 'Doubles (1-1 to 6-6) are removed from your bag: you are never dealt one, not even as a tile to draw.',
        example: 'Without Mirror you get about 1.5 doubles per hand (counting tiles to draw). With Mirror you get none. The rat can still play doubles.',
      },
      {
        name: 'Magnet',
        tag: 'Active',
        sprite: '../sprites/objects/magnetic.png',
        text: 'Click it to flip every magnet in your hand: blue magnets turn red and red ones turn blue. Tiles left to draw don\'t change. Once per hand.',
        example: 'Open end 4. Your blue magnet 5 only sticks to odd ends, so you can\'t play it. Use Magnet: it turns red. Play it: +5 points, open end 5.',
      },
      {
        name: 'The Box',
        tag: 'Basics',
        sprite: '../sprites/UI/box/caixa19.png',
        text: 'Each bet you reach raises the next one by half and opens a box with 3 items (never the one you hold), except the bet that wins the game. You must pick one; it replaces your item.',
        example: 'You hold Coin, end a hand with $225 and the bet is $200: it rises to $300 and the box offers Luck, Mirror and Last Burn. Pick Luck: Coin is gone. Reach two bets at once: two boxes.',
      },
    ],
  },
];
