import {
  agregadosDoLancamento,
  aplicarLancamento,
  autorizarLancamento,
  efeitosDoLancamento,
  falha,
  foraDaJanelaDoCampo,
  type ErroDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
} from '@central/dominio';
import type { Autor } from './autorDoLancamento.ts';
import type { DecisaoDoServidor, ErroDeRegistrarLancamento, GravacaoDoLancamento, MotivoDaRevisao } from './portas.ts';

export type Avaliacao = Pick<GravacaoDoLancamento, 'decisao' | 'motivoDaRevisao' | 'agregados' | 'efeitos'> & {
  readonly pacoteAplicado: PacoteDoCampo | null;
};

type PedidoDeAvaliacao = {
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly autor: Autor;
  readonly hojeDoRegistro: string;
};

const ERROS_DE_PERMISSAO: ReadonlyArray<RecusaNaFazenda['codigo']> = [
  'sem_vinculo_com_a_fazenda',
  'acao_fora_do_perfil',
  'retiro_fora_do_escopo',
  'ajuste_local_sem_justificativa',
  'evento_de_outra_pessoa',
  'mes_fechado',
  'acao_desligada_para_o_usuario',
  'nao_e_o_responsavel',
];

function ehRecusa(erro: ErroDoCampo | RecusaNaFazenda): erro is RecusaNaFazenda {
  return ERROS_DE_PERMISSAO.some((codigo) => codigo === erro.codigo);
}

export function emRevisao(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  erro: { readonly codigo: string; readonly campo?: string; readonly autorDeclarado?: string },
): Avaliacao {
  const motivoDaRevisao: MotivoDaRevisao = {
    codigo: erro.codigo,
    ...(erro.campo === undefined ? {} : { campo: erro.campo }),
    ...(erro.autorDeclarado === undefined ? {} : { motivo: 'autor_desativado', autor_declarado: erro.autorDeclarado }),
  };
  return {
    decisao: 'em_revisao',
    motivoDaRevisao,
    agregados: agregadosDoLancamento(pacote, lancamento),
    efeitos: null,
    pacoteAplicado: null,
  };
}

function avaliacaoAceita({
  pacote,
  lancamento,
  aplicado,
  decisao,
}: {
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly aplicado: PacoteDoCampo;
  readonly decisao: DecisaoDoServidor;
}): Avaliacao {
  return {
    decisao,
    motivoDaRevisao: null,
    agregados: agregadosDoLancamento(pacote, lancamento),
    efeitos: decisao === 'aceito' ? efeitosDoLancamento(pacote, aplicado, lancamento) : null,
    pacoteAplicado: decisao === 'aceito' ? aplicado : null,
  };
}

function motivoDoAutorDesativado(autor: Autor): {
  readonly codigo: string;
  readonly autorDeclarado?: string;
} {
  return {
    codigo: 'autor_desativado',
    ...(autor.autorDeclarado === undefined ? {} : { autorDeclarado: autor.autorDeclarado }),
  };
}

export function avaliar({
  pacote,
  lancamento,
  autor,
  hojeDoRegistro,
}: PedidoDeAvaliacao): Resultado<Avaliacao, ErroDeRegistrarLancamento> {
  if (!autor.ativo) return { ok: true, valor: emRevisao(pacote, lancamento, motivoDoAutorDesativado(autor)) };
  const autorizado = autorizarLancamento(pacote, lancamento, autor.usuario);
  if (!autorizado.ok && ehRecusa(autorizado.erro)) return falha(autorizado.erro);
  if (!autorizado.ok) return { ok: true, valor: emRevisao(pacote, lancamento, autorizado.erro) };
  const fora = foraDaJanelaDoCampo(lancamento.diaFato, hojeDoRegistro);
  if (fora !== null) return falha(fora);
  const aplicado = aplicarLancamento(pacote, lancamento, hojeDoRegistro);
  if (!aplicado.ok) return { ok: true, valor: emRevisao(pacote, lancamento, aplicado.erro) };
  const decisao: DecisaoDoServidor = autorizado.valor === 'pode' ? 'aceito' : 'aguardando_aprovacao';
  return { ok: true, valor: avaliacaoAceita({ pacote, lancamento, aplicado: aplicado.valor, decisao }) };
}
