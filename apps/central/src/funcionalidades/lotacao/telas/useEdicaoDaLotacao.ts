import type { DocumentoDaLotacao, LotacaoConsultada } from '@central/aplicacao';
import { validarRecomendacaoDaLotacao, versaoVigente, type Epoca, type RecomendacaoDaLotacao } from '@central/dominio';
import { useState } from 'react';
import type { AcaoDaBarra, EstadoDaBarra } from '../componentes/BarraDaLotacao.tsx';
import type { ModoDaRecomendacao } from '../componentes/LinhaDoPasto.tsx';
import type { LotacaoCarregada, PermissoesNaLotacao } from '../dados/useLotacaoDaFazenda.ts';
import { dataCurta } from '../exibicao.ts';
import { estaForaDaFaixa, type TextosPorPasto } from '../pastosDaTabela.ts';
import { mensagemDaFalha } from '../textos.ts';

type Inicio = {
  readonly modo: ModoDaRecomendacao;
  readonly epoca: Epoca;
  readonly geral: string;
  readonly textos: TextosPorPasto;
};

function textosDe(recomendacao: RecomendacaoDaLotacao): TextosPorPasto {
  return Object.fromEntries(recomendacao.porPasto.map(({ pastoId, texto }) => [pastoId, texto]));
}

function conteudoDo(documento: DocumentoDaLotacao) {
  if (documento === undefined) return undefined;
  return documento.rascunho?.conteudo ?? versaoVigente(documento)?.conteudo;
}

function inicioDa(documento: DocumentoDaLotacao, permissoes: PermissoesNaLotacao): Inicio {
  const conteudo = conteudoDo(documento);
  const emEdicao = documento === undefined || documento.rascunho !== null || documento.versoes.length === 0;
  const modo = permissoes.editar && emEdicao ? 'editar' : 'ler';
  if (conteudo === undefined) return { modo, epoca: 'aguas', geral: '', textos: {} };
  return {
    modo,
    epoca: conteudo.lotacao.referencia.epoca,
    geral: conteudo.recomendacao.geral,
    textos: textosDe(conteudo.recomendacao),
  };
}

export function montarRecomendacao(
  lotacao: LotacaoConsultada,
  geral: string,
  textos: TextosPorPasto,
): RecomendacaoDaLotacao {
  return {
    geral,
    porPasto: lotacao.pastos
      .filter(estaForaDaFaixa)
      .map(({ pastoId }) => ({ pastoId, texto: textos[pastoId] ?? '' }))
      .filter(({ texto }) => texto.trim() !== ''),
  };
}

function motivoParaNaoPublicar(
  recomendacao: RecomendacaoDaLotacao,
  permissoes: PermissoesNaLotacao,
): string | undefined {
  if (!permissoes.publicar) return mensagemDaFalha('acao_fora_do_perfil');
  const validacao = validarRecomendacaoDaLotacao(recomendacao);
  return validacao.ok ? undefined : mensagemDaFalha(validacao.erro.codigo);
}

type PartesDaBarra = {
  readonly modo: ModoDaRecomendacao;
  readonly documento: DocumentoDaLotacao;
  readonly permissoes: PermissoesNaLotacao;
  readonly acao: AcaoDaBarra;
  readonly recomendacao: RecomendacaoDaLotacao;
};

function rascunhoDaBarra({ documento, permissoes, acao, recomendacao }: PartesDaBarra): EstadoDaBarra {
  const vigente = documento === undefined ? undefined : versaoVigente(documento);
  return {
    tipo: 'rascunho',
    baseadoNa: documento?.rascunho?.baseadoNa ?? vigente?.numero ?? null,
    proximaVersao: (vigente?.numero ?? 0) + 1,
    motivoParaNaoPublicar: motivoParaNaoPublicar(recomendacao, permissoes),
    acao,
  };
}

function estadoDaBarra(partes: PartesDaBarra): EstadoDaBarra {
  if (partes.modo === 'editar') return rascunhoDaBarra(partes);
  const { documento, permissoes } = partes;
  const vigente = documento === undefined ? undefined : versaoVigente(documento);
  if (vigente === undefined) return { tipo: 'sem_versao' };
  return {
    tipo: 'publicada',
    versao: vigente.numero,
    vigenteDesde: dataCurta(vigente.vigenteDesde),
    podeEditar: permissoes.editar ? 'sim' : 'nao',
  };
}

export function useEdicaoDaLotacao(carregada: LotacaoCarregada) {
  const { documento, permissoes } = carregada;
  const [inicio] = useState(() => inicioDa(documento, permissoes));
  const [modo, setModo] = useState(inicio.modo);
  const [epoca, setEpoca] = useState(inicio.epoca);
  const [geral, setGeral] = useState(inicio.geral);
  const [textos, setTextos] = useState(inicio.textos);
  const [acao, setAcao] = useState<AcaoDaBarra>('nenhuma');
  const lotacao = carregada.epocas[epoca];
  const recomendacao = montarRecomendacao(lotacao, geral, textos);
  return {
    modo,
    epoca,
    geral,
    textos,
    lotacao,
    recomendacao,
    barra: estadoDaBarra({ modo, documento, permissoes, acao, recomendacao }),
    setAcao,
    mudarEpoca: setEpoca,
    escreverGeral: setGeral,
    escreverNoPasto: (pastoId: string, texto: string) => {
      setTextos((atuais) => ({ ...atuais, [pastoId]: texto }));
    },
    editar: () => {
      setModo('editar');
    },
  };
}

export type EdicaoDaLotacao = ReturnType<typeof useEdicaoDaLotacao>;
