import type { ConviteCriado, ConviteDaLista } from '@central/aplicacao';
import {
  perfisQueOPapelConvidaNaFazenda,
  PERFIL_DO_ADMIN_DA_FAZENDA,
  type PapelDaPessoaNaFazenda,
  type PerfilDoConviteDaFazenda,
} from '@central/dominio';
import { Botao } from '@central/ui';
import { useCallback, useState, type SyntheticEvent } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDaValidade } from '../../acesso';
import { LinkDoConvite } from './LinkDoConvite.tsx';
import {
  EscolhaDoPapelNaFazenda,
  perfilInicialDaLista,
  RetirosDaPessoa,
  type RetiroDaFazenda,
} from './PapelNaFazenda.tsx';
import { Cartao, Entrada, useLeitura } from '../../comum';

type Pedido = {
  readonly nome: string;
  readonly email: string;
  readonly perfil: PerfilDoConviteDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

type Envio =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'criado'; readonly convite: ConviteCriado; readonly nome: string }
  | { readonly tipo: 'recusado'; readonly codigo: string };

function pedidoVazio(perfil: PerfilDoConviteDaFazenda): Pedido {
  return { nome: '', email: '', perfil, retiros: [] };
}

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: criar o convite precisa de internet.',
  acao_fora_do_perfil: 'Só o dono da fazenda convida a equipe.',
  acao_fora_do_papel_na_equipe: 'Só o dono da fazenda convida a equipe.',
  capataz_sem_retiro: 'O capataz precisa de pelo menos um retiro.',
  admin_sem_retiro: 'O admin da fazenda vê todos os retiros: desmarque os retiros e tente de novo.',
  email_invalido: 'Escreva um e-mail válido.',
  registro_recusado: 'O convite foi recusado. Confira os dados e tente de novo.',
};

function textoDaRecusa(codigo: string): string {
  return TEXTO_DA_RECUSA[codigo] ?? 'Não foi possível criar o convite. Confira os dados e tente de novo.';
}

function erroDoPedido(pedido: Pedido): string | undefined {
  if (pedido.nome.trim() === '') return 'Escreva o nome da pessoa.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pedido.email.trim())) return 'Escreva um e-mail válido.';
  if (pedido.perfil === 'capataz' && pedido.retiros.length === 0) return 'Marque o retiro do capataz.';
  return undefined;
}

function retirosDoPedido(pedido: Pedido): ReadonlyArray<string> {
  return pedido.perfil === PERFIL_DO_ADMIN_DA_FAZENDA ? [] : pedido.retiros;
}

function useNovoConvite(fazendaId: string, aoCriar: () => void) {
  const { acesso, gestao } = useCasosDeUso();
  const [envio, setEnvio] = useState<Envio>({ tipo: 'parado' });
  const criar = async (pedido: Pedido) => {
    setEnvio({ tipo: 'enviando' });
    const criado = await acesso.convites.criar({
      id: gestao.novoId(),
      email: pedido.email.trim(),
      nome: pedido.nome.trim(),
      alvo: { tipo: 'fazenda', fazendaId, perfil: pedido.perfil, retiros: retirosDoPedido(pedido) },
    });
    if (!criado.ok) {
      setEnvio({ tipo: 'recusado', codigo: criado.erro.codigo });
      return;
    }
    setEnvio({ tipo: 'criado', convite: criado.valor, nome: pedido.nome.trim() });
    aoCriar();
  };
  return { envio, criar: (pedido: Pedido) => void criar(pedido) };
}

function CamposDoConvite({
  pedido,
  perfis,
  retiros,
  aoMudar,
}: {
  readonly pedido: Pedido;
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly aoMudar: (mudanca: Partial<Pedido>) => void;
}) {
  return (
    <>
      <Entrada
        rotulo="Nome"
        valor={pedido.nome}
        aoMudar={(nome) => {
          aoMudar({ nome });
        }}
      />
      <Entrada
        rotulo="E-mail"
        type="email"
        valor={pedido.email}
        aoMudar={(email) => {
          aoMudar({ email });
        }}
      />
      <EscolhaDoPapelNaFazenda
        perfis={perfis}
        valor={pedido.perfil}
        aoMudar={(perfil) => {
          aoMudar(perfil === PERFIL_DO_ADMIN_DA_FAZENDA ? { perfil, retiros: [] } : { perfil });
        }}
      />
      {pedido.perfil === PERFIL_DO_ADMIN_DA_FAZENDA ? null : (
        <RetirosDaPessoa
          legenda="Retiros (vazio = todos)"
          retiros={retiros}
          marcados={pedido.retiros}
          aoMudar={(retiros) => {
            aoMudar({ retiros });
          }}
        />
      )}
    </>
  );
}

