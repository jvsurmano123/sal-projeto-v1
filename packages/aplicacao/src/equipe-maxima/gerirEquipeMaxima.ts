import {
  decidirGestaoDaEquipeMaxima,
  falha,
  sucesso,
  type ComandoDaEquipeMaxima,
  type RecusaDaEquipeMaxima,
  type Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  CarteiraLiberada,
  FalhaDaGravacaoDaEquipeMaxima,
  RepositorioDaEquipeMaxima,
  SessoesDoAuth,
} from './portas.ts';

export type DependenciasDaEquipeMaxima = {
  readonly equipe: RepositorioDaEquipeMaxima;
  readonly sessoes: SessoesDoAuth;
};

export type PedidoDaGestaoDaEquipeMaxima = {
  readonly chave: string;
  readonly usuarioId: string;
  readonly comando: ComandoDaEquipeMaxima;
};

export type ErroDaGestaoDaEquipeMaxima = RecusaDaEquipeMaxima | FalhaDaGravacaoDaEquipeMaxima | FalhaDeConexao;

const NADA_LIBERADO: CarteiraLiberada = { clientes: 0, paraGestor: 0, paraDiretoria: 0 };

type EfeitoNasSessoes = { readonly cortaOAcesso: boolean; readonly devolveOAcesso: boolean };

async function prepararAsSessoes(
  sessoes: SessoesDoAuth,
  efeito: EfeitoNasSessoes,
  usuarioId: string,
): Promise<Resultado<null, FalhaDeConexao>> {
  if (efeito.cortaOAcesso) return sessoes.cortar(usuarioId);
  if (efeito.devolveOAcesso) return sessoes.devolver(usuarioId);
  return sucesso(null);
}

async function desfazerAsSessoes(sessoes: SessoesDoAuth, efeito: EfeitoNasSessoes, usuarioId: string) {
  if (efeito.cortaOAcesso) await sessoes.devolver(usuarioId);
  if (efeito.devolveOAcesso) await sessoes.cortar(usuarioId);
}

async function lerContexto(equipe: RepositorioDaEquipeMaxima, autorId: string, usuarioId: string) {
  const [autor, alvo, diretorias] = await Promise.all([
    equipe.lerMembro(autorId),
    equipe.lerMembro(usuarioId),
    equipe.contarDiretoriasAtivas(),
  ]);
  if (!autor.ok) return autor;
  if (!alvo.ok) return alvo;
  if (!diretorias.ok) return diretorias;
  if (autor.valor === null) return falha<ErroDaGestaoDaEquipeMaxima>({ codigo: 'fora_do_alcance_na_equipe_maxima' });
  return sucesso({ autor: autor.valor, alvo: alvo.valor, diretoriasAtivas: diretorias.valor });
}

export function criarGerirEquipeMaxima(dependencias: DependenciasDaEquipeMaxima) {
  return async (
    autorId: string,
    pedido: PedidoDaGestaoDaEquipeMaxima,
  ): Promise<Resultado<CarteiraLiberada, ErroDaGestaoDaEquipeMaxima>> => {
    const lido = await lerContexto(dependencias.equipe, autorId, pedido.usuarioId);
    if (!lido.ok) return lido;
    const { autor, alvo, diretoriasAtivas } = lido.valor;
    const decidido = decidirGestaoDaEquipeMaxima(alvo, pedido.comando, { autor, diretoriasAtivas });
    if (!decidido.ok) return decidido;
    const antes = await prepararAsSessoes(dependencias.sessoes, decidido.valor, pedido.usuarioId);
    if (!antes.ok) return antes;
    const gravado = await dependencias.equipe.gravar({ ...pedido, autorId });
    if (!gravado.ok) {
      await desfazerAsSessoes(dependencias.sessoes, decidido.valor, pedido.usuarioId);
      return gravado;
    }
    return sucesso(decidido.valor.liberaACarteira ? gravado.valor : NADA_LIBERADO);
  };
}
