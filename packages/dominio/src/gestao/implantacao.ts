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

export type FazendaDoClienteNovo = { readonly fazendaId: string; readonly nome: string };

export type ClienteNovo = {
  readonly id: string;
  readonly versao: number;
  readonly nome: string;
  readonly tipoPessoa: (typeof TIPOS_DE_PESSOA)[number];
  readonly documento: string;
  readonly fazendas: ReadonlyArray<FazendaDoClienteNovo>;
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
  | { readonly codigo: 'fazenda_repetida' };

export function apenasDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

export function documentoValido(tipo: ClienteNovo['tipoPessoa'], documento: string): boolean {
  return apenasDigitos(documento).length === DIGITOS_DO_DOCUMENTO[tipo];
}

function recusaDoCliente(cliente: ComandoDoClienteNovo['cliente']): RecusaDoClienteNovo | null {
  if (!documentoValido(cliente.tipoPessoa, cliente.documento)) return { codigo: 'documento_invalido' };
  if (estaEmBranco(cliente.nome)) return { codigo: 'nome_obrigatorio' };
  if (cliente.fazendas.length === 0) return { codigo: 'cliente_sem_fazenda' };
  if (cliente.fazendas.some((fazenda) => estaEmBranco(fazenda.nome))) return { codigo: 'nome_obrigatorio' };
  const nomes = cliente.fazendas.map((fazenda) => fazenda.nome.trim().toLowerCase());
  return new Set(nomes).size === nomes.length ? null : { codigo: 'fazenda_repetida' };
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
  });
}

export type RetiroDaImplantacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly nome: string;
};

export type LoteDaImplantacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly nome: string;
  readonly pastoId: string;
  readonly categoriaId: string;
  readonly cabecas: number;
};

export type ComandoDaImplantacao =
  | { readonly tipo: 'criar_retiro'; readonly retiro: Omit<RetiroDaImplantacao, 'versao'> }
  | { readonly tipo: 'criar_lote'; readonly lote: Omit<LoteDaImplantacao, 'versao'> };

export type RecusaDaImplantacao =
  | RecusaDoComando
  | { readonly codigo: 'nome_obrigatorio' }
  | { readonly codigo: 'cabecas_invalidas' };

type Implantado = RetiroDaImplantacao | LoteDaImplantacao;

function recusaDoItem(comando: ComandoDaImplantacao): RecusaDaImplantacao | null {
  const item = comando.tipo === 'criar_retiro' ? comando.retiro : comando.lote;
  if (estaEmBranco(item.nome)) return { codigo: 'nome_obrigatorio' };
  if (comando.tipo === 'criar_lote' && (!Number.isInteger(comando.lote.cabecas) || comando.lote.cabecas <= 0)) {
    return { codigo: 'cabecas_invalidas' };
  }
  return null;
}

export function decidirImplantacao(
  atual: Implantado | null,
  comando: ComandoDaImplantacao,
  { autor }: ContextoDoComando,
): Resultado<Implantado, RecusaDaImplantacao> {
  const item = comando.tipo === 'criar_retiro' ? comando.retiro : comando.lote;
  const permitido = exigirPapel(autor, item.fazendaId, CONSULTORES_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (atual !== null) return falha({ codigo: 'situacao_nao_permite' });
  const recusa = recusaDoItem(comando);
  if (recusa !== null) return falha(recusa);
  return sucesso({ ...item, versao: 1, nome: item.nome.trim() });
}
