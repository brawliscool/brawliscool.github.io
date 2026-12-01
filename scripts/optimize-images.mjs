import {readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const directory = new URL('../images/', import.meta.url);
const imagePath = name => fileURLToPath(new URL(name, directory));

await sharp(imagePath('tesla2.jpg'))
  .resize({width: 800, withoutEnlargement: true})
  .webp({quality: 78})
  .toFile(imagePath('tesla2.webp'));

for (const name of await readdir(directory)) {
  if (!name.endsWith('.webp')) continue;
  // Use the original photo when available to avoid a second lossy encode.
  const input = name === 'tesla2.webp' ? 'tesla2.jpg' : name;
  for (const width of [360, 480, 640, 800]) {
    await sharp(imagePath(input))
      .resize({width, withoutEnlargement: true})
      .avif({quality: 55, effort: 6})
      .toFile(imagePath(`${name.slice(0, -5)}-${width}.avif`));
  }
}
