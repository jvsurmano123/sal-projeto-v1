import {
  autorizar,
  falha,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
  type UsoDoMesDaArea,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { ChaveReutilizada, Gravacao } from './portasDoCadastro.ts';

const MESES_DA_AREA = 12;

export const MILIMETROS_MAXIMOS_POR_DIA = 500;

const USOS_DO_MES: ReadonlyArray<UsoDoMesDaArea> = ['pastejo', 'lavoura', 'livre'];

const MOTIVOS_DA_VEDACAO_PLANEJADA: ReadonlyArray<MotivoDaVedacaoPlanejada> = ['vedacao', 'reforma'];

export type AreaIntegradaParaGravar = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly autorId: string;
  readonly nome: string;
  readonly origem: string;
  readonly tipo: string;
  readonly areaHa: number;
  readonly kgMsPorHa: number;
  readonly meses: ReadonlyArray<UsoDoMesDaArea>;
};

export type AreaIntegradaGravada = {
  readonly id: string;
  readonly fazendaId: string;
  readonly nome: string;
  readonly origem: string;
  readonly tipo: string;
  readonly areaHa: number;
  readonly kgMsPorHa: number;
  readonly meses: ReadonlyArray<UsoDoMesDaArea>;
  readonly gravadaEm: string;
};

export type LeituraDeChuva = {
  readonly pluviometroId: string;
  readonly milimetros: number;
};

export type ChuvaParaRegistrar = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly autorId: string;
  readonly dia: string;
  readonly leituras: ReadonlyArray<LeituraDeChuva>;
};

export type ChuvaRegistrada = {
  readonly fazendaId: string;
  readonly dia: string;
  readonly registradaEm: string;
};

export type MotivoDaVedacaoPlanejada = 'vedacao' | 'reforma';

export type VedacaoPlanejadaParaGravar = {
  readonly chave: string;
  readonly fazendaId: string;
  readonly autorId: string;
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: MotivoDaVedacaoPlanejada;
};

export type VedacaoPlanejadaGravada = {
  readonly fazendaId: string;
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: MotivoDaVedacaoPlanejada;
  readonly gravadaEm: string;
};

export type CampoDaAreaIntegrada = 'nome' | 'origem' | 'tipo' | 'areaHa' | 'kgMsPorHa' | 'meses';

export type AreaIntegradaInvalida = {
  readonly codigo: 'area_integrada_invalida';
  readonly campo: CampoDaAreaIntegrada;
};

export type CampoDaChuva = 'dia' | 'leituras';

export type ChuvaInvalida = {
  readonly codigo: 'chuva_invalida';
  readonly campo: CampoDaChuva;
};

export type CampoDaVedacaoPlanejada = 'inicio' | 'fim' | 'motivo' | 'periodo';

export type VedacaoPlanejadaInvalida = {
  readonly codigo: 'vedacao_planejada_invalida';
  readonly campo: CampoDaVedacaoPlanejada;
};

export type RepositorioDaPastagemExtra = {
  readonly guardarAreaIntegrada: (area: AreaIntegradaParaGravar) => Gravacao<AreaIntegradaGravada>;
  readonly registrarChuva: (chuva: ChuvaParaRegistrar) => Gravacao<ChuvaRegistrada, ChuvaInvalida>;
  readonly guardarVedacaoPlanejada: (
    vedacao: VedacaoPlanejadaParaGravar,
  ) => Gravacao<VedacaoPlanejadaGravada, VedacaoPlanejadaInvalida>;
};

export type ComandoDeGuardarAreaIntegrada = AreaIntegradaParaGravar & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDeGuardarAreaIntegrada = RecusaNaFazenda | FalhaDeConexao | ChaveReutilizada | AreaIntegradaInvalida;

export type DependenciasDeGuardarAreaIntegrada = {
  readonly gravacao: RepositorioDaPastagemExtra;
};

export type ComandoDeRegistrarChuva = ChuvaParaRegistrar & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDeRegistrarChuva = RecusaNaFazenda | FalhaDeConexao | ChaveReutilizada | ChuvaInvalida;

export type DependenciasDeRegistrarChuva = {
  readonly gravacao: RepositorioDaPastagemExtra;
};

