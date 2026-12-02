import { describe, expect, it } from 'vitest';
import type { PremissaDoLote, UsuarioParaAutorizar } from '@central/dominio';
import {
  ANO_DO_PLANEJAMENTO,
  BOIS_DO_EXEMPLO_DA_SPEC,
  SO_O_PASTO_01,
  montarCenarioDoPlanejamentoForrageiro,
  valorDe,
} from '../../testes/cenarioDoPlanejamentoForrageiro.ts';
import { CONSULTOR_RESPONSAVEL, FAZENDA_EXEMPLO, VAQUEIRO } from '../../testes/fazendaExemplo.ts';

const CASAS = 6;
const RECOMENDACAO = 'Plantar 0,7 ha de milho para silagem e vender os bois até abril.';

const BOIS_ATE_540_KG: PremissaDoLote = {
  loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId,
  curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 540 },
};

function cenarioDoExemplo() {
  return montarCenarioDoPlanejamentoForrageiro({ pastagem: SO_O_PASTO_01, lotes: [BOIS_DO_EXEMPLO_DA_SPEC] });
}

function comando(
  premissas: ReadonlyArray<PremissaDoLote>,
  opcoes: { readonly usuario?: UsuarioParaAutorizar; readonly ano?: number } = {},
) {
  return {
    usuario: opcoes.usuario ?? CONSULTOR_RESPONSAVEL,
    fazenda: FAZENDA_EXEMPLO,
    ano: opcoes.ano ?? ANO_DO_PLANEJAMENTO,
    premissas,
    recomendacao: RECOMENDACAO,
  };
}

describe('spec 0006 F-04 · D-724 · salvarRascunhoDoPlanejamentoForrageiro: premissas por lote no rascunho', () => {
  it('guarda no rascunho o resultado calculado com as premissas editadas e a recomendação do consultor', async () => {
    const cenario = cenarioDoExemplo();

    const documento = valorDe(await cenario.salvarRascunhoDoPlanejamentoForrageiro(comando([BOIS_ATE_540_KG])));

    expect(documento.versoes).toEqual([]);
    expect(documento.rascunho?.baseadoNa).toBeNull();
    expect(documento.rascunho?.conteudo.recomendacao).toBe(RECOMENDACAO);
    expect(documento.rascunho?.conteudo.planejamento.premissas).toEqual([BOIS_ATE_540_KG]);
    expect(await cenario.planejamentos.buscar(FAZENDA_EXEMPLO.id, ANO_DO_PLANEJAMENTO)).toEqual(documento);
  });

  it('peso de venda de 540 kg deixa os bois mais um mês e a demanda das águas conta abril fora da época', async () => {
    const cenario = cenarioDoExemplo();

    const documento = valorDe(await cenario.salvarRascunhoDoPlanejamentoForrageiro(comando([BOIS_ATE_540_KG])));

    const { balanco } = documento.rascunho?.conteudo.planejamento ?? { balanco: undefined };
    expect(balanco?.aguas.demandaEmKgMs).toBeCloseTo(21487.5, CASAS);
    expect(balanco?.seca.demandaEmKgMs).toBeGreaterThan(0);
  });

  it('a consulta seguinte usa as premissas salvas no rascunho', async () => {
    const cenario = cenarioDoExemplo();
    await cenario.salvarRascunhoDoPlanejamentoForrageiro(comando([BOIS_ATE_540_KG]));

    const planejamento = valorDe(
      await cenario.consultarPlanejamentoForrageiro({
        usuario: CONSULTOR_RESPONSAVEL,
        fazenda: FAZENDA_EXEMPLO,
        ano: ANO_DO_PLANEJAMENTO,
      }),
    );

    expect(planejamento.premissas).toEqual([BOIS_ATE_540_KG]);
    expect(planejamento.balanco.seca.demandaEmKgMs).toBeGreaterThan(0);
  });

  it('lote sem premissa informada recebe a sugestão pelo grupo da categoria; premissa de lote que não está ativo some', async () => {
    const cenario = cenarioDoExemplo();

    const documento = valorDe(
      await cenario.salvarRascunhoDoPlanejamentoForrageiro(
        comando([{ loteId: 'lote-ja-vendido', curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 525 } }]),
      ),
    );

    expect(documento.rascunho?.conteudo.planejamento.premissas).toEqual([
      { loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 525 } },
    ]);
  });

  it('lote marcado sem curva mantém o peso de hoje o ano todo', async () => {
    const cenario = cenarioDoExemplo();

    const documento = valorDe(
      await cenario.salvarRascunhoDoPlanejamentoForrageiro(
        comando([{ loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: null }]),
      ),
    );

    const demandaDaSeca = documento.rascunho?.conteudo.planejamento.balanco.seca.demandaEmKgMs;
    expect(demandaDaSeca).toBeCloseTo(20 * 450 * 0.025 * 215, CASAS);
  });

  it('recusa grupo que não está no padrão de manejo e não grava nada', async () => {
    const cenario = cenarioDoExemplo();

    const resultado = await cenario.salvarRascunhoDoPlanejamentoForrageiro(
      comando([{ loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: { grupo: 'Desponte', pesoDeVendaEmQuilos: 525 } }]),
    );

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'grupo_da_curva_desconhecido', loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, grupo: 'Desponte' },
    });
    expect(cenario.planejamentos.guardados).toEqual([]);
  });

  it('cada ano tem o seu documento: salvar 2027 não mexe no rascunho de 2026', async () => {
    const cenario = cenarioDoExemplo();
    const de2026 = valorDe(await cenario.salvarRascunhoDoPlanejamentoForrageiro(comando([BOIS_ATE_540_KG])));

    await cenario.salvarRascunhoDoPlanejamentoForrageiro(comando([], { ano: 2027 }));

    expect(await cenario.planejamentos.buscar(FAZENDA_EXEMPLO.id, ANO_DO_PLANEJAMENTO)).toEqual(de2026);
    expect((await cenario.planejamentos.buscar(FAZENDA_EXEMPLO.id, 2027))?.rascunho?.conteudo.planejamento.ano).toBe(
      2027,
    );
  });

  it('D-352 · quem não é consultor da fazenda não salva o rascunho', async () => {
    const cenario = cenarioDoExemplo();

    const resultado = await cenario.salvarRascunhoDoPlanejamentoForrageiro(
      comando([BOIS_ATE_540_KG], { usuario: VAQUEIRO }),
    );

    expect(resultado).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'editar_planejamento_forrageiro', fazendaId: FAZENDA_EXEMPLO.id },
    });
    expect(cenario.planejamentos.guardados).toEqual([]);
  });

  it('D-724 · duas gravações sobre a mesma revisão: a segunda é recusada e a primeira fica', async () => {
    const cenario = cenarioDoExemplo();
    const salvar = (recomendacao: string) =>
      cenario.salvarRascunhoDoPlanejamentoForrageiro({ ...comando([]), recomendacao, revisao: 0 });

    const [primeira, segunda] = await Promise.all([salvar('Primeira.'), salvar('Segunda.')]);

    expect(primeira.ok && primeira.valor.revisao).toBe(1);
    expect(segunda).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 0 } });
    const guardado = await cenario.planejamentos.buscar(FAZENDA_EXEMPLO.id, ANO_DO_PLANEJAMENTO);
    expect(guardado?.rascunho?.conteudo.recomendacao).toBe('Primeira.');
  });
});
