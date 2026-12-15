import { describe, expect, it } from 'vitest';
import { autorizar, type PerfilDaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { PapelDaMaxima } from '../autorizacao/papeisDaMatriz.ts';
import { excecoesQueValem, permissoesDoDono, permissoesEfetivas, type ExcecaoDePermissao } from '../gestao/equipe.ts';
import { excecoesParaAutorizar } from '../gestao/excecoesParaAutorizar.ts';
import tabela from './paridade/casosDoPbc.json' with { type: 'json' };

type Caso = {
  readonly papel: string;
  readonly excecao: string;
  readonly vinculo: string;
  readonly aal: string;
  readonly ve: boolean;
  readonly origem: string;
};

const FAZENDA = 'fazenda-do-pbc';
const PERFIS_DA_FAZENDA: ReadonlyArray<PerfilDaFazenda> = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];
const PAPEIS_DA_MAXIMA: ReadonlyArray<PapelDaMaxima> = [
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
];
const DONOS_COM_PERFIL: Readonly<Record<string, PerfilDaFazenda>> = {
  dono_admin: 'admin',
  dono_capataz: 'capataz',
  socio_admin: 'admin',
};
const SOCIOS_SEM_DONO: Readonly<Record<string, PerfilDaFazenda>> = { socio_gerente: 'gerente' };
const EXCECOES: ReadonlyArray<'nenhuma' | 'liga' | 'desliga'> = ['nenhuma', 'liga', 'desliga'];
const AAL: ReadonlyArray<'aal2' | 'aal1'> = ['aal2', 'aal1'];

const CASOS: ReadonlyArray<Caso> = tabela.casos;

function ehPerfilDaFazenda(papel: string): papel is PerfilDaFazenda {
  return PERFIS_DA_FAZENDA.some((conhecido) => conhecido === papel);
}

function ehPapelDaMaxima(papel: string): papel is PapelDaMaxima {
  return PAPEIS_DA_MAXIMA.some((conhecido) => conhecido === papel);
}

function excecoesDaLinha(caso: Caso): ReadonlyArray<ExcecaoDePermissao> {
  if (caso.excecao === 'nenhuma') return [];
  if (caso.excecao !== 'liga' && caso.excecao !== 'desliga') throw new Error(`exceção desconhecida: ${caso.excecao}`);
  return [{ permissao: 'ver_pbc', estado: caso.excecao }];
}

function excecoesDoCaso(caso: Caso): ReadonlyArray<ExcecaoDePermissao> {
  return excecoesQueValem(excecoesDaLinha(caso), caso.papel.startsWith('socio_') ? 'socio' : 'nao_socio');
}

function autorDoCaso(caso: Caso): UsuarioParaAutorizar {
  const semVinculo: UsuarioParaAutorizar = { id: 'pessoa', equipeMaxima: [], vinculos: [] };
  if (caso.papel === 'sem_vinculo' || caso.papel === 'suporte') return semVinculo;
  if (caso.papel === 'dono_cliente') {
    return { id: 'pessoa', equipeMaxima: [], vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }] };
  }
  if (ehPapelDaMaxima(caso.papel)) {
    return { id: 'pessoa', equipeMaxima: [], vinculos: [{ papel: caso.papel, fazendaId: FAZENDA }] };
  }
  const perfilDoDono = DONOS_COM_PERFIL[caso.papel];
  if (perfilDoDono !== undefined) {
    const naFazenda = caso.vinculo === 'ativo' ? vinculosDoPerfil(caso, perfilDoDono) : [];
    return { id: 'pessoa', equipeMaxima: [], vinculos: [...naFazenda, { papel: 'dono_cliente', fazendaId: FAZENDA }] };
  }
  const perfil = SOCIOS_SEM_DONO[caso.papel] ?? caso.papel;
  if (!ehPerfilDaFazenda(perfil)) throw new Error(`papel desconhecido na tabela: ${caso.papel}`);
  if (caso.vinculo !== 'ativo') return semVinculo;
  return { id: 'pessoa', equipeMaxima: [], vinculos: vinculosDoPerfil(caso, perfil) };
}

function vinculosDoPerfil(caso: Caso, perfil: PerfilDaFazenda): UsuarioParaAutorizar['vinculos'] {
  return [
    {
      papel: 'usuario_fazenda',
      fazendaId: FAZENDA,
      perfil,
      retiros: [],
      excecoes: excecoesParaAutorizar(excecoesDoCaso(caso)),
    },
  ];
}

function permissoesDaCasca(caso: Caso): ReadonlyArray<string> | undefined {
  if (DONOS_COM_PERFIL[caso.papel] !== undefined) {
    return permissoesDoDono(caso.vinculo === 'ativo' ? excecoesDoCaso(caso) : []);
  }
  const perfil = SOCIOS_SEM_DONO[caso.papel] ?? (ehPerfilDaFazenda(caso.papel) ? caso.papel : undefined);
  if (perfil !== undefined && caso.vinculo === 'ativo') return permissoesEfetivas(perfil, excecoesDoCaso(caso));
  return undefined;
}

function veNoDominio(caso: Caso): boolean {
  const permitido = autorizar(autorDoCaso(caso), { tipo: 'ver_pbc_e_entregas' }, { id: FAZENDA }).ok;
  if (!permitido) return false;
  return !ehPapelDaMaxima(caso.papel) || caso.aal === 'aal2';
}

describe('B6.1.1 · paridade executável de quem vê PBC e documentos', () => {
  for (const caso of CASOS) {
    it(`${caso.papel} ${caso.excecao} ${caso.vinculo} ${caso.aal}: ${caso.ve ? 'vê' : 'não vê'}`, () => {
      expect(veNoDominio(caso)).toBe(caso.ve);
      const daCasca = permissoesDaCasca(caso);
      if (daCasca !== undefined) expect(daCasca.includes('ver_pbc')).toBe(caso.ve);
    });
  }

  it('a tabela cobre todo papel, exceção, vínculo e segundo fator aplicável', () => {
    const esperados = [
      ...PERFIS_DA_FAZENDA.flatMap((papel) =>
        EXCECOES.flatMap((excecao) => ['ativo', 'inativo'].map((vinculo) => `${papel}|${excecao}|${vinculo}|aal2`)),
      ),
      ...PAPEIS_DA_MAXIMA.flatMap((papel) => AAL.map((aal) => `${papel}|nenhuma|ativo|${aal}`)),
      'suporte|nenhuma|ativo|aal2',
      'suporte|nenhuma|ativo|aal1',
      ...[...Object.keys(DONOS_COM_PERFIL), ...Object.keys(SOCIOS_SEM_DONO)].flatMap((papel) =>
        EXCECOES.flatMap((excecao) => ['ativo', 'inativo'].map((vinculo) => `${papel}|${excecao}|${vinculo}|aal2`)),
      ),
      'dono_cliente|nenhuma|ativo|aal2',
      'sem_vinculo|nenhuma|inativo|aal2',
    ].sort();
    const naTabela = CASOS.map((caso) => `${caso.papel}|${caso.excecao}|${caso.vinculo}|${caso.aal}`).sort();

    expect(naTabela).toEqual(esperados);
  });

  it('toda linha cita a decisão que dá o esperado', () => {
    const semOrigem = CASOS.filter((caso) => caso.origem.trim() === '').map(
      (caso) => `${caso.papel} ${caso.excecao} ${caso.vinculo} ${caso.aal}`,
    );

    expect(semOrigem).toEqual([]);
  });
});
