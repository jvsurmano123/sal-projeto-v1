import { describe, expect, it } from 'vitest';
import { VERSAO_REGRA_DO_BALANCO_FORRAGEIRO, type UsuarioParaAutorizar } from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import {
  ANO_DO_PLANEJAMENTO,
  BOIS_DO_EXEMPLO_DA_SPEC,
  SO_O_PASTO_01,
  montarCenarioDoPlanejamentoForrageiro,
  valorDe,
} from '../../testes/cenarioDoPlanejamentoForrageiro.ts';
import {
  CONSULTOR_DE_OUTRA_FAZENDA,
  CONSULTOR_RESPONSAVEL,
  CONSULTOR_SECUNDARIO,
  FAZENDA_EXEMPLO,
} from '../../testes/fazendaExemplo.ts';

const RECOMENDACAO = 'Plantar 0,7 ha de milho para silagem e vender os bois até abril.';
const PREMISSAS = [{ loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 525 } }];

async function montarComRascunho(recomendacao: string | null = RECOMENDACAO) {
  const cenario = montarCenarioDoPlanejamentoForrageiro({ pastagem: SO_O_PASTO_01, lotes: [BOIS_DO_EXEMPLO_DA_SPEC] });
  if (recomendacao !== null) {
    valorDe(
      await cenario.salvarRascunhoDoPlanejamentoForrageiro({
        usuario: CONSULTOR_RESPONSAVEL,
        fazenda: FAZENDA_EXEMPLO,
        ano: ANO_DO_PLANEJAMENTO,
        premissas: PREMISSAS,
        recomendacao,
      }),
    );
  }
  return { ...cenario, gravacoesAntes: cenario.planejamentos.guardados.length };
}

function comando(usuario: UsuarioParaAutorizar = CONSULTOR_RESPONSAVEL) {
  return { usuario, fazenda: FAZENDA_EXEMPLO, ano: ANO_DO_PLANEJAMENTO };
}

describe('D-349 · D-722 · D-724 · D-106 · publicarPlanejamentoForrageiro: versão com resultado, premissas e recomendação', () => {
  it('publica o rascunho como v1, vigente no dia da fazenda dado pelo Relógio, com as versões usadas', async () => {
    const { planejamentos, publicarPlanejamentoForrageiro } = await montarComRascunho();

    const documento = valorDe(await publicarPlanejamentoForrageiro(comando()));

    const [versao] = documento.versoes;
    expect(documento.rascunho).toBeNull();
    expect(versao?.numero).toBe(1);
    expect(versao?.vigenteDesde).toBe(diaDeTeste('2026-02-10'));
    expect(versao?.versoesUsadas).toEqual({
      padroes: [
        { tipo: 'forrageiras', numero: 4 },
        { tipo: 'parametros_manejo', numero: 2 },
        { tipo: 'categorias', numero: 1 },
      ],
      regra: VERSAO_REGRA_DO_BALANCO_FORRAGEIRO,
    });
    expect(await planejamentos.buscar(FAZENDA_EXEMPLO.id, ANO_DO_PLANEJAMENTO)).toEqual(documento);
  });

  it('a versão guarda o resultado por época, as premissas por lote e o texto do consultor', async () => {
    const { publicarPlanejamentoForrageiro } = await montarComRascunho();

    const documento = valorDe(await publicarPlanejamentoForrageiro(comando()));

    const conteudo = documento.versoes[0]?.conteudo;
    expect(conteudo?.recomendacao).toBe(RECOMENDACAO);
    expect(conteudo?.planejamento.premissas).toEqual(PREMISSAS);
    expect(conteudo?.planejamento.balanco.aguas.silagem?.hectares).toBeCloseTo(8001 / 0.33 / 1000 / 40, 6);
  });

  it('D-722 · publicar recalcula o balanço com o rebanho de hoje, não com o número salvo no rascunho', async () => {
    const cenario = await montarComRascunho();
    const doRascunho = cenario.planejamentos.guardados.at(-1)?.documento.rascunho?.conteudo.planejamento.balanco;
    cenario.trocarLotes([]);

    const documento = valorDe(await cenario.publicarPlanejamentoForrageiro(comando()));

    expect(doRascunho?.aguas.demandaEmKgMs).toBeGreaterThan(0);
    expect(documento.versoes[0]?.conteudo.planejamento.balanco.aguas.demandaEmKgMs).toBe(0);
  });

  it('D-349 · editar depois de publicar abre o rascunho baseado na v1, e a v1 não muda', async () => {
    const cenario = await montarComRascunho();
    const publicado = valorDe(await cenario.publicarPlanejamentoForrageiro(comando()));

    const editado = valorDe(
      await cenario.salvarRascunhoDoPlanejamentoForrageiro({
        ...comando(),
        premissas: [{ loteId: BOIS_DO_EXEMPLO_DA_SPEC.loteId, curva: null }],
        recomendacao: 'Revisão da seca: manter os bois até outubro.',
      }),
    );

    expect(editado.rascunho?.baseadoNa).toBe(1);
    expect(editado.versoes).toEqual(publicado.versoes);
  });

  it('D-106 · não publica sem a recomendação escrita pelo consultor', async () => {
    const { planejamentos, gravacoesAntes, publicarPlanejamentoForrageiro } = await montarComRascunho('   ');

    expect(await publicarPlanejamentoForrageiro(comando())).toEqual({
      ok: false,
      erro: { codigo: 'conteudo_invalido', motivo: { codigo: 'recomendacao_vazia' } },
    });
    expect(planejamentos.guardados).toHaveLength(gravacoesAntes);
  });

  it('sem rascunho do ano não há o que publicar', async () => {
    const { publicarPlanejamentoForrageiro } = await montarComRascunho(null);

    expect(await publicarPlanejamentoForrageiro(comando())).toEqual({ ok: false, erro: { codigo: 'sem_rascunho' } });
  });

  it.each([
    ['consultor secundário', CONSULTOR_SECUNDARIO, 'acao_fora_do_perfil'],
    ['consultor de outra fazenda', CONSULTOR_DE_OUTRA_FAZENDA, 'sem_vinculo_com_a_fazenda'],
  ])('%s não publica', async (_papel, usuario, codigo) => {
    const { planejamentos, gravacoesAntes, publicarPlanejamentoForrageiro } = await montarComRascunho();

    const resultado = await publicarPlanejamentoForrageiro(comando(usuario));

    expect(resultado.ok || resultado.erro.codigo).toBe(codigo);
    expect(planejamentos.guardados).toHaveLength(gravacoesAntes);
  });
});
