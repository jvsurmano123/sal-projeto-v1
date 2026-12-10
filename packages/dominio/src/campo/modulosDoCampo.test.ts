import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, usuarioDoCampo } from '../testes/index.ts';
import { modulosDoCampo, retirosDoUsuario } from './modulosDoCampo.ts';

const RETIROS = [{ id: I.retiroNorte }, { id: 'retiro-sul' }];

describe('D-058 · módulos que cada perfil vê na grade do campo', () => {
  it('suplementador vê só distribuição, batida, estoque e ações', () => {
    expect(modulosDoCampo(usuarioDoCampo('suplementador'), I.fazenda, RETIROS)).toEqual(
      expect.arrayContaining(['batida', 'estoque']),
    );
    expect(modulosDoCampo(usuarioDoCampo('suplementador'), I.fazenda, RETIROS)).not.toContain('rebanho');
  });

  it('vaqueiro não vê batida nem estoque', () => {
    const modulos = modulosDoCampo(usuarioDoCampo('vaqueiro'), I.fazenda, RETIROS);
    expect(modulos).toContain('rebanho');
    expect(modulos).not.toContain('batida');
    expect(modulos).not.toContain('estoque');
  });

  it('só leitura não lança nada', () => {
    expect(modulosDoCampo(usuarioDoCampo('leitura'), I.fazenda, RETIROS)).toEqual([]);
  });

  it('E1 · D-948 · o consultor vê a visita e quem é da fazenda não vê', () => {
    const consultor = {
      id: I.usuario,
      vinculos: [{ papel: 'consultor_responsavel' as const, fazendaId: I.fazenda }],
      equipeMaxima: [],
    };
    expect(modulosDoCampo(consultor, I.fazenda, RETIROS)).toContain('visita');
    expect(modulosDoCampo(usuarioDoCampo('admin'), I.fazenda, RETIROS)).not.toContain('visita');
  });

  it('quem não tem vínculo com a fazenda não vê módulo nenhum', () => {
    expect(modulosDoCampo(usuarioDoCampo('admin'), 'outra-fazenda', RETIROS)).toEqual([]);
  });

  it('D-716 · com a exceção desligada, o módulo some da grade mesmo no perfil que o veria', () => {
    const vaqueiroSemRebanho = usuarioDoCampo('vaqueiro', [I.retiroNorte], { lancar_rebanho: 'desliga' });
    const modulos = modulosDoCampo(vaqueiroSemRebanho, I.fazenda, RETIROS);

    expect(modulos).not.toContain('rebanho');
    expect(modulos).toContain('pasto');
  });

  it('D-716 · ligar uma exceção mostra o módulo que o perfil não veria', () => {
    const vaqueiroComBatida = usuarioDoCampo('vaqueiro', [I.retiroNorte], { lancar_batida: 'liga' });

    expect(modulosDoCampo(vaqueiroComBatida, I.fazenda, RETIROS)).toContain('batida');
  });

  it('D-057 · capataz lança só nos retiros dele', () => {
    expect(retirosDoUsuario(usuarioDoCampo('capataz', [I.retiroNorte]), I.fazenda, RETIROS)).toEqual([I.retiroNorte]);
    expect(retirosDoUsuario(usuarioDoCampo('gerente'), I.fazenda, RETIROS)).toHaveLength(2);
  });

  it('D-058 · vaqueiro não lança distribuição, mas tem os retiros onde lança rebanho', () => {
    expect(retirosDoUsuario(usuarioDoCampo('vaqueiro'), I.fazenda, RETIROS)).toHaveLength(2);
  });

  it('só leitura não tem retiro de trabalho', () => {
    expect(retirosDoUsuario(usuarioDoCampo('leitura'), I.fazenda, RETIROS)).toEqual([]);
  });
});
