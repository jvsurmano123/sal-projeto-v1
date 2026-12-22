import type { AcaoDoCampo, FatoDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarGeradorDeIdEmMemoria,
  criarLancamentosEmMemoria,
  criarRelogioEmMemoria,
} from '../../testes/index.ts';
import type { GravacaoDoLancamento } from './portas.ts';
import { criarRegistrarLancamento } from './registrarLancamento.ts';

const EM = '2026-12-21T13:00:00Z';
const ACAO: AcaoDoCampo = {
  id: 'acao-1',
  retiroId: null,
  titulo: 'Limpar o cocho',
  detalhe: null,
  area: 'nutricao',
  prioridade: 'media',
  prazo: '2026-12-30',
  responsavelId: 'gerente',
  origem: 'visita',
  situacao: 'feita',
  feitaEm: '2026-12-20',
};
const VALIDAR: FatoDoCampo = { tipo: 'acao_validada', payload: { acaoId: ACAO.id, visitaId: null, em: EM } };

function reabrir(motivo: string): FatoDoCampo {
  return { tipo: 'acao_reaberta', payload: { acaoId: ACAO.id, visitaId: 'visita-1', motivo, em: EM } };
}

function comPapel(papel: 'consultor_responsavel' | 'gestor_regiao'): UsuarioParaAutorizar {
  return { id: `pessoa-${papel}`, equipeMaxima: [], vinculos: [{ papel, fazendaId: IDS_DO_CAMPO.fazenda }] };
}

function montar(acao: Partial<AcaoDoCampo> = {}) {
  const guardados = criarLancamentosEmMemoria({ ...pacoteDoCampoDeTeste(), acoes: [{ ...ACAO, ...acao }] });
  const gravacoes: Array<GravacaoDoLancamento> = [];
  const registrar = criarRegistrarLancamento({
    lancamentos: {
      ...guardados,
      gravar: (gravacao) => {
        gravacoes.push(gravacao);
        return guardados.gravar(gravacao);
      },
    },
    autores: criarAutoresDoCampoEmMemoria({}),
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
  });
  const enviar = (fato: FatoDoCampo, usuario = comPapel('consultor_responsavel')) =>
    registrar({ usuario, aparelhoId: 'celular-a', segredoHash: 'a'.repeat(64), lancamento: lancamentoDeTeste(fato) });
  return { enviar, gravacoes };
}

describe('SAA-267 · placar 10 · decidir a ação pelo campo no servidor', () => {
  it('a validação aceita leva ao banco só o efeito de validar', async () => {
    const { enviar, gravacoes } = montar();

    expect(await enviar(VALIDAR)).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(gravacoes).toMatchObject([
      { agregados: [`acao:${ACAO.id}`], efeitos: { acoesFeitas: [], acoesValidadas: [{ id: ACAO.id }] } },
    ]);
  });

  it('validar a que outro aparelho já validou é aceito sem efeito', async () => {
    const { enviar, gravacoes } = montar({ validadaEm: '2026-12-20' });

    expect(await enviar(VALIDAR)).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(gravacoes).toMatchObject([{ efeitos: { acoesValidadas: [] } }]);
  });

  it('a reabertura leva o motivo ao banco', async () => {
    const { enviar, gravacoes } = montar();

    expect(await enviar(reabrir('Faltou um lado'))).toMatchObject({ ok: true, valor: { situacao: 'aceito' } });
    expect(gravacoes).toMatchObject([{ efeitos: { acoesReabertas: [{ id: ACAO.id, motivo: 'Faltou um lado' }] } }]);
  });

  it.each([
    { nome: 'reabrir sem motivo', acao: {}, fato: reabrir(' '), codigo: 'motivo_obrigatorio' },
    {
      nome: 'reabrir a já validada',
      acao: { validadaEm: '2026-12-20' },
      fato: reabrir('Faltou'),
      codigo: 'acao_ja_validada',
    },
    {
      nome: 'validar a que ninguém fez',
      acao: { situacao: 'aberta' as const, feitaEm: null },
      fato: VALIDAR,
      codigo: 'acao_nao_feita',
    },
  ])('$nome vai para revisão com a causa, sem efeito e sem travar a fila', async ({ acao, fato, codigo }) => {
    const { enviar, gravacoes } = montar(acao);

    expect(await enviar(fato)).toMatchObject({
      ok: true,
      valor: { situacao: 'em_revisao', causaDaRevisao: { codigo } },
    });
    expect(gravacoes).toMatchObject([{ efeitos: null }]);
  });

  it('o gestor da região não decide a ação pelo campo', async () => {
    const { enviar, gravacoes } = montar();

    expect(await enviar(VALIDAR, comPapel('gestor_regiao'))).toMatchObject({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil' },
    });
    expect(gravacoes).toHaveLength(0);
  });
});
