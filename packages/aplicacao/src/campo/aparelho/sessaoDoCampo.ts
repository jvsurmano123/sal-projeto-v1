import { sucesso, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
export type FazendaDoPerfil = { readonly id: string; readonly nome: string };

export type PerfilDoCampo = {
  readonly usuarioId: string;
  readonly email: string;
  readonly nome?: string | null;
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendas: ReadonlyArray<FazendaDoPerfil>;
  readonly guardadoEm: string;
};

export type ErroDoPerfil = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type GuardaDoPerfil = {
  readonly lerUltimo: () => Promise<PerfilDoCampo | null>;
  readonly guardar: (perfil: PerfilDoCampo) => Promise<void>;
  readonly esquecer: () => Promise<void>;
};

export type ServidorDoPerfil = {
  readonly lerPerfil: () => Promise<Resultado<PerfilDoCampo, ErroDoPerfil>>;
  readonly sair: () => Promise<void>;
  readonly registrarAparelho: () => Promise<Resultado<null, FalhaDeConexao>>;
};

const TENTATIVAS_DE_REGISTRO_DO_APARELHO = 2;

async function registrarAparelho(servidor: ServidorDoPerfil): Promise<void> {
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_REGISTRO_DO_APARELHO; tentativa += 1) {
    const registrado = await servidor.registrarAparelho().catch(() => null);
    if (registrado?.ok === true) return;
  }
}

export type AberturaDoCampo =
  | { readonly tipo: 'pronto'; readonly perfil: PerfilDoCampo; readonly origem: 'servidor' | 'aparelho' }
  | { readonly tipo: 'sem_sessao' }
  | { readonly tipo: 'sem_internet_e_sem_perfil' }
  | { readonly tipo: 'falha_no_servidor' };

export type DependenciasDaSessaoDoCampo = {
  readonly guarda: GuardaDoPerfil;
  readonly servidor: ServidorDoPerfil;
};

export function criarAbrirCampo({ guarda, servidor }: DependenciasDaSessaoDoCampo) {
  return async (): Promise<AberturaDoCampo> => {
    const lido = await servidor.lerPerfil();
    if (lido.ok) {
      await guarda.guardar(lido.valor);
      void registrarAparelho(servidor);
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
    await guarda.esquecer();
    await servidor.sair();
    return sucesso(null);
  };
}
