import fs from 'fs';
import path from 'path';

/**
 * Get public URL for an image filename.
 * Falls back to image_placeholder.webp if file doesn't exist or filename is empty/null.
 */
export function getImageUrl(filename?: string | null): string {
  const placeholder = 'image_placeholder.webp';
  if (filename && /^https?:\/\//i.test(filename)) return filename;

  const targetFile = filename && filename.trim() !== '' ? filename : placeholder;

  const filePath = path.join(process.cwd(), 'static', 'images', targetFile);
  const fileExists = fs.existsSync(filePath);

  const finalFile = fileExists ? targetFile : placeholder;
  
  // Return relative URL; frontend prepend host if needed
  return `/static/images/${finalFile}`;
}
