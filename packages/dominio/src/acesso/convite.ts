import type { PapelNaEquipeMaxima } from '../autorizacao/acessoACentral.ts';
import type { PerfilDaFazenda, UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { DONOS_DA_FAZENDA, exigirPapel, type RecusaDoComando } from '../gestao/registro.ts';

export const VALIDADE_DO_CONVITE_EM_DIAS = 7;
export const TAMANHO_MINIMO_DA_SENHA = 8;

const MS_DO_DIA = 86_400_000;
const FORMATO_DO_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const PERFIS_CONVIDAVEIS = ['gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura'] as const;
export const PAPEIS_DA_MAXIMA_CONVIDAVEIS = ['consultor', 'gestor'] as const;

export type PerfilConvidavel = (typeof PERFIS_CONVIDAVEIS)[number] & PerfilDaFazenda;
export type PapelDaMaximaConvidavel = (typeof PAPEIS_DA_MAXIMA_CONVIDAVEIS)[number] & PapelNaEquipeMaxima;

export type AlvoDoConvite =
  | {
      readonly tipo: 'fazenda';
      readonly fazendaId: string;
      readonly perfil: PerfilConvidavel;
      readonly retiros: ReadonlyArray<string>;
    }
  | { readonly tipo: 'maxima'; readonly papel: PapelDaMaximaConvidavel; readonly regiaoId: string };

export type SituacaoDoConvite = 'pendente' | 'aceito' | 'revogado';

export type Convite = {
  readonly id: string;
  readonly versao: number;
  readonly email: string;
  readonly nome: string;
  readonly alvo: AlvoDoConvite;
  readonly criadoPor: string;
  readonly expiraEm: string;
  readonly situacao: SituacaoDoConvite;
};

export type PedidoDeConvite = {
  readonly id: string;
  readonly email: string;
  readonly nome: string;
  readonly alvo: AlvoDoConvite;
};

export type RecusaDoConvite =
  | RecusaDoComando
  | { readonly codigo: 'email_invalido' }
  | { readonly codigo: 'nome_obrigatorio' }
  | { readonly codigo: 'capataz_sem_retiro' }
  | { readonly codigo: 'acao_fora_do_papel_na_equipe' };

export type RecusaDoAceite =
  | { readonly codigo: 'convite_invalido' }
  | { readonly codigo: 'convite_vencido' }
  | { readonly codigo: 'convite_usado' }
  | { readonly codigo: 'convite_revogado' }
  | { readonly codigo: 'senha_curta' }
  | { readonly codigo: 'nome_obrigatorio' };

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

function podeConvidarParaAMaxima(autor: UsuarioParaAutorizar, papel: PapelDaMaximaConvidavel): boolean {
  if (autor.equipeMaxima.includes('diretoria')) return true;
  return papel === 'consultor' && autor.equipeMaxima.includes('gestor');
}

function exigirQuemConvida(
  autor: UsuarioParaAutorizar,
  alvo: AlvoDoConvite,
): Resultado<null, RecusaDoConvite> {
  if (alvo.tipo === 'maxima') {
    return podeConvidarParaAMaxima(autor, alvo.papel)
      ? sucesso(null)
      : falha({ codigo: 'acao_fora_do_papel_na_equipe' });
  }
  const permitido = exigirPapel(autor, alvo.fazendaId, DONOS_DA_FAZENDA);
  return permitido.ok ? sucesso(null) : permitido;
}

export function expiracaoDoConvite(agora: string): string {
  return new Date(Date.parse(agora) + VALIDADE_DO_CONVITE_EM_DIAS * MS_DO_DIA).toISOString();
}

export function decidirNovoConvite(
  pedido: PedidoDeConvite,
  contexto: { readonly autor: UsuarioParaAutorizar; readonly agora: string },
): Resultado<Convite, RecusaDoConvite> {
  const quem = exigirQuemConvida(contexto.autor, pedido.alvo);
  if (!quem.ok) return quem;
  const email = normalizarEmail(pedido.email);
  if (!FORMATO_DO_EMAIL.test(email)) return falha({ codigo: 'email_invalido' });
  if (pedido.nome.trim() === '') return falha({ codigo: 'nome_obrigatorio' });
  if (pedido.alvo.tipo === 'fazenda' && pedido.alvo.perfil === 'capataz' && pedido.alvo.retiros.length === 0) {
    return falha({ codigo: 'capataz_sem_retiro' });
  }
  return sucesso({
    id: pedido.id,
    versao: 1,
    email,
    nome: pedido.nome.trim(),
    alvo: pedido.alvo,
    criadoPor: contexto.autor.id,
    expiraEm: expiracaoDoConvite(contexto.agora),
    situacao: 'pendente',
  });
}

export function decidirValidadeDoConvite(
  convite: Convite | null,
  agora: string,
): Resultado<Convite, RecusaDoAceite> {
  if (convite === null) return falha({ codigo: 'convite_invalido' });
  if (convite.situacao === 'aceito') return falha({ codigo: 'convite_usado' });
  if (convite.situacao === 'revogado') return falha({ codigo: 'convite_revogado' });
  if (Date.parse(convite.expiraEm) <= Date.parse(agora)) return falha({ codigo: 'convite_vencido' });
  return sucesso(convite);
}

export function decidirAceiteDoConvite(
  convite: Convite | null,
  dados: { readonly nome: string; readonly senha: string; readonly agora: string },
): Resultado<Convite, RecusaDoAceite> {
  const valido = decidirValidadeDoConvite(convite, dados.agora);
  if (!valido.ok) return valido;
  if (dados.nome.trim() === '') return falha({ codigo: 'nome_obrigatorio' });
  if (dados.senha.length < TAMANHO_MINIMO_DA_SENHA) return falha({ codigo: 'senha_curta' });
  return valido;
}

export function decidirRevogacaoDoConvite(
  convite: Convite | null,
  autor: UsuarioParaAutorizar,
): Resultado<Convite, RecusaDoConvite> {
  if (convite === null) return falha({ codigo: 'registro_nao_encontrado' });
  if (convite.situacao !== 'pendente') return falha({ codigo: 'situacao_nao_permite' });
  if (convite.criadoPor !== autor.id) {
    const quem = exigirQuemConvida(autor, convite.alvo);
    if (!quem.ok) return quem;
  }
  return sucesso({ ...convite, versao: convite.versao + 1, situacao: 'revogado' });
}
