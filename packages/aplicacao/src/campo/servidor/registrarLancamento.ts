import {
  autorizar,
  diaNaFazenda,
  falha,
  hojeDoLancamento,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import { autorIdDoLancamento, jaGravadoNoPacote, resolverAutor, type Autor } from './autorDoLancamento.ts';
import { avaliar, emRevisao, type Avaliacao } from './avaliacaoDoLancamento.ts';
import { pacoteComGravacao } from './pacoteDoLancamento.ts';
import type {
  AutoresDoCampo,
  ErroDeRegistrarLancamento,
  GravacaoDoLancamento,
  LancamentoGravado,
  RepositorioDosLancamentos,
} from './portas.ts';
import { TENTATIVAS_DE_GRAVACAO } from './tentativas.ts';

export type { ErroDeRegistrarLancamento } from './portas.ts';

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

export type ResultadoDeUmLancamento = Resultado<LancamentoGravado, ErroDeRegistrarLancamento>;

type Tentativa = {
  readonly resultado: ResultadoDeUmLancamento;
  readonly pacote: PacoteDoCampo;
};

type ResultadoDaTentativa =
  | { readonly tipo: 'refazer' }
  | { readonly tipo: 'erro'; readonly resultado: ResultadoDeUmLancamento }
  | { readonly tipo: 'gravado'; readonly resultado: ResultadoDeUmLancamento; readonly pacote: PacoteDoCampo };

type PedidoDeGravacao = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacote: PacoteDoCampo;
  readonly autor: Resultado<Autor, ErroDeRegistrarLancamento>;
  readonly jaGravado: boolean;
};

type Pacotes = Map<string, PacoteDoCampo | null>;

type PedidoDoEvento = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly lancamento: LancamentoDoCampo;
  readonly pacotes: Pacotes;
};

function autorParaGravacao(
  comando: ComandoDeRegistrarLancamento,
  autor: Resultado<Autor, ErroDeRegistrarLancamento>,
): Autor {
  if (autor.ok) return autor.valor;
  const { usuario, lancamento } = comando;
  return { usuario, ativo: true, autorId: autorIdDoLancamento(lancamento, usuario) };
}

type PedidoDaGravacao = {
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacote: PacoteDoCampo;
  readonly avaliacao: Pick<Avaliacao, 'decisao' | 'motivoDaRevisao' | 'agregados' | 'efeitos'>;
  readonly autorId: string;
};

function comandoDaGravacao({ comando, pacote, avaliacao, autorId }: PedidoDaGravacao): GravacaoDoLancamento {
  return {
    lancamento: comando.lancamento,
    autorId,
    sessaoId: comando.usuario.id,
    aparelhoId: comando.aparelhoId,
    sequencia: pacote.sequencia,
    decisao: avaliacao.decisao,
    motivoDaRevisao: avaliacao.motivoDaRevisao,
    agregados: avaliacao.agregados,
    efeitos: avaliacao.efeitos,
  };
}

function horasDoLancamento(relogio: Relogio, fuso: string, registradoEm: string) {
  const agora = relogio.agora();
  return {
    hojeDoRegistro: hojeDoLancamento(registradoEm, agora, fuso),
    hojeNoServidor: diaNaFazenda(agora, fuso),
  };
}

type PedidoDaGravacaoAvaliada = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacote: PacoteDoCampo;
  readonly avaliacao: Avaliacao;
  readonly autorId: string;
};

async function gravarAvaliacao({
  dependencias,
  comando,
  pacote,
  avaliacao,
  autorId,
}: PedidoDaGravacaoAvaliada): Promise<ResultadoDaTentativa> {
  const gravado = await dependencias.lancamentos.gravar(comandoDaGravacao({ comando, pacote, avaliacao, autorId }));
  if (!gravado.ok) return { tipo: 'erro', resultado: gravado };
  if (gravado.valor === 'refazer') return { tipo: 'refazer' };
  const pacoteAtualizado = pacoteComGravacao({
    pacote,
    lancamento: comando.lancamento,
    avaliacao,
    autorId,
    situacao: gravado.valor.situacao,
    agregados: avaliacao.agregados,
  });
  return { tipo: 'gravado', resultado: { ok: true, valor: gravado.valor }, pacote: pacoteAtualizado };
}

