import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MATRIZ_PADRAO_DE_PERMISSOES, permissoesEfetivas, type PerfilDaFazenda } from '@central/dominio';

const PASTA_DAS_MIGRATIONS = resolve(__dirname, '../../../../../../supabase/migrations');
const PERFIS_DA_FAZENDA: ReadonlyArray<PerfilDaFazenda> = [
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];
const PAPEIS_DO_VINCULO = [
  'dono_cliente',
  'consultor_responsavel',
  'consultor_secundario',
  'gestor_regiao',
  'diretoria',
  'diretoria_tecnica',
] as const;

function funcaoDoBanco(): string {
  const arquivos = readdirSync(PASTA_DAS_MIGRATIONS)
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .sort();
  const comFuncao = arquivos.filter((arquivo) =>
    readFileSync(join(PASTA_DAS_MIGRATIONS, arquivo), 'utf8').includes('FUNCTION central.ve_pbc_e_entregas'),
  );
  const ultimo = comFuncao.at(-1);
  if (ultimo === undefined) throw new Error('Nenhuma migration define central.ve_pbc_e_entregas.');
  return readFileSync(join(PASTA_DAS_MIGRATIONS, ultimo), 'utf8');
}

function entradasDaLista(conteudo: string, expressao: RegExp): string[] {
  const achado = expressao.exec(conteudo);
  if (achado === null) throw new Error(`A lista ${String(expressao)} não foi encontrada na função do banco.`);
  return [...(achado[1] ?? '').matchAll(/'([a-z_]+)'/g)].map((parte) => parte[1] ?? '').sort();
}

describe('ENG-114 · paridade do ver_pbc entre o SQL e a MATRIZ_PADRAO', () => {
  const sql = funcaoDoBanco();
  const matriz: Readonly<Record<string, string>> = MATRIZ_PADRAO_DE_PERMISSOES.ver_pbc_e_entregas;

  it('os perfis da fazenda com PBC são os mesmos no SQL, na matriz e na equipe', () => {
    const esperados = PERFIS_DA_FAZENDA.filter((perfil) => matriz[perfil] === 'pode').sort();
    expect(entradasDaLista(sql, /uf\.perfil IN \(([^)]*)\)/)).toEqual(esperados);
    for (const perfil of PERFIS_DA_FAZENDA) {
      expect(permissoesEfetivas(perfil, []).includes('ver_pbc')).toBe(matriz[perfil] === 'pode');
    }
  });

  it('os papéis de vínculo com PBC são os mesmos no SQL e na matriz, e o suporte fica de fora', () => {
    const esperados = PAPEIS_DO_VINCULO.filter((papel) => matriz[papel] === 'pode').sort();
    expect(entradasDaLista(sql, /vf\.papel_vinculo IN \(([^)]*)\)/)).toEqual(esperados);
    expect(matriz['suporte']).toBe('nao_pode');
    expect(PAPEIS_DO_VINCULO).not.toContain('suporte');
  });
});
