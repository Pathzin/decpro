import "server-only";
import sharp from "sharp";
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export async function optimizeImage(bytes: Uint8Array,mime: string,maxInputBytes=MAX_IMAGE_BYTES) {
  if (!['image/jpeg','image/png','image/webp'].includes(mime) || bytes.length>maxInputBytes || !bytes.length) throw new Error(`Escolha JPG, PNG ou WebP com até ${maxInputBytes/1024/1024} MB.`);
  const image = sharp(bytes,{limitInputPixels:16000000,animated:false});
  const metadata = await image.metadata();
  const expected: Record<string,string> = {'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'};
  if (metadata.format!==expected[mime] || (metadata.pages || 1)>1) throw new Error("O arquivo não é uma imagem válida.");
  const [original,thumbnail] = await Promise.all([
    image.clone().rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer(),
    image.clone().rotate().resize({width:640,height:640,fit:'inside',withoutEnlargement:true}).webp({quality:75}).toBuffer()
  ]);
  if(original.length>MAX_IMAGE_BYTES || thumbnail.length>MAX_IMAGE_BYTES) throw new Error("A imagem excede o tamanho permitido.");
  return {original,thumbnail};
}
export function thumbnailPath(path: string) { return path.endsWith('.optimized.webp') ? path.replace(/\.optimized\.webp$/,'.thumb.webp') : path; }
export function assetPaths(path: string) { return [...new Set([path,thumbnailPath(path)])]; }
