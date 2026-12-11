import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import type { LinhaDaFormula, PedidoDeNovoSuplemento } from '../tiposDaFormula.ts';
import { useFormulaDaFazenda } from './useFormulaDaFazenda.ts';

const GRAMAS_POR_QUILO = 1000;
const TIPO_PADRAO_DO_SUPLEMENTO = 'mineral' as const;

type Edicoes = Readonly<Record<string, readonly LinhaDaFormula[]>>;

type ContextoDeGravacao = {
  readonly formula: ReturnType<typeof useFormulaDaFazenda>;
  readonly fazendaId: string;
  readonly selecionado: SuplementoDaTelaDeNutricao | undefined;
  readonly linhas: readonly LinhaDaFormula[];
  readonly avisar: (erro: string | null) => void;
};

function ingredientesDaFormula(linhas: readonly LinhaDaFormula[]) {
  return linhas.flatMap((linha) =>
    linha.insumoFazendaId === null
      ? []
      : [{ insumoFazendaId: linha.insumoFazendaId, inclusao: linha.kgPorT / GRAMAS_POR_QUILO }],
  );
}

async function criarSuplemento(contexto: ContextoDeGravacao, pedido: PedidoDeNovoSuplemento): Promise<boolean> {
  if (contexto.selecionado === undefined) {
    contexto.avisar('Escolha um suplemento que já existe para copiar os ingredientes da fórmula.');
    return false;
  }
  const ingredientes = ingredientesDaFormula(contexto.linhas);
  if (ingredientes.length === 0) {
    contexto.avisar('A fórmula copiada não tem ingredientes do estoque.');
    return false;
  }
  contexto.avisar(null);
  return contexto.formula.criar({
    fazendaId: contexto.fazendaId,
    suplemento: {
      nome: pedido.nome,
      tipo: TIPO_PADRAO_DO_SUPLEMENTO,
      consumoReferenciaGramas: Math.round(pedido.consumoReferenciaGramas),
    },
    ingredientes,
    lotes: [...pedido.lotes],
  });
}

async function salvarVersaoDaFormula(contexto: ContextoDeGravacao): Promise<boolean> {
  if (contexto.selecionado === undefined) return false;
  const ingredientes = ingredientesDaFormula(contexto.linhas);
  if (ingredientes.length === 0) {
    contexto.avisar('A fórmula precisa de pelo menos um ingrediente do estoque.');
    return false;
  }
  contexto.avisar(null);
  return contexto.formula.salvarVersao({
    fazendaId: contexto.fazendaId,
    suplementoId: contexto.selecionado.id,
    ingredientes,
    motivo: 'manual',
    versaoEsperada: contexto.selecionado.versao + 1,
  });
}

function useLinhasDaFormula(conteudo: DadosDasFormulasDaTelaDeNutricao) {
  const [selecionadoId, setSelecionadoId] = useState(conteudo.suplementos[1]?.id ?? conteudo.suplementos[0]?.id ?? '');
  const [edicoes, setEdicoes] = useState<Edicoes>({});
  const selecionado =
    conteudo.suplementos.find((suplemento) => suplemento.id === selecionadoId) ?? conteudo.suplementos[0];
  const linhas = selecionado === undefined ? [] : (edicoes[selecionado.id] ?? selecionado.ingredientes);
  const definir = (novas: readonly LinhaDaFormula[]) => {
    if (selecionado !== undefined) setEdicoes((atuais) => ({ ...atuais, [selecionado.id]: novas }));
  };
  const ingredientesDaFazenda = new Map(
    conteudo.suplementos
      .flatMap((suplemento) => suplemento.ingredientes)
      .map((ingrediente) => [ingrediente.nome, ingrediente] as const),
  );
  const candidatos = [...ingredientesDaFazenda.keys()].filter((nome) => !linhas.some((linha) => linha.nome === nome));
  return {
    selecionado,
    linhas,
    candidatos,
    selecionar: setSelecionadoId,
    limparEdicoes: () => {
      setEdicoes({});
    },
    mudar: (nome: string, kgPorT: number) => {
      definir(linhas.map((linha) => (linha.nome === nome ? { ...linha, kgPorT } : linha)));
    },
    adicionar: (nome: string) => {
      const ingrediente = ingredientesDaFazenda.get(nome);
      if (ingrediente === undefined) return;
      definir([
        ...linhas,
        { insumoFazendaId: ingrediente.insumoFazendaId, nome, origem: ingrediente.origem, kgPorT: 0 },
      ]);
    },
    cancelar: () => {
      if (selecionado !== undefined) definir(selecionado.ingredientes);
    },
  };
}

export function useEdicaoDaFormula(
  conteudo: DadosDasFormulasDaTelaDeNutricao,
  fazendaId: string,
  aoAtualizar: () => void,
) {
  const formula = useFormulaDaFazenda(aoAtualizar);
  const linhas = useLinhasDaFormula(conteudo);
  const [excluindo, setExcluindo] = useState<SuplementoDaTelaDeNutricao>();
  const [escolhendoLotes, setEscolhendoLotes] = useState<SuplementoDaTelaDeNutricao>();
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const erro = erroLocal ?? (excluindo === undefined && escolhendoLotes === undefined ? formula.erro : null);
  const contexto: ContextoDeGravacao = {
    formula,
    fazendaId,
    selecionado: linhas.selecionado,
    linhas: linhas.linhas,
    avisar: setErroLocal,
  };
  return {
    formula,
    ...linhas,
    erro,
    excluindo,
    escolhendoLotes,
    pedirExclusao: setExcluindo,
    fecharExclusao: () => {
      setExcluindo(undefined);
    },
    pedirLotes: () => {
      setEscolhendoLotes(linhas.selecionado);
    },
    fecharLotes: () => {
      setEscolhendoLotes(undefined);
    },
    criar: (pedido: PedidoDeNovoSuplemento) =>
      criarSuplemento(contexto, pedido).then((criado) => {
        if (criado) linhas.limparEdicoes();
        return criado;
      }),
    salvar: () => salvarVersaoDaFormula(contexto),
    confirmarLotes: (lotes: ReadonlyArray<string>) =>
      escolhendoLotes === undefined
        ? Promise.resolve(false)
        : formula.escolherLotes({ fazendaId, suplementoId: escolhendoLotes.id, lotes: [...lotes] }),
    excluir: () =>
      excluindo === undefined ? Promise.resolve(false) : formula.excluir({ fazendaId, suplementoId: excluindo.id }),
  };
}

export type EdicaoDaFormula = ReturnType<typeof useEdicaoDaFormula>;
