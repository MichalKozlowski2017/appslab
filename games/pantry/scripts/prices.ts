/**
 * Refreshes the bundled price pack (public/prices.json) from GUS and Eurostat, with the same code the price
 * service uses. The game ships with this pack and then asks the service for newer ones.
 *
 *   pnpm --filter @funfactory-game/pantry prices
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildPack } from '../../../services/pantry-prices/lib/build.ts';

const pack = await buildPack();
const file = join(import.meta.dirname, '../public/prices.json');
await writeFile(file, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`prices.json: ${pack.updated} (${pack.source}), ${Object.keys(pack.prices).length} products from GUS, food index ${pack.foodIndex ?? 'none'}`);
