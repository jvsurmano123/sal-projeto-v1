import { describe, expect, it } from 'vitest';
import {
  AGORA,
  CONSULTOR_DE_OUTRA_FAZENDA,
  FAZENDA,
  GERENTE,
  montarCenarioDoCadastro,
  PASTO,
  RESPONSAVEL,
} from '../../testes/cenarioDoCadastro.ts';

const PEDIDO = {
  usuario: RESPONSAVEL,
  fazendaId: FAZENDA,
  pastoId: PASTO,
  inicio: '2026-12-01',
  fim: '2027-04-15',
  motivo: 'vedacao',
} as const;

describe('D-917 · D-331 · registrarVedacao · o pasto vedado sai da conta até o fim', () => {
  it('registra a vedação com início, fim, motivo, autor e hora', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao(PEDIDO);

    expect(registrada.ok).toBe(true);
    expect(cenario.cadastro.vedacoesGuardadas()).toEqual([
      {
        fazendaId: FAZENDA,
        pastoId: PASTO,
        vedacao: { inicio: '2026-12-01', fim: '2027-04-15' },
        motivo: 'vedacao',
        autorId: RESPONSAVEL.id,
        registradaEm: AGORA,
      },
    ]);
  });

  it('registra a reforma do pasto como motivo da vedação', async () => {
    const cenario = montarCenarioDoCadastro();

    await cenario.registrarVedacao({ ...PEDIDO, motivo: 'reforma' });

    expect(cenario.cadastro.vedacoesGuardadas()[0]?.motivo).toBe('reforma');
  });

  it('aceita vedação de um dia só, com fim igual ao início', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, fim: PEDIDO.inicio });

    expect(registrada.ok).toBe(true);
  });

  it('fim antes do início é recusado e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, inicio: '2027-04-15', fim: '2026-12-01' });

    expect(registrada).toEqual({
      ok: false,
      erro: { codigo: 'vedacao_com_fim_antes_do_inicio', inicio: '2027-04-15', fim: '2026-12-01' },
    });
    expect(cenario.cadastro.vedacoesGuardadas()).toEqual([]);
  });

  it('D-331: vedação que se sobrepõe a outra do mesmo pasto é recusada e só a primeira fica', async () => {
    const cenario = montarCenarioDoCadastro();
    await cenario.registrarVedacao(PEDIDO);

    const sobreposta = await cenario.registrarVedacao({ ...PEDIDO, inicio: '2027-03-01', fim: '2027-06-30' });
    const seguinte = await cenario.registrarVedacao({ ...PEDIDO, inicio: '2027-04-16', fim: '2027-06-30' });

    expect(sobreposta).toEqual({ ok: false, erro: { codigo: 'vedacao_sobreposta', pastoId: PASTO } });
    expect(seguinte.ok).toBe(true);
    expect(cenario.cadastro.vedacoesGuardadas().map(({ vedacao }) => vedacao)).toEqual([
      { inicio: '2026-12-01', fim: '2027-04-15' },
      { inicio: '2027-04-16', fim: '2027-06-30' },
    ]);
  });

  it('D-710: dia que não existe no calendário é recusado', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, fim: '2027-02-30' });

    expect(registrada).toEqual({ ok: false, erro: { codigo: 'dia_da_fazenda_invalido', informado: '2027-02-30' } });
  });

  it('pasto inexistente é recusado', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, pastoId: 'pasto-inexistente' });

    expect(registrada).toEqual({
      ok: false,
      erro: { codigo: 'pasto_nao_encontrado', fazendaId: FAZENDA, pastoId: 'pasto-inexistente' },
    });
  });

  it('D-910: no núcleo o perfil da fazenda não registra vedação e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, usuario: GERENTE });

    expect(registrada).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'registrar_vedacao', fazendaId: FAZENDA },
    });
    expect(cenario.cadastro.vedacoesGuardadas()).toEqual([]);
  });

  it('consultor sem vínculo com a fazenda é recusado antes de qualquer leitura', async () => {
    const cenario = montarCenarioDoCadastro();
    cenario.cadastro.falharAoAcessar({ codigo: 'falha_no_servidor' });

    const registrada = await cenario.registrarVedacao({ ...PEDIDO, usuario: CONSULTOR_DE_OUTRA_FAZENDA });

    expect(registrada).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'registrar_vedacao', fazendaId: FAZENDA },
    });
  });
});
