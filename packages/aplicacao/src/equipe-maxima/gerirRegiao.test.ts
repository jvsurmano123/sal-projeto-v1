import { falha, type UsuarioParaAutorizar } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarRegioesEmMemoria } from '../testes/regioesEmMemoria.ts';
import { criarGerirRegiao } from './gerirRegiao.ts';

const autor = (equipeMaxima: UsuarioParaAutorizar['equipeMaxima']): UsuarioParaAutorizar => ({
  id: 'autor',
  vinculos: [],
  equipeMaxima,
});

function montar() {
  const regioes = criarRegioesEmMemoria([['regiao-norte', 'Norte']]);
  return { regioes, gerir: criarGerirRegiao({ regioes }) };
}

describe('B1 · a diretoria cria e renomeia região', () => {
  it('cria com o nome limpo e devolve o id', async () => {
    const { regioes, gerir } = montar();
    expect(await gerir(autor(['diretoria']), { tipo: 'criar', id: 'regiao-sul', nome: ' Sul ' })).toEqual({
      ok: true,
      valor: { id: 'regiao-sul' },
    });
    expect(regioes.gravados).toEqual([{ tipo: 'criar', autorId: 'autor', id: 'regiao-sul', nome: 'Sul' }]);
  });

  it('renomeia a região que existe', async () => {
    const { regioes, gerir } = montar();
    await gerir(autor(['diretoria']), { tipo: 'renomear', id: 'regiao-norte', nome: 'Norte e Nordeste' });
    expect(regioes.nomes.get('regiao-norte')).toBe('Norte e Nordeste');
  });

  it('o gestor é recusado no domínio, sem chegar ao banco', async () => {
    const { regioes, gerir } = montar();
    expect(await gerir(autor(['gestor']), { tipo: 'criar', id: 'regiao-sul', nome: 'Sul' })).toEqual(
      falha({ codigo: 'acao_fora_do_papel_na_equipe' }),
    );
    expect(regioes.gravados).toEqual([]);
  });

  it('nome repetido é recusado pelo repositório', async () => {
    const { gerir } = montar();
    expect(await gerir(autor(['diretoria']), { tipo: 'criar', id: 'regiao-sul', nome: 'norte' })).toEqual(
      falha({ codigo: 'registro_recusado' }),
    );
  });

  it('renomear região que não existe é registro_nao_encontrado', async () => {
    const { gerir } = montar();
    expect(await gerir(autor(['diretoria']), { tipo: 'renomear', id: 'regiao-x', nome: 'X' })).toEqual(
      falha({ codigo: 'registro_nao_encontrado' }),
    );
  });

  it('nome vazio é nome_obrigatorio', async () => {
    const { gerir } = montar();
    expect(await gerir(autor(['diretoria']), { tipo: 'criar', id: 'regiao-sul', nome: '  ' })).toEqual(
      falha({ codigo: 'nome_obrigatorio' }),
    );
  });
});
