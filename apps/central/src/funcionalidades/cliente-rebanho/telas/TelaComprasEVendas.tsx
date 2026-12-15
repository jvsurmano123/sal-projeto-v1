import type { DadosDeComprasEVendasDaTelaDeRebanho, OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import {
  FaixaDeNumeros,
  Numero,
  PaginaDaAba,
  Seletor,
  TabelaDeLeitura,
  useDadosDaTela,
  type ColunaDeLeitura,
} from '../../cliente/index.ts';
import { inteiro, reais, somar } from '../componentes/formatar.ts';
import { BotaoDeExportar, type OrigemDosDados } from '../componentes/BotaoDeExportar.tsx';
import { GraficoDeVolume, GraficoDoPreco } from '../componentes/GraficosDeCompras.tsx';
import {
  abasDaPlanilhaDasComprasEVendas,
  NOME_DA_PLANILHA_DAS_COMPRAS_E_VENDAS,
  operacoesDoPeriodo,
  ordenarOperacoes,
  situacaoDaOperacao,
} from '../componentes/planilhaDasComprasEVendas.ts';
import { LancadoPelaFazenda } from '../componentes/LancadoPelaFazenda.tsx';

export const prancheta = 'T-216' as const;

function media(valores: readonly number[]) {
  return valores.length === 0 ? 0 : somar(valores) / valores.length;
}

function mediaSemNulos(valores: readonly (number | null)[]) {
  return media(valores.filter((valor): valor is number => valor !== null));
}

function temValor(valores: readonly (number | null)[]) {
  return valores.some((valor) => valor !== null);
}

type ComReais = { readonly podeVerReais: 'sim' | 'nao' };

function Indicadores({
  operacoes,
  podeVerReais,
}: { readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[] } & ComReais) {
  const compras = operacoes.filter((operacao) => operacao.tipo === 'Compra');
  const saidas = operacoes.filter((operacao) => operacao.tipo !== 'Compra');
  const cabecasDe = (lista: readonly OperacaoDeAnimaisDaTelaDeRebanho[]) =>
    somar(lista.map((operacao) => operacao.cabecas));
  const abatidos = cabecasDe(operacoes.filter((operacao) => operacao.tipo === 'Abate'));
  const vendidos = cabecasDe(operacoes.filter((operacao) => operacao.tipo === 'Venda'));
  const pesos = compras.map((operacao) => operacao.pesoMedioKg);
  const precos = compras.map((operacao) => operacao.precoPorAnimal);
  const arrobasCompra = compras.map((operacao) => operacao.precoArroba);
  const arrobasVenda = saidas.map((operacao) => operacao.precoArroba);
  return (
    <FaixaDeNumeros>
      <Numero
        rotulo="Animais comprados"
        valor={inteiro(cabecasDe(compras))}
        unidade={`em ${String(compras.length)} compras`}
      />
      <Numero
        rotulo="Animais vendidos e abatidos"
        valor={inteiro(cabecasDe(saidas))}
        unidade={`${inteiro(abatidos)} abate · ${inteiro(vendidos)} venda`}
      />
      <Numero
        rotulo="Peso médio na compra"
        valor={temValor(pesos) ? inteiro(Math.round(mediaSemNulos(pesos))) : 'sem pesagem'}
        unidade={temValor(pesos) ? 'kg' : ''}
      />
      {podeVerReais === 'sim' ? (
        <>
          <Numero
            rotulo="Preço médio por animal"
            valor={temValor(precos) ? reais(Math.round(mediaSemNulos(precos))) : 'sem base'}
          />
          <Numero
            rotulo="Preço médio da @ · compra × venda"
            valor={temValor(arrobasCompra) ? reais(Math.round(mediaSemNulos(arrobasCompra))) : 'sem base'}
            unidade={temValor(arrobasVenda) ? `× ${reais(Math.round(mediaSemNulos(arrobasVenda)))}` : ''}
          />
        </>
      ) : null}
    </FaixaDeNumeros>
  );
}

function valorOuTraco(valor: number | null) {
  return valor === null ? '—' : reais(valor);
}

function valorOuSemBase(valor: number | null) {
  return valor === null ? 'sem base' : reais(valor);
}

const COLUNAS: readonly ColunaDeLeitura<OperacaoDeAnimaisDaTelaDeRebanho>[] = [
  { id: 'data', titulo: 'Data', tipo: 'texto', celula: (operacao) => operacao.data },
  { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (operacao) => operacao.tipo },
  { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (operacao) => operacao.lote },
  { id: 'cab', titulo: 'Cab', tipo: 'numero', celula: (operacao) => inteiro(operacao.cabecas) },
  {
    id: 'peso',
    titulo: 'Peso médio',
    tipo: 'numero',
    celula: (operacao) =>
      operacao.pesoMedioKg === null ? (
        <span className="text-muted-foreground">sem pesagem</span>
      ) : (
        `${inteiro(operacao.pesoMedioKg)} kg`
      ),
  },
  { id: 'arroba', titulo: 'R$/@', tipo: 'numero', celula: (operacao) => valorOuSemBase(operacao.precoArroba) },
  {
    id: 'animal',
    titulo: 'R$/cab',
    tipo: 'numero',
    celula: (operacao) => valorOuSemBase(operacao.precoPorAnimal),
  },
  { id: 'frete', titulo: 'Frete', tipo: 'numero', celula: (operacao) => valorOuTraco(operacao.frete) },
  { id: 'comissao', titulo: 'Comissão', tipo: 'numero', celula: (operacao) => valorOuTraco(operacao.comissao) },
  { id: 'documento', titulo: 'Documento', tipo: 'texto', celula: (operacao) => operacao.documento },
  {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (operacao) => `${operacao.aprovada === 'sim' ? '✓' : '⚠'} ${situacaoDaOperacao(operacao)}`,
  },
];

const COLUNAS_EM_REAIS = new Set(['arroba', 'animal', 'frete', 'comissao']);

function Historico(
  props: {
    readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[];
    readonly meses: readonly string[];
  } & ComReais,
) {
  const ordenadas = ordenarOperacoes(props.operacoes, props.meses);
  const visivel = (coluna: { readonly id: string }) => props.podeVerReais === 'sim' || !COLUNAS_EM_REAIS.has(coluna.id);
  return (
    <TabelaDeLeitura
      rotulo="Histórico de compras e vendas"
      chaveDaLinha={(operacao) => operacao.id}
      vazio="Nenhuma compra ou venda no período."
      linhas={ordenadas}
      colunas={COLUNAS.filter(visivel)}
    />
  );
}

function Compras({
  conjunto,
  origem,
}: {
  readonly conjunto: DadosDeComprasEVendasDaTelaDeRebanho;
  readonly origem: OrigemDosDados;
}) {
  const [periodo, setPeriodo] = useState(conjunto.periodos[0]?.ano ?? '');
  const operacoes = operacoesDoPeriodo(conjunto.operacoes, periodo === '' ? null : periodo);
  const { podeVerReais } = conjunto;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm leading-5 text-muted-foreground">
          Calculado dos eventos de compra, venda e abate (D-073, D-074). Não existe mais lançamento mensal agregado.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Seletor
            rotulo="Período"
            valor={periodo}
            opcoes={conjunto.periodos.map((item) => ({ valor: item.ano ?? '', rotulo: item.rotulo }))}
            aoMudar={setPeriodo}
          />
          <BotaoDeExportar
            nome={NOME_DA_PLANILHA_DAS_COMPRAS_E_VENDAS}
            origem={origem}
            linhas={operacoes.length}
            abas={() => abasDaPlanilhaDasComprasEVendas(operacoes, conjunto.meses, podeVerReais)}
          />
        </div>
      </div>
      <LancadoPelaFazenda acao="Registrar compra ou venda não é feito por esta tela." />
      <Indicadores operacoes={operacoes} podeVerReais={podeVerReais} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <GraficoDeVolume meses={conjunto.meses} operacoes={operacoes} />
        {podeVerReais === 'sim' ? <GraficoDoPreco meses={conjunto.meses} operacoes={operacoes} /> : null}
      </div>
      <Historico operacoes={operacoes} meses={conjunto.meses} podeVerReais={podeVerReais} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        {podeVerReais === 'sim'
          ? 'Quem não vê R$ (D-054) vê só cabeças, peso e documentos; as colunas de valor somem.'
          : 'Valores em R$ não aparecem para o seu papel (D-054): você vê cabeças, peso e documentos.'}
      </p>
    </>
  );
}

export function TelaComprasEVendas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.comprasEVendas);
  const origem = leitura.estado.tipo === 'pronta' ? leitura.estado.origem : 'exemplo';
  return (
    <PaginaDaAba titulo="Rebanho" leitura={leitura}>
      {(conjunto) => <Compras conjunto={conjunto} origem={origem} />}
    </PaginaDaAba>
  );
}
