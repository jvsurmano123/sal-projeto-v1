import type { PessoaSemEmailComCodigo } from '@central/aplicacao';
import {
  perfisQueOPapelConvidaNaFazenda,
  type PapelDaPessoaNaFazenda,
  type PerfilDoConviteDaFazenda,
} from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type SyntheticEvent } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada } from '../../comum';
import {
  EscolhaDoPapelNaFazenda,
  perfilInicialDaLista,
  RetirosDaPessoa,
  type RetiroDaFazenda,
} from './PapelNaFazenda.tsx';

type PedidoSemEmail = {
  readonly nome: string;
  readonly nomeDeUsuario: string;
  readonly perfil: PerfilDoConviteDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

type EnvioSemEmail =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'enviando' }
  | { readonly tipo: 'criada'; readonly pessoa: PessoaSemEmailComCodigo }
  | { readonly tipo: 'recusado'; readonly codigo: string };

const TEXTO_DA_RECUSA_SEM_EMAIL: Readonly<Record<string, string>> = {
  sem_conexao: 'Sem sinal: criar a pessoa precisa de internet.',
  acao_fora_do_perfil: 'Só o dono da fazenda cria pessoas na equipe.',
  acao_fora_do_papel_na_equipe: 'Só o dono da fazenda cria pessoas na equipe.',
  usuario_em_uso: 'Esse nome de usuário já existe. Escolha outro.',
  nome_de_usuario_invalido: 'O nome de usuário usa só letras sem acento, números, ponto ou traço (3 a 32).',
  capataz_sem_retiro: 'O capataz precisa de pelo menos um retiro.',
  retiro_obrigatorio: 'O capataz precisa de pelo menos um retiro.',
  retiros_nao_permitidos: 'Só o capataz fica preso a retiros: desmarque os retiros.',
  admin_sem_retiro: 'O admin da fazenda vê todos os retiros: desmarque os retiros.',
};

export function textoDaRecusaDaPessoaSemEmail(codigo: string): string {
  return TEXTO_DA_RECUSA_SEM_EMAIL[codigo] ?? 'Não foi possível criar a pessoa. Confira os dados e tente de novo.';
}

function pedidoSemEmailVazio(perfil: PerfilDoConviteDaFazenda): PedidoSemEmail {
  return { nome: '', nomeDeUsuario: '', perfil, retiros: [] };
}

function erroDoPedidoSemEmail(pedido: PedidoSemEmail): string | undefined {
  if (pedido.nome.trim() === '') return 'Escreva o nome da pessoa.';
  if (pedido.perfil === 'capataz' && pedido.retiros.length === 0) return 'Marque o retiro do capataz.';
  return undefined;
}

function useNovaPessoaSemEmail(fazendaId: string, aoCriar: () => void, aoEntregar: () => void) {
  const { acesso } = useCasosDeUso();
  const [envio, setEnvio] = useState<EnvioSemEmail>({ tipo: 'parado' });
  const criar = async (pedido: PedidoSemEmail) => {
    setEnvio({ tipo: 'enviando' });
    const nomeDeUsuario = pedido.nomeDeUsuario.trim();
    const criada = await acesso.pessoasSemEmail.criar({
      fazendaId,
      nome: pedido.nome.trim(),
      perfil: pedido.perfil,
      retiros: pedido.perfil === 'capataz' ? pedido.retiros : [],
      ...(nomeDeUsuario === '' ? {} : { nomeDeUsuario }),
    });
    if (!criada.ok) {
      setEnvio({ tipo: 'recusado', codigo: criada.erro.codigo });
      return;
    }
    setEnvio({ tipo: 'criada', pessoa: criada.valor });
    aoCriar();
  };
  return {
    envio,
    criar: (pedido: PedidoSemEmail) => void criar(pedido),
    esquecer: () => {
      setEnvio({ tipo: 'parado' });
      aoEntregar();
    },
  };
}

function CodigoDaPessoaSemEmail(props: { readonly pessoa: PessoaSemEmailComCodigo; readonly aoEntregar: () => void }) {
  return (
    <div role="status" className="flex flex-col gap-2 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
      <p className="font-semibold">
        Usuário {props.pessoa.nomeDeUsuario} · código provisório{' '}
        <span className="tabular-nums">{props.pessoa.codigo}</span>
      </p>
      <p>Entregue o código agora: ele aparece só esta vez.</p>
      <div>
        <Botao variante="secundario" onClick={props.aoEntregar}>
          Já entreguei o código
        </Botao>
      </div>
    </div>
  );
}

