import type { DadosDeComprasEVendasDaTelaDeRebanho, OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { FaixaDeNumeros, Numero, PaginaDaAba, Seletor, TabelaDeLeitura, useDadosDaTela } from '../../cliente/index.ts';
import { DialogoDeAcao } from '../componentes/DialogoDeAcao.tsx';
import { inteiro, reais, somar } from '../componentes/formatar.ts';
import { GraficoDeVolume, GraficoDoPreco } from '../componentes/GraficosDeCompras.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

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

function Indicadores({ operacoes }: { readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[] }) {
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
      <Numero
        rotulo="Preço médio por animal"
        valor={temValor(precos) ? reais(Math.round(mediaSemNulos(precos))) : 'sem base'}
      />
      <Numero
        rotulo="Preço médio da @ · compra × venda"
        valor={temValor(arrobasCompra) ? reais(Math.round(mediaSemNulos(arrobasCompra))) : 'sem base'}
        unidade={temValor(arrobasVenda) ? `× ${reais(Math.round(mediaSemNulos(arrobasVenda)))}` : ''}
      />
    </FaixaDeNumeros>
  );
}

function valorOuTraco(valor: number | null) {
  return valor === null ? '—' : reais(valor);
}

function valorOuSemBase(valor: number | null) {
  return valor === null ? 'sem base' : reais(valor);
}

function Historico(props: {
  readonly operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[];
  readonly meses: readonly string[];
}) {
  const ordenadas = [...props.operacoes].sort(
    (a, b) => props.meses.indexOf(b.mes) - props.meses.indexOf(a.mes) || b.data.localeCompare(a.data),
  );
  return (
    <TabelaDeLeitura
      rotulo="Histórico de compras e vendas"
      chaveDaLinha={(operacao) => operacao.id}
      vazio="Nenhuma compra ou venda no período."
      linhas={ordenadas}
      colunas={[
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
          celula: (operacao) => (operacao.aprovada === 'sim' ? '✓ Aprovada' : '⚠ Aguardando aprovação'),
        },
      ]}
    />
  );
}

function Compras({ conjunto }: { readonly conjunto: DadosDeComprasEVendasDaTelaDeRebanho }) {
  const [periodo, setPeriodo] = useState(conjunto.periodos[0] ?? '');
  const [registrando, setRegistrando] = useState<'sim' | 'nao'>('nao');
  const { aviso, simular } = useSimulacao();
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
            opcoes={conjunto.periodos.map((item) => ({ valor: item, rotulo: item }))}
            aoMudar={setPeriodo}
          />
          <Botao variante="secundario" onClick={simular}>
            Exportar Excel
          </Botao>
          <Botao
            onClick={() => {
              setRegistrando('sim');
            }}
          >
            + Registrar compra ou venda
          </Botao>
        </div>
      </div>
      <Indicadores operacoes={conjunto.operacoes} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <GraficoDeVolume meses={conjunto.meses} operacoes={conjunto.operacoes} />
        <GraficoDoPreco meses={conjunto.meses} operacoes={conjunto.operacoes} />
      </div>
      <Historico operacoes={conjunto.operacoes} meses={conjunto.meses} />
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        Quem não vê R$ (D-054) vê só cabeças, peso e documentos; as colunas de valor somem.
      </p>
      {aviso}
      {registrando === 'sim' ? (
        <DialogoDeAcao
          titulo="Registrar compra ou venda"
          descricao="Informe tipo, lote, cabeças, peso e valor. O documento (GTA ou romaneio) entra pela foto."
          campos={[
            { rotulo: 'Tipo', valor: 'Compra' },
            { rotulo: 'Lote', valor: '' },
            { rotulo: 'Cabeças', valor: '' },
          ]}
          rotuloDeConfirmar="Registrar"
          aoFechar={() => {
            setRegistrando('nao');
          }}
          aoConfirmar={simular}
        />
      ) : null}
    </>
  );
}

export function TelaComprasEVendas() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.comprasEVendas);
  return (
    <PaginaDaAba titulo="Rebanho" leitura={leitura}>
      {(conjunto) => <Compras conjunto={conjunto} />}
    </PaginaDaAba>
  );
}
