// The tracker sticker kit: original die-cut artwork drawn by
// scripts/tracker-stickers.py. Files live directly in /stickers-builtin/
// because tracker decorations only accept built-in paths of that shape.
export interface TrackerSticker { id: string; name: string; url: string }
export interface TrackerStickerSet { id: string; label: string; items: TrackerSticker[] }

const kit = (key: string, name: string): TrackerSticker => ({ id: key, name, url: `/stickers-builtin/${key}.svg` })

export const trackerStickerSets: TrackerStickerSet[] = [
  { id: 'rituals', label: 'Daily rituals', items: [
    kit('kit-sunrise', 'Morning sun'), kit('kit-moon', 'Sleepy moon'), kit('kit-water', 'Glass of water'),
    kit('kit-teacup', 'Teacup'), kit('kit-sneaker', 'Running shoe'), kit('kit-bicycle', 'Bicycle'),
    kit('kit-dumbbell', 'Dumbbells'), kit('kit-books', 'Book stack'),
  ] },
  { id: 'rewards', label: 'Little rewards', items: [
    kit('kit-goldstar', 'Gold star'), kit('kit-rosette', 'Rosette'), kit('kit-seal', 'Wax seal'),
    kit('kit-letter', 'Love letter'), kit('kit-stamp', 'Postage stamp'), kit('kit-rainbow', 'Rainbow'),
  ] },
  { id: 'garden', label: 'Garden', items: [
    kit('kit-plant', 'Potted plant'), kit('kit-mushroom', 'Toadstool'), kit('kit-daisy', 'Pressed daisy'),
    kit('kit-clover', 'Lucky clover'), kit('kit-strawberry', 'Strawberry'), kit('kit-cat', 'Sleepy cat'),
  ] },
]
