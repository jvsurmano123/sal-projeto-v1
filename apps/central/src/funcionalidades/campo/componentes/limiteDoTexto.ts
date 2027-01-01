import { esquemaDeFichaDaBatida } from '@central/contratos';
import { numero } from './formatos.ts';

export const LIMITE_DO_TEXTO = esquemaDeFichaDaBatida.shape.observacao.unwrap().maxLength ?? Number.POSITIVE_INFINITY;

const LETRAS_PARA_AVISAR = 200;

function letras(quantas: number): string {
  return `${numero(quantas)} ${quantas === 1 ? 'letra' : 'letras'}`;
}

export function passouDoLimite(...textos: ReadonlyArray<string>): boolean {
  return textos.some((texto) => texto.length > LIMITE_DO_TEXTO);
}

export function faltaEncurtar(...textos: ReadonlyArray<string>): string | undefined {
  return passouDoLimite(...textos) ? 'Encurte o texto' : undefined;
}

export function idDoAvisoDoLimite(campoId: string): string {
  return `${campoId}-limite`;
}

export function marcasDoLimite(campoId: string, texto: string, ajudaId?: string) {
  const avisoId = avisoDoLimite(texto) === undefined ? undefined : idDoAvisoDoLimite(campoId);
  const descricoes = [ajudaId, avisoId].filter((id) => id !== undefined);
  return {
    'aria-invalid': passouDoLimite(texto),
    'aria-describedby': descricoes.length === 0 ? undefined : descricoes.join(' '),
  };
}

export function avisoDoLimite(texto: string): string | undefined {
  const restam = LIMITE_DO_TEXTO - texto.length;
  if (restam < 0) return `Passou ${letras(-restam)} do limite de ${numero(LIMITE_DO_TEXTO)}. Encurte para salvar.`;
  return restam <= LETRAS_PARA_AVISAR ? `Espaço para mais ${letras(restam)}.` : undefined;
}
