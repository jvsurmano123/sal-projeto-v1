import {
  autorizar,
  falha,
  hojeDoLancamento,
  motivoParaEsperar,
  semParados,
  type LancamentoDoCampo,
  type MotivoDaParada,
  type PacoteDoCampo,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { GeradorDeId, Relogio } from '../../compartilhado/portas.ts';
import {
  autorIdDoLancamento,
  autorParaGravacao,
  jaGravadoNoPacote,
  jaRegistradoPeloAutor,
  resolverAutor,
  type Autor,
} from './autorDoLancamento.ts';
import { avaliar, comACausaDaRevisao, emRevisao, type Avaliacao } from './avaliacaoDoLancamento.ts';
import { comandoDaGravacao, type ResultadoDaTentativa, type Tentativa } from './comandoDaGravacao.ts';
import { pacoteComGravacao } from './pacoteDoLancamento.ts';
import { lerPacote, type Pacotes } from './lerPacoteDaFazenda.ts';
import type {
  AutoresDoCampo,
  ComandoDeRegistrarLancamento,
  ComandoDeRegistrarLancamentos,
  ErroDeRegistrarLancamento,
  RepositorioDosLancamentos,
  ResultadoDeUmLancamento,
} from './portas.ts';
import { TENTATIVAS_DE_GRAVACAO } from './tentativas.ts';
import { marcarSeSuspeito } from './suspeitasDoLancamento.ts';
import type { MarcadorDeSuspeitas } from '../../sugestoes/portas.ts';

export type {
  ComandoDeRegistrarLancamento,
  ComandoDeRegistrarLancamentos,
  ErroDeRegistrarLancamento,
  ResultadoDeUmLancamento,
} from './portas.ts';

export type DependenciasDosLancamentos = {
  readonly lancamentos: RepositorioDosLancamentos;
  readonly relogio: Relogio;
  readonly ids: GeradorDeId;
};

export type DependenciasDeRegistrarLancamento = DependenciasDosLancamentos & {
  readonly autores: AutoresDoCampo;
  readonly suspeitas?: MarcadorDeSuspeitas | undefined;
};

type PedidoDeGravacao = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacote: PacoteDoCampo;
  readonly autor: Resultado<Autor, ErroDeRegistrarLancamento>;
  readonly jaGravado: boolean;
};

type PedidoDoEvento = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly segredoHash?: string | undefined;
  readonly lancamento: LancamentoDoCampo;
  readonly pacotes: Pacotes;
};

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
  if (gravado.valor.repeticao === 'ja_gravado') {
    return { tipo: 'gravado', resultado: { ok: true, valor: gravado.valor }, pacote };
  }
  const pacoteAtualizado = pacoteComGravacao({
    pacote,
    lancamento: comando.lancamento,
    avaliacao,
    autorId,
    situacao: gravado.valor.situacao,
    agregados: avaliacao.agregados,
  });
  const valor = comACausaDaRevisao(gravado.valor, avaliacao);
  return { tipo: 'gravado', resultado: { ok: true, valor }, pacote: pacoteAtualizado };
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
  const hojeDoRegistro = hojeDoLancamento(lancamento.registradoEm, dependencias.relogio.agora(), pacote.fuso);
  const autorEfetivo = autorParaGravacao(comando, autor);
  const avaliado = avaliar({ pacote, lancamento, autor: autorEfetivo, hojeDoRegistro });
  if (!avaliado.ok && !jaGravado) return { tipo: 'erro', resultado: avaliado };
  const avaliacao = avaliado.ok ? avaliado.valor : emRevisao(pacote, lancamento, { codigo: 'texto_obrigatorio' });
  return gravarAvaliacao({ dependencias, comando, pacote, avaliacao, autorId: autorEfetivo.autorId });
}

async function procurarAutor(
  dependencias: DependenciasDeRegistrarLancamento,
  comando: ComandoDeRegistrarLancamento,
  pacote: PacoteDoCampo,
): Promise<{ readonly autor: Resultado<Autor, ErroDeRegistrarLancamento>; readonly jaGravado: boolean }> {
  const { usuario, aparelhoId, segredoHash, lancamento } = comando;
  const autorId = autorIdDoLancamento(lancamento, usuario);
  const jaGravado = jaGravadoNoPacote(pacote, lancamento);
  if (jaGravado)
    return { autor: { ok: true, valor: { usuario, ativo: true, vinculoInativo: false, autorId } }, jaGravado };
  return {
    autor: await resolverAutor({
      autores: dependencias.autores,
      usuario,
      aparelhoId,
      segredoHash: segredoHash ?? null,
      lancamento,
    }),
    jaGravado,
  };
}

type PedidoDeRecarga = {
  readonly dependencias: DependenciasDeRegistrarLancamento;
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacoteInicial: PacoteDoCampo;
  readonly recarregar: () => Promise<Resultado<PacoteDoCampo | null, ErroDeRegistrarLancamento>>;
};

