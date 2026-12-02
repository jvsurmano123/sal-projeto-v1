import { enderecoDaFazenda } from '../carteira';

export function enderecoDosPastos(fazendaId: string): string {
  return enderecoDaFazenda(fazendaId, 'pastos');
}

export function enderecoDoPasto(fazendaId: string, pastoId: string): string {
  return `${enderecoDosPastos(fazendaId)}/${encodeURIComponent(pastoId)}`;
}
