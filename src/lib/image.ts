import { api } from './api'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('That file could not be read as an image.'))
    img.src = src
  })
}

/**
 * Reads a local image file, downsizes it on a canvas and returns a compressed
 * JPEG data URL that is small enough to upload quickly.
 */
export async function compressImageFile(file: File, maxDim = 1400, quality = 0.82): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (JPG, PNG or WebP).')
  if (file.size > 30 * 1024 * 1024) throw new Error('That image is larger than 30MB. Please pick a smaller one.')
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not process that image.')
    ctx.fillStyle = '#efeeeb'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** Compress + upload a file to /api/admin/upload and return its public URL. */
export async function uploadImageFile(file: File, maxDim = 1400, quality = 0.82): Promise<string> {
  const dataUrl = await compressImageFile(file, maxDim, quality)
  const res = await api<{ url: string }>('/api/admin/upload', {
    method: 'POST',
    body: { dataUrl },
  })
  return res.url
}

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'
