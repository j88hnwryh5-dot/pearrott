// Everything the shop sells. No graphics here: the shapes are in cosmetics.js and the effects in trails.js.
// when = the months (1-12) something is on sale. Once you own it you keep it all year.
export const SLOTS = ['head', 'face', 'neck', 'body', 'hands', 'special'];
export const ITEMS = [
  { id: 'leaf', slot: 'head', name: 'PEAR LEAF', price: 0, rank: 'CLASSIC', about: 'THE ONE YOU WERE BORN WITH' },
  { id: 'autumn', slot: 'head', name: 'AUTUMN LEAF', price: 120, rank: 'COMMON', about: 'IT FELL. YOU PICKED IT UP' },
  { id: 'party', slot: 'head', name: 'PARTY HAT', price: 180, rank: 'COMMON', about: 'SOMEBODY HAS TO BE CHEERFUL' },
  { id: 'flower', slot: 'head', name: 'NIGHT BLOOM', price: 260, rank: 'COMMON', about: 'ONLY OPENS IN THE DARK' },
  { id: 'phones', slot: 'head', name: 'HEADPHONES', price: 350, rank: 'RARE', about: 'PLAYS NOTHING BUT STATIC' },
  { id: 'hat', slot: 'head', name: 'TOP HAT', price: 450, rank: 'RARE', about: 'FOR FORMAL SCREAMING' },
  { id: 'gold', slot: 'head', name: 'GOLDEN LEAF', price: 1000, rank: 'EPIC', about: 'HEAVIER THAN IT LOOKS' },
  { id: 'crown', slot: 'head', name: 'ORCHARD CROWN', price: 2000, rank: 'LEGENDARY', about: 'RULER OF A ROTTEN ORCHARD' },
  { id: 'nose', slot: 'face', name: 'CLOWN NOSE', price: 120, rank: 'COMMON', about: 'HONKS IN YOUR HEART' },
  { id: 'glasses', slot: 'face', name: 'ROUND GLASSES', price: 220, rank: 'COMMON', about: 'SEE THEM COMING' },
  { id: 'shades', slot: 'face', name: 'SHADES', price: 380, rank: 'RARE', about: 'TOO COOL TO RUN' },
  { id: 'mask', slot: 'face', name: 'BONE MASK', price: 900, rank: 'EPIC', about: 'FOUND IN THE WOODS. DO NOT ASK' },
  { id: 'bowtie', slot: 'neck', name: 'BOW TIE', price: 200, rank: 'COMMON', about: 'DRESSED FOR DINNER. OR AS DINNER' },
  { id: 'scarf', slot: 'neck', name: 'STRIPED SCARF', price: 300, rank: 'RARE', about: 'WARM, UNLESS IT GRABS IT' },
  { id: 'pack', slot: 'neck', name: 'BACKPACK', price: 500, rank: 'RARE', about: 'FULL OF SNACKS AND REGRET' },
  { id: 'medal', slot: 'neck', name: 'SURVIVOR MEDAL', price: 1200, rank: 'EPIC', about: 'YOU LIVED. WELL DONE' },
  { id: 'bands', slot: 'hands', name: 'WRIST BANDS', price: 160, rank: 'COMMON', about: 'FOR SERIOUS FLAPPERS' },
  { id: 'watch', slot: 'hands', name: 'OLD WATCH', price: 420, rank: 'RARE', about: 'STOPPED AT MIDNIGHT' },
  { id: 'bangles', slot: 'hands', name: 'GOLD BANGLES', price: 1100, rank: 'EPIC', about: 'THEY HEAR YOU JINGLE' },
  { id: 'spinner', slot: 'head', name: 'PROPELLER CAP', price: 800, rank: 'EPIC', about: 'IT REALLY SPINS. IT DOES NOT HELP YOU FLY' },
  { id: 'halo', slot: 'head', name: 'FLOATING HALO', price: 1500, rank: 'LEGENDARY', about: 'TURNS SLOWLY. YOU ARE NOT FOOLING ANYONE' },
  { id: 'pumpkin', slot: 'head', name: 'PUMPKIN LID', price: 600, rank: 'EPIC', about: 'LIMITED: ONLY SOLD IN OCTOBER', when: [10] },
  { id: 'santa', slot: 'head', name: 'RED WINTER HAT', price: 600, rank: 'EPIC', about: 'LIMITED: DECEMBER AND JANUARY', when: [12, 1] },
  { id: 'bunny', slot: 'head', name: 'BUNNY EARS', price: 600, rank: 'EPIC', about: 'LIMITED: MARCH AND APRIL', when: [3, 4] },
  { id: 'shirt', slot: 'body', name: 'STRIPED SHIRT', price: 240, rank: 'COMMON', about: 'FOR ESCAPING THINGS' },
  { id: 'vest', slot: 'body', name: 'WAISTCOAT', price: 420, rank: 'RARE', about: 'IT CAME WITH THE MANSION' },
  { id: 'jacket', slot: 'body', name: 'RED JACKET', price: 750, rank: 'EPIC', about: 'NOBODY CATCHES A BIRD IN A JACKET' },
  { id: 'cape', slot: 'body', name: 'MIDNIGHT CAPE', price: 1600, rank: 'LEGENDARY', about: 'DRAMATIC EXITS INCLUDED' },
  { id: 'gloves', slot: 'hands', name: 'WOOL MITTS', price: 260, rank: 'COMMON', about: 'KNITTED BY THE MATRON' },
  { id: 'ring', slot: 'hands', name: 'PEARL RING', price: 640, rank: 'RARE', about: 'FROM THE BOTTOM OF THE HARBOUR' },
  { id: 'fx-leaves', slot: 'special', name: 'FALLING LEAVES', price: 500, rank: 'RARE', about: 'EFFECT: LEAVES DRIFT OFF YOU' },
  { id: 'fx-bubbles', slot: 'special', name: 'BUBBLES', price: 700, rank: 'RARE', about: 'EFFECT: THEY RISE BEHIND YOU' },
  { id: 'fx-hearts', slot: 'special', name: 'TINY HEARTS', price: 900, rank: 'EPIC', about: 'EFFECT: FOR BIRDS WHO CARE' },
  { id: 'fx-embers', slot: 'special', name: 'EMBERS', price: 1300, rank: 'EPIC', about: 'EFFECT: YOU ARE SLIGHTLY ON FIRE' },
  { id: 'fx-gold', slot: 'special', name: 'GOLD DUST', price: 2400, rank: 'LEGENDARY', about: 'EFFECT: SHINES IN THE DARK' },
  { id: 'fx-snow', slot: 'special', name: 'SNOWFALL', price: 800, rank: 'EPIC', about: 'LIMITED: DECEMBER AND JANUARY', when: [12, 1] },
];
export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
/** Is this on sale this month? */
export const inSeason = (i, month = new Date().getMonth() + 1) => !i.when || i.when.includes(month);
/** Monsters you can be in BE THE MONSTER and IMPOSTER. Kept apart from clothes, so the Mimic never wears one. */
export const FORMS = [
  { id: 'hunter', slot: 'form', name: 'THE MONSTER', price: 0, rank: 'CLASSIC', about: 'POWER: A LONG LEAP' },
  { id: 'blind', slot: 'form', name: 'THE BLIND ONE', price: 1500, rank: 'EPIC', about: 'CANNOT SEE. ONE TOUCH KILLS' },
  { id: 'reaper', slot: 'form', name: 'THE REAPER', price: 2500, rank: 'LEGENDARY', about: 'SCYTHE ARM. A SLICES, B TURNS INVISIBLE' },
  { id: 'scare', slot: 'form', name: 'THE SCARECROW', price: 1800, rank: 'EPIC', about: 'VERY FAST. STUCK WHILE A BIRD LOOKS' },
  { id: 'rotten', slot: 'form', name: 'THE ROTTEN ONE', price: 2200, rank: 'LEGENDARY', about: 'POWER: A GIANT BOUNCE' },
  { id: 'matron', slot: 'form', name: 'THE MATRON', price: 2000, rank: 'EPIC', about: 'NEEDLE PUTS WINGS TO SLEEP. B CHARGES' },
  { id: 'drowned', slot: 'form', name: 'THE DROWNED ONE', price: 3000, rank: 'LEGENDARY', about: 'THROWS HIS HOOK. B FINDS BIRDS' },
  { id: 'gunner', slot: 'form', name: 'THE GUNSLINGER', price: 3200, rank: 'LEGENDARY', about: 'GUN HAND. POWER: SHOOT WHERE YOU POINT' },
  { id: 'cook', slot: 'form', name: 'THE FRY COOK', price: 2400, rank: 'EPIC', about: 'SPATULA HAND. POWER: FLIP BIRDS SKY HIGH' },
  { id: 'plumber', slot: 'form', name: 'THE PLUMBER', price: 2600, rank: 'EPIC', about: 'PLUNGER HAND. POWER: PULL A BIRD TO YOU' },
  { id: 'joiner', slot: 'form', name: 'THE CARPENTER', price: 2800, rank: 'LEGENDARY', about: 'HAMMER HAND. POWER: A SLAM THAT DAZES' },
];
export const FORM_NAMES = Object.fromEntries(FORMS.map(f => [f.id, f.name]));
