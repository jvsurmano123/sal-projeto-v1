import { falha, sucesso } from '@central/dominio';
import { cleanup, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProvedorDeCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { abrirCentral } from '../../../app/cenarioDeTeste';
import type { PreferenciasDaConta } from '@central/aplicacao';
import { CartaoDosCanaisDeAviso } from './PreferenciasDaConta.tsx';

function abrirComServicos(lerServicos: PreferenciasDaConta['lerServicos']) {
  const { casosDeUso } = abrirCentral();
  cleanup();
  const acesso = { ...casosDeUso.acesso, preferencias: { ...casosDeUso.acesso.preferencias, lerServicos } };
  render(
    <ProvedorDeCasosDeUso casosDeUso={{ ...casosDeUso, acesso }}>
      <CartaoDosCanaisDeAviso origem="banco" />
    </ProvedorDeCasosDeUso>,
  );
}

describe('D-963 · os canais de aviso nunca mostram canais de exemplo como se fossem da conta', () => {
  it('se a leitura dos canais falha, a tela diz que não confirmou, sem inventar e-mail ligado', async () => {
    abrirComServicos(() => Promise.resolve(falha({ codigo: 'sem_conexao' })));
    expect(await screen.findByText(/Não foi possível confirmar os canais externos/)).toBeTruthy();
    expect(screen.queryByText(/Avisos dentro da Central e por e-mail/)).toBeNull();
  });

  it('com a leitura real, a tela cita só os canais ligados de verdade', async () => {
    abrirComServicos(() =>
      Promise.resolve(sucesso({ servicos: { email: false, push: true, whatsapp: false }, temEmail: true })),
    );
    expect(await screen.findByText('Avisos dentro da Central e por push.')).toBeTruthy();
  });
});
