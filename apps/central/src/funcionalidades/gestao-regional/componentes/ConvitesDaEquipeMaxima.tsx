import { CONVITES_NA_LISTA } from '@central/dominio';
import { Botao, SeloDeStatus, TabelaDensa, type ColunaDaTabela, type EstadoDoSelo } from '@central/ui';
import { useState } from 'react';
import { ConteudoDaLeitura } from '../../comum';
import type { PessoasDaEquipeMaximaDeExemplo } from '../tipos.ts';
import { ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA } from './acoesDaEquipeMaxima.ts';
import {
  acoesDoConvite,
  ehConviteDaEquipeMaxima,
  nomeDaRegiaoDoConvite,
  possoConvidar,
  situacaoDoConviteNaTela,
  textoDoVencimento,
  type ConviteDaEquipeMaxima,
  type SituacaoDoConviteNaTela,
} from './convitesDaEquipeMaxima.ts';
import { GavetaDoConvite } from './GavetaDoConvite.tsx';
import { LinkDoConviteDaEquipe } from './LinkDoConviteDaEquipe.tsx';
import { useConvitesDaEquipe, type EstadoDoConviteDaEquipe } from './useConvitesDaEquipe.ts';

const SELO_DA_SITUACAO: Readonly<Record<SituacaoDoConviteNaTela, { estado: EstadoDoSelo; palavra: string }>> = {
  pendente: { estado: 'info', palavra: 'Pendente' },
  aceito: { estado: 'ok', palavra: 'Aceito' },
  vencido: { estado: 'warning', palavra: 'Vencido' },
  cancelado: { estado: 'offline', palavra: 'Cancelado' },
};

type Convites = ReturnType<typeof useConvitesDaEquipe>;

function SituacaoDoConvite({ convite, agora }: { readonly convite: ConviteDaEquipeMaxima; readonly agora: number }) {
  const situacao = situacaoDoConviteNaTela(convite, agora);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <SeloDeStatus estado={SELO_DA_SITUACAO[situacao].estado} palavra={SELO_DA_SITUACAO[situacao].palavra} />
      {situacao === 'pendente' ? (
        <span className="text-muted-foreground">{textoDoVencimento(convite.expiraEm, agora)}</span>
      ) : null}
    </span>
  );
}

function AcoesDoConvite(props: {
  readonly equipe: PessoasDaEquipeMaximaDeExemplo;
  readonly convite: ConviteDaEquipeMaxima;
  readonly agora: number;
  readonly convites: Convites;
}) {
  const { convite, convites } = props;
  const acoes = acoesDoConvite(props.equipe, convite, props.agora);
  const ocupado = convites.estado.tipo === 'enviando' && convites.estado.conviteId === convite.id;
  if (!acoes.reenviar && !acoes.cancelar) return null;
  return (
    <span className="flex flex-wrap justify-end gap-2">
      {acoes.reenviar ? (
        <Botao
          variante="secundario"
          aria-label={`Reenviar o convite de ${convite.nome}`}
          carregando={ocupado}
          textoCarregando="Reenviando…"
          onClick={() => {
            convites.reenviar(convite);
          }}
        >
          Reenviar
        </Botao>
      ) : null}
      {acoes.cancelar ? (
        <Botao
          variante="secundario"
          aria-label={`Cancelar o convite de ${convite.nome}`}
          disabled={ocupado}
          onClick={() => {
            convites.cancelar(convite);
          }}
        >
          Cancelar
        </Botao>
      ) : null}
    </span>
  );
}

function colunasDosConvites(
  equipe: PessoasDaEquipeMaximaDeExemplo,
  convites: Convites,
  agora: number,
): ColunaDaTabela<ConviteDaEquipeMaxima>[] {
  return [
    {
      id: 'pessoa',
      titulo: 'Convidado',
      tipo: 'texto',
      ordenarPor: ({ nome }) => nome,
      celula: ({ nome, email }) => (
        <span>
          <span className="font-semibold">{nome}</span>
          <span className="block text-muted-foreground">{email}</span>
        </span>
      ),
    },
    {
      id: 'papel',
      titulo: 'Papel',
      tipo: 'texto',
      celula: ({ alvo }) => ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[alvo.papel],
    },
    {
      id: 'regiao',
      titulo: 'Região',
      tipo: 'texto',
      celula: (convite) =>
        nomeDaRegiaoDoConvite(equipe, convite) ?? <span className="text-muted-foreground">sem região</span>,
    },
    {
      id: 'situacao',
      titulo: 'Situação',
      tipo: 'texto',
      celula: (convite) => <SituacaoDoConvite convite={convite} agora={agora} />,
    },
    {
      id: 'acoes',
      titulo: 'Ações',
      tipo: 'texto',
      celula: (convite) => <AcoesDoConvite equipe={equipe} convite={convite} agora={agora} convites={convites} />,
    },
  ];
}

