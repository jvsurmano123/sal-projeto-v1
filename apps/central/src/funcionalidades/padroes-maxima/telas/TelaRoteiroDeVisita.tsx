import { GripVertical } from 'lucide-react';
import type { ConteudoDoRoteiroDeVisita, SecaoDoRoteiroDeVisita } from '@central/dominio';
import { useState } from 'react';
import { Cartao, Entrada, Escolha, Marcador } from '../../comum';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar } from '../dados/padraoNaTela.ts';
import type { ItemDoRoteiro, SecaoDoRoteiro } from '../tiposDosEditores.ts';

export const prancheta = 'T-609' as const;

type Edicao = Partial<Pick<ItemDoRoteiro, 'pergunta' | 'tipo' | 'sugereAcao' | 'fotoObrigatoria'>>;

function aplicar(conteudo: ConteudoDoRoteiroDeVisita, id: string, edicao: Edicao): ConteudoDoRoteiroDeVisita {
  const secoes = conteudo.secoes.map((secao) => ({
    ...secao,
    itens: secao.itens.map((item) => (item.id === id ? { ...item, ...edicao } : item)),
  }));
  return { ...conteudo, secoes };
}

function secoesNaTela(
  secoes: ReadonlyArray<SecaoDoRoteiroDeVisita>,
  publicado: ConteudoDoRoteiroDeVisita | null,
): ReadonlyArray<SecaoDoRoteiro> {
  const publicados = publicado?.secoes.flatMap((secao) => secao.itens) ?? [];
  return secoes.map((secao) => ({
    ...secao,
    quantidade: secao.itens.length,
    itens: secao.itens.map((item) => ({
      ...item,
      situacao: publicado === null || publicados.some(({ id }) => id === item.id) ? 'normal' : 'novo',
    })),
  }));
}

function editadosDesde(conteudo: ConteudoDoRoteiroDeVisita, publicado: ConteudoDoRoteiroDeVisita | null): string[] {
  const publicados = publicado?.secoes.flatMap((secao) => secao.itens) ?? [];
  return conteudo.secoes
    .flatMap((secao) => secao.itens)
    .filter((item) => {
      const original = publicados.find(({ id }) => id === item.id);
      return original !== undefined && JSON.stringify(original) !== JSON.stringify(item);
    })
    .map(({ id }) => id);
}

function Secao(props: {
  readonly secao: SecaoDoRoteiro;
  readonly editados: ReadonlyArray<string>;
  readonly escolhido: string;
  readonly aoEscolher: (id: string) => void;
}) {
  const { secao } = props;
  return (
    <li>
      <p className="flex items-center justify-between gap-2 bg-secondary px-3 py-3 text-sm font-semibold">
        <span className="flex items-center gap-2">
          <GripVertical aria-hidden="true" className="size-4 text-muted-foreground" />
          {secao.titulo}
        </span>
        <span className="text-xs font-normal text-muted-foreground">
          {secao.quantidade} itens{secao.itens.length === 0 ? ' · recolhidos' : ''}
        </span>
      </p>
      <ul>
        {secao.itens.map((item) => {
          const destaque = item.situacao === 'novo' || props.editados.includes(item.id);
          return (
            <li key={item.id} className={`border-t border-border ${destaque ? 'bg-status-warning-soft' : ''}`}>
              <button
                type="button"
                aria-current={item.id === props.escolhido ? 'true' : undefined}
                onClick={() => {
                  props.aoEscolher(item.id);
                }}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-3.5 text-left text-sm hover:bg-secondary"
              >
                <span className="flex items-center gap-2">
                  <GripVertical aria-hidden="true" className="size-4 shrink-0 text-border" />
                  <span>
                    {destaque ? '• ' : ''}
                    {item.pergunta}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {item.detalheDoTipo}
                  <span className="rounded-[3px] bg-secondary px-2 py-0.5 font-semibold text-foreground">
                    {item.marca}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function PainelDoItem(props: {
  readonly item: ItemDoRoteiro;
  readonly tipos: ReadonlyArray<string>;
  readonly aoEditar: (edicao: Edicao) => void;
}) {
  const { item } = props;
  return (
    <Cartao>
      <h2 className="font-body text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Item selecionado
      </h2>
      <Entrada
        rotulo="Pergunta"
        valor={item.pergunta}
        aoMudar={(pergunta) => {
          props.aoEditar({ pergunta });
        }}
      />
      <Escolha
        rotulo="Tipo de resposta"
        valor={item.tipo}
        opcoes={props.tipos.map((tipo) => ({ valor: tipo, rotulo: tipo }))}
        aoMudar={(tipo) => {
          props.aoEditar({ tipo });
        }}
      />
      <Marcador
        rotulo="Sugere ação quando fora da faixa"
        checked={item.sugereAcao === 'sim'}
        aoMudar={(marcado) => {
          props.aoEditar({ sugereAcao: marcado ? 'sim' : 'nao' });
        }}
      />
      <Marcador
        rotulo="Foto obrigatória"
        checked={item.fotoObrigatoria === 'sim'}
        aoMudar={(marcado) => {
          props.aoEditar({ fotoObrigatoria: marcado ? 'sim' : 'nao' });
        }}
      />
      <p className="text-xs text-muted-foreground">
        {item.recomendacaoLigada === ''
          ? 'Sem recomendação ligada (T-610).'
          : `Recomendação ligada: "${item.recomendacaoLigada}" (T-610)`}
      </p>
    </Cartao>
  );
}

function Editor({ tela, gravacao }: EditorDoPadrao<'roteiro_visita'>) {
  const [conteudo, setConteudo] = useState(tela.inicial);
  const secoes = secoesNaTela(conteudo.secoes, tela.publicado);
  const editados = editadosDesde(conteudo, tela.publicado);
  const itens = secoes.flatMap((secao) => secao.itens);
  const novos = itens.filter(({ situacao }) => situacao === 'novo').length;
  const [escolhido, setEscolhido] = useState(itens[0]?.id ?? '');
  const atual = itens.find(({ id }) => id === escolhido);
  const motivo = motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo="T-609"
      titulo="Roteiro de visita"
      documento={tela.documento}
      alteracoes={novos + editados.length}
      gravacao={gravacaoNaBarra(gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {() => (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ul aria-label="Seções e itens do roteiro" className="border border-border bg-card">
            {secoes.map((secao) => (
              <Secao key={secao.id} secao={secao} editados={editados} escolhido={escolhido} aoEscolher={setEscolhido} />
            ))}
          </ul>
          {atual === undefined ? null : (
            <PainelDoItem
              key={atual.id}
              item={atual}
              tipos={conteudo.tiposDeResposta}
              aoEditar={(edicao) => {
                setConteudo((anterior) => aplicar(anterior, atual.id, edicao));
              }}
            />
          )}
        </div>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaRoteiroDeVisita() {
  return (
    <TelaDoPadraoDocumental tipo="roteiro_visita" rotulo="Abrindo o roteiro…">
      {(editor) => <Editor {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
