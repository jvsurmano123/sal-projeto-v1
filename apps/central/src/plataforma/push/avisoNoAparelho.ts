import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  AvisoNoAparelho,
  FalhaDoAvisoNoAparelho,
  SituacaoDoAvisoNoAparelho,
} from '../../funcionalidades/acesso/portas.ts';

export type PermissaoDoAparelho = 'default' | 'granted' | 'denied';

export type InscricaoNoNavegador = {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly cancelar: () => Promise<boolean>;
};

export type NavegadorDoPush = {
  readonly ehIphoneSemInstalar: () => boolean;
  readonly temSuporte: () => boolean;
  readonly permissao: () => PermissaoDoAparelho;
  readonly pedirPermissao: () => Promise<PermissaoDoAparelho>;
  readonly inscricaoAtual: () => Promise<InscricaoNoNavegador | null>;
  readonly inscrever: (chavePublica: Uint8Array) => Promise<InscricaoNoNavegador>;
};

export type FalhaDoServidorDoPush = { readonly codigo: 'sem_conexao' | 'falha_no_servidor' };

export type ServidorDoPush = {
  readonly registrar: (inscricao: InscricaoNoNavegador) => Promise<Resultado<null, FalhaDoServidorDoPush>>;
  readonly apagar: (endpoint: string) => Promise<Resultado<null, FalhaDoServidorDoPush>>;
};

export type DependenciasDoAvisoNoAparelho = {
  readonly navegador: NavegadorDoPush;
  readonly servidor: ServidorDoPush;
  readonly chavePublica: string | undefined;
  readonly prazoDaSaidaMs?: number;
};

const PRAZO_DA_SAIDA_MS = 3000;

export function bytesDaChaveBase64Url(chave: string): Uint8Array {
  const base64 = chave.replaceAll('-', '+').replaceAll('_', '/');
  const completa = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(completa), (letra) => letra.charCodeAt(0));
}

async function inscricaoSegura(navegador: NavegadorDoPush): Promise<InscricaoNoNavegador | null> {
  try {
    return await navegador.inscricaoAtual();
  } catch {
    return null;
  }
}

async function lerSituacao(dependencias: DependenciasDoAvisoNoAparelho): Promise<SituacaoDoAvisoNoAparelho> {
  const { navegador } = dependencias;
  if (navegador.ehIphoneSemInstalar()) return 'instalar_no_iphone';
  if (!navegador.temSuporte()) return 'sem_suporte';
  if (dependencias.chavePublica === undefined) return 'indisponivel';
  const permissao = navegador.permissao();
  if (permissao === 'denied') return 'bloqueado';
  if (permissao !== 'granted') return 'desligado';
  return (await inscricaoSegura(navegador)) === null ? 'desligado' : 'ligado';
}

async function cancelarEmSilencio(inscricao: InscricaoNoNavegador): Promise<void> {
  try {
    await inscricao.cancelar();
  } catch {
    return;
  }
}

async function inscreverNoNavegador(
  navegador: NavegadorDoPush,
  chavePublica: string,
): Promise<InscricaoNoNavegador | null> {
  try {
    return (await navegador.inscricaoAtual()) ?? (await navegador.inscrever(bytesDaChaveBase64Url(chavePublica)));
  } catch {
    return null;
  }
}

async function ligar(
  dependencias: DependenciasDoAvisoNoAparelho,
): Promise<Resultado<SituacaoDoAvisoNoAparelho, FalhaDoAvisoNoAparelho>> {
  const { navegador, chavePublica } = dependencias;
  if (navegador.ehIphoneSemInstalar()) return sucesso('instalar_no_iphone');
  if (!navegador.temSuporte()) return sucesso('sem_suporte');
  if (chavePublica === undefined) return sucesso('indisponivel');
  const permissao = await navegador.pedirPermissao();
  if (permissao !== 'granted') return falha({ codigo: 'negado' });
  const inscricao = await inscreverNoNavegador(navegador, chavePublica);
  if (inscricao === null) return falha({ codigo: 'falha_no_aparelho' });
  const registro = await dependencias.servidor.registrar(inscricao);
  if (!registro.ok) {
    await cancelarEmSilencio(inscricao);
    return falha(registro.erro);
  }
  return sucesso('ligado');
}

async function desligar(
  dependencias: DependenciasDoAvisoNoAparelho,
): Promise<Resultado<SituacaoDoAvisoNoAparelho, FalhaDoAvisoNoAparelho>> {
  const inscricao = await inscricaoSegura(dependencias.navegador);
  if (inscricao === null) return sucesso('desligado');
  const apagada = await dependencias.servidor.apagar(inscricao.endpoint);
  if (!apagada.ok) return falha(apagada.erro);
  await cancelarEmSilencio(inscricao);
  return sucesso('desligado');
}

function esperar(prazoMs: number): Promise<void> {
  return new Promise((resolver) => {
    setTimeout(resolver, prazoMs);
  });
}

async function esquecerAoSair(dependencias: DependenciasDoAvisoNoAparelho): Promise<void> {
  const inscricao = await Promise.race([
    inscricaoSegura(dependencias.navegador),
    esperar(dependencias.prazoDaSaidaMs ?? PRAZO_DA_SAIDA_MS).then(() => null),
  ]);
  if (inscricao === null) return;
  await Promise.race([
    Promise.allSettled([dependencias.servidor.apagar(inscricao.endpoint), cancelarEmSilencio(inscricao)]),
    esperar(dependencias.prazoDaSaidaMs ?? PRAZO_DA_SAIDA_MS),
  ]);
}

export function criarAvisoNoAparelho(dependencias: DependenciasDoAvisoNoAparelho): AvisoNoAparelho {
  return {
    ler: () => lerSituacao(dependencias),
    ligar: () => ligar(dependencias),
    desligar: () => desligar(dependencias),
    esquecerAoSair: () => esquecerAoSair(dependencias),
  };
}
