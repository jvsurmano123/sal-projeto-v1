import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ConteudoDasMetas, IndicadorDoPadrao } from '@central/dominio';
import { useState } from 'react';
import { Filtros } from '../../comum';
import { CorpoDoPadrao, type ModoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar } from '../dados/padraoNaTela.ts';
import type { EstadoDaFaixa, FaixaDoSemaforo } from '../tipos.ts';

type EdicaoDaFaixa = { readonly indicador: string; readonly posicao: number; readonly texto: string };

export const prancheta = 'T-606' as const;

const ESTILO: Record<EstadoDaFaixa, { readonly icone: LucideIcon; readonly classes: string }> = {
  ok: { icone: CircleCheck, classes: 'border-t-status-ok bg-status-ok-soft text-status-ok' },
  warning: { icone: TriangleAlert, classes: 'border-t-status-warning bg-status-warning-soft text-status-warning' },
  danger: { icone: CircleX, classes: 'border-t-status-danger bg-status-danger-soft text-status-danger' },
};

function Faixa(props: {
  readonly faixa: FaixaDoSemaforo;
  readonly rotulo: string;
  readonly modo: ModoDoPadrao;
  readonly aoMudar: (texto: string) => void;
}) {
  const { faixa } = props;
  const { icone: Icone, classes } = ESTILO[faixa.estado];
  return (
    <li
      className={`flex min-h-9 items-center justify-center gap-1 border-t-2 px-2 text-center text-xs font-semibold ${classes}`}
      style={{ flexGrow: faixa.peso, flexBasis: 0 }}
    >
      <Icone aria-hidden="true" className="size-3.5 shrink-0" />
      {props.modo === 'rascunho' ? (
        <input
          aria-label={props.rotulo}
          value={faixa.texto}
          onChange={(evento) => {
            props.aoMudar(evento.target.value);
          }}
          className="h-7 w-full min-w-0 rounded-none border border-transparent bg-transparent px-1 text-center hover:border-input"
        />
      ) : (
        faixa.texto
      )}
    </li>
  );
}

function Linha(props: {
  readonly indicador: IndicadorDoPadrao;
  readonly alterado: 'sim' | 'nao';
  readonly modo: ModoDoPadrao;
  readonly aoMudar: (edicao: EdicaoDaFaixa) => void;
}) {
  const { indicador } = props;
  return (
    <li
      className={`grid gap-2 border-t border-border px-3 py-3 md:grid-cols-[14rem_9rem_minmax(0,1fr)] md:items-center ${props.alterado === 'sim' ? 'bg-status-warning-soft' : ''}`}
    >
      <div className="flex flex-col">
        <span className="font-semibold">
          {props.alterado === 'sim' ? '• ' : ''}
          {indicador.nome}
        </span>
        <span className="text-xs text-muted-foreground">{indicador.unidade}</span>
      </div>
      <span className="text-sm">{indicador.logica}</span>
      <ul aria-label={`Faixas de ${indicador.nome}`} className="flex flex-wrap md:flex-nowrap">
        {indicador.faixas.map((faixa, posicao) => (
          <Faixa
            key={`${faixa.estado}-${String(posicao)}`}
            faixa={faixa}
            rotulo={`Faixa ${String(posicao + 1)} de ${indicador.nome}`}
            modo={props.modo}
            aoMudar={(texto) => {
              props.aoMudar({ indicador: indicador.id, posicao, texto });
            }}
          />
        ))}
      </ul>
    </li>
  );
}

function foiAlterado(indicador: IndicadorDoPadrao, publicado: ConteudoDasMetas | null): boolean {
  const original = publicado?.indicadores.find(({ id }) => id === indicador.id);
  return original === undefined || JSON.stringify(original) !== JSON.stringify(indicador);
}

function comFaixa(conteudo: ConteudoDasMetas, edicao: EdicaoDaFaixa): ConteudoDasMetas {
  const indicadores = conteudo.indicadores.map((indicador) =>
    indicador.id !== edicao.indicador
      ? indicador
      : {
          ...indicador,
          faixas: indicador.faixas.map((faixa, posicao) =>
            posicao === edicao.posicao ? { ...faixa, texto: edicao.texto } : faixa,
          ),
        },
  );
  return { ...conteudo, indicadores };
}

function ListaDeIndicadores(props: {
  readonly rotulo: string;
  readonly indicadores: ReadonlyArray<IndicadorDoPadrao>;
  readonly publicado: ConteudoDasMetas | null;
  readonly modo: ModoDoPadrao;
  readonly aoMudar: (edicao: EdicaoDaFaixa) => void;
}) {
  return (
    <ul aria-label={props.rotulo} className="border border-border bg-card">
      <li
        aria-hidden="true"
        className="hidden gap-2 bg-secondary px-3 py-2.5 text-xs font-semibold text-muted-foreground md:grid md:grid-cols-[14rem_9rem_minmax(0,1fr)]"
      >
        <span>Indicador · unidade</span>
        <span>Lógica</span>
        <span>Faixas do semáforo (% da meta da fazenda)</span>
      </li>
      {props.indicadores.map((indicador) => (
        <Linha
          key={indicador.id}
          indicador={indicador}
          alterado={foiAlterado(indicador, props.publicado) ? 'sim' : 'nao'}
          modo={props.modo}
          aoMudar={props.aoMudar}
        />
      ))}
    </ul>
  );
}

function Editor({ tela, gravacao }: EditorDoPadrao<'metas'>) {
  const [grupo, setGrupo] = useState<'nucleo' | 'opcionais'>('nucleo');
  const [conteudo, setConteudo] = useState(tela.inicial);
  const nucleo = conteudo.indicadores.filter((indicador) => indicador.grupo === 'nucleo');
  const opcionais = conteudo.indicadores.filter((indicador) => indicador.grupo === 'opcional');
  const opcoes = [
    { valor: 'nucleo', rotulo: `Núcleo obrigatório (${String(nucleo.length)})` },
    { valor: 'opcionais', rotulo: `Opcionais (${String(opcionais.length)})` },
  ] as const;
  const motivo = motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo="T-606"
      titulo="Indicadores de meta e semáforo"
      documento={tela.documento}
      alteracoes={conteudo.indicadores.filter((indicador) => foiAlterado(indicador, tela.publicado)).length}
      gravacao={gravacaoNaBarra(gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {(modo) => (
        <>
          <Filtros rotulo="Grupo de indicadores" opcoes={opcoes} ativo={grupo} aoMudar={setGrupo} />
          <ListaDeIndicadores
            rotulo={grupo === 'nucleo' ? 'Indicadores do núcleo' : 'Indicadores opcionais'}
            indicadores={grupo === 'nucleo' ? nucleo : opcionais}
            publicado={tela.publicado}
            modo={modo}
            aoMudar={(edicao) => {
              setConteudo((atual) => comFaixa(atual, edicao));
            }}
          />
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
  return (
    <TelaDoPadraoDocumental tipo="metas" rotulo="Abrindo as metas…">
      {(editor) => <Editor {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
