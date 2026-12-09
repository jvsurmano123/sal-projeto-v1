import { describe, expect, it } from 'vitest';
import { ASSUNTO_DO_CONVITE } from '@central/dominio';
import { montarEmailDoConvite } from './modeloDoConvite.ts';

const DADOS = {
  para: 'convidado@fazenda.teste',
  quemConvidou: 'Ana Souza',
  papel: 'Consultor',
  link: 'https://central.maxima.test/convite/token-de-teste',
  expiraEm: '2026-12-16T12:00:00Z',
};

describe('D-947 · modelo do e-mail de convite', () => {
  it('leva quem convidou, papel, link e a validade de 7 dias', () => {
    const mensagem = montarEmailDoConvite(DADOS);

    expect(mensagem.para).toBe(DADOS.para);
    expect(mensagem.assunto).toBe(ASSUNTO_DO_CONVITE);
    expect(mensagem.texto).toContain('Ana Souza');
    expect(mensagem.texto).toContain('como Consultor.');
    expect(mensagem.texto).toContain(DADOS.link);
    expect(mensagem.texto).toContain('vale 7 dias, até 16 de dezembro de 2026');
  });

  it('cita a região quando o convite é da equipe Máxima', () => {
    const mensagem = montarEmailDoConvite({ ...DADOS, regiao: 'Sul' });

    expect(mensagem.texto).toContain('como Consultor, na região Sul.');
  });

  it('não inventa região quando ela não existe', () => {
    const mensagem = montarEmailDoConvite({ ...DADOS, regiao: '   ' });

    expect(mensagem.texto).not.toContain('na região');
  });
});
