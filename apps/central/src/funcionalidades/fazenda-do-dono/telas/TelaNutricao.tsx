import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { GradeDeNumeros, Numero, textoDoNumero, textoEmReais } from '../../comum';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { LoteDaNutricao, NutricaoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-220' as const;

function variacao(lote: LoteDaNutricao) {
  const percentual = Math.round(((lote.consumoGramas - lote.alvoGramas) / lote.alvoGramas) * 100);
  return `${percentual > 0 ? '+' : '−'}${String(Math.abs(percentual))}%`;
}

function colunasDaNutricao(preco: 'com_preco' | 'sem_preco'): ReadonlyArray<ColunaDaTabela<LoteDaNutricao>> {
  const base: ReadonlyArray<ColunaDaTabela<LoteDaNutricao>> = [
    { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (linha) => linha.lote },
    { id: 'suplemento', titulo: 'Suplemento', tipo: 'texto', celula: (linha) => linha.suplemento },
    {
      id: 'consumo',
      titulo: 'Consumo (g/cab/dia)',
      tipo: 'numero',
      celula: (linha) => textoDoNumero(linha.consumoGramas),
    },
    { id: 'alvo', titulo: 'Alvo do PAN', tipo: 'numero', celula: (linha) => textoDoNumero(linha.alvoGramas) },
    {
      id: 'desvio',
      titulo: 'Desvio',
      tipo: 'texto',
      celula: (linha) => (
        <SeloDeStatus
          estado={linha.situacao}
          palavra={`${variacao(linha)} · ${linha.situacao === 'ok' ? 'Na meta' : linha.situacao === 'warning' ? 'Atenção' : 'Crítico'}`}
        />
      ),
    },
  ];
  if (preco === 'sem_preco') return base;
  return [
    ...base,
    { id: 'custo', titulo: 'Custo/cab/dia', tipo: 'numero', celula: (linha) => textoEmReais(linha.custoPorCabeca) },
  ];
}

function CorpoDaNutricao({ nutricao }: { readonly nutricao: NutricaoDaFazenda }) {
  const { vePreco } = usePermissoes();
  const preco = vePreco ? 'com_preco' : 'sem_preco';
  return (
    <>
      <GradeDeNumeros>
        <Numero rotulo="Demanda da semana" valor={`${textoDoNumero(nutricao.demandaDaSemanaKg)} kg`} />
        <Numero
          rotulo="Lotes fora da meta"
          valor={String(nutricao.lotes.filter((lote) => lote.situacao !== 'ok').length)}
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
