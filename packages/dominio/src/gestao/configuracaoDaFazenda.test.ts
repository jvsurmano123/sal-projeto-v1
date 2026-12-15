import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import {
  decidirConfiguracaoDaFazenda,
  sacosPorViagem,
  type ComandoDaConfiguracaoDaFazenda,
  type ConfiguracaoDaFazenda,
} from './configuracaoDaFazenda.ts';

const AGORA = '2026-12-03T12:00:00.000Z';
const FAZENDA = 'fazenda-1';
const ADMIN: UsuarioParaAutorizar = {
  id: 'admin',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', perfil: 'admin', fazendaId: FAZENDA, retiros: [] }],
};
const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', perfil: 'gerente', fazendaId: FAZENDA, retiros: [] }],
};
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
};
const SECUNDARIO: UsuarioParaAutorizar = {
  ...CONSULTOR,
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA }],
};
const DE_FORA: UsuarioParaAutorizar = { id: 'fora', equipeMaxima: [], vinculos: [] };
const por = (autor: UsuarioParaAutorizar) => ({ autor, agora: AGORA });
const codigo = (resultado: Resultado<unknown, { readonly codigo: string }>) =>
  resultado.ok ? 'ok' : resultado.erro.codigo;

function salvar(pesoDoSacoKg: number | null, capacidadeDoVeiculoKg: number | null): ComandoDaConfiguracaoDaFazenda {
  return { tipo: 'salvar', configuracao: { fazendaId: FAZENDA, pesoDoSacoKg, capacidadeDoVeiculoKg } };
}

const GRAVADA: ConfiguracaoDaFazenda = {
  id: FAZENDA,
  fazendaId: FAZENDA,
  versao: 1,
  pesoDoSacoKg: 30,
  capacidadeDoVeiculoKg: 6000,
};

describe('T-284 · configuração da fazenda', () => {
  it('a primeira gravação do admin cria a versão 1 com o id da fazenda', () => {
    expect(decidirConfiguracaoDaFazenda(null, salvar(30, 6000), por(ADMIN))).toEqual({ ok: true, valor: GRAVADA });
  });

  it('o consultor responsável também grava e cada gravação avança a versão', () => {
    const decidida = decidirConfiguracaoDaFazenda(GRAVADA, salvar(40, null), por(CONSULTOR));
    expect(decidida).toEqual({
      ok: true,
      valor: { ...GRAVADA, versao: 2, pesoDoSacoKg: 40, capacidadeDoVeiculoKg: null },
    });
  });

  it('gerente e consultor secundário não configuram; quem não tem vínculo também não', () => {
    expect(codigo(decidirConfiguracaoDaFazenda(GRAVADA, salvar(30, 6000), por(GERENTE)))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirConfiguracaoDaFazenda(GRAVADA, salvar(30, 6000), por(SECUNDARIO)))).toBe(
      'acao_fora_do_perfil',
    );
    expect(codigo(decidirConfiguracaoDaFazenda(null, salvar(30, 6000), por(DE_FORA)))).toBe(
      'sem_vinculo_com_a_fazenda',
    );
  });

  it('peso do saco e capacidade fora da faixa são recusados; vazio fica sem base', () => {
    expect(codigo(decidirConfiguracaoDaFazenda(null, salvar(0, 6000), por(ADMIN)))).toBe('peso_do_saco_fora_da_faixa');
    expect(codigo(decidirConfiguracaoDaFazenda(null, salvar(101, 6000), por(ADMIN)))).toBe(
      'peso_do_saco_fora_da_faixa',
    );
    expect(codigo(decidirConfiguracaoDaFazenda(null, salvar(30, 100_001), por(ADMIN)))).toBe(
      'capacidade_do_veiculo_fora_da_faixa',
    );
    expect(codigo(decidirConfiguracaoDaFazenda(null, salvar(null, null), por(ADMIN)))).toBe('ok');
  });

  it('não troca a fazenda de uma configuração já gravada', () => {
    const outra = { ...GRAVADA, fazendaId: 'fazenda-2' };
    expect(codigo(decidirConfiguracaoDaFazenda(outra, salvar(30, 6000), por(ADMIN)))).toBe(
      'configuracao_de_outra_fazenda',
    );
  });
});

describe('E8 · equivalente em sacos da capacidade do veículo', () => {
  it('conta só os sacos inteiros que cabem na capacidade em kg', () => {
    expect(sacosPorViagem(1000, 25)).toBe(40);
    expect(sacosPorViagem(1010, 25)).toBe(40);
  });

  it('sem capacidade ou sem peso do saco, não inventa número', () => {
    expect(sacosPorViagem(null, 25)).toBeNull();
    expect(sacosPorViagem(1000, null)).toBeNull();
    expect(sacosPorViagem(1000, 0)).toBeNull();
  });
});