function CamposDaPessoaSemEmail(props: {
  readonly pedido: PedidoSemEmail;
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly aoMudar: (mudanca: Partial<PedidoSemEmail>) => void;
}) {
  const { pedido, aoMudar } = props;
  return (
    <>
      <Entrada
        rotulo="Nome da pessoa sem e-mail"
        valor={pedido.nome}
        aoMudar={(nome) => {
          aoMudar({ nome });
        }}
      />
      <Entrada
        rotulo="Nome de usuário (opcional)"
        valor={pedido.nomeDeUsuario}
        aoMudar={(nomeDeUsuario) => {
          aoMudar({ nomeDeUsuario });
        }}
      />
      <EscolhaDoPapelNaFazenda
        perfis={props.perfis}
        valor={pedido.perfil}
        aoMudar={(perfil) => {
          aoMudar(perfil === 'capataz' ? { perfil } : { perfil, retiros: [] });
        }}
      />
      {pedido.perfil === 'capataz' ? (
        <RetirosDaPessoa
          legenda="Retiros do capataz"
          retiros={props.retiros}
          marcados={pedido.retiros}
          aoMudar={(retiros) => {
            aoMudar({ retiros });
          }}
        />
      ) : null}
    </>
  );
}

function NovaPessoaSemEmail(props: {
  readonly fazendaId: string;
  readonly perfis: ReadonlyArray<PerfilDoConviteDaFazenda>;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly aoCriar: () => void;
}) {
  const vazio = pedidoSemEmailVazio(perfilInicialDaLista(props.perfis));
  const [pedido, setPedido] = useState<PedidoSemEmail>(vazio);
  const [erro, setErro] = useState<string | undefined>(undefined);
  const { envio, criar, esquecer } = useNovaPessoaSemEmail(
    props.fazendaId,
    () => {
      setPedido(vazio);
    },
    props.aoCriar,
  );
  const enviar = (evento: SyntheticEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const encontrado = erroDoPedidoSemEmail(pedido);
    setErro(encontrado);
    if (encontrado === undefined) criar(pedido);
  };
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      <CamposDaPessoaSemEmail
        pedido={pedido}
        perfis={props.perfis}
        retiros={props.retiros}
        aoMudar={(mudanca) => {
          setPedido((atual) => ({ ...atual, ...mudanca }));
        }}
      />
      {erro === undefined ? null : <p className="text-sm text-destructive">{erro}</p>}
      {envio.tipo === 'recusado' ? (
        <p className="text-sm text-destructive">{textoDaRecusaDaPessoaSemEmail(envio.codigo)}</p>
      ) : null}
      {envio.tipo === 'criada' ? <CodigoDaPessoaSemEmail pessoa={envio.pessoa} aoEntregar={esquecer} /> : null}
      <div>
        <Botao
          type="submit"
          variante="secundario"
          disabled={envio.tipo === 'criada'}
          carregando={envio.tipo === 'enviando'}
          textoCarregando="Criando…"
        >
          Criar pessoa sem e-mail
        </Botao>
      </div>
    </form>
  );
}

export function PessoaSemEmailDaFazenda(props: {
  readonly fazendaId: string;
  readonly papel: PapelDaPessoaNaFazenda;
  readonly retiros: ReadonlyArray<RetiroDaFazenda>;
  readonly aoCriar: () => void;
}) {
  const perfis = perfisQueOPapelConvidaNaFazenda(props.papel);
  if (perfis.length === 0) return null;
  return (
    <Cartao titulo="Pessoa sem e-mail">
      <p className="text-sm text-muted-foreground">
        Para quem não tem e-mail, como o vaqueiro ou o dono que não usa e-mail: a pessoa entra com o nome de usuário e
        um código provisório.
      </p>
      <NovaPessoaSemEmail fazendaId={props.fazendaId} perfis={perfis} retiros={props.retiros} aoCriar={props.aoCriar} />
    </Cartao>
  );
}
