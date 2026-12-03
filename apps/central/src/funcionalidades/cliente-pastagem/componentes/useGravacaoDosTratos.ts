import type {
  DadosDosTratosDaTelaDePastagem,
  GravacaoDaTela,
  GravadorDosTratos,
  OperacaoDeTratoDaTelaDePastagem,
} from '@central/aplicacao';
import type { AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import { mensagemDaRecusa, operacoesDoRascunho } from './calculosDosTratos.ts';

export type AvisoDaGravacao = { readonly tom: 'ok' | 'erro'; readonly texto: string };

export type GravacaoDosTratos = {
  readonly gravador: GravadorDosTratos;
  readonly fazendaId: string;
  readonly recarregar: () => void;
  readonly aoAvisar: (aviso: AvisoDaGravacao) => void;
};

type Operacoes = readonly OperacaoDeTratoDaTelaDePastagem[];

type Resposta = Awaited<GravacaoDaTela>;

function versaoEsperada(conteudo: DadosDosTratosDaTelaDePastagem) {
  return conteudo.plano.versao > 0 ? conteudo.plano.versao : null;
}

export function useGravacaoDosTratos(
  {
    conteudo,
    operacoes,
  }: { readonly conteudo: DadosDosTratosDaTelaDePastagem; readonly operacoes: Operacoes },
  gravacao: GravacaoDosTratos | undefined,
  aoSimular: () => void,
) {
  const [acao, setAcao] = useState<AcaoEmAndamento>('nenhuma');
  if (gravacao === undefined) return { acao, salvar: aoSimular, publicar: aoSimular };
  const { gravador, fazendaId, recarregar, aoAvisar } = gravacao;
  const idsIniciais = new Set(conteudo.operacoes.map((operacao) => operacao.id));
  const pedido = { fazendaId, ano: conteudo.ano };
  const salvarOperacoes = () =>
    gravador.salvarRascunho({
      ...pedido,
      revisao: conteudo.revisao ?? 0,
      operacoes: operacoesDoRascunho(operacoes, idsIniciais),
    });
  const concluir = (resposta: Resposta, texto: string) => {
    setAcao('nenhuma');
    if (!resposta.ok) {
      aoAvisar({ tom: 'erro', texto: mensagemDaRecusa(resposta.erro.codigo) });
      return;
    }
    aoAvisar({ tom: 'ok', texto });
    recarregar();
  };
  const salvar = async () => {
    setAcao('salvando');
    concluir(await salvarOperacoes(), 'Rascunho salvo.');
  };
  const publicar = async () => {
    setAcao('publicando');
    const salvo = await salvarOperacoes();
    if (!salvo.ok) {
      concluir(salvo, '');
      return;
    }
    const publicado = await gravador.publicar({ ...pedido, versaoEsperada: versaoEsperada(conteudo) });
    concluir(publicado, `Plano de tratos v${String(conteudo.plano.versao + 1)} publicado.`);
  };
  return {
    acao,
    salvar: () => void salvar(),
    publicar: () => void publicar(),
  };
}
