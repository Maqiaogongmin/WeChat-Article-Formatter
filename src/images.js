import { createStore, get, setMany } from 'idb-keyval';

const store = createStore('wenjian', 'images');
const cache = new Map();
export const localImage = /^img:\/\/([a-z0-9-]+)$/i;
const supportedImage = /^image\/(png|jpeg|gif|webp|avif|bmp|svg\+xml|x-icon|vnd\.microsoft\.icon)$/i;

export function blobAsData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function compress(blob) {
  if (!supportedImage.test(blob.type)) throw new Error('不支持这个图片格式');
  if (blob.type === 'image/gif' || blob.type === 'image/svg+xml') return blob;

  const bitmap = await createImageBitmap(blob);
  try {
    const ratio = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const type = ['image/jpeg', 'image/bmp'].includes(blob.type) ? 'image/jpeg' : 'image/png';
    const result = await new Promise(resolve => canvas.toBlob(resolve, type, 0.88));
    return result && (ratio < 1 || result.size < blob.size || !['image/png', 'image/jpeg'].includes(blob.type))
      ? result : blob;
  } finally {
    bitmap.close();
  }
}

export async function storeImages(files) {
  const entries = await Promise.all(files.map(async file => [
    crypto.randomUUID(), await compress(file)
  ]));
  await setMany(entries, store);
  return entries.map(([id]) => 'img://' + id);
}

export function loadImage(id) {
  if (!cache.has(id)) {
    const data = get(id, store).then(blob => blob ? blobAsData(blob) : null);
    cache.set(id, data);
    if (cache.size > 24) cache.delete(cache.keys().next().value);
  }
  return cache.get(id);
}
