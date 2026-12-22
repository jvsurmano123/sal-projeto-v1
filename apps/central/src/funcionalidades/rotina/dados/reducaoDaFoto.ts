import {
  BYTES_DA_FOTO_NO_RELATORIO,
  LADO_DA_FOTO_NO_RELATORIO,
  LADO_MINIMO_DA_FOTO_NO_RELATORIO,
} from '@central/dominio';

const META_EM_BYTES = 450_000;
const PASSO_DO_LADO = 100;
const QUALIDADES = [0.82, 0.72, 0.62, 0.52, 0.42] as const;
const TIPO = 'image/jpeg';

export type Medidas = { readonly largura: number; readonly altura: number };
export type FotoJpeg = Medidas & { readonly jpeg: Uint8Array };
export type Codificar = (medidas: Medidas, qualidade: number) => Promise<Uint8Array | null>;

export function medidasNoLado({ largura, altura }: Medidas, lado: number): Medidas {
  const escala = lado / Math.max(largura, altura);
  return { largura: Math.max(1, Math.round(largura * escala)), altura: Math.max(1, Math.round(altura * escala)) };
}

function ladosPossiveis({ largura, altura }: Medidas): ReadonlyArray<number> {
  const maior = Math.min(LADO_DA_FOTO_NO_RELATORIO, Math.max(largura, altura, LADO_MINIMO_DA_FOTO_NO_RELATORIO));
  const lados = [maior];
  for (let lado = maior - PASSO_DO_LADO; lado > LADO_MINIMO_DA_FOTO_NO_RELATORIO; lado -= PASSO_DO_LADO) {
    lados.push(lado);
  }
  return maior === LADO_MINIMO_DA_FOTO_NO_RELATORIO ? lados : [...lados, LADO_MINIMO_DA_FOTO_NO_RELATORIO];
}

export async function reduzirAteAMeta(original: Medidas, codificar: Codificar): Promise<FotoJpeg | null> {
  const guardada: { menor: FotoJpeg | null } = { menor: null };
  for (const lado of ladosPossiveis(original)) {
    const medidas = medidasNoLado(original, lado);
    for (const qualidade of QUALIDADES) {
      const jpeg = await codificar(medidas, qualidade);
      if (jpeg === null) return null;
      if (jpeg.length <= META_EM_BYTES) return { ...medidas, jpeg };
      if (jpeg.length < (guardada.menor?.jpeg.length ?? Infinity)) guardada.menor = { ...medidas, jpeg };
    }
  }
  const { menor } = guardada;
  return menor !== null && menor.jpeg.length <= BYTES_DA_FOTO_NO_RELATORIO ? menor : null;
}

function paraJpeg(canvas: HTMLCanvasElement, qualidade: number): Promise<Uint8Array | null> {
  return new Promise((resolver) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) resolver(null);
        else
          void blob.arrayBuffer().then((bytes) => {
            resolver(new Uint8Array(bytes));
          });
      },
      TIPO,
      qualidade,
    );
  });
}

export async function reduzirFoto(arquivo: Blob): Promise<FotoJpeg | null> {
  const bitmap = await createImageBitmap(arquivo);
  const canvas = document.createElement('canvas');
  const contexto = canvas.getContext('2d');
  if (contexto === null) {
    bitmap.close();
    return null;
  }
  const codificar: Codificar = ({ largura, altura }, qualidade) => {
    if (canvas.width !== largura || canvas.height !== altura) {
      canvas.width = largura;
      canvas.height = altura;
      contexto.drawImage(bitmap, 0, 0, largura, altura);
    }
    return paraJpeg(canvas, qualidade);
  };
  try {
    return await reduzirAteAMeta({ largura: bitmap.width, altura: bitmap.height }, codificar);
  } finally {
    bitmap.close();
  }
}
