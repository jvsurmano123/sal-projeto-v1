import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  type ContextoDoComando,
  type RecusaDoComando,
} from './registro.ts';

export const TIPOS_DE_PESSOA = ['fisica', 'juridica'] as const;

const DIGITOS_DO_DOCUMENTO: Readonly<Record<(typeof TIPOS_DE_PESSOA)[number], number>> = {
  fisica: 11,
  juridica: 14,
};
const QUEM_CADASTRA_CLIENTE = ['consultor', 'gestor', 'diretoria'] as const;

export const FUSOS_DO_BRASIL = [
  'America/Noronha',
  'America/Belem',
  'America/Fortaleza',
  'America/Recife',
  'America/Araguaina',
  'America/Maceio',
  'America/Bahia',
  'America/Sao_Paulo',
  'America/Campo_Grande',
  'America/Cuiaba',
  'America/Santarem',
  'America/Porto_Velho',
  'America/Boa_Vista',
  'America/Manaus',
  'America/Eirunepe',
  'America/Rio_Branco',
] as const;

export type FusoDoBrasil = (typeof FUSOS_DO_BRASIL)[number];

export type FazendaDoClienteNovo = { readonly fazendaId: string; readonly nome: string; readonly fuso: FusoDoBrasil };

export type ClienteNovo = {
  readonly id: string;
  readonly versao: number;
  readonly nome: string;
  readonly tipoPessoa: (typeof TIPOS_DE_PESSOA)[number];
  readonly documento: string;
  readonly fazendas: ReadonlyArray<FazendaDoClienteNovo>;
  readonly socios: ReadonlyArray<string>;
  readonly consultorId: string;
};

export type ComandoDoClienteNovo = {
  readonly tipo: 'cadastrar';
  readonly cliente: Omit<ClienteNovo, 'versao' | 'consultorId'>;
};

export type RecusaDoClienteNovo =
  | RecusaDoComando
  | { readonly codigo: 'documento_invalido' }
  | { readonly codigo: 'nome_obrigatorio' }
  | { readonly codigo: 'cliente_sem_fazenda' }
  | { readonly codigo: 'fazenda_repetida' }
  | { readonly codigo: 'fuso_invalido' }
  | { readonly codigo: 'socio_sem_nome' }
  | { readonly codigo: 'pessoa_fisica_sem_socios' };

export function apenasDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

export function documentoValido(tipo: ClienteNovo['tipoPessoa'], documento: string): boolean {
  return apenasDigitos(documento).length === DIGITOS_DO_DOCUMENTO[tipo];
}

function recusaDasFazendas(fazendas: ReadonlyArray<FazendaDoClienteNovo>): RecusaDoClienteNovo | null {
  if (fazendas.length === 0) return { codigo: 'cliente_sem_fazenda' };
  if (fazendas.some((fazenda) => estaEmBranco(fazenda.nome))) return { codigo: 'nome_obrigatorio' };
  if (fazendas.some((fazenda) => !FUSOS_DO_BRASIL.includes(fazenda.fuso))) return { codigo: 'fuso_invalido' };
  const nomes = fazendas.map((fazenda) => fazenda.nome.trim().toLowerCase());
  return new Set(nomes).size === nomes.length ? null : { codigo: 'fazenda_repetida' };
}

function recusaDosSocios(cliente: ComandoDoClienteNovo['cliente']): RecusaDoClienteNovo | null {
  if (cliente.socios.some(estaEmBranco)) return { codigo: 'socio_sem_nome' };
  return cliente.tipoPessoa === 'fisica' && cliente.socios.length > 0 ? { codigo: 'pessoa_fisica_sem_socios' } : null;
}

function recusaDoCliente(cliente: ComandoDoClienteNovo['cliente']): RecusaDoClienteNovo | null {
  if (!documentoValido(cliente.tipoPessoa, cliente.documento)) return { codigo: 'documento_invalido' };
  if (estaEmBranco(cliente.nome)) return { codigo: 'nome_obrigatorio' };
  return recusaDasFazendas(cliente.fazendas) ?? recusaDosSocios(cliente);
}

export function decidirClienteNovo(
  atual: ClienteNovo | null,
  comando: ComandoDoClienteNovo,
  { autor }: ContextoDoComando,
): Resultado<ClienteNovo, RecusaDoClienteNovo> {
  if (!autor.equipeMaxima.some((papel) => QUEM_CADASTRA_CLIENTE.some((permitido) => permitido === papel))) {
    return falha({ codigo: 'acao_fora_do_perfil' });
  }
  if (atual !== null) return falha({ codigo: 'situacao_nao_permite' });
  const { cliente } = comando;
  const recusa = recusaDoCliente(cliente);
  if (recusa !== null) return falha(recusa);
  return sucesso({
    ...cliente,
    versao: 1,
    consultorId: autor.id,
    nome: cliente.nome.trim(),
    documento: apenasDigitos(cliente.documento),
    fazendas: cliente.fazendas.map((fazenda) => ({ ...fazenda, nome: fazenda.nome.trim() })),
    socios: cliente.socios.map((socio) => socio.trim()),
  });
}

