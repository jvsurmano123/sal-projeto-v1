import { Search } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Vazio } from '../../comum';
import { SobretituloDeSecao } from '../componentes/CartaoDeSecao.tsx';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { AjudaDaFazenda, CategoriaDeAjuda, PerguntaDeAjuda } from '../tipos.ts';

export const prancheta = 'T-410' as const;

function Categoria(props: { readonly categoria: CategoriaDeAjuda; readonly aoAbrir: () => void }) {
  const { categoria } = props;
  return (
    <button
      type="button"
      onClick={props.aoAbrir}
      className="flex min-h-11 min-w-0 flex-col md:grow md:basis-0 items-start gap-1.5 border border-border bg-card p-4.5 text-left hover:bg-secondary"
    >
      <span className="text-base leading-5 font-semibold">{categoria.titulo}</span>
      <span className="text-[13px] leading-[18px] text-muted-foreground">{categoria.descricao}</span>
      <span className="text-[13px] leading-4 font-medium text-primary">{categoria.contagem} →</span>
    </button>
  );
}

function Pergunta({ item, aberta }: { readonly item: PerguntaDeAjuda; readonly aberta: 'sim' | 'nao' }) {
  return (
    <details open={aberta === 'sim'} className="group border-t border-border py-3.5 last:border-b">
      <summary className="flex min-h-6 cursor-pointer list-none items-baseline gap-2 text-[15px] leading-[18px] font-semibold [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="w-3 shrink-0 group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden w-3 shrink-0 group-open:inline">
          −
        </span>
        {item.pergunta}
      </summary>
      <p className="pt-1.5 pl-5 text-sm leading-[21px] text-muted-foreground">{item.resposta}</p>
    </details>
  );
}

function perguntasQueBatem(perguntas: ReadonlyArray<PerguntaDeAjuda>, termo: string) {
  const busca = termo.trim().toLocaleLowerCase('pt-BR');
  return perguntas.filter((item) => `${item.pergunta} ${item.resposta}`.toLocaleLowerCase('pt-BR').includes(busca));
}

function CorpoDaAjuda({ ajuda }: { readonly ajuda: AjudaDaFazenda }) {
  const [termo, setTermo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const perguntas = perguntasQueBatem(ajuda.perguntas, termo);
  return (
    <>
      <div className="flex flex-col gap-3">
        <label className="flex h-12 w-full items-center gap-2.5 border border-input bg-card px-3.5 focus-within:outline-2 focus-within:outline-ring md:w-[640px]">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            aria-label="Buscar na ajuda"
            placeholder="Ex.: como aprovar uma transferência"
            value={termo}
            onChange={(evento) => {
              setTermo(evento.target.value);
            }}
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          />
        </label>
        <p className="text-[13px] leading-4 text-muted-foreground">
          Perguntas e tutoriais com base nos POPs da Máxima. Vídeos e fotos precisam de internet.
        </p>
      </div>
      <AvisoDeExemplo mensagem={aviso} origem="estatico" />
      <div className="flex flex-col gap-4 md:flex-row">
        {ajuda.categorias.map((categoria) => (
          <Categoria
            key={categoria.id}
            categoria={categoria}
            aoAbrir={() => {
              setAviso('Os artigos desta categoria ainda não foram escritos. Use as perguntas frequentes abaixo.');
            }}
          />
        ))}
      </div>
      <section className="flex max-w-[820px] flex-col">
        <div className="pb-2">
          <SobretituloDeSecao>Perguntas frequentes</SobretituloDeSecao>
        </div>
        {perguntas.length === 0 ? (
          <Vazio titulo="Nenhuma pergunta encontrada">Tente outra palavra.</Vazio>
        ) : (
          perguntas.map((item, posicao) => (
            <Pergunta key={item.pergunta} item={item} aberta={posicao === 0 && termo === '' ? 'sim' : 'nao'} />
          ))
        )}
        <p className="pt-3.5 text-[13px] leading-4 text-muted-foreground">{ajuda.consultora}</p>
      </section>
    </>
  );
}

export function TelaAjuda() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerAjuda}
      area="Administração"
      titulo="Como podemos ajudar?"
      cabecalho="sem_sobretitulo"
    >
      {(ajuda) => <CorpoDaAjuda ajuda={ajuda} />}
    </TelaDaFazenda>
  );
}
