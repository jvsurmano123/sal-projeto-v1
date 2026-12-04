import type { DadosDasSugestoesDaTelaDeRotina, SugestaoDaTelaDeRotina } from '@central/aplicacao';

export type SugestaoLida = {
  readonly id: string;
  readonly regra: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly destaque: string;
  readonly sugestao: string;
};

const ROTULO_DA_REGRA: Readonly<Record<string, string>> = {
  distribuicao_repetida: 'Regra · distribuição repetida',
};

function sugestaoDaTela(sugestao: SugestaoLida): SugestaoDaTelaDeRotina {
  return {
    id: sugestao.id,
    origem: 'regra',
    rotuloDaOrigem: ROTULO_DA_REGRA[sugestao.regra] ?? 'Regra',
    titulo: sugestao.titulo,
    descricao: sugestao.descricao,
    destaque: sugestao.destaque,
    sugestaoRotulo: 'Sugestão',
    sugestaoTexto: sugestao.sugestao,
    acaoPrincipal: 'Aceitar sugestão',
    acoesSecundarias: ['Está certo', 'Corrigir outro valor'],
  };
}

export function sugestoesDaRotina(sugestoes: readonly SugestaoLida[]): DadosDasSugestoesDaTelaDeRotina {
  return { sugestoes: sugestoes.map(sugestaoDaTela) };
}
