import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const TELAS = [
  ['/padroes/categorias', 'Categorias animais'],
  ['/padroes/fatores', 'Fatores e tolerâncias'],
  ['/padroes/insumos', 'Insumos e embalagens'],
  ['/padroes/modelos-sanitarios', 'Modelos sanitários'],
  ['/padroes/metas', 'Indicadores de meta e semáforo'],
  ['/padroes/alertas', 'Alertas e prazos'],
  ['/padroes/saude', 'Nota de saúde e tempos padrão'],
  ['/padroes/roteiro-de-visita', 'Roteiro de visita'],
  ['/padroes/recomendacoes', 'Recomendações padrão'],
  ['/padroes/pops', 'Fabricação de proteinado (batida)'],
  ['/padroes/causas-e-racas', 'Causas de morte e raças'],
  ['/padroes/trilha', 'Conhecimento e trilha'],
] as const;

function abrir(caminho: string) {
  return abrirComoPapel('diretoria_tecnica', caminho, { flags: CENTRAL_COMPLETA });
}

describe('T-601 e T-603 a T-613 · editores dos Padrões Máxima com dados de exemplo', () => {
  it.each(TELAS)('%s abre com o título "%s" e o selo de exemplo', async (caminho, titulo) => {
    abrir(caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
  });

  it('T-601 · consumo acima do máximo bloqueia a publicação até ser corrigido', async () => {
    abrir('/padroes/categorias');
    const publicar = await screen.findByRole('button', { name: 'Publicar v8' });
    expect((publicar as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Acima do máx. (3,5 % PV)')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Consumo em % do PV de Boi magro'), { target: { value: '2,4' } });
    expect((publicar as HTMLButtonElement).disabled).toBe(false);
  });

  it('T-601 · publicar mostra o que muda e avisa que nada foi gravado', async () => {
    abrir('/padroes/categorias');
    fireEvent.change(await screen.findByLabelText('Consumo em % do PV de Boi magro'), { target: { value: '2,4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v8' }));
    expect(await screen.findByText(/63 planos publicados/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Publicar v8' }).at(-1) as HTMLElement);
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-603 · máximo menor que o mínimo é inválido e impede a publicação', async () => {
    abrir('/padroes/fatores');
    expect(await screen.findByText('Máx. menor que o mín.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Publicar v4' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('T-604 · "Criar rascunho" abre a edição e publicar não grava nada', async () => {
    abrir('/padroes/insumos');
    fireEvent.click(await screen.findByRole('button', { name: 'Criar rascunho v12' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v12' }));
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-606 · o grupo "Opcionais" avisa que a lista não tem exemplo', async () => {
    abrir('/padroes/metas');
    fireEvent.click(await screen.findByRole('button', { name: /Opcionais/ }));
    expect(screen.getByText(/ainda não têm lista de exemplo/)).toBeTruthy();
  });

  it('T-608 · pesos que não somam 100% bloqueiam a publicação', async () => {
    abrir('/padroes/saude');
    fireEvent.change(await screen.findByLabelText('Peso de Rotina (lançamentos em dia, ações concluídas) em %'), {
      target: { value: '20' },
    });
    expect(screen.getByText(/Soma 105%/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Publicar v3' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('T-609 · editar a pergunta de um item conta como alteração no rascunho', async () => {
    abrir('/padroes/roteiro-de-visita');
    await screen.findByText(/2 alterações/);
    fireEvent.change(screen.getByLabelText('Pergunta'), { target: { value: 'Consumo confere com o PAN' } });
    expect(screen.getByText(/3 alterações/)).toBeTruthy();
  });

  it('T-611 · remover quem vê tira o papel da lista', async () => {
    abrir('/padroes/pops');
    fireEvent.click(await screen.findByRole('button', { name: 'Remover Capataz' }));
    expect(screen.queryByRole('button', { name: 'Remover Capataz' })).toBeNull();
  });

  it('T-612 · a lista só liga e desliga depois de criar o rascunho', async () => {
    abrir('/padroes/causas-e-racas');
    const chave = await screen.findByRole('checkbox', { name: 'Picada de cobra ativa' });
    expect((chave as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Criar rascunho v6' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Picada de cobra ativa' }));
    expect(screen.getByText(/1 alteração/)).toBeTruthy();
  });

  it('T-613 · subir um artigo muda a ordem da trilha', async () => {
    abrir('/padroes/trilha');
    fireEvent.click(await screen.findByRole('button', { name: 'Subir Montar o PAN da seca' }));
    const linhas = screen.getAllByRole('row').map((linha) => linha.textContent ?? '');
    expect(linhas[1]).toContain('Montar o PAN da seca');
  });
});
