import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, useLeitura } from '../../comum';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import type { EstadoDaFaixa, FaixaDoSemaforo, IndicadorDeMeta, MetasDeExemplo } from '../tipos.ts';

export const prancheta = 'T-606' as const;

const ESTILO: Record<EstadoDaFaixa, { readonly icone: LucideIcon; readonly classes: string }> = {
  ok: { icone: CircleCheck, classes: 'border-t-status-ok bg-status-ok-soft text-status-ok' },
  warning: { icone: TriangleAlert, classes: 'border-t-status-warning bg-status-warning-soft text-status-warning' },
  danger: { icone: CircleX, classes: 'border-t-status-danger bg-status-danger-soft text-status-danger' },
};

function Faixa({ faixa }: { readonly faixa: FaixaDoSemaforo }) {
  const { icone: Icone, classes } = ESTILO[faixa.estado];
  return (
    <li
      className={`flex min-h-9 items-center justify-center gap-1 border-t-2 px-2 text-center text-xs font-semibold ${classes}`}
      style={{ flexGrow: faixa.peso, flexBasis: 0 }}
    >
      <Icone aria-hidden="true" className="size-3.5 shrink-0" />
      {faixa.texto}
    </li>
  );
}

function Linha({ indicador }: { readonly indicador: IndicadorDeMeta }) {
  return (
    <li
      className={`grid gap-2 border-t border-border px-3 py-3 md:grid-cols-[14rem_9rem_minmax(0,1fr)] md:items-center ${indicador.alterado === 'sim' ? 'bg-status-warning-soft' : ''}`}
    >
      <div className="flex flex-col">
        <span className="font-semibold">
          {indicador.alterado === 'sim' ? '• ' : ''}
          {indicador.nome}
        </span>
        <span className="text-xs text-muted-foreground">{indicador.unidade}</span>
      </div>
      <span className="text-sm">{indicador.logica}</span>
      <ul aria-label={`Faixas de ${indicador.nome}`} className="flex flex-wrap md:flex-nowrap">
        {indicador.faixas.map((faixa) => (
          <Faixa key={faixa.texto} faixa={faixa} />
        ))}
      </ul>
    </li>
  );
}

function Editor({ exemplo }: { readonly exemplo: MetasDeExemplo }) {
  const [grupo, setGrupo] = useState<'nucleo' | 'opcionais'>('nucleo');
  const opcoes = [
    { valor: 'nucleo', rotulo: `Núcleo obrigatório (${String(exemplo.totalDoNucleo)})` },
    { valor: 'opcionais', rotulo: `Opcionais (${String(exemplo.totalDeOpcionais)})` },
  ] as const;
  return (
    <CorpoDoPadrao
      codigo="T-606"
      titulo="Indicadores de meta e semáforo"
      documento={exemplo.documento}
      alteracoes={exemplo.indicadoresDoNucleo.filter(({ alterado }) => alterado === 'sim').length}
    >
      {() => (
        <>
          <Filtros rotulo="Grupo de indicadores" opcoes={opcoes} ativo={grupo} aoMudar={setGrupo} />
          {grupo === 'nucleo' ? (
            <ul aria-label="Indicadores do núcleo" className="border border-border bg-card">
              <li
                aria-hidden="true"
                className="hidden gap-2 bg-secondary px-3 py-2.5 text-xs font-semibold text-muted-foreground md:grid md:grid-cols-[14rem_9rem_minmax(0,1fr)]"
              >
                <span>Indicador · unidade</span>
                <span>Lógica</span>
                <span>Faixas do semáforo (% da meta da fazenda)</span>
              </li>
              {exemplo.indicadoresDoNucleo.map((indicador) => (
                <Linha key={indicador.id} indicador={indicador} />
              ))}
              <li className="border-t border-border px-3 py-2 text-[13px] text-muted-foreground">
                + {exemplo.indicadoresRestantesDoNucleo} indicadores do núcleo
              </li>
            </ul>
          ) : (
            <p className="border border-dashed border-muted-foreground bg-secondary p-4 text-sm">
              Os {exemplo.totalDeOpcionais} indicadores opcionais ainda não têm lista de exemplo nesta tela.
            </p>
          )}
          <p className="text-[13px] leading-5 text-muted-foreground">
            O núcleo é obrigatório para todas as fazendas (comparável); o consultor só ativa opcionais (D-151). As
            faixas são por indicador, inclusive com lógica inversa (D-154). Status sempre com cor, ícone e palavra.
          </p>
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaMetas() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerMetas);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo as metas…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
