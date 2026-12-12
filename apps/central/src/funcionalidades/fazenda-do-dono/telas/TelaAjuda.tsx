import { popsDoPublico, type ProcedimentoOperacional } from '@central/dominio';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import {
  BlocosDoPop,
  contagemDoTema,
  popsQueBatem,
  referenciaDoPop,
  temasDosPops,
  type PopsPublicados,
  type TemaDaAjuda,
} from '../../ajuda-da-tela';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, useLeitura, Vazio } from '../../comum';
import { SobretituloDeSecao } from '../componentes/CartaoDeSecao.tsx';

export const prancheta = 'T-410' as const;

const CONTATO =
  'Dúvida sobre o manejo ou um número da fazenda? Fale primeiro com o seu consultor. Se for um problema no app, use “Reportar problema”.';

function Categoria(props: {
  readonly tema: TemaDaAjuda;
  readonly ativa: 'sim' | 'nao';
  readonly aoAlternar: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.ativa === 'sim'}
      onClick={props.aoAlternar}
      className="flex min-h-11 min-w-0 flex-col items-start gap-1.5 border border-border bg-card p-4.5 text-left hover:bg-secondary aria-pressed:border-foreground aria-pressed:bg-secondary md:grow md:basis-0"
    >
      <span className="text-base leading-5 font-semibold">{props.tema.titulo}</span>
      <span className="text-[13px] leading-4 font-medium text-primary">{contagemDoTema(props.tema)}</span>
    </button>
  );
}

function Pergunta(props: {
  readonly pop: ProcedimentoOperacional;
  readonly versao: number | null;
  readonly aberta: 'sim' | 'nao';
}) {
  return (
    <details open={props.aberta === 'sim'} className="group border-t border-border py-3.5 last:border-b">
      <summary className="flex min-h-6 cursor-pointer list-none items-baseline gap-2 text-[15px] leading-[18px] font-semibold [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="w-3 shrink-0 group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden w-3 shrink-0 group-open:inline">
          −
        </span>
        {props.pop.titulo}
      </summary>
      <div className="flex flex-col gap-3 pt-1.5 pl-5">
        <p className="text-xs leading-4 text-muted-foreground tabular-nums">
          {referenciaDoPop(props.pop, props.versao)}
        </p>
        <BlocosDoPop blocos={props.pop.blocos} densidade="escritorio" />
      </div>
    </details>
  );
}

function CampoDeBusca({ termo, aoMudar }: { readonly termo: string; readonly aoMudar: (termo: string) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <label className="flex h-12 w-full items-center gap-2.5 border border-input bg-card px-3.5 focus-within:outline-2 focus-within:outline-ring md:w-[640px]">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          aria-label="Buscar na ajuda"
          placeholder="Ex.: como lançar a batida"
          value={termo}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
        />
      </label>
      <p className="text-[13px] leading-4 text-muted-foreground">
        Passo a passo dos POPs publicados pela Máxima. Vídeos e fotos precisam de internet.
      </p>
    </div>
  );
}

function CorpoDaAjuda({ publicados }: { readonly publicados: PopsPublicados }) {
  const [termo, setTermo] = useState('');
  const [temaId, setTemaId] = useState<string | null>(null);
  const pops = popsDoPublico(publicados.pops, 'fazenda');
  if (pops.length === 0) return <Vazio titulo="Ainda sem passo a passo publicado">{CONTATO}</Vazio>;
  const temas = temasDosPops(pops);
  const doTema = temas.find((tema) => tema.id === temaId)?.pops ?? pops;
  const perguntas = popsQueBatem(doTema, termo);
  return (
    <>
      <CampoDeBusca termo={termo} aoMudar={setTermo} />
      <div className="flex flex-col gap-4 md:flex-row">
        {temas.map((tema) => (
          <Categoria
            key={tema.id}
            tema={tema}
            ativa={tema.id === temaId ? 'sim' : 'nao'}
            aoAlternar={() => {
              setTemaId((atual) => (atual === tema.id ? null : tema.id));
            }}
          />
        ))}
      </div>
      <section className="flex max-w-[820px] flex-col">
        <div className="pb-2">
          <SobretituloDeSecao>Passo a passo</SobretituloDeSecao>
        </div>
        {perguntas.length === 0 ? (
          <Vazio titulo="Nenhuma pergunta encontrada">Tente outra palavra.</Vazio>
        ) : (
          perguntas.map((pop, posicao) => (
            <Pergunta
              key={pop.codigo}
              pop={pop}
              versao={publicados.versao}
              aberta={posicao === 0 && termo === '' ? 'sim' : 'nao'}
            />
          ))
        )}
        <p className="pt-3.5 text-[13px] leading-4 text-muted-foreground">{CONTATO}</p>
      </section>
    </>
  );
}

export function TelaAjuda() {
  const { ajuda } = useCasosDeUso();
  const leitura = useLeitura(ajuda.lerPopsPublicados);
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo="Como podemos ajudar?" />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo a ajuda…">
        {(publicados) => <CorpoDaAjuda publicados={publicados} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
