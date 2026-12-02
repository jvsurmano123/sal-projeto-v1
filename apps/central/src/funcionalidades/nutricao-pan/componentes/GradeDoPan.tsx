import type { ResumoDoPan } from '@central/aplicacao';
import type { CabecasDaCategoria, CategoriaAnimal } from '@central/dominio';
import { cn } from '@central/ui';
import type { ReactNode } from 'react';
import { chaveDoAlvo, type CelulaInvalida } from '../entrada.ts';
import { celulaDoMes, exibirCabecas, exibirPlano } from '../exibicao.ts';
import { formatarInteiro, formatarQuilos, MESES, NOMES_DAS_CATEGORIAS, nomeDoMes } from '../textos.ts';
import { CaixaSemPlano, CelulaDaGrade, type EventosDaCelula } from './CelulaDaGrade.tsx';
import type { CelulaExibida } from '../exibicao.ts';

export type PropsDaGrade = {
  readonly resumo: ResumoDoPan;
  readonly rebanhoDeHoje: ReadonlyArray<CabecasDaCategoria>;
  readonly nomeDoSuplemento: (id: string) => string;
  readonly invalidas: ReadonlyMap<string, CelulaInvalida>;
  readonly mesesDasAguas: ReadonlySet<number>;
  readonly eventos: EventosDaCelula;
  readonly rodape: ReactNode;
};

const LINHA = 'flex shrink-0 items-center gap-1 pr-2 pl-3';
const LARGURA_DO_MES = 76;
const ESPACO_ENTRE_MESES = 4;

type Trecho = { readonly epoca: 'aguas' | 'seca'; readonly meses: number };

function trechosDasEpocas(mesesDasAguas: ReadonlySet<number>): ReadonlyArray<Trecho> {
  return MESES.reduce<Trecho[]>((trechos, mes) => {
    const epoca = mesesDasAguas.has(mes) ? 'aguas' : 'seca';
    const ultimo = trechos.at(-1);
    if (ultimo?.epoca === epoca) return [...trechos.slice(0, -1), { epoca, meses: ultimo.meses + 1 }];
    return [...trechos, { epoca, meses: 1 }];
  }, []);
}

function FaixaDasEpocas({ mesesDasAguas }: { readonly mesesDasAguas: ReadonlySet<number> }) {
  return (
    <div role="row" className={cn(LINHA, 'h-6')}>
      <span role="cell" className="w-[170px] shrink-0" />
      {trechosDasEpocas(mesesDasAguas).map((trecho, indice) => (
        <span
          role="cell"
          key={`${trecho.epoca}-${String(indice)}`}
          style={{ width: `${String(trecho.meses * LARGURA_DO_MES + (trecho.meses - 1) * ESPACO_ENTRE_MESES)}px` }}
          className={cn(
            'flex h-6 shrink-0 items-center pl-2 font-body text-xs leading-4 font-semibold',
            trecho.epoca === 'aguas'
              ? 'bg-status-info-soft text-status-info'
              : 'bg-status-warning-soft text-status-warning',
          )}
        >
          {trecho.epoca === 'aguas' ? 'Águas' : 'Seca'}
        </span>
      ))}
    </div>
  );
}

function Cabecalho() {
  const titulo = 'shrink-0 font-body text-xs leading-4 font-semibold text-muted-foreground';
  return (
    <div role="row" className={cn(LINHA, 'h-8 bg-secondary')}>
      <span role="columnheader" className={cn(titulo, 'w-[170px]')}>
        Categoria
      </span>
      {MESES.map((mes) => (
        <span role="columnheader" key={mes} className={cn(titulo, 'w-[76px] text-right')}>
          {nomeDoMes(mes)}
        </span>
      ))}
      <span role="columnheader" className={cn(titulo, 'w-[150px] text-right')}>
        Ano
      </span>
    </div>
  );
}

type PropsDaCategoria = Omit<PropsDaGrade, 'mesesDasAguas' | 'rodape'> & { readonly categoria: CategoriaAnimal };

function LinhaDasCabecas({ categoria, resumo, invalidas, eventos }: PropsDaCategoria) {
  const nome = NOMES_DAS_CATEGORIAS[categoria];
  const media = resumo.totaisDasCategorias.find((total) => total.categoria === categoria)?.mediaDeCabecas ?? 0;
  return (
    <div role="row" className={cn(LINHA, 'h-7 border-t border-border')}>
      <span role="rowheader" className="flex w-[170px] shrink-0 items-baseline gap-1.5 pr-2">
        <span className="font-body text-sm leading-[18px] font-semibold text-foreground">{nome}</span>
        <span className="font-body text-[11px] leading-[14px] text-muted-foreground">cab</span>
      </span>
      {MESES.map((mes) => {
        const alvo = { linha: 'cabecas', categoria, mes } as const;
        const exibida = exibirCabecas(celulaDoMes(resumo.versao, categoria, mes), {
          invalida: invalidas.get(chaveDoAlvo(alvo)),
          alteracao: resumo.alteracoes.find((alterada) => alterada.categoria === categoria && alterada.mes === mes),
        });
        return (
          <CelulaDaGrade
            key={mes}
            alvo={alvo}
            rotulo={`${nome} · ${nomeDoMes(mes)} · cabeças`}
            exibida={exibida}
            eventos={eventos}
          />
        );
      })}
      <span role="cell" className="w-[150px] shrink-0 text-right font-body text-xs leading-4 text-muted-foreground">
        média {formatarInteiro(Math.round(media))}
      </span>
    </div>
  );
}

