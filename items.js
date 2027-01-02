// Everything the shop sells. No graphics here: the shapes are in cosmetics.js.
export const SLOTS = ['head', 'face', 'neck', 'hands'];
export const ITEMS = [
  { id: 'leaf', slot: 'head', name: 'PEAR LEAF', price: 0, rank: 'CLASSIC' },
  { id: 'autumn', slot: 'head', name: 'AUTUMN LEAF', price: 120, rank: 'COMMON' },
  { id: 'party', slot: 'head', name: 'PARTY HAT', price: 180, rank: 'COMMON' },
  { id: 'flower', slot: 'head', name: 'NIGHT BLOOM', price: 260, rank: 'COMMON' },
  { id: 'phones', slot: 'head', name: 'HEADPHONES', price: 350, rank: 'RARE' },
  { id: 'hat', slot: 'head', name: 'TOP HAT', price: 450, rank: 'RARE' },
  { id: 'gold', slot: 'head', name: 'GOLDEN LEAF', price: 1000, rank: 'EPIC' },
  { id: 'crown', slot: 'head', name: 'ORCHARD CROWN', price: 2000, rank: 'LEGENDARY' },
  { id: 'nose', slot: 'face', name: 'CLOWN NOSE', price: 120, rank: 'COMMON' },
  { id: 'glasses', slot: 'face', name: 'ROUND GLASSES', price: 220, rank: 'COMMON' },
  { id: 'shades', slot: 'face', name: 'SHADES', price: 380, rank: 'RARE' },
  { id: 'mask', slot: 'face', name: 'BONE MASK', price: 900, rank: 'EPIC' },
  { id: 'bowtie', slot: 'neck', name: 'BOW TIE', price: 200, rank: 'COMMON' },
  { id: 'scarf', slot: 'neck', name: 'STRIPED SCARF', price: 300, rank: 'RARE' },
  { id: 'pack', slot: 'neck', name: 'BACKPACK', price: 500, rank: 'RARE' },
  { id: 'medal', slot: 'neck', name: 'SURVIVOR MEDAL', price: 1200, rank: 'EPIC' },
  { id: 'bands', slot: 'hands', name: 'WRIST BANDS', price: 160, rank: 'COMMON' },
  { id: 'watch', slot: 'hands', name: 'OLD WATCH', price: 420, rank: 'RARE' },
  { id: 'bangles', slot: 'hands', name: 'GOLD BANGLES', price: 1100, rank: 'EPIC' },
];
export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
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
