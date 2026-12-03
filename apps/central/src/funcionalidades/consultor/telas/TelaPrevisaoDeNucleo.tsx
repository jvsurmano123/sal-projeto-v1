import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros, textoDoMes, textoDoNumero } from '../../comum';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { LinhaDaPrevisao, PrevisaoDeNucleoDaCarteira } from '../tipos.ts';

export const prancheta = 'T-113' as const;

type Unidade = 'sacos' | 'kg';

const SEM_EMBALAGEM = 'sem embalagem';

function unidades(pesoDoSacoKg: number | null): ReadonlyArray<{ readonly valor: Unidade; readonly rotulo: string }> {
  return [
    { valor: 'sacos', rotulo: pesoDoSacoKg === null ? 'Sacos' : `Sacos de ${textoDoNumero(pesoDoSacoKg)} kg` },
    { valor: 'kg', rotulo: 'Quilos' },
  ];
}

function valoresDaLinha(linha: LinhaDaPrevisao, unidade: Unidade) {
  return unidade === 'kg' ? linha.quilos : linha.sacos;
}

function prefixoDe(linhas: ReadonlyArray<LinhaDaPrevisao>) {
  return linhas.some((linha) => linha.situacao === 'estimada') ? '≈ ' : '';
}

function textoDaCelula(linha: LinhaDaPrevisao, unidade: Unidade, posicao: number | 'total') {
  if (linha.situacao === 'sem_plano') return '—';
  const valores = valoresDaLinha(linha, unidade);
  if (valores === null) return SEM_EMBALAGEM;
  const valor = posicao === 'total' ? valores.reduce((soma, atual) => soma + atual, 0) : valores[posicao];
  return valor === undefined ? '—' : `${prefixoDe([linha])}${textoDoNumero(valor)}`;
}

function ClienteENucleo({ linha }: { readonly linha: LinhaDaPrevisao }) {
  return (
    <span className="flex flex-col">
      <span className="inline-flex items-center gap-2 font-semibold text-foreground">
        {linha.cliente}
        {linha.situacao === 'estimada' ? <SeloDeStatus estado="estimated" /> : null}
      </span>
      <span className="text-xs text-muted-foreground">
        {linha.situacao === 'sem_plano' ? 'sem plano' : (linha.nucleo ?? 'sem núcleo Máxima')}
      </span>
    </span>
  );
}

function colunasDaPrevisao(previsao: PrevisaoDeNucleoDaCarteira, unidade: Unidade) {
  const meses: ReadonlyArray<ColunaDaTabela<LinhaDaPrevisao>> = previsao.meses.map((mes, posicao) => ({
    id: mes,
    titulo: textoDoMes(mes),
    tipo: 'numero',
    celula: (linha) => textoDaCelula(linha, unidade, posicao),
  }));
  const cliente: ColunaDaTabela<LinhaDaPrevisao> = {
    id: 'cliente',
    titulo: 'Cliente · núcleo',
    tipo: 'texto',
    celula: (linha) => <ClienteENucleo linha={linha} />,
  };
  const total: ColunaDaTabela<LinhaDaPrevisao> = {
    id: 'total',
    titulo: `${String(previsao.meses.length)} meses`,
    tipo: 'numero',
    celula: (linha) => textoDaCelula(linha, unidade, 'total'),
  };
  return [cliente, ...meses, total];
}

function totaisPorMes(previsao: PrevisaoDeNucleoDaCarteira, linhas: ReadonlyArray<LinhaDaPrevisao>, unidade: Unidade) {
  const comPlano = linhas.filter((linha) => linha.situacao !== 'sem_plano');
  const valores = comPlano.map((linha) => valoresDaLinha(linha, unidade));
  const prefixo = prefixoDe(comPlano);
  const completos = valores.filter((lista) => lista !== null);
  const somas = previsao.meses.map((_mes, posicao) =>
    completos.reduce((total, lista) => total + (lista[posicao] ?? 0), 0),
  );
  const texto = (soma: number) =>
    completos.length === valores.length ? `${prefixo}${textoDoNumero(soma)}` : SEM_EMBALAGEM;
  const porMes = previsao.meses.map((mes, posicao) => [mes, texto(somas[posicao] ?? 0)] as const);
  return Object.fromEntries([...porMes, ['total', texto(somas.reduce((soma, atual) => soma + atual, 0))] as const]);
}

function NotaDaPrevisao({ previsao }: { readonly previsao: PrevisaoDeNucleoDaCarteira }) {
  const estimado = previsao.linhas.some((linha) => linha.situacao === 'estimada');
  return (
    <p className="text-[13px] text-muted-foreground">
      Consumo do PAN publicado de cada fazenda: g/cab/dia × cabeças planejadas × dias do mês. Sacos pelo peso da
      embalagem ativa de cada núcleo, arredondados para cima. Cliente sem PAN publicado aparece como "sem plano".
      {estimado ? ' Consumo estimado leva "≈" e deixa o total estimado também.' : ''}
    </p>
  );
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
        chaveDaLinha={(linha) => linha.id}
        busca={{ rotulo: 'Buscar cliente', textoDaLinha: (linha) => `${linha.cliente} ${linha.nucleo ?? ''}` }}
        contador={(linhas) => `${String(new Set(linhas.map(({ cliente }) => cliente)).size)} clientes`}
        vazio="Nenhum cliente na carteira."
        total={(linhas) => totaisPorMes(previsao, linhas, unidade)}
      />
      <NotaDaPrevisao previsao={previsao} />
    </>
  );
}

export function TelaPrevisaoDeNucleo() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerPrevisaoDeNucleo}
      origemDe={origemDosDados}
      sobretitulo="Planejamento e apoio"
      titulo="Previsão de núcleo"
      descricao="Cliente por mês, em sacos ou quilos."
    >
      {(previsao) => <CorpoDaPrevisao previsao={previsao} />}
    </TelaDeExemplo>
  );
}
