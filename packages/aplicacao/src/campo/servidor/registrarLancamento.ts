import {
  agregadosDoLancamento,
  aplicarLancamento,
  autorizar,
  autorizarLancamento,
  efeitosDoLancamento,
  falha,
  foraDaJanelaDoCampo,
  hojeDoLancamento,
  diaNaFazenda,
  anotarNoHistorico,
  type ErroDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type SituacaoDoEvento,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import type {
  AutoresDoCampo,
  DecisaoDoServidor,
  FalhaDaGravacaoDoLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  RepositorioDosLancamentos,
} from './portas.ts';
import { TENTATIVAS_DE_GRAVACAO } from './tentativas.ts';

export type DependenciasDosLancamentos = {
  readonly lancamentos: RepositorioDosLancamentos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type DependenciasDeRegistrarLancamento = DependenciasDosLancamentos & {
  readonly autores: AutoresDoCampo;
};

export type ComandoDeRegistrarLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly lancamento: LancamentoDoCampo;
};

export type ComandoDeRegistrarLancamentos = {
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly lancamentos: ReadonlyArray<LancamentoDoCampo>;
};

export type ErroDeRegistrarLancamento =
  | RecusaNaFazenda
  | FalhaDaGravacaoDoLancamento
  | { readonly codigo: 'fazenda_nao_encontrada' };

export type ResultadoDeUmLancamento = Resultado<LancamentoGravado, ErroDeRegistrarLancamento>;

type Autor = { readonly usuario: UsuarioParaAutorizar; readonly ativo: boolean; readonly autorId: string };

type Avaliacao = Pick<GravacaoDoLancamento, 'decisao' | 'motivoDaRevisao' | 'agregados' | 'efeitos'> & {
  readonly pacoteAplicado: PacoteDoCampo | null;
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

function emRevisao(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  erro: { readonly codigo: string; readonly campo?: string },
): Avaliacao {
  const motivoDaRevisao = { codigo: erro.codigo, ...(erro.campo === undefined ? {} : { campo: erro.campo }) };
  return {
    decisao: 'em_revisao',
    motivoDaRevisao,
    agregados: agregadosDoLancamento(pacote, lancamento),
    efeitos: null,
    pacoteAplicado: null,
  };
}

function avaliar(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  autor: Autor,
  hojeDoRegistro: string,
  hojeNoServidor: string,
): Resultado<Avaliacao, ErroDeRegistrarLancamento> {
  if (!autor.ativo) return { ok: true, valor: emRevisao(pacote, lancamento, { codigo: 'autor_desativado' }) };
  const autorizado = autorizarLancamento(pacote, lancamento, autor.usuario);
  if (!autorizado.ok) {
    return ehRecusa(autorizado.erro)
      ? falha(autorizado.erro)
      : { ok: true, valor: emRevisao(pacote, lancamento, autorizado.erro) };
  }
  const fora = foraDaJanelaDoCampo(lancamento.diaFato, hojeNoServidor);
  if (fora !== null) return falha(fora);
  const aplicado = aplicarLancamento(pacote, lancamento, hojeDoRegistro);
  if (!aplicado.ok) return { ok: true, valor: emRevisao(pacote, lancamento, aplicado.erro) };
  const decisao: DecisaoDoServidor = autorizado.valor === 'pode' ? 'aceito' : 'aguardando_aprovacao';
  return {
    ok: true,
    valor: {
      decisao,
      motivoDaRevisao: null,
      agregados: agregadosDoLancamento(pacote, lancamento),
      efeitos: decisao === 'aceito' ? efeitosDoLancamento(pacote, aplicado.valor, lancamento) : null,
      pacoteAplicado: decisao === 'aceito' ? aplicado.valor : null,
    },
  };
}

function autorIdDoLancamento(
  lancamento: LancamentoDoCampo,
  usuario: UsuarioParaAutorizar,
): string {
  return lancamento.autorId ?? usuario.id;
}

async function resolverAutor(
  { autores }: DependenciasDeRegistrarLancamento,
  usuario: UsuarioParaAutorizar,
  aparelhoId: string,
  lancamento: LancamentoDoCampo,
): Promise<Resultado<Autor, ErroDeRegistrarLancamento>> {
  const autorId = autorIdDoLancamento(lancamento, usuario);
  if (autorId === usuario.id) return { ok: true, valor: { usuario, ativo: true, autorId } };
  const par = await autores.lerParDoAparelho({ aparelhoId, usuarioId: autorId, fazendaId: lancamento.fazendaId });
  if (!par.ok) return par;
  if (par.valor === null || Date.parse(par.valor.registradoEm) >= Date.parse(lancamento.registradoEm)) {
    return falha({ codigo: 'autor_fora_do_aparelho' });
  }
  const lido = await autores.lerAutor(autorId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'autor_de_outra_fazenda' });
  return { ok: true, valor: { usuario: lido.valor.usuario, ativo: lido.valor.ativo, autorId } };
}

function jaGravadoNoPacote(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo, autorId: string): boolean {
  return pacote.eventos.some(({ id, autorId: gravado }) => id === lancamento.id && gravado === autorId);
}

function pacoteComHistorico(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  avaliacao: Avaliacao,
  autorId: string,
  situacao: SituacaoDoEvento,
): PacoteDoCampo {
  const base = situacao === 'aceito' && avaliacao.pacoteAplicado !== null ? avaliacao.pacoteAplicado : pacote;
  return anotarNoHistorico(base, lancamento, { autorId, situacao });
}

function comSequencia(pacote: PacoteDoCampo, agregados: ReadonlyArray<string>): PacoteDoCampo {
  return { ...pacote, sequencia: pacote.sequencia + Math.max(agregados.length, 1) };
}

type Tentativa = {
  readonly resultado: ResultadoDeUmLancamento;
  readonly pacote: PacoteDoCampo;
};

async function gravarComRetentativa(
  dependencias: DependenciasDeRegistrarLancamento,
  comando: ComandoDeRegistrarLancamento,
  pacoteInicial: PacoteDoCampo,
  recarregar: () => Promise<Resultado<PacoteDoCampo | null, ErroDeRegistrarLancamento>>,
): Promise<Tentativa> {
  const { usuario, aparelhoId, lancamento } = comando;
  const autorId = autorIdDoLancamento(lancamento, usuario);
  const jaGravado = jaGravadoNoPacote(pacoteInicial, lancamento, autorId);
  const autor =
    jaGravado
      ? { ok: true as const, valor: { usuario, ativo: true, autorId } }
      : await resolverAutor(dependencias, usuario, aparelhoId, lancamento);
  let pacote = pacoteInicial;
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_GRAVACAO; tentativa += 1) {
    const hojeDoRegistro = hojeDoLancamento(lancamento.registradoEm, dependencias.relogio.agora(), pacote.fuso);
    const hojeNoServidor = diaNaFazenda(dependencias.relogio.agora(), pacote.fuso);
    const avaliado = autor.ok
      ? avaliar(pacote, lancamento, autor.valor, hojeDoRegistro, hojeNoServidor)
      : autor;
    if (!avaliado.ok && !jaGravado) return { resultado: avaliado, pacote };
    const avaliacao = avaliado.ok
      ? avaliado.valor
      : emRevisao(pacote, lancamento, { codigo: 'texto_obrigatorio' });
    const gravado = await dependencias.lancamentos.gravar({
      lancamento,
      autorId,
      sessaoId: usuario.id,
      aparelhoId,
      sequencia: pacote.sequencia,
      decisao: avaliacao.decisao,
      motivoDaRevisao: avaliacao.motivoDaRevisao,
      agregados: avaliacao.agregados,
      efeitos: avaliacao.efeitos,
    });
    if (!gravado.ok) return { resultado: gravado, pacote };
    if (gravado.valor === 'refazer') {
      const relido = await recarregar();
      if (!relido.ok) return { resultado: relido, pacote };
      if (relido.valor === null) return { resultado: falha({ codigo: 'fazenda_nao_encontrada' }), pacote };
      pacote = relido.valor;
      continue;
    }
    const anotado = pacoteComHistorico(pacote, lancamento, avaliacao, autorId, gravado.valor.situacao);
    const atualizado = gravado.valor.situacao === 'aceito' ? comSequencia(anotado, avaliacao.agregados) : anotado;
    return { resultado: { ok: true, valor: gravado.valor }, pacote: atualizado };
  }
  return { resultado: falha({ codigo: 'falha_no_servidor' }), pacote };
}

