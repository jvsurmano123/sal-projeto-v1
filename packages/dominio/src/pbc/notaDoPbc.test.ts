import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { autorizarNotaDoPbc, TAMANHO_MAXIMO_DA_NOTA_DO_PBC, validarNotaDoPbc } from './notaDoPbc.ts';

const FAZENDA = 'fazenda-serra';

function usuario(vinculos: UsuarioParaAutorizar['vinculos']): UsuarioParaAutorizar {
  return { id: 'pessoa', vinculos, equipeMaxima: [] };
}

describe('D-165 · quem escreve nota no PBC é a equipe Máxima vinculada à fazenda', () => {
  it.each([
    'consultor_responsavel',
    'consultor_secundario',
    'gestor_regiao',
    'diretoria',
    'diretoria_tecnica',
  ] as const)('%s com vínculo escreve', (papel) => {
    expect(autorizarNotaDoPbc(usuario([{ papel, fazendaId: FAZENDA }]), FAZENDA)).toEqual({
      ok: true,
      valor: { fazendaId: FAZENDA },
    });
  });

  it('D-162 · o dono do cliente lê a nota pública, mas não escreve', () => {
    expect(autorizarNotaDoPbc(usuario([{ papel: 'dono_cliente', fazendaId: FAZENDA }]), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', fazendaId: FAZENDA },
    });
  });

  it('o admin da fazenda não escreve nota no PBC', () => {
    const admin = usuario([{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }]);
    expect(autorizarNotaDoPbc(admin, FAZENDA).ok).toBe(false);
  });

  it('consultor de outra fazenda não escreve', () => {
    expect(autorizarNotaDoPbc(usuario([{ papel: 'consultor_responsavel', fazendaId: 'outra' }]), FAZENDA)).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', fazendaId: FAZENDA },
    });
  });
});

describe('D-165 · a nota é pública ou privada, com texto', () => {
  it('apara o texto e o indicador; indicador vazio vira nota geral', () => {
    expect(validarNotaDoPbc({ texto: '  Lotação na meta.  ', indicador: '  ', visibilidade: 'publica' })).toEqual({
      ok: true,
      valor: { texto: 'Lotação na meta.', indicador: null, visibilidade: 'publica' },
    });
  });

  it('texto vazio é recusado', () => {
    expect(validarNotaDoPbc({ texto: '   ', indicador: null, visibilidade: 'privada' })).toEqual({
      ok: false,
      erro: { codigo: 'nota_do_pbc_invalida', campo: 'texto' },
    });
  });

  it('borda: o texto aceita até o limite e recusa um caractere a mais', () => {
    const noLimite = 'a'.repeat(TAMANHO_MAXIMO_DA_NOTA_DO_PBC);
    expect(validarNotaDoPbc({ texto: noLimite, indicador: null, visibilidade: 'publica' }).ok).toBe(true);
    expect(validarNotaDoPbc({ texto: `${noLimite}a`, indicador: null, visibilidade: 'publica' }).ok).toBe(false);
  });

  it('visibilidade fora de pública e privada é recusada', () => {
    expect(validarNotaDoPbc({ texto: 'Nota.', indicador: null, visibilidade: 'interna' })).toEqual({
      ok: false,
      erro: { codigo: 'nota_do_pbc_invalida', campo: 'visibilidade' },
    });
  });

  it('indicador longo demais é recusado', () => {
    expect(validarNotaDoPbc({ texto: 'Nota.', indicador: 'x'.repeat(121), visibilidade: 'publica' })).toEqual({
      ok: false,
      erro: { codigo: 'nota_do_pbc_invalida', campo: 'indicador' },
    });
  });
});
