import { describe, expect, it } from 'vitest';
import { criarAutenticadorEmMemoria, criarLeitorDoUsuarioEmMemoria } from '../../testes/emMemoria.ts';
import { criarLerUsuarioDaSessao } from './lerUsuarioDaSessao.ts';

const CONSULTORA = {
  id: 'consultora',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'fazenda-exemplo' }],
  equipeMaxima: ['consultor'],
} as const;

function montar(estado: 'ativa' | 'sem_sessao') {
  const autenticador = criarAutenticadorEmMemoria({
    contas: [],
    estadoInicial:
      estado === 'ativa' ? { tipo: 'ativa', sessao: { usuarioId: CONSULTORA.id } } : { tipo: 'sem_sessao' },
  });
  const usuarios = criarLeitorDoUsuarioEmMemoria([CONSULTORA]);
  return { usuarios, lerUsuarioDaSessao: criarLerUsuarioDaSessao({ autenticador, usuarios }) };
}

describe('D-714 · lerUsuarioDaSessao: quem está na sessão, com vínculos e papéis, para autorizar', () => {
  it('devolve o usuário da sessão com os vínculos e os papéis na equipe Máxima', async () => {
    expect(await montar('ativa').lerUsuarioDaSessao()).toEqual({ ok: true, valor: CONSULTORA });
  });

  it('recusa sem sessão', async () => {
    expect(await montar('sem_sessao').lerUsuarioDaSessao()).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });

  it('devolve a falha de conexão ao ler o usuário', async () => {
    const { usuarios, lerUsuarioDaSessao } = montar('ativa');
    usuarios.falharAoLer({ codigo: 'sem_conexao' });

    expect(await lerUsuarioDaSessao()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
