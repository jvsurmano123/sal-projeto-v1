import { describe, expect, it } from 'vitest';
import { decidirVisita, type Visita } from './visita.ts';
import { FAZENDA, AGORA, daFazenda, daMaxima, por, codigo } from './gestaoDeTeste.ts';

const VISITA: Visita = {
  id: 'v1',
  fazendaId: FAZENDA,
  versao: 1,
  consultorId: 'consultor_responsavel',
  dia: '2026-12-04',
  hora: '07:30',
  objetivo: 'Mensal',
  situacao: 'agendada',
  roteiro: [],
  kmInicial: null,
  kmFinal: null,
  checkinEm: null,
  checkoutEm: null,
  relatorio: '',
  motivo: null,
};

describe('T-102 · T-104 · visita: agendar, check-in, roteiro, check-out e relatório', () => {
  const consultor = por(daMaxima('consultor_responsavel'));

  it('segue o caminho inteiro e avança a versão a cada passo', () => {
    const agendada = decidirVisita(null, { tipo: 'agendar', visita: VISITA }, consultor);
    expect(agendada).toEqual({ ok: true, valor: VISITA });
    const dentro = decidirVisita(VISITA, { tipo: 'fazer_checkin', kmInicial: 100 }, consultor);
    expect(dentro).toMatchObject({ valor: { situacao: 'em_andamento', kmInicial: 100, checkinEm: AGORA, versao: 2 } });
    if (!dentro.ok) throw new Error('check-in recusado');
    const roteiro = [{ item: 'Cocho', resposta: 'ok' as const, observacao: '' }];
    expect(decidirVisita(dentro.valor, { tipo: 'salvar_roteiro', roteiro }, consultor)).toMatchObject({
      valor: { roteiro },
    });
    const fora = decidirVisita(dentro.valor, { tipo: 'fazer_checkout', kmFinal: 186 }, consultor);
    expect(fora).toMatchObject({ valor: { situacao: 'concluida', kmFinal: 186, checkoutEm: AGORA } });
    if (!fora.ok) throw new Error('check-out recusado');
    expect(decidirVisita(fora.valor, { tipo: 'salvar_relatorio', relatorio: 'ok' }, consultor)).toMatchObject({
      valor: { relatorio: 'ok', versao: 4 },
    });
  });

  it('km final menor que o inicial é recusado', () => {
    const dentro: Visita = { ...VISITA, situacao: 'em_andamento', kmInicial: 100, checkinEm: AGORA };
    expect(codigo(decidirVisita(dentro, { tipo: 'fazer_checkout', kmFinal: 99 }, consultor))).toBe(
      'km_final_menor_que_o_inicial',
    );
  });

  it('remarcar e cancelar só antes do check-in, e cancelar pede motivo', () => {
    expect(decidirVisita(VISITA, { tipo: 'remarcar', dia: '2026-12-05', hora: '08:00' }, consultor)).toMatchObject({
      valor: { dia: '2026-12-05', hora: '08:00' },
    });
    expect(codigo(decidirVisita(VISITA, { tipo: 'cancelar', motivo: '' }, consultor))).toBe('motivo_obrigatorio');
    expect(decidirVisita(VISITA, { tipo: 'cancelar', motivo: 'chuva' }, consultor)).toMatchObject({
      valor: { situacao: 'cancelada', motivo: 'chuva' },
    });
    expect(
      codigo(decidirVisita({ ...VISITA, situacao: 'concluida' }, { tipo: 'cancelar', motivo: 'x' }, consultor)),
    ).toBe('situacao_nao_permite');
  });

  it('gestor, fazenda e outro consultor não mexem na visita', () => {
    const agendar = { tipo: 'agendar', visita: VISITA } as const;
    expect(codigo(decidirVisita(null, agendar, por(daMaxima('gestor_regiao'))))).toBe('acao_fora_do_perfil');
    const checkin = { tipo: 'fazer_checkin', kmInicial: 1 } as const;
    expect(codigo(decidirVisita(VISITA, checkin, por(daFazenda('admin'))))).toBe('acao_fora_do_perfil');
    expect(codigo(decidirVisita(VISITA, checkin, por(daMaxima('consultor_secundario'))))).toBe(
      'visita_de_outro_consultor',
    );
    expect(codigo(decidirVisita(null, checkin, consultor))).toBe('registro_nao_encontrado');
  });
});
