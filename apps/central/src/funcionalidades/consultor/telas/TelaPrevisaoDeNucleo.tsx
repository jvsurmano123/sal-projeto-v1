import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros, textoDoMes, textoDoNumero } from '../../comum';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { LinhaDaPrevisao, PrevisaoDeNucleoDaCarteira } from '../tipos.ts';

export const prancheta = 'T-113' as const;

type Unidade = 'sacos' | 'kg';

function unidades(pesoDoSacoKg: number): ReadonlyArray<{ readonly valor: Unidade; readonly rotulo: string }> {
  return [
    { valor: 'sacos', rotulo: `Sacos de ${textoDoNumero(pesoDoSacoKg)} kg` },
    { valor: 'kg', rotulo: 'Quilos' },
  ];
}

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
  const total: ColunaDaTabela<LinhaDaPrevisao> = {
    id: 'total',
    titulo: `${String(previsao.meses.length)} meses`,
    tipo: 'numero',
    celula: (linha) => {
      if (linha.sacos.length === 0) return '—';
      const soma = linha.sacos.reduce((acumulado, sacos) => acumulado + sacos, 0);
      return `${linha.situacao === 'estimada' ? '≈ ' : ''}${texto(soma)}`;
    },
  };
  const primeiras: ReadonlyArray<ColunaDaTabela<LinhaDaPrevisao>> = [
    {
      id: 'cliente',
      titulo: 'Cliente · núcleo',
      tipo: 'texto',
      celula: (linha) => (
        <span className="flex flex-col">
          <span className="inline-flex items-center gap-2 font-semibold text-foreground">
            {linha.cliente}
            {linha.situacao === 'estimada' ? <SeloDeStatus estado="estimated" /> : null}
          </span>
          <span className="text-xs text-muted-foreground">{linha.nucleo ?? 'sem núcleo Máxima'}</span>
        </span>
      ),
    },
  ];
  return [...primeiras, ...meses, total];
}

function totaisPorMes(previsao: PrevisaoDeNucleoDaCarteira, linhas: ReadonlyArray<LinhaDaPrevisao>, unidade: Unidade) {
  const estimado = linhas.some((linha) => linha.situacao === 'estimada' && linha.sacos.length > 0);
  const texto = (sacos: number) =>
    `${estimado ? '≈ ' : ''}${textoDoNumero(quantidade(sacos, unidade, previsao.pesoDoSacoKg))}`;
  const somas = previsao.meses.map((_mes, posicao) =>
    linhas.reduce((total, linha) => total + (linha.sacos[posicao] ?? 0), 0),
  );
  const porMes = previsao.meses.map((mes, posicao) => [mes, texto(somas[posicao] ?? 0)] as const);
  const geral = somas.reduce((acumulado, soma) => acumulado + soma, 0);
  return Object.fromEntries([...porMes, ['total', texto(geral)] as const]);
}

function CorpoDaPrevisao({ previsao }: { readonly previsao: PrevisaoDeNucleoDaCarteira }) {
  const [unidade, setUnidade] = useState<Unidade>('sacos');
  return (
    <>
      <Filtros rotulo="Unidade" opcoes={unidades(previsao.pesoDoSacoKg)} ativo={unidade} aoMudar={setUnidade} />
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