async function tentarGravarUmaVez(pedido: PedidoDeGravacao): Promise<ResultadoDaTentativa> {
  const tentado = await tentarGravar(pedido);
  if (tentado.tipo !== 'erro' || pedido.jaGravado) return tentado;
  const jaRegistrado = await jaRegistradoPeloAutor(pedido.dependencias.lancamentos, pedido.comando);
  if (!jaRegistrado.ok) return { tipo: 'erro', resultado: jaRegistrado };
  return jaRegistrado.valor ? tentarGravar({ ...pedido, jaGravado: true }) : tentado;
}

async function gravarComRetentativa({
  dependencias,
  comando,
  pacoteInicial,
  recarregar,
}: PedidoDeRecarga): Promise<Tentativa> {
  const { autor, jaGravado } = await procurarAutor(dependencias, comando, pacoteInicial);
  let pacote = pacoteInicial;
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_GRAVACAO; tentativa += 1) {
    const tentado = await tentarGravarUmaVez({ dependencias, comando, pacote, autor, jaGravado });
    if (tentado.tipo === 'erro') return { resultado: tentado.resultado, pacote };
    if (tentado.tipo === 'gravado') return { resultado: tentado.resultado, pacote: tentado.pacote };
    const relido = await recarregar();
    if (!relido.ok) return { resultado: relido, pacote };
    if (relido.valor === null) return { resultado: falha({ codigo: 'fazenda_nao_encontrada' }), pacote };
    pacote = relido.valor;
  }
  return { resultado: falha({ codigo: 'falha_no_servidor' }), pacote };
}

async function registrarUmEvento({
  dependencias,
  usuario,
  aparelhoId,
  segredoHash,
  lancamento,
  pacotes,
}: PedidoDoEvento): Promise<ResultadoDeUmLancamento> {
  const ve = autorizar(usuario, { tipo: 'ver_a_fazenda' }, { id: lancamento.fazendaId });
  const autorId = autorIdDoLancamento(lancamento, usuario);
  const vinculoInativo = autorId === usuario.id && (usuario.vinculosInativos ?? []).includes(lancamento.fazendaId);
  if (!ve.ok && !vinculoInativo) return falha(ve.erro);
  const lido = await lerPacote({ dependencias, pacotes, fazendaId: lancamento.fazendaId, origem: 'memoria' });
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'fazenda_nao_encontrada' });
  const tentado = await gravarComRetentativa({
    dependencias,
    comando: { usuario, aparelhoId, segredoHash, lancamento },
    pacoteInicial: lido.valor,
    recarregar: () => lerPacote({ dependencias, pacotes, fazendaId: lancamento.fazendaId, origem: 'servidor' }),
  });
  pacotes.set(lancamento.fazendaId, tentado.pacote);
  await marcarSeSuspeito({
    suspeitas: dependencias.suspeitas,
    pacote: lido.valor,
    lancamento,
    resultado: tentado.resultado,
  });
  return tentado.resultado;
}

async function registrarSemDerrubarOLote(
  pedido: PedidoDoEvento,
  aoFalhar: ComandoDeRegistrarLancamentos['aoFalhar'],
): Promise<ResultadoDeUmLancamento> {
  try {
    return await registrarUmEvento(pedido);
  } catch (erro) {
    pedido.pacotes.delete(pedido.lancamento.fazendaId);
    aoFalhar?.(erro);
    return falha({ codigo: 'falha_no_servidor' });
  }
}

function paradaDaFalha(resultado: ResultadoDeUmLancamento): MotivoDaParada | null {
  if (resultado.ok) return null;
  const { codigo } = resultado.erro;
  return codigo === 'falha_no_servidor' || codigo === 'sem_conexao' ? 'emEspera' : 'recusados';
}

export function criarRegistrarLancamentos(dependencias: DependenciasDeRegistrarLancamento) {
  return async ({
    usuario,
    aparelhoId,
    segredoHash,
    lancamentos,
    aoFalhar,
  }: ComandoDeRegistrarLancamentos): Promise<ReadonlyArray<ResultadoDeUmLancamento>> => {
    const pacotes: Pacotes = new Map();
    const resultados: ResultadoDeUmLancamento[] = [];
    const parados = semParados();
    for (const lancamento of lancamentos) {
      const pedido = { dependencias, usuario, aparelhoId, segredoHash, lancamento, pacotes };
      const espera = motivoParaEsperar(lancamento, parados);
      const resultado =
        espera === null
          ? await registrarSemDerrubarOLote(pedido, aoFalhar)
          : falha({ codigo: 'falha_no_servidor' as const });
      const parada = espera ?? paradaDaFalha(resultado);
      if (parada !== null) parados[parada].set(lancamento.id, lancamento);
      resultados.push(resultado);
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
      segredoHash: comando.segredoHash,
      lancamentos: [comando.lancamento],
    });
    return resultado ?? falha({ codigo: 'fazenda_nao_encontrada' });
  };
}
