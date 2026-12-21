import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const COCHO = `/campo/${I.fazenda}/distribuicao/${I.cochoBuriti}`;

describe('T-511 · lançar distribuição', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('salvar grava um item na fila do aparelho com o payload da distribuição', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }));
    fireEvent.change(screen.getByLabelText('Tinha antes'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Colocou'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reportar problema no cocho' }));
    fireEvent.change(screen.getByLabelText(/Observação/), { target: { value: 'porteira fechada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar · 2 sacos' }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento).toMatchObject({
      tipo: 'distribuicao',
      diaFato: '2026-12-03',
      payload: {
        cochoId: I.cochoBuriti,
        loteId: I.loteGarrotes,
        suplementoId: I.mineral,
        sacos: 2,
        instrucaoSacos: 1,
        modo: 'hoje',
        detalhes: {
          cochoRuim: true,
          reservatorio: { sacosAntes: 3, sacosColocados: 4 },
          observacao: 'porteira fechada',
        },
      },
    });
    expect(item?.situacao).toBe('aguardando_envio');
    expect(await screen.findByText('Salvo · 2 sacos')).toBeTruthy();
  });

  it('com quantidade zero o botão diz o que falta e não grava nada', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('button', { name: 'Menos um saco' }));
    const botao = screen.getByRole('button', { name: 'Informe a quantidade' });
    fireEvent.click(botao);
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('suplemento sem peso do saco bloqueia o botão e explica', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const pacote = {
      ...base,
      cochosDosLotes: base.cochosDosLotes.map((ligacao) => ({ ...ligacao, suplementoId: I.semPeso })),
      pan: [{ categoriaId: I.garrote, mes: 12, suplementoId: I.semPeso, semSuplementacao: false, gCabDia: 100 }],
    };
    const { cofre } = await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte], pacote });
    expect(await screen.findByText(/está sem o peso do saco/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Falta o peso do saco do suplemento' }));
    expect((await cofre.lerFila(I.fazenda)).length).toBe(0);
  });

  it('cocho fora do retiro do capataz não abre', async () => {
    await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroSul] });
    expect(await screen.findByText('Esse cocho não está na rota de hoje')).toBeTruthy();
  });

  it('SAA-25b · quantidade começa vazia; + define 1; − tem aria-disabled; atalho do plano preenche e anuncia', async () => {
    await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    const campo = await screen.findByLabelText('Quantos sacos colocou no cocho?');
    expect(campo).toHaveProperty('value', '');
    expect(campo.getAttribute('inputmode')).toBe('numeric');
    expect(screen.getByRole('button', { name: 'Informe a quantidade' })).toBeTruthy();
    const menos = screen.getByRole('button', { name: 'Menos um saco' });
    expect(menos.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    expect(campo).toHaveProperty('value', '1');
    expect(screen.getByRole('button', { name: 'Salvar · 1 saco' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Menos um saco' }));
    expect(campo).toHaveProperty('value', '0');
    expect(screen.getByRole('button', { name: 'Informe a quantidade' })).toBeTruthy();
    const atalho = screen.getByRole('button', { name: /Do plano: 1 saco · Usar o 1/ });
    expect(atalho.className).toContain('min-h-12');
    fireEvent.click(atalho);
    expect(campo).toHaveProperty('value', '1');
    expect(screen.getByText('Igual ao plano: 1 saco')).toBeTruthy();
    expect(screen.getByText('Quantidade preenchida com o plano: 1 saco')).toBeTruthy();
  });

  it('SAA-25b · reservatório usa 1 coluna no estreito (2 a partir de 380px) e rodapé respeita safe-area', async () => {
    await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('radio', { name: 'Sim' }));
    const grid = screen.getByLabelText('Tinha antes').closest('.grid');
    expect(grid?.className).toContain('grid-cols-1');
    expect(grid?.className).toContain('min-[380px]:grid-cols-2');
    const rodape = screen.getByRole('button', { name: 'Lançar falando' }).parentElement;
    expect(rodape?.className).toContain('pb-[calc(1rem+env(safe-area-inset-bottom))]');
    expect(document.getElementById('conteudo')?.className).toContain('pb-[calc(7.5rem+env(safe-area-inset-bottom))]');
    expect(screen.getByRole('banner').querySelector('p')?.className).toContain('text-base');
  });

  it('SAA-25b · atalho do plano mantém o foco no campo, não duplica a diferença e anuncia de novo', async () => {
    await renderizarNoCampo({ caminho: COCHO, perfil: 'capataz', retiros: [I.retiroNorte] });
    const campo = await screen.findByLabelText('Quantos sacos colocou no cocho?');
    const dica = () => document.getElementById(campo.getAttribute('aria-describedby') ?? '');
    expect(campo.getAttribute('aria-describedby')).not.toBe('dica-do-plano');
    expect(dica()?.textContent).toContain('Do plano: 1 saco');
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menos um saco' }));
    expect(screen.queryByText(/que a instrução/)).toBeNull();
    const atalho = screen.getByRole('button', { name: /Usar o 1/ });
    atalho.focus();
    fireEvent.click(atalho);
    expect(document.activeElement).toBe(campo);
    expect(dica()?.textContent).toContain('Igual ao plano: 1 saco');
    expect(screen.queryByText('Igual à instrução.')).toBeNull();
    expect(screen.getByText('Quantidade preenchida com o plano: 1 saco')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mais um saco' }));
    expect(screen.queryByText('Quantidade preenchida com o plano: 1 saco')).toBeNull();
    expect(screen.getByText(/1 a mais que a instrução/).getAttribute('aria-live')).toBe('polite');
    fireEvent.click(screen.getByRole('button', { name: /Usar o 1/ }));
    expect(screen.getByText('Quantidade preenchida com o plano: 1 saco')).toBeTruthy();
  });
});