export function criarRegistrarLancamentos(dependencias: DependenciasDeRegistrarLancamento) {
  return async ({
    usuario,
    aparelhoId,
    lancamentos,
  }: ComandoDeRegistrarLancamentos): Promise<ReadonlyArray<ResultadoDeUmLancamento>> => {
    const pacotes = new Map<string, PacoteDoCampo | null>();
    const lerPacote = async (fazendaId: string, recarregar: boolean) => {
      const guardado = recarregar ? undefined : pacotes.get(fazendaId);
      if (guardado !== undefined) return { ok: true as const, valor: guardado };
      const lido = await dependencias.lancamentos.lerPacote(fazendaId);
      if (!lido.ok) return lido;
      pacotes.set(fazendaId, lido.valor);
      return lido;
    };
    const resultados: ResultadoDeUmLancamento[] = [];
    for (const lancamento of lancamentos) {
      const ve = autorizar(usuario, { tipo: 'ver_a_fazenda' }, { id: lancamento.fazendaId });
      if (!ve.ok) {
        resultados.push(falha(ve.erro));
        continue;
      }
      const lido = await lerPacote(lancamento.fazendaId, false);
      if (!lido.ok) {
        resultados.push(lido);
        continue;
      }
      if (lido.valor === null) {
        resultados.push(falha({ codigo: 'fazenda_nao_encontrada' }));
        continue;
      }
      const tentado = await gravarComRetentativa(
        dependencias,
        { usuario, aparelhoId, lancamento },
        lido.valor,
        () => lerPacote(lancamento.fazendaId, true),
      );
      pacotes.set(lancamento.fazendaId, tentado.pacote);
      resultados.push(tentado.resultado);
    }
    return resultados;
  };
}

export function criarRegistrarLancamento(dependencias: DependenciasDeRegistrarLancamento) {
  const registrarVarios = criarRegistrarLancamentos(dependencias);
  return async (comando: ComandoDeRegistrarLancamento): Promise<ResultadoDeUmLancamento> => {
    const [resultado] = await registrarVarios({
      usuario: comando.usuario,
      aparelhoId: comando.aparelhoId,
      lancamentos: [comando.lancamento],
    });
    return resultado ?? falha({ codigo: 'fazenda_nao_encontrada' });
  };
}
