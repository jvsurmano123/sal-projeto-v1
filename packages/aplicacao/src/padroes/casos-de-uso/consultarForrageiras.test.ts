import { describe, expect, it } from 'vitest';
import {
  ANGOLA,
  DIRETORIA_TECNICA,
  montarCenarioDosPadroes,
  publicarForrageirasDoNucleo,
  publicarPadraoDoNucleo,
  TABELA_DO_NUCLEO,
  tabelaComBraquiarao,
} from '../../testes/cenarioDosPadroes.ts';
import { criarConsultarForrageiras, suporteDaForrageira } from './consultarForrageiras.ts';

async function montar() {
  const cenario = montarCenarioDosPadroes();
  await publicarPadraoDoNucleo(cenario);
  return {
    cenario,
    consultarForrageiras: criarConsultarForrageiras({ padroes: cenario.padroes, forrageiras: cenario.forrageiras }),
  };
}

describe('D-913 · D-911 · consultarForrageiras: tabela por forrageira com o suporte calculado', () => {
  it('calcula o suporte águas · seca do braquiarão com a OF do padrão de manejo vigente (caso dourado CD-03)', async () => {
    const { cenario, consultarForrageiras } = await montar();
    await publicarForrageirasDoNucleo(cenario);

    const consultado = await consultarForrageiras();

    if (!consultado.ok) throw new Error('consulta falhou');
    expect(consultado.valor).toMatchObject({ versao: 1, vigenteDesde: '2027-01-10', versaoDoManejo: 1 });
    const suporte = consultado.valor.linhas[0]?.suporte;
    if (suporte === undefined || suporte === 'sem_suporte') throw new Error('braquiarão sem suporte');
    expect([Math.round(suporte.nasAguas), Math.round(suporte.naSeca)]).toEqual([600, 605]);
    expect(consultado.valor.documento).toEqual(cenario.forrageiras.documento());
  });

  it('T-602 · lê a versão publicada mesmo com rascunho aberto, e entrega o rascunho para o editor', async () => {
    const { cenario, consultarForrageiras } = await montar();
    await publicarForrageirasDoNucleo(cenario);
    const rascunho = tabelaComBraquiarao({ producaoPotencial: 12_000 });
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: rascunho });

    const consultado = await consultarForrageiras();

    expect(consultado.ok && consultado.valor.linhas.map((linha) => linha.parametros.producaoPotencial)).toEqual([
      11_000, 9_000,
    ]);
    expect(consultado.ok && consultado.valor.documento.rascunho).toEqual({ conteudo: rascunho, baseadoNa: 1 });
  });

  it('recusa antes de a tabela de forrageiras ter versão publicada, mesmo com rascunho', async () => {
    const { cenario, consultarForrageiras } = await montar();
    await cenario.editarForrageiras({ usuario: DIRETORIA_TECNICA, tabela: TABELA_DO_NUCLEO });

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'forrageiras_sem_versao_publicada' } });
  });

  it('recusa quando o padrão de manejo não tem versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarForrageirasDoNucleo(cenario);
    const consultarForrageiras = criarConsultarForrageiras({
      padroes: cenario.padroes,
      forrageiras: cenario.forrageiras,
    });

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'padrao_sem_versao_publicada' } });
  });

  it('devolve a falha de conexão ao ler as forrageiras', async () => {
    const { cenario, consultarForrageiras } = await montar();
    cenario.forrageiras.falharAoLer({ codigo: 'sem_conexao' });

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('T-602 · D-911 · suporteDaForrageira: o editor recalcula o suporte da linha do rascunho', () => {
  it('linha com célula inválida fica sem suporte e a válida tem suporte', async () => {
    const { cenario, consultarForrageiras } = await montar();
    await publicarForrageirasDoNucleo(cenario);
    const consultado = await consultarForrageiras();
    if (!consultado.ok) throw new Error('consulta falhou');

    const invalida = { ...ANGOLA.parametros, diferimento: 9_500 };

    expect(suporteDaForrageira(invalida, consultado.valor.manejo)).toBe('sem_suporte');
    expect(suporteDaForrageira(ANGOLA.parametros, consultado.valor.manejo)).not.toBe('sem_suporte');
  });
});
