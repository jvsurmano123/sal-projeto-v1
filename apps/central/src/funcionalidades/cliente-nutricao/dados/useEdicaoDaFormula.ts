import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import type { LinhaDaFormula, PedidoDeNovoSuplemento } from '../tiposDaFormula.ts';
import { inclusaoDaLinha, totalDaFormula } from '../componentes/contaDaFormula.ts';
import { formatarKgPorT } from '../componentes/formatar.ts';
import { useFormulaDaFazenda } from './useFormulaDaFazenda.ts';

const TIPO_PADRAO_DO_SUPLEMENTO = 'mineral' as const;
const CHAVE_NOVA_FORMULA = '__nova__';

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
      : [{ insumoFazendaId: linha.insumoFazendaId, inclusao: inclusaoDaLinha(linha) }],
  );
}

function validarIngredientes(contexto: ContextoDeGravacao) {
  const ingredientes = ingredientesDaFormula(contexto.linhas);
  if (ingredientes.length === 0) {
    contexto.avisar('Adicione pelo menos um ingrediente do estoque para montar a fórmula.');
    return null;
  }
  const { totalKg, confere } = totalDaFormula(contexto.linhas);
  if (confere) return ingredientes;
  contexto.avisar(`A fórmula precisa somar 1.000 kg/t (soma atual: ${formatarKgPorT(totalKg)} kg/t).`);
  return null;
}

async function criarSuplemento(contexto: ContextoDeGravacao, pedido: PedidoDeNovoSuplemento): Promise<boolean> {
  const ingredientes = validarIngredientes(contexto);
  if (ingredientes === null) return false;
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

function ingredientesDisponiveis(
  conteudo: DadosDasFormulasDaTelaDeNutricao,
  selecionado: SuplementoDaTelaDeNutricao | undefined,
) {
  const mapa = new Map<string, LinhaDaFormula>();
  for (const insumo of conteudo.insumosDaFazenda)
    mapa.set(insumo.nome, { insumoFazendaId: insumo.id, nome: insumo.nome, origem: insumo.origem, kgPorT: 0 });
  for (const item of selecionado?.ingredientes ?? [])
    if (!mapa.has(item.nome)) mapa.set(item.nome, item);
  return mapa;
}

function useLinhasDaFormula(conteudo: DadosDasFormulasDaTelaDeNutricao) {
  const [selecionadoId, setSelecionadoId] = useState(conteudo.suplementos[1]?.id ?? conteudo.suplementos[0]?.id ?? '');
  const [edicoes, setEdicoes] = useState<Edicoes>({});
  const selecionado =
    conteudo.suplementos.find((suplemento) => suplemento.id === selecionadoId) ?? conteudo.suplementos[0];
  const chaveDasLinhas = selecionado === undefined ? CHAVE_NOVA_FORMULA : selecionado.id;
  const linhas = edicoes[chaveDasLinhas] ?? (selecionado === undefined ? [] : selecionado.ingredientes);
  const definir = (novas: readonly LinhaDaFormula[]) => {
    setEdicoes((atuais) => ({ ...atuais, [chaveDasLinhas]: novas }));
  };
  const ingredientesDaFazenda = ingredientesDisponiveis(conteudo, selecionado);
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
    remover: (nome: string) => {
      definir(linhas.filter((linha) => linha.nome !== nome));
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
