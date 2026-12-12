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

type Contagem = { enviados: number; expirados: number; falhas: number; recusa: ErroDeEnviarPush | null };

const QUANTIDADE_DO_ENVIO = 1;

async function enviarParaUma(
  dependencias: DependenciasDoPush,
  inscricao: InscricaoDePush,
  mensagem: MensagemDePush,
  contagem: Contagem,
): Promise<'segue' | 'para'> {
  const reserva = await dependencias.medidor.reservar({ servico: 'push', quantidadeOuCusto: QUANTIDADE_DO_ENVIO });
  if (!reserva.ok) {
    contagem.recusa = reserva.erro;
    return 'para';
  }
  if (!reserva.valor.liberado) {
    contagem.recusa =
      reserva.valor.motivo === 'servico_desligado' ? { codigo: 'servico_desligado' } : { codigo: 'sem_cota' };
    return 'para';
  }
  const reservaId = reserva.valor.reservaId;
  if (reservaId === undefined) throw new ErroInterno('o push não abriu reserva no medidor');
  const envio = await dependencias.enviador.enviar(inscricao, mensagem);
  await dependencias.medidor.confirmar({ reservaId, quantidadeOuCusto: envio.ok ? QUANTIDADE_DO_ENVIO : 0 });
  if (envio.ok) {
    contagem.enviados += 1;
    return 'segue';
  }
  if (envio.erro.codigo === 'inscricao_expirada') {
    contagem.expirados += 1;
    await dependencias.inscricoes.apagar(inscricao.id);
    return 'segue';
  }
  if (envio.erro.codigo === 'push_nao_configurado') {
    contagem.recusa = { codigo: 'servico_desligado' };
    return 'para';
  }
  contagem.falhas += 1;
  return 'segue';
}

function resultadoDa(contagem: Contagem, total: number): Resultado<EnvioDePush, ErroDeEnviarPush> {
  if (contagem.enviados > 0) return sucesso({ situacao: 'enviado', aparelhos: contagem.enviados });
  if (contagem.recusa !== null) return falha(contagem.recusa);
  if (contagem.expirados === total) return sucesso({ situacao: 'sem_inscricao' });
  return falha({ codigo: 'falha_no_envio' });
}

export function criarEnviarPush(dependencias: DependenciasDoPush) {
  return async (pedido: PedidoDePush): Promise<Resultado<EnvioDePush, ErroDeEnviarPush>> => {
    const inscricoes = await dependencias.inscricoes.lerDaPessoa(pedido.usuarioId);
    if (!inscricoes.ok) return inscricoes;
    if (inscricoes.valor.length === 0) return sucesso({ situacao: 'sem_inscricao' });
    const mensagem = montarMensagemDePush(pedido.mensagem);
    const contagem: Contagem = { enviados: 0, expirados: 0, falhas: 0, recusa: null };
    for (const inscricao of inscricoes.valor) {
      if ((await enviarParaUma(dependencias, inscricao, mensagem, contagem)) === 'para') break;
    }
    return resultadoDa(contagem, inscricoes.valor.length);
  };
}
