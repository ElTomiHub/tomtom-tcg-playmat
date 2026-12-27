'use strict';

// Pokémon that belong together without evolving into each other: [name, members].
// A regional form can be listed with its own key ("144-galarian"); otherwise it follows its species.
// To add a group, add a line. A Pokémon may be in several groups.
globalThis.POKEDEX_GROUPS = (() => {
  const starters = [['Kanto',1],['Johto',152],['Hoenn',252],['Sinnoh',387],['Unova',495],['Kalos',650],['Alola',722],['Galar',810],['Paldea',906]]
    .flatMap(([region,first]) => [0,1,2].map(stage => [region+' starters',[first+stage,first+stage+3,first+stage+6]]));
  return [
    ['Legendary birds',[144,145,146]],
    ['Galarian birds',['144-galarian','145-galarian','146-galarian']],
    ['Mewtwo and Mew',[150,151]],
    ['Legendary beasts',[243,244,245]],
    ['Tower duo',[249,250]],
    ['Legendary titans (Regi)',[377,378,379,486,894,895]],
    ['Eon duo',[380,381]],
    ['Weather trio',[382,383,384]],
    ['Lake guardians',[480,481,482]],
    ['Creation trio',[483,484,487,493]],
    ['Lunar duo',[488,491]],
    ['Sea guardians',[489,490]],
    ['Swords of Justice',[638,639,640,647]],
    ['Forces of Nature (genies)',[641,642,645,905]],
    ['Tao trio',[643,644,646]],
    ['Aura trio',[716,717,718]],
    ['Tapu guardians',[785,786,787,788]],
    ['Light trio',[791,792,800]],
    ['Ultra Beasts',[793,794,795,796,797,798,799,803,804,805,806]],
    ['Heroes of Galar',[888,889,890]],
    ['Calyrex and its steeds',[896,897,898]],
    ['Treasures of Ruin',[1001,1002,1003,1004]],
    ['Paldea ride legends',[1007,1008]],
    ['Ogerpon and the Loyal Three',[1017,1014,1015,1016,1025]],
    ['Ancient Paradox',[984,985,986,987,988,989,1005,1007,1009,1020,1021]],
    ['Future Paradox',[990,991,992,993,994,995,1006,1008,1010,1022,1023]],
    ...starters,
    ['Kanto fossils',[138,140,142]], ['Kanto fossils',[139,141,142]],
    ['Hoenn fossils',[345,347]], ['Hoenn fossils',[346,348]],
    ['Sinnoh fossils',[408,410]], ['Sinnoh fossils',[409,411]],
    ['Unova fossils',[564,566]], ['Unova fossils',[565,567]],
    ['Kalos fossils',[696,698]], ['Kalos fossils',[697,699]],
    ['Galar fossils',[880,881,882,883]],
    ['Pseudo-legendary',[149,248,373,376,445,635,706,784,887,998]],
    ['Pikachu lookalikes',[25,311,312,417,587,702,777,778,877,921]],
    ['Nidoran pair',[29,32]], ['Nidoran pair',[30,33]], ['Nidoran pair',[31,34]],
    ['Tauros and Miltank',[128,241]],
    ['Volbeat and Illumise',[313,314]],
    ['Zangoose and Seviper',[335,336]],
    ['Lunatone and Solrock',[337,338]],
    ['Elemental monkeys',[511,513,515]], ['Elemental monkeys',[512,514,516]],
    ['Throh and Sawk',[538,539]],
    ['Karrablast and Shelmet',[588,616]], ['Escavalier and Accelgor',[589,617]],
    ['Rufflet and Vullaby',[627,629]], ['Braviary and Mandibuzz',[628,630]],
    ['Heatmor and Durant',[631,632]],
    ['Carbink and Diancie',[703,719]],
    ['Oranguru and Passimian',[765,766]],
    ['Turtonator and Drampa',[776,780]],
    ['Stonjourner and Eiscue',[874,875]],
    ['Dondozo and Tatsugiri',[977,978]]
  ].map(([name,members]) => [name,members.map(String)]);
})();