function NovoConvite(props: {
  readonly fazendaId: string;
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly aoCriar: () => void;
}) {
  const vazio = pedidoVazio(perfilInicialDaLista(props.perfis));
  const [pedido, setPedido] = useState<Pedido>(vazio);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const { envio, criar } = useNovoConvite(props.fazendaId, () => {
    setPedido(vazio);
    props.aoCriar();
  });
  const mudar = (mudanca: Partial<Pedido>) => {
    setPedido((atual) => ({ ...atual, ...mudanca }));
  };
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const encontrado = erroDoPedido(pedido);
    setErro(encontrado);
    if (encontrado === undefined) criar(pedido);
  };
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      <CamposDoConvite pedido={pedido} perfis={props.perfis} retiros={props.retiros} aoMudar={mudar} />
      {erro === undefined ? null : <p className="text-sm text-destructive">{erro}</p>}
      {envio.tipo === 'recusado' ? <p className="text-sm text-destructive">{textoDaRecusa(envio.codigo)}</p> : null}
      {envio.tipo === 'criado' ? <LinkDoConvite convite={envio.convite} nome={envio.nome} /> : null}
      <div>
        <Botao type="submit" carregando={envio.tipo === 'enviando'} textoCarregando="Criando…">
          Criar convite
        </Botao>
      </div>
    </form>
  );
}

function ConvitePendente({ convite, aoRevogar }: { readonly convite: ConviteDaLista; readonly aoRevogar: () => void }) {
  const { acesso } = useCasosDeUso();
  const [revogando, setRevogando] = useState(false);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3 first:border-t-0">
      <span className="text-sm">
        <span className="font-semibold">{convite.nome}</span>
        <span className="block text-muted-foreground">
          {convite.email} · vale até {textoDaValidade(convite.expiraEm)}
        </span>
      </span>
      <Botao
        variante="secundario"
        carregando={revogando}
        textoCarregando="Cancelando…"
        onClick={() => {
          setRevogando(true);
          void acesso.convites.revogar({ id: convite.id, versao: convite.versao }).then(() => {
            setRevogando(false);
            aoRevogar();
          });
        }}
      >
        Cancelar convite
      </Botao>
    </li>
  );
}

function CartaoDosConvites({
  fazendaId,
  perfis,
  retiros,
}: {
  readonly fazendaId: string;
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
}) {
  const { acesso } = useCasosDeUso();
  const { situacao, atualizar } = useLeitura(
    useCallback(() => acesso.convites.listarDaFazenda(fazendaId), [acesso, fazendaId]),
  );
  const pendentes = situacao.tipo === 'pronta' ? situacao.valor.filter((c) => c.situacao === 'pendente') : [];
  return (
    <Cartao titulo="Convidar para a fazenda">
      <p className="text-sm text-muted-foreground">
        A Central ainda não manda e-mail nem SMS: crie o convite e envie o link pelo WhatsApp.
      </p>
      <NovoConvite fazendaId={fazendaId} perfis={perfis} retiros={retiros} aoCriar={atualizar} />
      {pendentes.length === 0 ? null : (
        <ul aria-label="Convites aguardando" className="border-t border-border">
          {pendentes.map((convite) => (
            <ConvitePendente key={convite.id} convite={convite} aoRevogar={atualizar} />
          ))}
        </ul>
      )}
    </Cartao>
  );
}

export function ConvitesDaFazenda(props: {
  readonly fazendaId: string;
  readonly papel: PapelDaPessoaNaFazenda;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
}) {
  const perfis = perfisQueOPapelConvidaNaFazenda(props.papel);
  if (perfis.length === 0) return null;
  return <CartaoDosConvites fazendaId={props.fazendaId} perfis={perfis} retiros={props.retiros} />;
}