export type RetiroDaImplantacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly nome: string;
};

export type ComposicaoDoLoteDaImplantacao = {
  readonly categoriaId: string;
  readonly cabecas: number;
  readonly era: string | null;
  readonly eraEstimada: boolean;
  readonly racaId: string | null;
};

export type LoteDaImplantacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly nome: string;
  readonly pastoId: string;
  readonly categoriaId: string;
  readonly cabecas: number;
  readonly composicao: ReadonlyArray<ComposicaoDoLoteDaImplantacao>;
};

export type LoteNovoDaImplantacao = Omit<LoteDaImplantacao, 'versao' | 'composicao'> & {
  readonly composicao?: ReadonlyArray<ComposicaoDoLoteDaImplantacao> | undefined;
};

export type ComandoDaImplantacao =
  | { readonly tipo: 'criar_retiro'; readonly retiro: Omit<RetiroDaImplantacao, 'versao'> }
  | { readonly tipo: 'criar_lote'; readonly lote: LoteNovoDaImplantacao };

export type RecusaDaImplantacao =
  | RecusaDoComando
  | { readonly codigo: 'nome_obrigatorio' }
  | { readonly codigo: 'cabecas_invalidas' }
  | { readonly codigo: 'composicao_incoerente' }
  | { readonly codigo: 'composicao_repetida' }
  | { readonly codigo: 'era_invalida' };

const FORMATO_DA_ERA = /^\d{4}-\d{2}-01$/;
const TAMANHO_DO_DIA = 10;

export function composicaoDoLoteDaImplantacao(
  lote: LoteNovoDaImplantacao,
): ReadonlyArray<ComposicaoDoLoteDaImplantacao> {
  if (lote.composicao !== undefined && lote.composicao.length > 0) {
    return lote.composicao.map((linha) => ({ ...linha, eraEstimada: linha.era === null || linha.eraEstimada }));
  }
  return [{ categoriaId: lote.categoriaId, cabecas: lote.cabecas, era: null, eraEstimada: true, racaId: null }];
}

function cabecasValidas(cabecas: number): boolean {
  return Number.isInteger(cabecas) && cabecas > 0;
}

function recusaDaComposicao(lote: LoteNovoDaImplantacao, hoje: string): RecusaDaImplantacao | null {
  const composicao = composicaoDoLoteDaImplantacao(lote);
  if (!cabecasValidas(lote.cabecas) || composicao.some((linha) => !cabecasValidas(linha.cabecas))) {
    return { codigo: 'cabecas_invalidas' };
  }
  const total = composicao.reduce((soma, linha) => soma + linha.cabecas, 0);
  if (total !== lote.cabecas || composicao[0]?.categoriaId !== lote.categoriaId) {
    return { codigo: 'composicao_incoerente' };
  }
  const chaves = composicao.map((linha) => `${linha.categoriaId}|${linha.era ?? ''}|${linha.racaId ?? ''}`);
  if (new Set(chaves).size !== chaves.length) return { codigo: 'composicao_repetida' };
  const eraRuim = composicao.some(
    (linha) => linha.era !== null && (!FORMATO_DA_ERA.test(linha.era) || linha.era > hoje),
  );
  return eraRuim ? { codigo: 'era_invalida' } : null;
}

type Implantado = RetiroDaImplantacao | LoteDaImplantacao;

function recusaDoItem(comando: ComandoDaImplantacao, hoje: string): RecusaDaImplantacao | null {
  const item = comando.tipo === 'criar_retiro' ? comando.retiro : comando.lote;
  if (estaEmBranco(item.nome)) return { codigo: 'nome_obrigatorio' };
  return comando.tipo === 'criar_lote' ? recusaDaComposicao(comando.lote, hoje) : null;
}

export function decidirImplantacao(
  atual: Implantado | null,
  comando: ComandoDaImplantacao,
  { autor, agora }: ContextoDoComando,
): Resultado<Implantado, RecusaDaImplantacao> {
  const item = comando.tipo === 'criar_retiro' ? comando.retiro : comando.lote;
  const permitido = exigirPapel(autor, item.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (atual !== null) return falha({ codigo: 'situacao_nao_permite' });
  const recusa = recusaDoItem(comando, agora.slice(0, TAMANHO_DO_DIA));
  if (recusa !== null) return falha(recusa);
  if (comando.tipo === 'criar_retiro') return sucesso({ ...comando.retiro, versao: 1, nome: item.nome.trim() });
  const { lote } = comando;
  return sucesso({ ...lote, versao: 1, nome: lote.nome.trim(), composicao: composicaoDoLoteDaImplantacao(lote) });
}
