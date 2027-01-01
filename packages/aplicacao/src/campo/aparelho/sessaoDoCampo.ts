import { sucesso, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
export type FazendaDoPerfil = { readonly id: string; readonly nome: string };

export type EstadoDoRegistro = 'tentando' | 'registrado' | 'falhou';

export type PerfilDoCampo = {
  readonly usuarioId: string;
  readonly email: string;
  readonly nome?: string | null;
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendas: ReadonlyArray<FazendaDoPerfil>;
  readonly guardadoEm: string;
  readonly registroDoAparelho?: EstadoDoRegistro;
};

export type ErroDoPerfil = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type GuardaDoPerfil = {
  readonly lerUltimo: () => Promise<PerfilDoCampo | null>;
  readonly guardar: (perfil: PerfilDoCampo) => Promise<void>;
  readonly esquecer: () => Promise<void>;
  readonly marcarRegistro: (usuarioId: string, estado: EstadoDoRegistro) => Promise<void>;
  readonly observar: (aoMudar: () => void) => () => void;
};

export type ServidorDoPerfil = {
  readonly lerPerfil: () => Promise<Resultado<PerfilDoCampo, ErroDoPerfil>>;
  readonly sair: () => Promise<void>;
  readonly registrarAparelho: () => Promise<Resultado<null, FalhaDeConexao>>;
};

const TENTATIVAS_DE_REGISTRO_DO_APARELHO = 5;
const PRIMEIRA_ESPERA_EM_MS = 2000;

export type Espera = (milissegundos: number) => Promise<void>;

export type AberturaDoCampo =
  | { readonly tipo: 'pronto'; readonly perfil: PerfilDoCampo; readonly origem: 'servidor' | 'aparelho' }
  | { readonly tipo: 'sem_sessao' }
  | { readonly tipo: 'sem_internet_e_sem_perfil' }
  | { readonly tipo: 'falha_no_servidor' };

export type DependenciasDaSessaoDoCampo = {
  readonly guarda: GuardaDoPerfil;
  readonly servidor: ServidorDoPerfil;
};

export type DependenciasDoRegistro = DependenciasDaSessaoDoCampo & { readonly esperar: Espera };

async function tentarRegistrar({ servidor, esperar }: DependenciasDoRegistro): Promise<boolean> {
  let espera = PRIMEIRA_ESPERA_EM_MS;
  for (let tentativa = 1; tentativa <= TENTATIVAS_DE_REGISTRO_DO_APARELHO; tentativa += 1) {
    const registrado = await servidor.registrarAparelho().catch(() => null);
    if (registrado?.ok === true) return true;
    if (tentativa < TENTATIVAS_DE_REGISTRO_DO_APARELHO) await esperar(espera);
    espera += espera;
  }
  return false;
}

export function criarRegistrarAparelhoDoCampo(dependencias: DependenciasDoRegistro) {
  const { guarda } = dependencias;
  const emAndamento = new Map<string, Promise<EstadoDoRegistro>>();
  const registrar = async (usuarioId: string): Promise<EstadoDoRegistro> => {
    const perfil = await guarda.lerUltimo();
    const anterior = perfil?.usuarioId === usuarioId ? perfil.registroDoAparelho : undefined;
    const jaRegistrado = anterior === 'registrado';
    if (anterior === undefined) await guarda.marcarRegistro(usuarioId, 'tentando');
    const estado = (await tentarRegistrar(dependencias)) || jaRegistrado ? 'registrado' : 'falhou';
    await guarda.marcarRegistro(usuarioId, estado);
    return estado;
  };
  return (usuarioId: string): Promise<EstadoDoRegistro> => {
    const atual = emAndamento.get(usuarioId);
    if (atual !== undefined) return atual;
    const novo = registrar(usuarioId).finally(() => emAndamento.delete(usuarioId));
    emAndamento.set(usuarioId, novo);
    return novo;
  };
}

type RegistradorDoAparelho = ReturnType<typeof criarRegistrarAparelhoDoCampo>;

export function criarGarantirRegistroDoAparelho({
  guarda,
  registrarAparelho,
}: {
  readonly guarda: GuardaDoPerfil;
  readonly registrarAparelho: RegistradorDoAparelho;
}) {
  return async (usuarioId: string): Promise<void> => {
    const perfil = await guarda.lerUltimo();
    if (perfil?.usuarioId !== usuarioId || perfil.registroDoAparelho === 'registrado') return;
    await registrarAparelho(usuarioId);
  };
}

export function criarLerRegistroDoAparelho({ guarda }: Pick<DependenciasDaSessaoDoCampo, 'guarda'>) {
  return async (): Promise<EstadoDoRegistro | null> => (await guarda.lerUltimo())?.registroDoAparelho ?? null;
}

export function criarAbrirCampo({
  guarda,
  servidor,
  registrarAparelho,
}: DependenciasDaSessaoDoCampo & {
  readonly registrarAparelho: RegistradorDoAparelho;
}) {
  return async (): Promise<AberturaDoCampo> => {
    const lido = await servidor.lerPerfil();
    if (lido.ok) {
      await guarda.guardar(lido.valor);
      registrarAparelho(lido.valor.usuarioId).catch(() => undefined);
      return { tipo: 'pronto', perfil: lido.valor, origem: 'servidor' };
    }
    if (lido.erro.codigo === 'sem_sessao') {
      await guarda.esquecer();
      return { tipo: 'sem_sessao' };
    }
    const guardado = await guarda.lerUltimo();
    if (guardado !== null) return { tipo: 'pronto', perfil: guardado, origem: 'aparelho' };
    return lido.erro.codigo === 'sem_conexao' ? { tipo: 'sem_internet_e_sem_perfil' } : { tipo: 'falha_no_servidor' };
  };
}

export function criarSairDoCampo({ guarda, servidor }: DependenciasDaSessaoDoCampo) {
  return async (): Promise<Resultado<null, never>> => {
    await guarda.esquecer().catch(() => undefined);
    await servidor.sair();
    return sucesso(null);
  };
}
