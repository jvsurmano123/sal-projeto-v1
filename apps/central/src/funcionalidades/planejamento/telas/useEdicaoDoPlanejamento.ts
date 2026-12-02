import type { DocumentoDoPlanejamentoForrageiro } from '@central/aplicacao';
import {
  validarRecomendacaoDoPlanejamentoForrageiro,
  versaoVigente,
  type CurvaDaPremissa,
  type PremissaDoLote,
} from '@central/dominio';
import { useState } from 'react';
import type { AcaoDaBarra, EstadoDaBarra } from '../componentes/BarraDoPlanejamento.tsx';
import type { CurvasPorLote } from '../componentes/PesoDosLotes.tsx';
import type { PermissoesNoPlanejamento, PlanejamentoCarregado } from '../dados/usePlanejamentoDaFazenda.ts';
import { dataCurta } from '../exibicao.ts';
import { mensagemDaFalha } from '../textos.ts';

type Modo = 'editar' | 'ler';

type Inicio = { readonly modo: Modo; readonly escolhidas: CurvasPorLote; readonly recomendacao: string };

function conteudoDo(documento: DocumentoDoPlanejamentoForrageiro) {
  if (documento === undefined) return undefined;
  return documento.rascunho?.conteudo ?? versaoVigente(documento)?.conteudo;
}

function inicioDo({ documento, permissoes, planejamento }: PlanejamentoCarregado): Inicio {
  const emEdicao = documento === undefined || documento.rascunho !== null || documento.versoes.length === 0;
  return {
    modo: permissoes.editar && emEdicao ? 'editar' : 'ler',
    escolhidas: Object.fromEntries(planejamento.premissas.map(({ loteId, curva }) => [loteId, curva])),
    recomendacao: conteudoDo(documento)?.recomendacao ?? '',
  };
}

function mesmaCurva(uma: CurvaDaPremissa | null | undefined, outra: CurvaDaPremissa | null | undefined): boolean {
  return uma?.grupo === outra?.grupo && uma?.pesoDeVendaEmQuilos === outra?.pesoDeVendaEmQuilos;
}

function contarAlteracoes(inicio: Inicio, escolhidas: CurvasPorLote, recomendacao: string): number {
  const lotes = Object.keys(escolhidas).filter((loteId) => !mesmaCurva(escolhidas[loteId], inicio.escolhidas[loteId]));
  return lotes.length + (recomendacao === inicio.recomendacao ? 0 : 1);
}

function motivoParaNaoPublicar(recomendacao: string, permissoes: PermissoesNoPlanejamento): string | undefined {
  if (!permissoes.publicar) return mensagemDaFalha('acao_fora_do_perfil');
  const validacao = validarRecomendacaoDoPlanejamentoForrageiro(recomendacao);
  return validacao.ok ? undefined : mensagemDaFalha(validacao.erro.codigo);
}

type PartesDaBarra = {
  readonly modo: Modo;
  readonly carregado: PlanejamentoCarregado;
  readonly acao: AcaoDaBarra;
  readonly recomendacao: string;
  readonly alteracoes: number;
};

function estadoDaBarra({ modo, carregado, acao, recomendacao, alteracoes }: PartesDaBarra): EstadoDaBarra {
  const { documento, permissoes } = carregado;
  const vigente = documento === undefined ? undefined : versaoVigente(documento);
  if (modo === 'editar') {
    return {
      tipo: 'rascunho',
      baseadoNa:
        vigente === undefined ? null : { numero: vigente.numero, vigenteDesde: dataCurta(vigente.vigenteDesde) },
      proximaVersao: (vigente?.numero ?? 0) + 1,
      alteracoes,
      motivoParaNaoPublicar: motivoParaNaoPublicar(recomendacao, permissoes),
      acao,
    };
  }
  if (vigente === undefined) return { tipo: 'sem_versao' };
  return {
    tipo: 'publicada',
    versao: vigente.numero,
    vigenteDesde: dataCurta(vigente.vigenteDesde),
    podeEditar: permissoes.editar,
  };
}

export function useEdicaoDoPlanejamento(carregado: PlanejamentoCarregado) {
  const [inicio] = useState(() => inicioDo(carregado));
  const [modo, setModo] = useState(inicio.modo);
  const [escolhidas, setEscolhidas] = useState(inicio.escolhidas);
  const [recomendacao, setRecomendacao] = useState(inicio.recomendacao);
  const [acao, setAcao] = useState<AcaoDaBarra>('nenhuma');
  const alteracoes = contarAlteracoes(inicio, escolhidas, recomendacao);
  const premissas: ReadonlyArray<PremissaDoLote> = carregado.planejamento.lotes.map(({ loteId }) => ({
    loteId,
    curva: escolhidas[loteId] ?? null,
  }));
  const premissasAlteradas = alteracoes - (recomendacao === inicio.recomendacao ? 0 : 1) > 0;
  return {
    modo,
    escolhidas,
    recomendacao,
    premissas,
    premissasAlteradas,
    barra: estadoDaBarra({ modo, carregado, acao, recomendacao, alteracoes }),
    setAcao,
    escolherCurva: (loteId: string, curva: CurvaDaPremissa | null) => {
      setEscolhidas((atuais) => ({ ...atuais, [loteId]: curva }));
    },
    escreverRecomendacao: setRecomendacao,
    editar: () => {
      setModo('editar');
    },
  };
}

export type EdicaoDoPlanejamento = ReturnType<typeof useEdicaoDoPlanejamento>;
