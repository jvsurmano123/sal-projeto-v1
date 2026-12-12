import { TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 } from '@central/contratos';
import type { CapturaDaTela } from '../funcionalidades/reportar-problema/portas.ts';

export type OpcoesDaCaptura = {
  readonly scale: number;
  readonly quality: number;
  readonly backgroundColor: string;
  readonly font: false;
  readonly timeout: number;
};

export type ModuloDaCaptura = {
  readonly domToJpeg: (no: Node, opcoes: OpcoesDaCaptura) => Promise<string>;
};

const TENTATIVAS: ReadonlyArray<{ readonly escala: number; readonly qualidade: number }> = [
  { escala: 1, qualidade: 0.8 },
  { escala: 0.75, qualidade: 0.7 },
  { escala: 0.5, qualidade: 0.6 },
  { escala: 0.35, qualidade: 0.5 },
];

const TEMPO_MAXIMO_EM_MS = 15_000;

const carregarModulo = (): Promise<ModuloDaCaptura> => import('modern-screenshot');

function base64DoJpeg(endereco: string): string {
  return endereco.startsWith('data:image/jpeg;base64,') ? endereco.slice(endereco.indexOf(',') + 1) : '';
}

async function capturar(janela: Window, modulo: ModuloDaCaptura): Promise<CapturaDaTela | null> {
  const corpo = janela.document.body;
  const fundo = janela.getComputedStyle(corpo).backgroundColor;
  for (const { escala, qualidade } of TENTATIVAS) {
    const endereco = await modulo.domToJpeg(corpo, {
      scale: escala,
      quality: qualidade,
      backgroundColor: fundo,
      font: false,
      timeout: TEMPO_MAXIMO_EM_MS,
    });
    const jpegBase64 = base64DoJpeg(endereco);
    if (jpegBase64 !== '' && jpegBase64.length <= TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64) return { jpegBase64 };
  }
  return null;
}

export function criarCapturaDaTela(
  janela: Window,
  carregar: () => Promise<ModuloDaCaptura> = carregarModulo,
): () => Promise<CapturaDaTela | null> {
  return async () => {
    try {
      return await capturar(janela, await carregar());
    } catch {
      return null;
    }
  };
}