function AvisoDoConvite({ estado }: { readonly estado: EstadoDoConviteDaEquipe }) {
  if (estado.tipo === 'enviado') return <LinkDoConviteDaEquipe enviado={estado.enviado} />;
  if (estado.tipo === 'cancelado') {
    return (
      <p role="status" className="border-l-3 border-status-offline bg-status-offline-soft p-3 text-sm">
        Convite de {estado.nome} cancelado. O link antigo não abre mais.
      </p>
    );
  }
  if (estado.tipo === 'recusado' && estado.conviteId !== null) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {estado.texto}
      </p>
    );
  }
  return null;
}

function TopoDosConvites(props: { readonly equipe: PessoasDaEquipeMaximaDeExemplo; readonly aoConvidar: () => void }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-titulo-2 font-semibold text-foreground">Convites</h2>
        <p className="text-[13px] leading-5 text-muted-foreground">
          {props.equipe.alcance === 'diretoria'
            ? 'A diretoria convida os cinco papéis da equipe.'
            : 'O gestor convida só consultores da própria região.'}
        </p>
      </div>
      {possoConvidar(props.equipe) ? (
        <Botao onClick={props.aoConvidar}>Convidar</Botao>
      ) : (
        <p className="text-sm text-muted-foreground">Só a diretoria e o gestor com região convidam.</p>
      )}
    </header>
  );
}

export function ConvitesDaEquipeMaxima({ equipe }: { readonly equipe: PessoasDaEquipeMaximaDeExemplo }) {
  const convites = useConvitesDaEquipe();
  const [convidando, setConvidando] = useState(false);
  const agora = convites.agora();
  const { estado } = convites;
  return (
    <section aria-label="Convites da equipe" className="flex flex-col gap-3">
      <TopoDosConvites
        equipe={equipe}
        aoConvidar={() => {
          convites.limpar();
          setConvidando(true);
        }}
      />
      <AvisoDoConvite estado={estado} />
      <ConteudoDaLeitura leitura={convites.leitura} rotulo="Abrindo os convites…">
        {(lista) => (
          <>
            {lista.length > CONVITES_NA_LISTA ? (
              <p role="status" className="bg-secondary p-3 text-sm leading-5 text-muted-foreground">
                Há mais de {String(CONVITES_NA_LISTA)} convites. A lista mostra os {String(CONVITES_NA_LISTA)} mais
                recentes; use a busca para achar um convite.
              </p>
            ) : null}
            <TabelaDensa
              rotulo="Convites da equipe"
              colunas={colunasDosConvites(equipe, convites, agora)}
              linhas={lista.slice(0, CONVITES_NA_LISTA).filter(ehConviteDaEquipeMaxima)}
              chaveDaLinha={({ id }) => id}
              busca={{
                rotulo: 'Buscar convite',
                textoDaLinha: ({ nome, email, alvo }) =>
                  `${nome} ${email} ${ROTULO_DO_PAPEL_NA_EQUIPE_MAXIMA[alvo.papel]}`,
              }}
              contador={(visiveis) => `${String(visiveis.length)} convites`}
              vazio="Nenhum convite ainda. Use Convidar para chamar a primeira pessoa."
            />
          </>
        )}
      </ConteudoDaLeitura>
      {convidando ? (
        <GavetaDoConvite
          equipe={equipe}
          envio={estado.tipo === 'enviando' && estado.conviteId === null ? 'enviando' : 'parado'}
          recusa={estado.tipo === 'recusado' && estado.conviteId === null ? estado.texto : null}
          aoFechar={() => {
            setConvidando(false);
          }}
          aoEnviar={(pedido) => {
            void convites.criar(pedido).then((criado) => {
              if (criado === 'enviado') setConvidando(false);
            });
          }}
        />
      ) : null}
    </section>
  );
}
