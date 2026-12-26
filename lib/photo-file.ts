/** Above this, a photo is redrawn smaller before it leaves the phone. */
const HEAVY = 1_500_000
const LONGEST = 2400

/** A lighter copy of a photo that is still easy to read. Anything that cannot be redrawn goes as it is. */
export async function lighterPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size <= HEAVY) return file
  let picture: ImageBitmap
  try {
    picture = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // The browser does not read this format: the server says what it accepts.
    return file
  }
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  const light = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  return light && light.size < file.size ? light : file
}