export type ComandoDeGuardarVedacaoPlanejada = VedacaoPlanejadaParaGravar & {
  readonly usuario: UsuarioParaAutorizar;
};

export type ErroDeGuardarVedacaoPlanejada =
  RecusaNaFazenda | FalhaDeConexao | ChaveReutilizada | VedacaoPlanejadaInvalida;

export type DependenciasDeGuardarVedacaoPlanejada = {
  readonly gravacao: RepositorioDaPastagemExtra;
};

function campoInvalidoDaAreaIntegrada({
  nome,
  origem,
  tipo,
  areaHa,
  kgMsPorHa,
  meses,
}: AreaIntegradaParaGravar): CampoDaAreaIntegrada | null {
  if (nome.trim() === '') return 'nome';
  if (origem.trim() === '') return 'origem';
  if (tipo.trim() === '') return 'tipo';
  if (!(areaHa > 0)) return 'areaHa';
  if (!(kgMsPorHa >= 0)) return 'kgMsPorHa';
  const mesesValidos = meses.length === MESES_DA_AREA && meses.every((mes) => USOS_DO_MES.includes(mes));
  if (!mesesValidos) return 'meses';
  return null;
}

function campoInvalidoDaChuva({ dia, leituras }: ChuvaParaRegistrar): CampoDaChuva | null {
  if (dia.trim() === '') return 'dia';
  const leiturasValidas =
    leituras.length > 0 &&
    leituras.every(
      ({ pluviometroId, milimetros }) =>
        pluviometroId.trim() !== '' && milimetros >= 0 && milimetros <= MILIMETROS_MAXIMOS_POR_DIA,
    );
  if (!leiturasValidas) return 'leituras';
  return null;
}

function campoInvalidoDaVedacaoPlanejada({
  inicio,
  fim,
  motivo,
}: VedacaoPlanejadaParaGravar): CampoDaVedacaoPlanejada | null {
  if (inicio.trim() === '') return 'inicio';
  if (fim.trim() === '') return 'fim';
  if (fim < inicio) return 'fim';
  if (!MOTIVOS_DA_VEDACAO_PLANEJADA.includes(motivo)) return 'motivo';
  return null;
}

export function criarGuardarAreaIntegrada({ gravacao }: DependenciasDeGuardarAreaIntegrada) {
  return async function guardarAreaIntegrada(
    comando: ComandoDeGuardarAreaIntegrada,
  ): Promise<Resultado<AreaIntegradaGravada, ErroDeGuardarAreaIntegrada>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'cadastrar_pasto' }, { id: comando.fazendaId });
    if (!autorizado.ok) return autorizado;
    const campo = campoInvalidoDaAreaIntegrada(comando);
    if (campo !== null) return falha({ codigo: 'area_integrada_invalida', campo });
    return gravacao.guardarAreaIntegrada(comando);
  };
}

export function criarRegistrarChuva({ gravacao }: DependenciasDeRegistrarChuva) {
  return async function registrarChuva(
    comando: ComandoDeRegistrarChuva,
  ): Promise<Resultado<ChuvaRegistrada, ErroDeRegistrarChuva>> {
    const autorizado = autorizar(
      comando.usuario,
      { tipo: 'editar_planejamento_forrageiro' },
      { id: comando.fazendaId },
    );
    if (!autorizado.ok) return autorizado;
    const campo = campoInvalidoDaChuva(comando);
    if (campo !== null) return falha({ codigo: 'chuva_invalida', campo });
    return gravacao.registrarChuva(comando);
  };
}

export function criarGuardarVedacaoPlanejada({ gravacao }: DependenciasDeGuardarVedacaoPlanejada) {
  return async function guardarVedacaoPlanejada(
    comando: ComandoDeGuardarVedacaoPlanejada,
  ): Promise<Resultado<VedacaoPlanejadaGravada, ErroDeGuardarVedacaoPlanejada>> {
    const autorizado = autorizar(comando.usuario, { tipo: 'registrar_vedacao' }, { id: comando.fazendaId });
    if (!autorizado.ok) return autorizado;
    const campo = campoInvalidoDaVedacaoPlanejada(comando);
    if (campo !== null) return falha({ codigo: 'vedacao_planejada_invalida', campo });
    return gravacao.guardarVedacaoPlanejada(comando);
  };
}
