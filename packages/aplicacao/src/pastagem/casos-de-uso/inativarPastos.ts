import {
  autorizar,
  conferirInativacaoDosPastos,
  falha,
  somarCabecas,
  sucesso,
  type ErroDaInativacaoDosPastos,
  type PastoParaInativar,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Relogio } from '../../compartilhado/portas.ts';
import type { LeitorDeRebanho, LoteAtivo } from '../../rebanho/portas.ts';
import type { PastoNaoEncontrado } from '../ajusteDoPasto.ts';
import type { LeitorDePastagem, PastoDaFazenda } from '../portas.ts';
import type { ChaveReutilizada, InativacaoDePastos, RepositorioDePastos } from '../portasDoCadastro.ts';

export type DependenciasDeInativarPastos = {
  readonly pastagem: Pick<LeitorDePastagem, 'lerPastos'>;
  readonly rebanho: LeitorDeRebanho;
  readonly pastos: Pick<RepositorioDePastos, 'inativarPastos'>;
  readonly relogio: Relogio;
};

export type ComandoDeInativarPastos = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly pastoIds: ReadonlyArray<string>;
};

export type ErroDeInativarPastos =
  RecusaNaFazenda | ErroDaInativacaoDosPastos | PastoNaoEncontrado | ChaveReutilizada | FalhaDeConexao;

function paraInativar(pasto: PastoDaFazenda, lotes: ReadonlyArray<LoteAtivo>): PastoParaInativar {
  const noPasto = lotes.filter((lote) => lote.local.tipo === 'pasto' && lote.local.pastoId === pasto.pastoId);
  return {
    pastoId: pasto.pastoId,
    nome: pasto.nome,
    cabecas: somarCabecas(noPasto.flatMap((lote) => lote.composicao)),
  };
}

export function criarInativarPastos(dependencias: DependenciasDeInativarPastos) {
  return async function inativarPastos({
    usuario,
    fazendaId,
    pastoIds,
  }: ComandoDeInativarPastos): Promise<Resultado<InativacaoDePastos, ErroDeInativarPastos>> {
    const autorizado = autorizar(usuario, { tipo: 'cadastrar_pasto' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const [pastos, lotes] = await Promise.all([
      dependencias.pastagem.lerPastos(fazendaId),
      dependencias.rebanho.lerLotesAtivos(fazendaId),
    ]);
    if (!pastos.ok) return pastos;
    if (!lotes.ok) return lotes;
    const desconhecido = pastoIds.find((pastoId) => !pastos.valor.some((pasto) => pasto.pastoId === pastoId));
    if (desconhecido !== undefined) return falha({ codigo: 'pasto_nao_encontrado', fazendaId, pastoId: desconhecido });
    const selecionados = pastos.valor.filter((pasto) => pastoIds.includes(pasto.pastoId));
    const conferido = conferirInativacaoDosPastos(selecionados.map((pasto) => paraInativar(pasto, lotes.valor)));
    if (!conferido.ok) return conferido;
    const inativado = await dependencias.pastos.inativarPastos({
      fazendaId,
      pastoIds: conferido.valor,
      autorId: usuario.id,
      inativadosEm: dependencias.relogio.agora(),
    });
    return inativado.ok ? sucesso(inativado.valor) : inativado;
  };
}
