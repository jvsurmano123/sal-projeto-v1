import type { PerfilDaFazenda } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { DONOS_DA_FAZENDA, exigirPapel, type ContextoDoComando, type RecusaDoComando } from './registro.ts';

export const PERMISSOES_DA_FAZENDA = [
  'ver_pbc',
  'ver_valores',
  'aprovar',
  'lancar_cocho',
  'lancar_rebanho',
  'lancar_pasto',
  'lancar_sanitario',
  'lancar_tratos',
  'lancar_batida',
  'lancar_insumo',
] as const;

export type PermissaoDaFazenda = (typeof PERMISSOES_DA_FAZENDA)[number];

export type ExcecaoDePermissao = { readonly permissao: PermissaoDaFazenda; readonly estado: 'liga' | 'desliga' };

export type PessoaDaFazenda = {
  readonly id: string;
  readonly fazendaId: string;
  readonly usuarioId: string;
  readonly versao: number;
  readonly perfil: PerfilDaFazenda;
  readonly retiros: ReadonlyArray<string>;
  readonly excecoes: ReadonlyArray<ExcecaoDePermissao>;
  readonly ativo: boolean;
  readonly outrosAdminsAtivos?: number;
};

export type ComandoDaEquipe =
  | {
      readonly tipo: 'ajustar';
      readonly perfil: PerfilDaFazenda;
      readonly retiros: ReadonlyArray<string>;
      readonly excecoes: ReadonlyArray<ExcecaoDePermissao>;
    }
  | { readonly tipo: 'desativar' }
  | { readonly tipo: 'reativar' };

export type RecusaDaEquipe =
  | RecusaDoComando
  | { readonly codigo: 'nao_muda_o_proprio_acesso' }
  | { readonly codigo: 'capataz_sem_retiro' }
  | { readonly codigo: 'admin_sem_retiro' }
  | { readonly codigo: 'ultimo_admin_da_fazenda' };

const PERMISSOES_PADRAO: Readonly<Record<PerfilDaFazenda, ReadonlyArray<PermissaoDaFazenda>>> = {
  admin: PERMISSOES_DA_FAZENDA,
  gerente: PERMISSOES_DA_FAZENDA,
  capataz: ['lancar_cocho', 'lancar_rebanho', 'lancar_pasto', 'lancar_sanitario', 'lancar_tratos'],
  vaqueiro: ['lancar_rebanho', 'lancar_pasto', 'lancar_sanitario'],
  suplementador: ['lancar_cocho', 'lancar_batida', 'lancar_insumo'],
  leitura: ['ver_pbc'],
};

export function permissoesEfetivas(
  perfil: PerfilDaFazenda,
  excecoes: ReadonlyArray<ExcecaoDePermissao>,
): ReadonlyArray<PermissaoDaFazenda> {
  return PERMISSOES_DA_FAZENDA.filter((permissao) => {
    const excecao = excecoes.find((candidata) => candidata.permissao === permissao);
    return excecao === undefined ? PERMISSOES_PADRAO[perfil].includes(permissao) : excecao.estado === 'liga';
  });
}

export function permissoesDoDono(excecoes: ReadonlyArray<ExcecaoDePermissao>): ReadonlyArray<PermissaoDaFazenda> {
  return PERMISSOES_DA_FAZENDA.filter(
    (permissao) => !excecoes.some((excecao) => excecao.permissao === permissao && excecao.estado === 'desliga'),
  );
}

export const PERMISSOES_QUE_O_SOCIO_NAO_PERDE = [
  'ver_valores',
  'ver_pbc',
  'aprovar',
] as const satisfies ReadonlyArray<PermissaoDaFazenda>;

export type SocioDoCliente = 'socio' | 'nao_socio';

export function excecoesQueValem(
  excecoes: ReadonlyArray<ExcecaoDePermissao>,
  quem: SocioDoCliente,
): ReadonlyArray<ExcecaoDePermissao> {
  if (quem === 'nao_socio') return excecoes;
  return excecoes.filter(
    ({ permissao, estado }) =>
      estado !== 'desliga' || !PERMISSOES_QUE_O_SOCIO_NAO_PERDE.some((imune) => imune === permissao),
  );
}

export function ehPermissaoPadrao(perfil: PerfilDaFazenda, permissao: PermissaoDaFazenda): boolean {
  return PERMISSOES_PADRAO[perfil].includes(permissao);
}

function soAsExcecoesDeVerdade(
  perfil: PerfilDaFazenda,
  excecoes: ReadonlyArray<ExcecaoDePermissao>,
): ReadonlyArray<ExcecaoDePermissao> {
  return excecoes.filter(({ permissao, estado }) => ehPermissaoPadrao(perfil, permissao) !== (estado === 'liga'));
}

function recusaDoAjusteDaEquipe(
  comando: Extract<ComandoDaEquipe, { readonly tipo: 'ajustar' }>,
): RecusaDaEquipe | null {
  if (comando.perfil === 'capataz' && comando.retiros.length === 0) return { codigo: 'capataz_sem_retiro' };
  if (comando.perfil === 'admin' && comando.retiros.length > 0) return { codigo: 'admin_sem_retiro' };
  return null;
}

function aplicarComandoDaEquipe(
  atual: PessoaDaFazenda,
  comando: ComandoDaEquipe,
): Resultado<PessoaDaFazenda, RecusaDaEquipe> {
  const versao = atual.versao + 1;
  if (comando.tipo !== 'ajustar') return sucesso({ ...atual, versao, ativo: comando.tipo === 'reativar' });
  const recusa = recusaDoAjusteDaEquipe(comando);
  if (recusa !== null) return falha(recusa);
  const { perfil, retiros, excecoes } = comando;
  return sucesso({ ...atual, versao, perfil, retiros, excecoes: soAsExcecoesDeVerdade(perfil, excecoes) });
}

const ehAdminAtivo = (pessoa: PessoaDaFazenda) => pessoa.perfil === 'admin' && pessoa.ativo;

export function deixaAFazendaSemAdmin(atual: PessoaDaFazenda, decidida: PessoaDaFazenda): boolean {
  return ehAdminAtivo(atual) && !ehAdminAtivo(decidida) && atual.outrosAdminsAtivos === 0;
}

export function decidirEquipe(
  atual: PessoaDaFazenda | null,
  comando: ComandoDaEquipe,
  { autor }: ContextoDoComando,
): Resultado<PessoaDaFazenda, RecusaDaEquipe> {
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const permitido = exigirPapel(autor, atual.fazendaId, DONOS_DA_FAZENDA);
  if (!permitido.ok) return permitido;
  if (atual.usuarioId === autor.id) return falha({ codigo: 'nao_muda_o_proprio_acesso' });
  const decidida = aplicarComandoDaEquipe(atual, comando);
  if (!decidida.ok) return decidida;
  return deixaAFazendaSemAdmin(atual, decidida.valor) ? falha({ codigo: 'ultimo_admin_da_fazenda' }) : decidida;
}
