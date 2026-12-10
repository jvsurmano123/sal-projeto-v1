import type {
  AreaIntegradaGravada,
  AreaIntegradaParaGravar,
  ChuvaParaRegistrar,
  ChuvaRegistrada,
  Gravacao,
  RepositorioDaPastagemExtra,
  VedacaoPlanejadaGravada,
  VedacaoPlanejadaParaGravar,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { ligarCasosDeUsoDaPastagemExtra, type ServidorDaPastagemExtra } from '../pastagemExtra.ts';
import { AGORA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e7a1';
export const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e7a2';
export const PASTO_DA_FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';
export const PLUVIOMETRO_DA_FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000e2';

export const GRAVADA_EM = new Date(AGORA).toISOString();

type PedidoComChave = { readonly chave: string };

type Gravado<Pedido, Registro> = {
  readonly pedido: Pedido;
  readonly registro: Registro;
};

type Gravados = {
  readonly areas: Map<string, Gravado<AreaIntegradaParaGravar, AreaIntegradaGravada>>;
  readonly chuvas: Map<string, Gravado<ChuvaParaRegistrar, ChuvaRegistrada>>;
  readonly vedacoes: Map<string, Gravado<VedacaoPlanejadaParaGravar, VedacaoPlanejadaGravada>>;
};

function umaVezPorChave<Pedido extends PedidoComChave, Registro>(
  gravados: Map<string, Gravado<Pedido, Registro>>,
  registrar: (pedido: Pedido) => Registro,
) {
  return (pedido: Pedido): Gravacao<Registro> => {
    const anterior = gravados.get(pedido.chave);
    if (anterior !== undefined && JSON.stringify(anterior.pedido) !== JSON.stringify(pedido)) {
      return Promise.resolve(falha({ codigo: 'chave_reutilizada' as const }));
    }
    if (anterior !== undefined) return Promise.resolve(sucesso(anterior.registro));
    const registro = registrar(pedido);
    gravados.set(pedido.chave, { pedido, registro });
    return Promise.resolve(sucesso(registro));
  };
}

function areaDaGravacao({
  chave,
  fazendaId,
  nome,
  origem,
  tipo,
  areaHa,
  kgMsPorHa,
  meses,
}: AreaIntegradaParaGravar): AreaIntegradaGravada {
  return { id: chave, fazendaId, nome, origem, tipo, areaHa, kgMsPorHa, meses: [...meses], gravadaEm: GRAVADA_EM };
}

function chuvaDaGravacao({ fazendaId, dia }: ChuvaParaRegistrar): ChuvaRegistrada {
  return { fazendaId, dia, registradaEm: GRAVADA_EM };
}

function vedacaoDaGravacao({
  fazendaId,
  pastoId,
  inicio,
  fim,
  motivo,
}: VedacaoPlanejadaParaGravar): VedacaoPlanejadaGravada {
  return { fazendaId, pastoId, inicio, fim, motivo, gravadaEm: GRAVADA_EM };
}

function criarRepositorioEmMemoria(gravados: Gravados): RepositorioDaPastagemExtra {
  return {
    guardarAreaIntegrada: umaVezPorChave(gravados.areas, areaDaGravacao),
    registrarChuva: umaVezPorChave(gravados.chuvas, chuvaDaGravacao),
    guardarVedacaoPlanejada: umaVezPorChave(gravados.vedacoes, vedacaoDaGravacao),
  };
}

export function montarServidorDaPastagemExtraEmMemoria(perfil: PerfilDeTeste) {
  const gravados: Gravados = { areas: new Map(), chuvas: new Map(), vedacoes: new Map() };
  const gravacao = criarRepositorioEmMemoria(gravados);
  const servidor: ServidorDaPastagemExtra = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    casosDeUsoDoComando: () => ligarCasosDeUsoDaPastagemExtra({ gravacao }),
  };
  return {
    servidor,
    areasGuardadas: () => [...gravados.areas.values()].map(({ registro }) => registro),
    chuvasRegistradas: () => [...gravados.chuvas.values()].map(({ registro }) => registro),
    vedacoesGuardadas: () => [...gravados.vedacoes.values()].map(({ registro }) => registro),
  };
}
