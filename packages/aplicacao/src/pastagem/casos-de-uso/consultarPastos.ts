import {
  autorizar,
  epocaDoDia,
  falha,
  paraDiaDaFazenda,
  parametrosDeManejoDaFazenda,
  sucesso,
  type DiaDaFazenda,
  type Epoca,
  type ErroDoCalendarioDasEpocas,
  type ErroDoManejoDaFazenda,
  type ParametrosDeManejo,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { diasDeSafraDaFazenda } from '../cadastroDaLotacao.ts';
import { lerLotacao, type DependenciasDaLotacao, type ErroDaConsultaDaLotacao } from '../lerLotacao.ts';
import { montarPastosDaFazenda, type CadastroLido, type PastosDaFazenda } from '../pastosDaFazenda.ts';
import type {
  FazendaDaPastagem,
  LeitorDoCadastroDaPastagem,
  PadroesVigentes,
  ParametrosDoPastoNaFazenda,
} from '../portas.ts';

export type DependenciasDeConsultarPastos = DependenciasDaLotacao & {
  readonly cadastro: LeitorDoCadastroDaPastagem;
};

export type ComandoDeConsultarPastos = { readonly usuario: UsuarioParaAutorizar; readonly fazendaId: string };

export type FazendaNaoEncontrada = { readonly codigo: 'fazenda_nao_encontrada'; readonly fazendaId: string };

export type ErroDeConsultarPastos =
  RecusaNaFazenda | FazendaNaoEncontrada | ErroDoManejoDaFazenda | ErroDoCalendarioDasEpocas | ErroDaConsultaDaLotacao;

type Contexto = {
  readonly fazenda: FazendaDaPastagem;
  readonly dia: DiaDaFazenda;
  readonly padroes: PadroesVigentes;
  readonly manejo: ParametrosDeManejo;
  readonly parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>;
};

export function criarConsultarPastos(dependencias: DependenciasDeConsultarPastos) {
  return async function consultarPastos({
    usuario,
    fazendaId,
  }: ComandoDeConsultarPastos): Promise<Resultado<PastosDaFazenda, ErroDeConsultarPastos>> {
    const autorizado = autorizar(usuario, { tipo: 'ver_a_fazenda' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const contexto = await lerContexto(dependencias, fazendaId);
    if (!contexto.ok) return contexto;
    const epoca = epocaDaFazenda(contexto.valor);
    if (!epoca.ok) return epoca;
    const { fazenda, dia } = contexto.valor;
    const lotacao = await lerLotacao(dependencias, { fazenda, data: dia, epoca: epoca.valor });
    if (!lotacao.ok) return lotacao;
    const cadastro = await lerCadastro(dependencias, fazendaId);
    if (!cadastro.ok) return cadastro;
    return sucesso(montarPastosDaFazenda({ lotacao: lotacao.valor, cadastro: cadastro.valor, ...contexto.valor }));
  };
}

async function lerContexto(
  dependencias: DependenciasDeConsultarPastos,
  fazendaId: string,
): Promise<Resultado<Contexto, FazendaNaoEncontrada | ErroDoManejoDaFazenda | FalhaDeConexao>> {
  const [fazenda, padroes, ajuste, parametros] = await Promise.all([
    dependencias.cadastro.lerFazenda(fazendaId),
    dependencias.padroes.lerPadroesVigentes(),
    dependencias.padroes.lerAjusteDaFazenda(fazendaId),
    dependencias.pastagem.lerParametrosDosPastos(fazendaId),
  ]);
  if (!padroes.ok) return padroes;
  if (!ajuste.ok) return ajuste;
  if (!parametros.ok) return parametros;
  if (fazenda === undefined) return falha({ codigo: 'fazenda_nao_encontrada', fazendaId });
  const manejo = parametrosDeManejoDaFazenda(padroes.valor.parametrosDeManejo.manejo, ajuste.valor);
  if (!manejo.ok) return manejo;
  const dia = paraDiaDaFazenda(dependencias.relogio.agora(), fazenda.fuso);
  return sucesso({ fazenda, dia, padroes: padroes.valor, manejo: manejo.valor, parametros: parametros.valor });
}

function epocaDaFazenda({ dia, padroes, manejo, parametros }: Contexto): Resultado<Epoca, ErroDoCalendarioDasEpocas> {
  const diasDeSafra = diasDeSafraDaFazenda(parametros, padroes);
  if (diasDeSafra === undefined) return sucesso('aguas');
  return epocaDoDia({ dia, mesDeInicioDasAguas: manejo.mesDeInicioDasAguas, diasDeSafra });
}

async function lerCadastro(
  dependencias: DependenciasDeConsultarPastos,
  fazendaId: string,
): Promise<Resultado<CadastroLido, FalhaDeConexao>> {
  const [pastos, parametros, vedacoes, retiros, forrageiras, lotes, cochos] = await Promise.all([
    dependencias.pastagem.lerPastos(fazendaId),
    dependencias.pastagem.lerParametrosDosPastos(fazendaId),
    dependencias.pastagem.lerVedacoes(fazendaId),
    dependencias.cadastro.lerRetiros(fazendaId),
    dependencias.cadastro.lerForrageiras(),
    dependencias.rebanho.lerLotesAtivos(fazendaId),
    dependencias.cadastro.lerCochos(fazendaId),
  ]);
  if (!pastos.ok) return pastos;
  if (!parametros.ok) return parametros;
  if (!vedacoes.ok) return vedacoes;
  if (!lotes.ok) return lotes;
  return sucesso({
    pastos: pastos.valor,
    parametros: parametros.valor,
    vedacoes: vedacoes.valor,
    retiros,
    forrageiras,
    lotes: lotes.valor,
    cochos,
  });
}