function ehParcial(categoria: CategoriaAnimal, resumo: ResumoDoPan, invalidas: ReadonlyMap<string, CelulaInvalida>) {
  const semPlano = resumo.pendencias.some((pendencia) => pendencia.categoria === categoria);
  return semPlano || [...invalidas.keys()].some((chave) => chave.startsWith(`plano:${categoria}:`));
}

type CelulaDoTrecho = {
  readonly alvo: { readonly linha: 'plano'; readonly categoria: CategoriaAnimal; readonly mes: number };
  readonly rotulo: string;
  readonly exibida: CelulaExibida;
};

function juntaComAAnterior(anterior: CelulaDoTrecho | undefined, atual: CelulaDoTrecho): boolean {
  return (
    anterior !== undefined &&
    anterior.exibida.aparencia === 'sem_plano' &&
    atual.exibida.aparencia === 'sem_plano' &&
    anterior.exibida.detalhe === atual.exibida.detalhe
  );
}

function trechosDoPlano(celulas: ReadonlyArray<CelulaDoTrecho>): ReadonlyArray<ReadonlyArray<CelulaDoTrecho>> {
  return celulas.reduce<ReadonlyArray<ReadonlyArray<CelulaDoTrecho>>>((trechos, celula) => {
    const ultimo = trechos.at(-1);
    if (ultimo !== undefined && juntaComAAnterior(ultimo.at(-1), celula)) {
      return [...trechos.slice(0, -1), [...ultimo, celula]];
    }
    return [...trechos, [celula]];
  }, []);
}

function LinhaDoPlano(props: PropsDaCategoria) {
  const { categoria, resumo, invalidas, eventos, rebanhoDeHoje, nomeDoSuplemento } = props;
  const nome = NOMES_DAS_CATEGORIAS[categoria];
  const hoje = rebanhoDeHoje.find((doRebanho) => doRebanho.categoria === categoria)?.cabecas ?? 0;
  const quilos = resumo.totaisDasCategorias.find((total) => total.categoria === categoria)?.quilos ?? 0;
  return (
    <div role="row" className={cn(LINHA, 'h-12')}>
      <span role="rowheader" className="w-[170px] shrink-0 font-body text-xs leading-4 text-muted-foreground">
        hoje {formatarInteiro(hoje)} cab · g/cab/dia
      </span>
      {trechosDoPlano(
        MESES.map((mes) => ({
          alvo: { linha: 'plano', categoria, mes } as const,
          rotulo: `${nome} · ${nomeDoMes(mes)} · g/cab/dia`,
          exibida: exibirPlano(celulaDoMes(resumo.versao, categoria, mes), {
            invalida: invalidas.get(chaveDoAlvo({ linha: 'plano', categoria, mes })),
            alteracao: resumo.alteracoes.find((alterada) => alterada.categoria === categoria && alterada.mes === mes),
            nomeDoSuplemento,
          }),
        })),
      ).map((trecho) => {
        const [primeira] = trecho;
        if (primeira === undefined) return null;
        if (trecho.length === 1) {
          return (
            <CelulaDaGrade
              key={primeira.alvo.mes}
              alvo={primeira.alvo}
              rotulo={primeira.rotulo}
              exibida={primeira.exibida}
              eventos={eventos}
            />
          );
        }
        return (
          <CaixaSemPlano
            key={primeira.alvo.mes}
            alvos={trecho.map(({ alvo }) => alvo)}
            rotulos={trecho.map(({ rotulo }) => rotulo)}
            cabecas={primeira.exibida.detalhe ?? ''}
            eventos={eventos}
          />
        );
      })}
      <span role="cell" className="flex w-[150px] shrink-0 flex-col items-end font-body tabular-nums">
        <span className="text-[13px] leading-4 font-semibold text-foreground">{formatarQuilos(quilos)} kg</span>
        <span className="text-[11px] leading-[14px] text-muted-foreground">
          {ehParcial(categoria, resumo, invalidas) ? 'no ano · parcial' : 'no ano'}
        </span>
      </span>
    </div>
  );
}

export function categoriasDoPan(resumo: ResumoDoPan): ReadonlyArray<CategoriaAnimal> {
  return [...new Set(resumo.versao.celulas.map(({ categoria }) => categoria))];
}

export function GradeDoPan(props: PropsDaGrade) {
  return (
    <div className="overflow-x-auto">
      <div
        role="table"
        aria-label={`Grade do PAN ${String(props.resumo.versao.ano)}: categoria × mês`}
        className="flex w-max min-w-full flex-col border border-border bg-card"
      >
        <FaixaDasEpocas mesesDasAguas={props.mesesDasAguas} />
        <Cabecalho />
        {categoriasDoPan(props.resumo).map((categoria) => (
          <div role="rowgroup" key={categoria} className="flex flex-col">
            <LinhaDasCabecas {...props} categoria={categoria} />
            <LinhaDoPlano {...props} categoria={categoria} />
          </div>
        ))}
        {props.rodape}
      </div>
    </div>
  );
}
