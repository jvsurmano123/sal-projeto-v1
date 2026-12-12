import {
  ErroInterno,
  falha,
  montarMensagemDePush,
  sucesso,
  type MensagemDePush,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { MedidorDeUso } from '../servicos-externos/portas.ts';
import type { EnviadorDePush, InscricaoDePush, RepositorioDasInscricoesDePush } from './portas.ts';

export type PedidoDePush = {
  readonly usuarioId: string;
  readonly mensagem: MensagemDePush;
};

export type EnvioDePush =
  { readonly situacao: 'enviado'; readonly aparelhos: number } | { readonly situacao: 'sem_inscricao' };

export type ErroDeEnviarPush =
  | FalhaDeConexao
  | { readonly codigo: 'sem_cota' }
  | { readonly codigo: 'servico_desligado' }
  | { readonly codigo: 'falha_no_envio' };

export type DependenciasDoPush = {
  readonly medidor: MedidorDeUso;
  readonly enviador: EnviadorDePush;
  readonly inscricoes: RepositorioDasInscricoesDePush;
};

type Desfecho =
  | { readonly tipo: 'enviado' }
  | { readonly tipo: 'expirado' }
  | { readonly tipo: 'falhou' }
  | { readonly tipo: 'recusado'; readonly erro: ErroDeEnviarPush };

type EnvioParaUma = {
  readonly dependencias: DependenciasDoPush;
  readonly inscricao: InscricaoDePush;
  readonly mensagem: MensagemDePush;
};

const QUANTIDADE_DO_ENVIO = 1;

async function reservar(medidor: MedidorDeUso): Promise<string | Desfecho> {
  const reserva = await medidor.reservar({ servico: 'push', quantidadeOuCusto: QUANTIDADE_DO_ENVIO });
  if (!reserva.ok) return { tipo: 'recusado', erro: reserva.erro };
  if (!reserva.valor.liberado) {
    const codigo = reserva.valor.motivo === 'servico_desligado' ? 'servico_desligado' : 'sem_cota';
    return { tipo: 'recusado', erro: { codigo } };
  }
  const reservaId = reserva.valor.reservaId;
  if (reservaId === undefined) throw new ErroInterno('o push não abriu reserva no medidor');
  return reservaId;
}

async function enviarParaUma({ dependencias, inscricao, mensagem }: EnvioParaUma): Promise<Desfecho> {
  const reservaId = await reservar(dependencias.medidor);
  if (typeof reservaId !== 'string') return reservaId;
  const envio = await dependencias.enviador.enviar(inscricao, mensagem);
  await dependencias.medidor.confirmar({ reservaId, quantidadeOuCusto: envio.ok ? QUANTIDADE_DO_ENVIO : 0 });
  if (envio.ok) return { tipo: 'enviado' };
  if (envio.erro.codigo === 'inscricao_expirada') {
    await dependencias.inscricoes.apagar(inscricao.id);
    return { tipo: 'expirado' };
  }
  if (envio.erro.codigo === 'push_nao_configurado') return { tipo: 'recusado', erro: { codigo: 'servico_desligado' } };
  return { tipo: 'falhou' };
}

function resultadoDos(desfechos: ReadonlyArray<Desfecho>): Resultado<EnvioDePush, ErroDeEnviarPush> {
  const enviados = desfechos.filter((desfecho) => desfecho.tipo === 'enviado').length;
  if (enviados > 0) return sucesso({ situacao: 'enviado', aparelhos: enviados });
  const recusa = desfechos.find((desfecho) => desfecho.tipo === 'recusado');
  if (recusa !== undefined) return falha(recusa.erro);
  if (desfechos.every((desfecho) => desfecho.tipo === 'expirado')) return sucesso({ situacao: 'sem_inscricao' });
  return falha({ codigo: 'falha_no_envio' });
}

export function criarEnviarPush(dependencias: DependenciasDoPush) {
  return async (pedido: PedidoDePush): Promise<Resultado<EnvioDePush, ErroDeEnviarPush>> => {
    const inscricoes = await dependencias.inscricoes.lerDaPessoa(pedido.usuarioId);
    if (!inscricoes.ok) return inscricoes;
    if (inscricoes.valor.length === 0) return sucesso({ situacao: 'sem_inscricao' });
    const mensagem = montarMensagemDePush(pedido.mensagem);
    const desfechos = await Promise.all(
      inscricoes.valor.map((inscricao) => enviarParaUma({ dependencias, inscricao, mensagem })),
    );
    return resultadoDos(desfechos);
  };
}
