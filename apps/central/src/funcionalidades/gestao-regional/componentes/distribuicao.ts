import type { ComandoDaCarteira } from '@central/dominio';
import type { CargaDoConsultor, ClienteParaDistribuir } from '../tiposDosCustos.ts';

export type LinhaDistribuida = ClienteParaDistribuir & {
  readonly responsavelOriginal: string;
  readonly secundarioOriginal: string;
};

export type PeriodoDaTroca = {
  readonly ausente: string;
  readonly quemCobre: string;
  readonly inicio: string;
  readonly fim: string;
};

export type MudancaDaCarteira = { readonly id: string; readonly comando: ComandoDaCarteira };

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
    const saiu = linha.responsavelOriginal === consultor.id ? linha.horasPorMes : 0;
    const entrou = linha.responsavel === consultor.id ? linha.horasPorMes : 0;
    return soma - saiu + entrou;
  }, consultor.horas);
}

export function mudancasDaCarteira(linhas: ReadonlyArray<LinhaDistribuida>, hoje: string): MudancaDaCarteira[] {
  return linhas.flatMap((linha) => {
    const mudancas: MudancaDaCarteira[] = [];
    if (linha.responsavel !== linha.responsavelOriginal && linha.responsavel !== '') {
      mudancas.push({
        id: linha.id,
        comando: { tipo: 'trocar_responsavel', consultorId: linha.responsavel, inicio: hoje },
      });
    }
    if (linha.secundario !== linha.secundarioOriginal) {
      const consultorId = linha.secundario === '' ? null : linha.secundario;
      mudancas.push({ id: linha.id, comando: { tipo: 'trocar_secundario', consultorId, inicio: hoje } });
    }
    return mudancas;
  });
}

export function clientesDoAusente(linhas: ReadonlyArray<LinhaDistribuida>, ausente: string) {
  return linhas.filter((linha) => linha.responsavelOriginal === ausente && linha.trocaAte === null);
}

export function mudancasDaTroca(linhas: ReadonlyArray<LinhaDistribuida>, troca: PeriodoDaTroca): MudancaDaCarteira[] {
  const { quemCobre, inicio, fim } = troca;
  return clientesDoAusente(linhas, troca.ausente).map((linha) => ({
    id: linha.id,
    comando: { tipo: 'troca_temporaria', consultorId: quemCobre, inicio, fim },
  }));
}

export function nomeDoConsultor(consultores: ReadonlyArray<CargaDoConsultor>, id: string): string {
  return consultores.find((consultor) => consultor.id === id)?.nome ?? 'sem responsável';
}
