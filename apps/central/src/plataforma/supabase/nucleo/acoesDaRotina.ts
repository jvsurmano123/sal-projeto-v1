import type { AcaoDaTelaDeRotina, DadosDasAcoesDaTelaDeRotina } from '@central/aplicacao';

const DIAS_DE_VENCE = 7;
const MILISSEGUNDOS_POR_DIA = 86_400_000;

export type AcaoLida = {
  readonly id: string;
  readonly titulo: string;
  readonly prazoIso: string;
  readonly responsavelId: string;
  readonly situacao: 'aberta' | 'feita' | 'validada' | 'cancelada';
  readonly feitaEm: string | null;
};

export type LidoDasAcoes = {
  readonly hojeIso: string;
  readonly acoes: readonly AcaoLida[];
  readonly autores: ReadonlyMap<string, string>;
};

function diasAte(prazoIso: string, hojeIso: string) {
  return Math.round((Date.parse(prazoIso) - Date.parse(hojeIso)) / MILISSEGUNDOS_POR_DIA);
}

function dataCurta(iso: string) {
  const partes = iso.slice(0, 10).split('-');
  return `${partes[2] ?? ''}/${partes[1] ?? ''}`;
}

function situacaoDe(
  prazoIso: string,
  hojeIso: string,
): Pick<AcaoDaTelaDeRotina, 'situacao' | 'rotuloDaSituacao' | 'prazo'> {
  const dias = diasAte(prazoIso, hojeIso);
  if (dias < 0) return { situacao: 'atrasada', rotuloDaSituacao: 'Atrasada', prazo: `venceu ${dataCurta(prazoIso)}` };
  if (dias === 0) return { situacao: 'vence', rotuloDaSituacao: 'Vence hoje', prazo: dataCurta(prazoIso) };
  if (dias <= DIAS_DE_VENCE) {
    return { situacao: 'vence', rotuloDaSituacao: `Vence em ${String(dias)} dias`, prazo: dataCurta(prazoIso) };
  }
  return { situacao: 'aberta', rotuloDaSituacao: 'Aberta', prazo: dataCurta(prazoIso) };
}

export function acaoDaTela(acao: AcaoLida, lido: LidoDasAcoes): AcaoDaTelaDeRotina | undefined {
  if (acao.situacao !== 'aberta') return undefined;
  return {
    id: acao.id,
    titulo: acao.titulo,
    responsavel: lido.autores.get(acao.responsavelId) ?? 'Equipe Máxima',
    ...situacaoDe(acao.prazoIso, lido.hojeIso),
  };
}

function concluidaNoAno(acao: AcaoLida, hojeIso: string) {
  if (acao.situacao === 'aberta' || acao.situacao === 'cancelada') return false;
  return acao.feitaEm !== null && acao.feitaEm.slice(0, 4) === hojeIso.slice(0, 4);
}

export function acoesDaRotina(lido: LidoDasAcoes): DadosDasAcoesDaTelaDeRotina {
  return {
    acoes: lido.acoes.flatMap((acao) => {
      const daTela = acaoDaTela(acao, lido);
      return daTela === undefined ? [] : [daTela];
    }),
    concluidasNoAno: lido.acoes.filter((acao) => concluidaNoAno(acao, lido.hojeIso)).length,
  };
}
