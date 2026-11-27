/**
 * Status do aparelho para o campo (sem UI): app instalado, armazenamento
 * persistente, uso de espaço, idade do pacote de campo e a lista do que falta
 * para o peão sair para dias sem sinal.
 *
 * Todas as funções recebem as APIs do navegador como parâmetro opcional, para
 * os testes trocarem por versões falsas. Toda API pode faltar (navegador
 * antigo, iOS, aba anônima): nesse caso a função devolve "não suportado" em vez
 * de lançar erro.
 */
import { useEffect, useState } from 'react';
import { TABELAS_OPCIONAIS_DO_PACOTE, type MetaEscopo, type TabelaDoPacote } from '@/lib/bancoLocal';
import { MENSAGEM_PACOTE_VAZIO } from '@/lib/pacoteDeCampo';
import type { Profile } from '@/types';
import { IDADE_DADOS_VELHOS_MS } from '@/lib/idadeDados';

/** Pacote mais novo que isso conta como "pronto para o campo". */
export const PACOTE_FRESCO_MS = IDADE_DADOS_VELHOS_MS;

// ─── App instalado ──────────────────────────────────────────────────────────

/** Parte do `window` que a detecção de instalação usa. */
export interface JanelaComInstalacao {
  matchMedia?: (consulta: string) => { matches: boolean };
  navigator?: { standalone?: boolean };
}

/**
 * O app está aberto como app instalado (tela inicial), e não numa aba do
 * navegador? `display-mode: standalone` cobre Android/desktop; o iOS usa
 * `navigator.standalone`.
 */
export function appEstaInstalado(janela: JanelaComInstalacao | undefined = globalThis as JanelaComInstalacao): boolean {
  if (!janela) return false;
  try {
    if (typeof janela.matchMedia === 'function' && janela.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
  } catch {
    // matchMedia indisponível ou com erro: segue para o teste do iOS.
  }
  return janela.navigator?.standalone === true;
}

// ─── Armazenamento persistente ──────────────────────────────────────────────

/** Parte de `navigator.storage` que a tela usa (todas opcionais). */
export interface ArmazenamentoDoNavegador {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

function armazenamentoPadrao(): ArmazenamentoDoNavegador | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { storage?: ArmazenamentoDoNavegador }).storage;
}

/**
 * `true`/`false`: o navegador respondeu se os dados estão protegidos contra
 * limpeza automática. `null`: a API não existe neste navegador.
 */
export async function lerPersistencia(
  armazenamento: ArmazenamentoDoNavegador | undefined = armazenamentoPadrao(),
): Promise<boolean | null> {
  if (typeof armazenamento?.persisted !== 'function') return null;
  try {
    return await armazenamento.persisted();
  } catch {
    return null;
  }
}

/**
 * Pede ao navegador para não apagar os dados do app quando faltar espaço.
 * Devolve se ficou protegido, ou `null` se a API não existe.
 */
export async function pedirPersistencia(
  armazenamento: ArmazenamentoDoNavegador | undefined = armazenamentoPadrao(),
): Promise<boolean | null> {
  if (typeof armazenamento?.persist !== 'function') return null;
  try {
    return await armazenamento.persist();
  } catch {
    return false;
  }
}

export interface EstimativaDeEspaco {
  usoMb: number;
  cotaMb: number;
}

const BYTES_POR_MB = 1024 * 1024;

/** Bytes para MB com uma casa decimal. */
export function bytesParaMb(bytes: number): number {
  return Math.round((bytes / BYTES_POR_MB) * 10) / 10;
}

/** Uso e cota de espaço em MB, ou `null` se a API não existe ou não respondeu. */
export async function lerEstimativa(
  armazenamento: ArmazenamentoDoNavegador | undefined = armazenamentoPadrao(),
): Promise<EstimativaDeEspaco | null> {
  if (typeof armazenamento?.estimate !== 'function') return null;
  try {
    const { usage, quota } = await armazenamento.estimate();
    if (typeof usage !== 'number' || typeof quota !== 'number') return null;
    return { usoMb: bytesParaMb(usage), cotaMb: bytesParaMb(quota) };
  } catch {
    return null;
  }
}

