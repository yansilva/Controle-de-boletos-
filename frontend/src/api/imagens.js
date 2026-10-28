// Foto de NF ou boleto: reduz no navegador antes de enviar, para não lotar o disco nem a rede
const LADO_MAXIMO = 1600
const QUALIDADE_JPEG = 0.82

export async function comprimirImagem(file) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    throw new Error('Escolha uma imagem')
  }

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Não foi possível ler esta imagem')
  }

  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height))
    const largura = Math.round(bitmap.width * escala)
    const altura = Math.round(bitmap.height * escala)

    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const ctx = canvas.getContext('2d')
    // Fundo branco: PNG com transparência vira JPEG sem áreas pretas
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, largura, altura)
    ctx.drawImage(bitmap, 0, 0, largura, altura)

    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Não foi possível ler esta imagem'))),
        'image/jpeg',
        QUALIDADE_JPEG,
      )
    })
  } finally {
    bitmap.close?.()
  }
}
