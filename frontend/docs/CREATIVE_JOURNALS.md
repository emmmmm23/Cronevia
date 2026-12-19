# Creative journals

Open **Journal → New entry**. Choose **Templates** for a starting point, or write directly. A template appends its prompts to existing text and fills an empty title. It places illustrations only on an empty Keepsakes page. **Paper** changes the pattern, tint, ink, and lettering on both pages.

**Checklist** recognizes lines beginning with `☐ `, `☑ `, `[ ] `, or `[x] `. Apply the list to the story, then save the entry. Checking a task in the journal leaves the original itinerary unchanged.

Choose **Decorate** to search stickers by keyword or category. Select a placed sticker to favorite it on this device. On smaller screens use **Adjust sticker**. **Draw & label** creates a transparent PNG in the existing private sticker library. It uses the same storage permissions as uploaded stickers.

From a trip, open the journal link for a day or stop. Choose **Add from itinerary** or **Add linked stop** and review the selection before copying. The text becomes part of the entry and is visible to anyone who can read it. Booking references, descriptions and private notes are excluded. Unlinking a trip preserves text already copied.

## Compatibility

The existing version 1 layout stores optional paper choices and sticker variants. Older clients display the original fallback artwork. No new database migration or runtime dependency is required for an installation with the existing shared journal and scrapbook migrations.

## Checks

Run from the frontend directory with the existing environment configuration. The browser suites use mock Supabase responses. The database suite runs PostgreSQL locally through PGlite.

```sh
npm run build
npm test
npm run test:database
npm run test:e2e -- --config playwright.scrapbook.config.ts
npm run test:e2e -- --config playwright.itinerary.config.ts
npm run test:e2e -- --config playwright.sharing.config.ts
```

The design research covered [Zinnia](https://pixiteapps.com/apps/zinnia/) for themed stationery and reusable artwork, [Day One](https://dayoneapp.com/features/) for prompts and searching older entries, and [Wanderlog](https://wanderlog.com/) for day plans and packing lists.
