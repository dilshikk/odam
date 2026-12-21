import sharp from 'sharp';

/**
 * Сжатие загружаемых картинок.
 * Длинная сторона уменьшается до MAX_SIDE px с сохранением пропорций:
 * 8000×6000 → 1000×750, 6000×8000 → 750×1000. Картинки меньше MAX_SIDE не увеличиваются.
 */
export const MAX_SIDE = 1000;
const JPEG_QUALITY = 82;
const WEBP_QUALITY = 80;

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

/**
 * @param {Buffer} buffer исходный файл
 * @param {string} mimetype тип исходного файла
 * @returns {Promise<{ buffer: Buffer, mimetype: string, ext: string, width: number, height: number }>}
 */
export async function compressImage(buffer, mimetype) {
  // GIF может быть анимированным: sharp сохранил бы только первый кадр, поэтому не трогаем
  if (mimetype === 'image/gif') {
    const meta = await sharp(buffer).metadata();
    return { buffer, mimetype, ext: EXT[mimetype], width: meta.width ?? 0, height: meta.height ?? 0 };
  }

  // rotate() без аргументов поворачивает фото с телефона по EXIF, иначе после сжатия оно легло бы набок
  const pipeline = sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true });

  let outType = mimetype;
  if (mimetype === 'image/png') {
    // PNG без прозрачности (обычно фото) намного легче в JPEG; с прозрачностью (логотипы) — остаётся PNG
    const { hasAlpha } = await sharp(buffer).metadata();
    outType = hasAlpha ? 'image/png' : 'image/jpeg';
  }

  if (outType === 'image/png') pipeline.png({ compressionLevel: 9, palette: true });
  else if (outType === 'image/webp') pipeline.webp({ quality: WEBP_QUALITY });
  else {
    outType = 'image/jpeg';
    pipeline.jpeg({ quality: JPEG_QUALITY, mozjpeg: true });
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { buffer: data, mimetype: outType, ext: EXT[outType], width: info.width, height: info.height };
}
