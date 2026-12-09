import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { IDS_DO_CAMPO as I, usuarioDoCampo } from '../testes/index.ts';
import { acoesVisiveis } from './acoesVisiveis.ts';
import type { AcaoDoCampo } from './pacoteDoCampo.ts';

const OUTRA_PESSOA = '00000000-0000-4000-8018-000000000099';

function acao(id: string, retiroId: string | null, responsavelId = OUTRA_PESSOA): AcaoDoCampo {
  return {
    id,
    retiroId,
    titulo: id,
    detalhe: null,
    area: 'pastagem',
    prioridade: 'media',
    prazo: '2026-12-10',
    responsavelId,
    origem: 'avulsa',
    situacao: 'aberta',
    feitaEm: null,
  };
}

const NORTE = acao('norte', I.retiroNorte);
const SUL = acao('sul', I.retiroSul);
const MINHA = acao('minha', I.retiroSul, I.usuario);
const SEM_RETIRO = acao('sem-retiro', null);
const TODAS = [NORTE, SUL, MINHA, SEM_RETIRO];

const dono: UsuarioParaAutorizar = {
  id: OUTRA_PESSOA,
  vinculos: [{ papel: 'dono_cliente', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

const consultor: UsuarioParaAutorizar = {
  id: OUTRA_PESSOA,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: ['consultor'],
};

describe('D-955 · ações visíveis por perfil', () => {
  it('dono, admin e gerente veem todas as ações da fazenda', () => {
    expect(acoesVisiveis(dono, I.fazenda, TODAS)).toHaveLength(TODAS.length);
    expect(acoesVisiveis(usuarioDoCampo('admin'), I.fazenda, TODAS)).toHaveLength(TODAS.length);
    expect(acoesVisiveis(usuarioDoCampo('gerente'), I.fazenda, TODAS)).toHaveLength(TODAS.length);
    expect(acoesVisiveis(consultor, I.fazenda, TODAS)).toHaveLength(TODAS.length);
  });

  it('o capataz vê as dos retiros dele e as atribuídas a ele', () => {
    const capataz = usuarioDoCampo('capataz', [I.retiroNorte]);
    expect(acoesVisiveis(capataz, I.fazenda, TODAS).map(({ id }) => id)).toEqual(['norte', 'minha']);
  });

  it('o funcionário vê só as atribuídas a ele', () => {
    for (const perfil of ['vaqueiro', 'suplementador', 'leitura'] as const) {
      expect(acoesVisiveis(usuarioDoCampo(perfil), I.fazenda, TODAS).map(({ id }) => id)).toEqual(['minha']);
    }
  });

  it('sem vínculo com a fazenda não vê nenhuma', () => {
    expect(acoesVisiveis(usuarioDoCampo('admin', [I.retiroNorte]), 'outra-fazenda', TODAS)).toEqual([]);
  });

  it('ação sem retiro só aparece para o responsável e para quem vê tudo', () => {
    expect(acoesVisiveis(usuarioDoCampo('capataz', [I.retiroNorte]), I.fazenda, [SEM_RETIRO])).toEqual([]);
    expect(acoesVisiveis(usuarioDoCampo('admin'), I.fazenda, [SEM_RETIRO])).toHaveLength(1);
  });
});