/** A partir de quanto uso do espaço o app avisa (fração de 0 a 1). */
export const LIMITE_AVISO_ESPACO = 0.8;

/** Fração de uso (0 a 1) da estimativa; 0 se a cota for desconhecida. */
export function percentualDeEspaco(e: EstimativaDeEspaco | null): number {
  return e && e.cotaMb > 0 ? e.usoMb / e.cotaMb : 0;
}

/** "12,3 MB" */
export function formatarMb(mb: number): string {
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

// ─── Prontidão ──────────────────────────────────────────────────────────────

export interface EntradaDoStatus {
  /** Meta do último pacote, ou `undefined` se o aparelho nunca recebeu pacote. */
  meta: MetaEscopo | undefined;
  instalado: boolean;
  agora?: number;
  /** Papel do usuário. Se omitido, usa `meta.perfil.role` (o do pacote). */
  papel?: Profile['role'];
}

/** Motivo (código estável) de cada item que falta; a UI decide por ele, nunca pelo texto. */
export type MotivoDeFalta =
  | 'sem-pacote'
  | 'pacote-velho'
  | 'sem-lotes'
  | 'sem-pastos'
  | 'sem-insumos'
  | 'sem-formulas'
  | 'estoque-ausente-no-servidor'
  | 'app-nao-instalado';

export interface StatusDoCampo {
  pronto: boolean;
  temPacote: boolean;
  pacoteFresco: boolean;
  /** O que falta, em frases curtas para o peão. Vazio quando `pronto`. */
  falta: string[];
  /** Mesmo conteúdo de `falta`, como códigos (mesma ordem e tamanho). */
  motivos: MotivoDeFalta[];
}

/** Quem pode cadastrar lotes, pastos, insumos e fórmulas (os demais pedem a quem pode). */
const PAPEIS_QUE_CADASTRAM: ReadonlySet<Profile['role']> = new Set<Profile['role']>(['admin', 'controller']);

function papelCadastra(papel: Profile['role'] | undefined): boolean {
  return papel !== undefined && PAPEIS_QUE_CADASTRAM.has(papel);
}

/** Perfis que fabricam suplemento e por isso precisam de insumos e fórmulas offline. */
const PAPEIS_QUE_FABRICAM: ReadonlySet<Profile['role']> = new Set<Profile['role']>(['admin', 'controller', 'foreman']);

export function papelFabrica(papel: Profile['role'] | undefined): boolean {
  return papel !== undefined && PAPEIS_QUE_FABRICAM.has(papel);
}

/**
 * Representação de "ausente" x "vazio" na meta (sem mudar `gravarPacote`):
 * `contagens[tabela] === undefined` = o servidor nunca mandou o conjunto
 * (ex.: servidor ainda sem a migration 0041) -> pede atualização do servidor;
 * `0` = o conjunto veio vazio -> pede cadastro.
 */
type ItemFalta = { motivo: MotivoDeFalta; texto: string };

function checarConjunto(
  contagens: MetaEscopo['contagens'],
  tabela: TabelaDoPacote,
  falta: ItemFalta[],
  vazio: ItemFalta,
  ausente: ItemFalta,
): void {
  const n = contagens[tabela];
  if (n === undefined) falta.push(ausente);
  else if (n === 0) falta.push(vazio);
}

/**
 * Pronto = pacote com menos de 24 h, com conteúdo mínimo (lotes e pastos; e,
 * para quem fabrica, insumos e fórmulas) e app instalado.
 */
export function avaliarStatusDoCampo({ meta, instalado, agora = Date.now(), papel }: EntradaDoStatus): StatusDoCampo {
  const temPacote = meta !== undefined;
  const pacoteFresco = temPacote && agora - meta.ultimoPacoteEm < PACOTE_FRESCO_MS;
  const falta: ItemFalta[] = [];
  const cadastra = papelCadastra(papel ?? meta?.perfil?.role);

  if (!temPacote) {
    falta.push({ motivo: 'sem-pacote', texto: 'Baixar os dados do campo neste aparelho.' });
  } else if (!pacoteFresco) {
    falta.push({ motivo: 'pacote-velho', texto: 'Os dados têm mais de 24 horas. Baixe de novo antes de sair.' });
  }

  // Conteúdo: só avalia quando há pacote fresco (senão a prioridade é baixar de novo).
  if (temPacote && pacoteFresco) {
    const c = meta.contagens ?? {};
    const ausenteServidor: ItemFalta = {
      motivo: 'estoque-ausente-no-servidor',
      texto: 'Os dados de estoque não vieram do servidor. Peça atualização do servidor e baixe de novo.',
    };
    // Quem não pode cadastrar é orientado a pedir a quem pode, não a "cadastrar".
    if (!c.lots) {
      falta.push({
        motivo: 'sem-lotes',
        texto: cadastra
          ? 'Nenhum lote nos dados do campo. Cadastre ou vincule lotes e baixe de novo.'
          : 'Nenhum lote nos dados do campo. Peça a um administrador para vincular lotes e baixe de novo.',
      });
    }
    if (!c.pastures) {
      falta.push({
        motivo: 'sem-pastos',
        texto: cadastra
          ? 'Nenhum pasto nos dados do campo. Cadastre ou vincule pastos e baixe de novo.'
          : 'Nenhum pasto nos dados do campo. Peça a um administrador para vincular pastos e baixe de novo.',
      });
    }
    if (papelFabrica(papel ?? meta.perfil?.role)) {
      checarConjunto(
        c,
        'supplement_ingredients',
        falta,
        {
          motivo: 'sem-insumos',
          texto: cadastra
            ? 'Nenhum insumo nos dados do campo. Cadastre insumos para fabricar offline.'
            : 'Nenhum insumo nos dados do campo. Peça a um administrador para cadastrar insumos e poder fabricar offline.',
        },
        ausenteServidor,
      );
      checarConjunto(
        c,
        'supplement_formulas',
        falta,
        {
          motivo: 'sem-formulas',
          texto: cadastra
            ? 'Nenhuma fórmula nos dados do campo. Cadastre fórmulas para fabricar offline.'
            : 'Nenhuma fórmula nos dados do campo. Peça a um administrador para cadastrar fórmulas e poder fabricar offline.',
        },
        ausenteServidor,
      );
    }
  }

  if (!instalado) {
    falta.push({ motivo: 'app-nao-instalado', texto: 'Instalar o app na tela inicial do celular.' });
  }

  // Sem duplicar (insumos e fórmulas ausentes compartilham o mesmo item).
  const unicos = falta.filter((f, i) => falta.findIndex((g) => g.motivo === f.motivo) === i);
  return {
    pronto: unicos.length === 0,
    temPacote,
    pacoteFresco,
    falta: unicos.map((f) => f.texto),
    motivos: unicos.map((f) => f.motivo),
  };
}

// ─── Contagens do pacote ────────────────────────────────────────────────────

export interface ConjuntoDoCampo {
  tabela: TabelaDoPacote;
  rotulo: string;
  /** Some da tela quando está zerado (não interessa a todo peão). */
  esconderSeZero?: boolean;
}

/** Conjuntos mostrados na tela, na ordem de importância para o campo. */
export const CONJUNTOS_DO_CAMPO: readonly ConjuntoDoCampo[] = [
  { tabela: 'lots', rotulo: 'Lotes' },
  { tabela: 'pastures', rotulo: 'Pastos' },
  { tabela: 'retiros', rotulo: 'Retiros' },
  { tabela: 'supplements', rotulo: 'Suplementos' },
  { tabela: 'breeds', rotulo: 'Raças' },
  { tabela: 'supplement_ingredients', rotulo: 'Insumos (fabricação)' },
  { tabela: 'supplement_formulas', rotulo: 'Fórmulas (fabricação)' },
  { tabela: 'profiles', rotulo: 'Equipe' },
  { tabela: 'distribuicoes', rotulo: 'Abastecimentos (60 dias)' },
  { tabela: 'mortes', rotulo: 'Mortes (365 dias)' },
  { tabela: 'nascimentos', rotulo: 'Nascimentos (365 dias)' },
  { tabela: 'transferencias', rotulo: 'Transferências (90 dias)' },
  { tabela: 'pastos_disponiveis', rotulo: 'Pastos para transferência', esconderSeZero: true },
  { tabela: 'pasture_assessments', rotulo: 'Avaliações de pasto', esconderSeZero: true },
  { tabela: 'confinement_data', rotulo: 'Confinamento', esconderSeZero: true },
  { tabela: 'replacement_data', rotulo: 'Reposição', esconderSeZero: true },
  { tabela: 'entradas_planejadas', rotulo: 'Plano tático (entradas)', esconderSeZero: true },
];

export interface LinhaDeContagem {
  tabela: TabelaDoPacote;
  rotulo: string;
  /** `null` = conjunto ausente no pacote ("faltando"), diferente de 0 (vazio). */
  quantidade: number | null;
}

/** Linhas de contagem a exibir para o pacote (sem os opcionais zerados). */
export function montarContagens(contagens: MetaEscopo['contagens'] | undefined): LinhaDeContagem[] {
  return CONJUNTOS_DO_CAMPO.map(({ tabela, rotulo, esconderSeZero }) => ({
    tabela,
    rotulo,
    quantidade: contagens?.[tabela] ?? (TABELAS_OPCIONAIS_DO_PACOTE.has(tabela) ? null : 0),
    esconderSeZero,
  }))
    .filter((l) => !(l.esconderSeZero && (l.quantidade ?? 0) === 0))
    .map(({ tabela, rotulo, quantidade }) => ({ tabela, rotulo, quantidade }));
}

// ─── Mensagens da atualização ───────────────────────────────────────────────

export const MENSAGEM_SUCESSO = 'Pronto! Dados salvos no aparelho.';
export const MENSAGEM_COM_PENDENCIAS = 'Dados baixados, mas ainda falta algo para sair. Veja a lista acima.';

export type MotivoDeFalha =
  | 'sem-internet'
  | 'sem-sessao'
  | 'em-andamento'
  | 'erro'
  | 'pacote-suspeito'
  | 'sem-espaco';

/** Texto para o peão quando o download do pacote não deu certo. */
export function mensagemDeFalha(motivo: MotivoDeFalha): string {
  switch (motivo) {
    case 'sem-internet':
      return 'Sem internet. Conecte-se ao Wi-Fi da sede e tente de novo.';
    case 'sem-sessao':
      return 'Sua sessão expirou. Entre de novo com internet.';
    case 'em-andamento':
      return 'Os dados já estão sendo baixados. Aguarde terminar.';
    case 'pacote-suspeito':
      return MENSAGEM_PACOTE_VAZIO;
    case 'sem-espaco':
      return 'O aparelho está sem espaço para guardar os dados. Envie os lançamentos pendentes, libere espaço no celular e baixe de novo. Os dados que já estavam no aparelho foram mantidos.';
    case 'erro':
    default:
      return 'Não foi possível baixar os dados. Os dados que já estavam no aparelho foram mantidos.';
  }
}

// ─── Hooks pequenos ─────────────────────────────────────────────────────────

/** Hora atual, atualizada a cada minuto (para "Dados de X atrás"). */
export function useAgora(intervaloMs = 60_000): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), intervaloMs);
    return () => clearInterval(id);
  }, [intervaloMs]);
  return agora;
}

/** `appEstaInstalado()` que acompanha a troca de modo (ex.: o peão instalou o app). */
export function useAppInstalado(): boolean {
  const [instalado, setInstalado] = useState(() => appEstaInstalado());
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    let consulta: MediaQueryList;
    try {
      consulta = window.matchMedia('(display-mode: standalone)');
    } catch {
      return;
    }
    if (typeof consulta?.addEventListener !== 'function') return;
    const aoMudar = () => setInstalado(appEstaInstalado());
    consulta.addEventListener('change', aoMudar);
    return () => consulta.removeEventListener('change', aoMudar);
  }, []);
  return instalado;
}
