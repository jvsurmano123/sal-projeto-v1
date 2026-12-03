import type { CargaDoConsultor, ClienteParaDistribuir } from '../tiposDosCustos.ts';

export type LinhaDistribuida = ClienteParaDistribuir & {
  readonly responsavelOriginal: string;
  readonly secundarioOriginal: string;
};

export function iniciarLinhas(clientes: ReadonlyArray<ClienteParaDistribuir>): LinhaDistribuida[] {
  return clientes.map((cliente) => ({
    ...cliente,
    responsavelOriginal: cliente.responsavel,
    secundarioOriginal: cliente.secundario,
  }));
}

export function foiAlterada(linha: LinhaDistribuida): boolean {
  return linha.responsavel !== linha.responsavelOriginal || linha.secundario !== linha.secundarioOriginal;
}

export function horasDepois(consultor: CargaDoConsultor, linhas: ReadonlyArray<LinhaDistribuida>): number {
  return linhas.reduce((soma, linha) => {
    const saiu = linha.responsavelOriginal === consultor.nome ? linha.horasPorMes : 0;
    const entrou = linha.responsavel === consultor.nome ? linha.horasPorMes : 0;
    return soma - saiu + entrou;
  }, consultor.horas);
}
