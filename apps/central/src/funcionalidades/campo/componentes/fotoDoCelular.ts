const LADO_MAXIMO = 1600;
const QUALIDADE = 0.7;
const TIPO = 'image/jpeg';
const FATOR_MINIMO = 1;
const SEPARADOR = ',';
const DEPOIS_DO_SEPARADOR = 1;

export async function comprimirParaJpeg(arquivo: File): Promise<string | null> {
  const bitmap = await createImageBitmap(arquivo);
  const maiorLado = Math.max(bitmap.width, bitmap.height);
  const escala = Math.min(FATOR_MINIMO, LADO_MAXIMO / maiorLado);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(FATOR_MINIMO, Math.round(bitmap.width * escala));
  canvas.height = Math.max(FATOR_MINIMO, Math.round(bitmap.height * escala));
  const contexto = canvas.getContext('2d');
  if (contexto === null) {
    bitmap.close();
    return null;
  }
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const imagem = canvas.toDataURL(TIPO, QUALIDADE);
  return imagem.slice(imagem.indexOf(SEPARADOR) + DEPOIS_DO_SEPARADOR);
}
