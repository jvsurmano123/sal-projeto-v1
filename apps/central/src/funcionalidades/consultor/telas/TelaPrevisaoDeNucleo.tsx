import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros, textoDoMes, textoDoNumero } from '../../comum';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { LinhaDaPrevisao, PrevisaoDeNucleoDaCarteira } from '../tipos.ts';

export const prancheta = 'T-113' as const;

type Unidade = 'sacos' | 'kg';

const UNIDADES: ReadonlyArray<{ readonly valor: Unidade; readonly rotulo: string }> = [
  { valor: 'sacos', rotulo: 'Sacos' },
  { valor: 'kg', rotulo: 'Quilos' },
];

function quantidade(sacos: number, unidade: Unidade, pesoDoSacoKg: number) {
  return unidade === 'sacos' ? sacos : sacos * pesoDoSacoKg;
}

function textoDaQuantidade(linha: LinhaDaPrevisao, posicao: number, texto: (sacos: number) => string) {
  const sacos = linha.sacos[posicao];
  if (sacos === undefined) return '—';
  return `${linha.situacao === 'estimada' ? '≈ ' : ''}${texto(sacos)}`;
}

function colunasDaPrevisao(previsao: PrevisaoDeNucleoDaCarteira, unidade: Unidade) {
  const texto = (sacos: number) => textoDoNumero(quantidade(sacos, unidade, previsao.pesoDoSacoKg));
  const meses: ReadonlyArray<ColunaDaTabela<LinhaDaPrevisao>> = previsao.meses.map((mes, posicao) => ({
    id: mes,
    titulo: textoDoMes(mes),
    tipo: 'numero',
    celula: (linha) => textoDaQuantidade(linha, posicao, texto),
  }));
  const primeiras: ReadonlyArray<ColunaDaTabela<LinhaDaPrevisao>> = [
    {
      id: 'cliente',
      titulo: 'Cliente',
      tipo: 'texto',
      celula: (linha) => (
        <span className="inline-flex items-center gap-2">
          {linha.cliente}
          {linha.situacao === 'estimada' ? <SeloDeStatus estado="estimated" /> : null}
        </span>
      ),
    },
    { id: 'nucleo', titulo: 'Núcleo', tipo: 'texto', celula: (linha) => linha.nucleo ?? 'sem núcleo Máxima' },
  ];
  return [...primeiras, ...meses];
}

function totaisPorMes(previsao: PrevisaoDeNucleoDaCarteira, linhas: ReadonlyArray<LinhaDaPrevisao>, unidade: Unidade) {
  const estimado = linhas.some((linha) => linha.situacao === 'estimada' && linha.sacos.length > 0);
  return Object.fromEntries(
    previsao.meses.map((mes, posicao) => {
      const soma = linhas.reduce((total, linha) => total + (linha.sacos[posicao] ?? 0), 0);
      return [mes, `${estimado ? '≈ ' : ''}${textoDoNumero(quantidade(soma, unidade, previsao.pesoDoSacoKg))}`];
    }),
  );
}

function CorpoDaPrevisao({ previsao }: { readonly previsao: PrevisaoDeNucleoDaCarteira }) {
  const [unidade, setUnidade] = useState<Unidade>('sacos');
  return (
    <>
      <Filtros rotulo="Unidade" opcoes={UNIDADES} ativo={unidade} aoMudar={setUnidade} />
      <TabelaDensa
        rotulo={`Previsão de núcleo em ${unidade}`}
        colunas={colunasDaPrevisao(previsao, unidade)}
        linhas={previsao.linhas}
        chaveDaLinha={(linha) => linha.cliente}
        busca={{ rotulo: 'Buscar cliente', textoDaLinha: (linha) => linha.cliente }}
        contador={(linhas) => `${String(linhas.length)} clientes`}
        vazio="Nenhum cliente com previsão."
        total={(linhas) => totaisPorMes(previsao, linhas, unidade)}
      />
      <p className="text-[13px] text-muted-foreground">
        O saco pesa {previsao.pesoDoSacoKg} kg. Cliente com consumo estimado leva "≈" e deixa o total estimado também.
      </p>
    </>
  );
}

export function TelaPrevisaoDeNucleo() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerPrevisaoDeNucleo}
      sobretitulo="Planejamento e apoio"
      titulo="Previsão de núcleo"
      descricao="Cliente por mês, em sacos ou quilos."
    >
      {(previsao) => <CorpoDaPrevisao previsao={previsao} />}
    </TelaDeExemplo>
  );
}
