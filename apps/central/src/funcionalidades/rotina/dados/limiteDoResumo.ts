import { esquemaDoPedidoDoRelatorioDaVisita } from '@central/contratos';

const [salvarResumo] = esquemaDoPedidoDoRelatorioDaVisita.shape.comando.options;
const LIMITE = salvarResumo.shape.resumo.maxLength ?? Number.POSITIVE_INFINITY;

export function resumoPassouDoLimite(texto: string): boolean {
  return texto.length > LIMITE;
}

export function avisoDoLimiteDoResumo(texto: string): string {
  const passou = texto.length - LIMITE;
  const letras = `${passou.toLocaleString('pt-BR')} ${passou === 1 ? 'letra' : 'letras'}`;
  return `Passou ${letras} do limite de ${LIMITE.toLocaleString('pt-BR')}. Encurte para salvar.`;
}
