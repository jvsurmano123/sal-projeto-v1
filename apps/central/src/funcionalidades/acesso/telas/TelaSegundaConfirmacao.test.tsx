import { CODIGO_DO_AUTENTICADOR_EM_MEMORIA, CODIGOS_DE_RESERVA_EM_MEMORIA } from '@central/aplicacao/testes';
import { paraInstante } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, CONSULTOR_DE_TESTE } from '../../../app/cenarioDeTeste';

const DIRETORIA_TECNICA = 'usuario-diretoria-tecnica';
const SEM_APP_LIGADO = { segundoFator: { autenticadorConfirmado: false } } as const;
const SO_COM_A_SENHA = { segundoFator: { autenticadorConfirmado: true } } as const;

function comSessaoDe(usuarioId: string) {
  return {
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId } },
    papeis: { [CONSULTOR_DE_TESTE.usuarioId]: ['consultor'], [DIRETORIA_TECNICA]: ['diretoria_tecnica'] },
  } as const;
}

async function entrarComEmailESenha() {
  fireEvent.change(await screen.findByLabelText('E-mail ou usuário'), { target: { value: CONSULTOR_DE_TESTE.email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: CONSULTOR_DE_TESTE.senha } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

async function digitarCodigo(codigo: string) {
  fireEvent.change(await screen.findByLabelText('Código do app autenticador'), { target: { value: codigo } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
}

describe('D-740 · T-004 · configurar com QR code e confirmar com o primeiro código', () => {
  it('sem app ligado, depois do e-mail e senha o consultor lê o QR code, confirma e vê os 8 códigos de reserva uma vez', async () => {
    abrirCentral(SEM_APP_LIGADO);
    await entrarComEmailESenha();

    expect(await screen.findByRole('heading', { name: 'Ligar o app autenticador' })).toBeTruthy();
    expect(await screen.findByRole('img', { name: /QR code para ligar o app autenticador/ })).toBeTruthy();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Código de 6 números que aparece no app'), {
      target: { value: CODIGO_DO_AUTENTICADOR_EM_MEMORIA },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(await screen.findByRole('heading', { name: 'Guarde os códigos de reserva' })).toBeTruthy();
    const lista = screen.getByRole('list', { name: 'Códigos de reserva' });
    expect(
      within(lista)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(CODIGOS_DE_RESERVA_EM_MEMORIA);
    expect(screen.getByText(/Eles aparecem só agora/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Já guardei os códigos' }));

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
    expect(screen.queryByText(CODIGOS_DE_RESERVA_EM_MEMORIA[0] ?? '')).toBeNull();
  });

  it('primeiro código errado não liga o app e diz como resolver', async () => {
    const { segundoFator } = abrirCentral({ ...SEM_APP_LIGADO, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    fireEvent.change(await screen.findByLabelText('Código de 6 números que aparece no app'), {
      target: { value: '000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Abra o app autenticador');
    expect(segundoFator.autenticadorConfirmado()).toBe(false);
  });
});

describe('D-740 · diretoria técnica e consultor não passam do login sem o segundo fator', () => {
  it.each([
    ['consultor', CONSULTOR_DE_TESTE.usuarioId],
    ['diretoria técnica', DIRETORIA_TECNICA],
  ])(
    '%s com sessão só com a senha vê a Segunda confirmação em qualquer página da Central',
    async (_papel, usuarioId) => {
      abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(usuarioId), caminho: '/fazendas/serra-dourada' });

      expect(await screen.findByRole('heading', { name: 'Segunda confirmação' })).toBeTruthy();
      expect(screen.queryByRole('heading', { name: 'Página não encontrada' })).toBeNull();
      expect(screen.queryByRole('heading', { name: 'Central Máxima' })).toBeNull();
    },
  );

  it('o consultor entra com e-mail e senha e só chega ao início depois do código do app', async () => {
    abrirCentral(SO_COM_A_SENHA);
    await entrarComEmailESenha();

    expect(await screen.findByRole('heading', { name: 'Segunda confirmação' })).toBeTruthy();
    await digitarCodigo('123 456');

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
  });

  it('a tela tem o que a prancheta T-004 mostra: sobretítulo, texto, campo, confiar no aparelho, dica e as duas ações', async () => {
    abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    expect(await screen.findByText('Só equipe Máxima')).toBeTruthy();
    expect(screen.getByText(/pedimos o código do app autenticador \(Google Authenticator, Authy…\)/)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Confiar neste aparelho por 30 dias' })).toBeTruthy();
    expect(
      screen.getByText(/Primeira vez\? Mostramos um QR code para ligar o app e 8 códigos de reserva/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Usar um código de reserva' })).toBeTruthy();
  });

  it('"Confiar neste aparelho por 30 dias" fica guardado para a pessoa', async () => {
    const { confianca } = abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Confiar neste aparelho por 30 dias' }));
    await digitarCodigo(CODIGO_DO_AUTENTICADOR_EM_MEMORIA);

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
    expect(Object.keys(confianca.confiancas())).toEqual([CONSULTOR_DE_TESTE.usuarioId]);
  });
});

describe('D-740 · T-004 · código errado mostra o erro com como resolver; 5 erros seguidos pedem novo login', () => {
  it('código errado diz o que fazer e quantas tentativas restam', async () => {
    abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    await digitarCodigo('654321');

    const aviso = await screen.findByRole('alert');
    expect(aviso.textContent).toContain('Código errado');
    expect(aviso.textContent).toContain('Abra o app autenticador, confira o código da Central Máxima');
    expect(aviso.textContent).toContain('Restam 4 tentativas');
  });

  it('código incompleto pede os 6 números sem gastar tentativa', async () => {
    abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    await digitarCodigo('1234');

    expect(screen.getByText('Digite os 6 números que aparecem no app autenticador.')).toBeTruthy();
    expect(screen.getByLabelText('Código do app autenticador').getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('o 5º código errado seguido encerra a sessão e leva à tela de entrar pedindo novo login', async () => {
    const { autenticador, roteador } = abrirCentral({
      ...SO_COM_A_SENHA,
      ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId),
      caminho: '/campo',
    });

    for (let tentativa = 1; tentativa <= 4; tentativa += 1) {
      await digitarCodigo('654321');
      const restam = 5 - tentativa;
      await screen.findByText(new RegExp(restam === 1 ? 'Resta 1 tentativa' : `Restam ${String(restam)} tentativas`));
    }
    await digitarCodigo('654321');

    expect(await screen.findByRole('heading', { name: 'Entre de novo' })).toBeTruthy();
    expect(screen.getByText(/Foram 5 códigos errados seguidos/)).toBeTruthy();
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
    expect(roteador.state.location.search).toBe('?motivo=codigos_errados&voltar=%2Fcampo');
  });

  it('um código certo zera a contagem de erros', async () => {
    const { roteador } = abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    await digitarCodigo('654321');
    await screen.findByText(/Restam 4 tentativas/);
    await digitarCodigo(CODIGO_DO_AUTENTICADOR_EM_MEMORIA);

    expect(await screen.findByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/');
  });
});

describe('D-740 · T-004 · usar um código de reserva', () => {
  it('com um código de reserva válido, desliga o app perdido e pede para ligar um novo com o QR code', async () => {
    const { segundoFator } = abrirCentral({
      segundoFator: { autenticadorConfirmado: true, codigosDeReserva: CODIGOS_DE_RESERVA_EM_MEMORIA },
      ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Usar um código de reserva' }));
    expect(screen.getByRole('heading', { name: 'Código de reserva' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Código de reserva'), { target: { value: 'k7m2p-9x4qr' } });
    fireEvent.click(screen.getByRole('button', { name: 'Usar código de reserva' }));

    expect(await screen.findByRole('heading', { name: 'Ligar o app autenticador' })).toBeTruthy();
    expect(segundoFator.codigosDeReservaUsados()).toEqual(['K7M2P9X4QR']);
  });

  it('código de reserva errado diz como resolver; voltar leva ao código do app', async () => {
    abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    fireEvent.click(await screen.findByRole('button', { name: 'Usar um código de reserva' }));
    fireEvent.change(screen.getByLabelText('Código de reserva'), { target: { value: 'AAAAA-BBBBB' } });
    fireEvent.click(screen.getByRole('button', { name: 'Usar código de reserva' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Confira se digitou um dos 8 códigos');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para o código do app' }));
    expect(screen.getByRole('heading', { name: 'Segunda confirmação' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('código de reserva incompleto mostra o formato esperado', async () => {
    abrirCentral({ ...SO_COM_A_SENHA, ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId) });

    fireEvent.click(await screen.findByRole('button', { name: 'Usar um código de reserva' }));
    fireEvent.click(screen.getByRole('button', { name: 'Usar código de reserva' }));

    expect(screen.getByText(/Digite as 10 letras e números do código de reserva/)).toBeTruthy();
  });
});

describe('DESIGN.md §13 · estados da segunda confirmação', () => {
  it('sem sinal para conferir o segundo fator, mostra a falha com Tentar novamente', async () => {
    abrirCentral({
      segundoFator: { falhaAoLer: { codigo: 'sem_conexao' } },
      ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId),
    });

    expect(await screen.findByRole('heading', { name: 'Não deu para conferir o seu acesso' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('com o aparelho de confiança, a confirmação antiga não pede o código de novo', async () => {
    abrirCentral({
      segundoFator: { autenticadorConfirmado: true, confirmadoEm: paraInstante(Date.parse('2026-11-25T15:00:00Z')) },
      confiancas: { [CONSULTOR_DE_TESTE.usuarioId]: paraInstante(Date.parse('2026-12-20T00:00:00Z')) },
      ...comSessaoDe(CONSULTOR_DE_TESTE.usuarioId),
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Central Máxima' })).toBeTruthy();
    });
  });
});
