import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { GradeDeNumeros, Numero, textoDoNumero, textoEmReais } from '../../comum';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { LoteDaNutricao, NutricaoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-220' as const;

function variacao(lote: LoteDaNutricao) {
  if (lote.consumoGramas === null || lote.alvoGramas === null || lote.alvoGramas === 0) return null;
  const percentual = Math.round(((lote.consumoGramas - lote.alvoGramas) / lote.alvoGramas) * 100);
  return `${percentual > 0 ? '+' : '−'}${String(Math.abs(percentual))}%`;
}

function SeloDoDesvio({ lote }: { readonly lote: LoteDaNutricao }) {
  if (lote.situacao === 'sem_base') return <SeloDeStatus estado="info" palavra="Sem base" />;
  const desvio = variacao(lote);
  if (desvio === null) return <>—</>;
  const rotulo = lote.situacao === 'ok' ? 'Na meta' : lote.situacao === 'warning' ? 'Atenção' : 'Crítico';
  return <SeloDeStatus estado={lote.situacao} palavra={`${desvio} · ${rotulo}`} />;
}

function colunasDaNutricao(preco: 'com_preco' | 'sem_preco'): ReadonlyArray<ColunaDaTabela<LoteDaNutricao>> {
  const base: ReadonlyArray<ColunaDaTabela<LoteDaNutricao>> = [
    { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (linha) => linha.lote },
    { id: 'suplemento', titulo: 'Suplemento', tipo: 'texto', celula: (linha) => linha.suplemento },
    {
      id: 'consumo',
      titulo: 'Consumo (g/cab/dia)',
      tipo: 'numero',
      celula: (linha) => (linha.consumoGramas === null ? 'sem lançamento' : textoDoNumero(linha.consumoGramas)),
    },
    {
      id: 'alvo',
      titulo: 'Alvo do PAN',
      tipo: 'numero',
      celula: (linha) => (linha.alvoGramas === null ? 'sem alvo' : textoDoNumero(linha.alvoGramas)),
    },
    {
      id: 'desvio',
      titulo: 'Desvio',
      tipo: 'texto',
      celula: (linha) => <SeloDoDesvio lote={linha} />,
    },
  ];
  if (preco === 'sem_preco') return base;
  return [
    ...base,
    {
      id: 'custo',
      titulo: 'Custo/cab/dia',
      tipo: 'numero',
      celula: (linha) => (linha.custoPorCabeca === null ? '—' : textoEmReais(linha.custoPorCabeca)),
    },
  ];
}

function CorpoDaNutricao({ nutricao }: { readonly nutricao: NutricaoDaFazenda }) {
  const { vePreco } = usePermissoes();
  const preco = vePreco ? 'com_preco' : 'sem_preco';
  return (
    <>
      <GradeDeNumeros>
        <Numero
          rotulo="Demanda da semana"
          valor={nutricao.demandaDaSemanaKg === null ? 'sem base' : `${textoDoNumero(nutricao.demandaDaSemanaKg)} kg`}
        />
        <Numero
          rotulo="Lotes fora da meta"
          valor={String(
            nutricao.lotes.filter((lote) => lote.situacao === 'warning' || lote.situacao === 'danger').length,
          )}
          tom="warning"
        />
      </GradeDeNumeros>
      <TabelaDensa
        rotulo="Consumo por lote"
        colunas={colunasDaNutricao(preco)}
        linhas={nutricao.lotes}
        chaveDaLinha={(linha) => linha.id}
        busca={{ rotulo: 'Buscar lote ou suplemento', textoDaLinha: (linha) => `${linha.lote} ${linha.suplemento}` }}
        contador={(linhas) => `${String(linhas.length)} lotes`}
        vazio="Nenhum lote com suplemento."
      />
    </>
  );
}

export function TelaNutricao() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerNutricao}
      area="Operação"
      titulo="Nutrição e suplementos"
      descricao="Consumo real contra o alvo do plano de nutrição."
    >
      {(nutricao) => <CorpoDaNutricao nutricao={nutricao} />}
    </TelaDaFazenda>
  );
}
