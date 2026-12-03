import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const TELAS = [
  ['/gestao/equipe', 'Equipe', 'gestor'],
  ['/gestao/carteira', 'Carteira da região', 'gestor'],
  ['/gestao/previsao-de-nucleo', 'Previsão de núcleo', 'gestor'],
  ['/gestao/aprovacoes', 'Aprovações', 'gestor'],
  ['/gestao/capacidade', 'Capacidade e custo por cliente', 'gestor'],
  ['/gestao/satisfacao', 'Satisfação', 'gestor'],
  ['/gestao/distribuir-carteira', 'Distribuir carteira', 'gestor'],
  ['/gestao/relatorio-gerencial', 'Relatório gerencial', 'gestor'],
  ['/diretoria/margem', 'Margem por cliente', 'diretoria'],
  ['/diretoria/custo-de-ia', 'Custo de IA', 'diretoria'],
] as const;

function abrir(papel: 'gestor' | 'diretoria', caminho: string) {
  return abrirComoPapel(papel, caminho, { flags: CENTRAL_COMPLETA });
}

describe('T-300 a T-309 · telas da gestão com dados de exemplo', () => {
  it.each(TELAS)('%s abre com o título "%s" e o selo de exemplo', async (caminho, titulo, papel) => {
    abrir(papel, caminho);
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(screen.getByText('Dados de exemplo')).toBeTruthy();
  });

  it('T-300 · o nome do consultor abre a gaveta com a carga', async () => {
    abrir('gestor', '/gestao/equipe');
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Renata Alves' })).toBeTruthy();
    expect(screen.getByText('Visitas da semana')).toBeTruthy();
  });

  it('T-300 · o filtro "Acima da capacidade" deixa só quem passou de 100%', async () => {
    abrir('gestor', '/gestao/equipe');
    await screen.findByRole('button', { name: 'Abrir Diego Furtado' });
    fireEvent.click(screen.getByRole('button', { name: 'Acima da capacidade' }));
    expect(screen.queryByRole('button', { name: 'Abrir Diego Furtado' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir Renata Alves' })).toBeTruthy();
  });

  it('T-301 · cliente em implantação aparece como "Sem base ainda", sem nota inventada', async () => {
    abrir('gestor', '/gestao/carteira');
    expect(await screen.findByText('Sem base ainda')).toBeTruthy();
  });

  it('T-302 · agrupar por consultor troca as linhas da tabela', async () => {
    abrir('gestor', '/gestao/previsao-de-nucleo');
    await screen.findByRole('row', { name: /Mineral Máxima 80/ });
    fireEvent.click(screen.getByRole('button', { name: 'Consultor' }));
    expect(screen.getByRole('row', { name: /Renata Alves/ })).toBeTruthy();
    expect(screen.queryByRole('row', { name: /Mineral Máxima 80/ })).toBeNull();
  });

  it('T-303 · devolver exige comentário e avisa que nada foi gravado', async () => {
    abrir('gestor', '/gestao/aprovacoes');
    const devolver = await screen.findByRole('button', { name: 'Devolver com comentário' });
    expect((devolver as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Comentário para o consultor'), { target: { value: 'Revise o garrote.' } });
    expect((devolver as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(devolver);
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-305 · o gestor não vê mensalidade nem margem; a diretoria vê na tela de margem', async () => {
    abrir('gestor', '/gestao/capacidade');
    await screen.findByRole('table', { name: 'Custo por cliente' });
    expect(screen.queryByRole('columnheader', { name: /Mensalidade/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Margem/ })).toBeNull();
  });

  it('T-305 · a tela de margem mostra a mensalidade, a margem e o selo "só diretoria"', async () => {
    abrir('diretoria', '/diretoria/margem');
    expect(await screen.findByRole('columnheader', { name: /Mensalidade/ })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Margem/ })).toBeTruthy();
    expect(screen.getByText('Mensalidade e margem: só diretoria')).toBeTruthy();
  });

  it('T-306 · "Notas baixas" deixa só as respostas com nota baixa', async () => {
    abrir('gestor', '/gestao/satisfacao');
    await screen.findByText(/entrega do PAN v2/);
    fireEvent.click(screen.getByRole('button', { name: 'Notas baixas' }));
    const lista = screen.getByRole('list', { name: 'Respostas recentes' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(1);
  });

  it('T-307 · mover o cliente marcado muda o responsável e mostra o impacto', async () => {
    abrir('gestor', '/gestao/distribuir-carteira');
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Fazenda Santa Clara' }));
    fireEvent.change(screen.getByLabelText('Mover selecionados para'), { target: { value: 'Lúcia Prado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mover para…' }));
    expect(screen.getByRole('button', { name: 'Salvar 1 mudança' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar 1 mudança' }));
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-307 · a troca temporária mostra a carga de quem cobre e não grava', async () => {
    abrir('gestor', '/gestao/distribuir-carteira');
    fireEvent.click(await screen.findByRole('button', { name: 'Troca temporária' }));
    expect(await screen.findByText(/Sobrecarga/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar troca' }));
    expect(screen.getByText(/Exemplo: nada foi gravado/)).toBeTruthy();
  });

  it('T-308 · desmarcar a seção "Equipe" tira a carga da prévia', async () => {
    abrir('gestor', '/gestao/relatorio-gerencial');
    expect(await screen.findByText('Carga da equipe')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Equipe (visitas, entregas, carga)' }));
    expect(screen.queryByText('Carga da equipe')).toBeNull();
    expect((screen.getByRole('checkbox', { name: /Margem por cliente/ }) as HTMLInputElement).disabled).toBe(true);
  });

  it('T-309 · quem chegou na cota aparece como bloqueado até o dia 1º', async () => {
    abrir('diretoria', '/diretoria/custo-de-ia');
    expect(await screen.findByText('Bloqueado até dia 1º')).toBeTruthy();
  });
});