async function tentarGravar({
  dependencias,
  comando,
  pacote,
  autor,
  jaGravado,
}: PedidoDeGravacao): Promise<ResultadoDaTentativa> {
  if (!autor.ok && !jaGravado) return { tipo: 'erro', resultado: autor };
  const { lancamento } = comando;
  const { hojeDoRegistro, hojeNoServidor } = horasDoLancamento(
    dependencias.relogio,
    pacote.fuso,
    lancamento.registradoEm,
  );
  const autorEfetivo = autorParaGravacao(comando, autor);
  const avaliado = avaliar({ pacote, lancamento, autor: autorEfetivo, hojeDoRegistro, hojeNoServidor });
  if (!avaliado.ok && !jaGravado) return { tipo: 'erro', resultado: avaliado };
  const avaliacao = avaliado.ok ? avaliado.valor : emRevisao(pacote, lancamento, { codigo: 'texto_obrigatorio' });
  return gravarAvaliacao({ dependencias, comando, pacote, avaliacao, autorId: autorEfetivo.autorId });
}

async function procurarAutor(
  dependencias: DependenciasDeRegistrarLancamento,
  comando: ComandoDeRegistrarLancamento,
  pacote: PacoteDoCampo,
): Promise<{ readonly autor: Resultado<Autor, ErroDeRegistrarLancamento>; readonly jaGravado: boolean }> {
  const { usuario, aparelhoId, lancamento } = comando;
  const autorId = autorIdDoLancamento(lancamento, usuario);
  const jaGravado = jaGravadoNoPacote(pacote, lancamento, autorId);
  if (jaGravado) return { autor: { ok: true, valor: { usuario, ativo: true, autorId } }, jaGravado };
  return { autor: await resolverAutor({ autores: dependencias.autores, usuario, aparelhoId, lancamento }), jaGravado };
}

type PedidoDeRecarga = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacoteInicial: PacoteDoCampo;
  readonly recarregar: () => Promise<Resultado<PacoteDoCampo | null, ErroDeRegistrarLancamento>>;
};

async function gravarComRetentativa({
  dependencias,
  comando,
  pacoteInicial,
  recarregar,
}: PedidoDeRecarga): Promise<Tentativa> {
  const { autor, jaGravado } = await procurarAutor(dependencias, comando, pacoteInicial);
  let pacote = pacoteInicial;
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_GRAVACAO; tentativa += 1) {
    const tentado = await tentarGravar({ dependencias, comando, pacote, autor, jaGravado });
    if (tentado.tipo === 'erro') return { resultado: tentado.resultado, pacote };
    if (tentado.tipo === 'gravado') return { resultado: tentado.resultado, pacote: tentado.pacote };
    const relido = await recarregar();
    if (!relido.ok) return { resultado: relido, pacote };
    if (relido.valor === null) return { resultado: falha({ codigo: 'fazenda_nao_encontrada' }), pacote };
    pacote = relido.valor;
  }
  return { resultado: falha({ codigo: 'falha_no_servidor' }), pacote };
}

type PedidoDePacote = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly pacotes: Pacotes;
  readonly fazendaId: string;
  readonly origem: 'memoria' | 'servidor';
};

async function lerPacote({
  dependencias,
  pacotes,
  fazendaId,
  origem,
}: PedidoDePacote): Promise<Resultado<PacoteDoCampo | null, ErroDeRegistrarLancamento>> {
  const guardado = origem === 'servidor' ? undefined : pacotes.get(fazendaId);
  if (guardado !== undefined) return { ok: true, valor: guardado };
  const lido = await dependencias.lancamentos.lerPacote(fazendaId);
  if (lido.ok) pacotes.set(fazendaId, lido.valor);
  return lido;
}

async function registrarUmEvento({
  dependencias,
  usuario,
  aparelhoId,
  lancamento,
  pacotes,
}: PedidoDoEvento): Promise<ResultadoDeUmLancamento> {
  const ve = autorizar(usuario, { tipo: 'ver_a_fazenda' }, { id: lancamento.fazendaId });
  if (!ve.ok) return falha(ve.erro);
  const lido = await lerPacote({ dependencias, pacotes, fazendaId: lancamento.fazendaId, origem: 'memoria' });
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'fazenda_nao_encontrada' });
  const tentado = await gravarComRetentativa({
    dependencias,
    comando: { usuario, aparelhoId, lancamento },
    pacoteInicial: lido.valor,
    recarregar: () => lerPacote({ dependencias, pacotes, fazendaId: lancamento.fazendaId, origem: 'servidor' }),
  });
  pacotes.set(lancamento.fazendaId, tentado.pacote);
  return tentado.resultado;
}

export function criarRegistrarLancamentos(dependencias: DependenciasDeRegistrarLancamento) {
  return async ({
    usuario,
    aparelhoId,
    lancamentos,
  }: ComandoDeRegistrarLancamentos): Promise<ReadonlyArray<ResultadoDeUmLancamento>> => {
    const pacotes: Pacotes = new Map();
    const resultados: ResultadoDeUmLancamento[] = [];
    for (const lancamento of lancamentos) {
      resultados.push(await registrarUmEvento({ dependencias, usuario, aparelhoId, lancamento, pacotes }));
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
