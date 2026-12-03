import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  GravacaoDaTela,
  GravadorDoCalendarioSanitario,
} from '@central/aplicacao';
import type { AcaoEmAndamento } from '@central/ui';
import { useState } from 'react';
import { itensDoRascunho, mensagemDaRecusa } from './calculosDoCalendario.ts';

export type AvisoDaGravacao = { readonly tom: 'ok' | 'erro'; readonly texto: string };

export type GravacaoDoCalendario = {
  readonly gravador: GravadorDoCalendarioSanitario;
  readonly fazendaId: string;
  readonly recarregar: () => void;
  readonly aoAvisar: (aviso: AvisoDaGravacao) => void;
};

type Categorias = readonly CategoriaDoCalendarioDaTelaDePlanos[];

type Resposta = Awaited<GravacaoDaTela>;

function versaoEsperada(conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos) {
  return conteudo.versaoPublicada > 0 ? conteudo.versaoPublicada : null;
}

export function useGravacaoDoCalendario(
  conteudo: DadosDoCalendarioSanitarioDaTelaDePlanos,
  gravacao: GravacaoDoCalendario | undefined,
  aoSimular: () => void,
) {
  const [acao, setAcao] = useState<AcaoEmAndamento>('nenhuma');
  if (gravacao === undefined) return { acao, salvar: aoSimular, publicar: aoSimular };
  const { gravador, fazendaId, recarregar, aoAvisar } = gravacao;
  const pedido = { fazendaId, ano: conteudo.ano };
  const salvarItens = (categorias: Categorias) =>
    gravador.salvarRascunho({ ...pedido, revisao: conteudo.revisao ?? 0, itens: itensDoRascunho(categorias) });
  const concluir = (resposta: Resposta, texto: string) => {
    setAcao('nenhuma');
    if (!resposta.ok) {
      aoAvisar({ tom: 'erro', texto: mensagemDaRecusa(resposta.erro.codigo) });
      return;
    }
    aoAvisar({ tom: 'ok', texto });
    recarregar();
  };
  const salvar = async (categorias: Categorias) => {
    setAcao('salvando');
    concluir(await salvarItens(categorias), 'Rascunho salvo.');
  };
  const publicar = async (categorias: Categorias) => {
    setAcao('publicando');
    const salvo = await salvarItens(categorias);
    if (!salvo.ok) {
      concluir(salvo, '');
      return;
    }
    const publicado = await gravador.publicar({ ...pedido, versaoEsperada: versaoEsperada(conteudo) });
    concluir(publicado, `Calendário v${String(conteudo.versaoPublicada + 1)} publicado.`);
  };
  return {
    acao,
    salvar: (categorias: Categorias) => void salvar(categorias),
    publicar: (categorias: Categorias) => void publicar(categorias),
  };
}
