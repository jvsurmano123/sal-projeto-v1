import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { decidirEmailDoConvite, type AlvoDoConvite } from '../acesso/convite.ts';
import { decidirRegiao } from './regiao.ts';

const autor = (equipeMaxima: UsuarioParaAutorizar['equipeMaxima']): UsuarioParaAutorizar => ({
  id: 'autor',
  vinculos: [],
  equipeMaxima,
});

const PEDIDO = { tipo: 'criar', id: 'regiao-1', nome: '  Norte  ' } as const;

describe('B1 · só a diretoria cria e renomeia região', () => {
  it('a diretoria cria com o nome sem espaços nas pontas', () => {
    expect(decidirRegiao(autor(['diretoria']), PEDIDO)).toEqual({
      ok: true,
      valor: { tipo: 'criar', id: 'regiao-1', nome: 'Norte' },
    });
  });

  it('gestor, diretoria técnica e suporte são recusados antes de gravar', () => {
    for (const papel of ['gestor', 'diretoria_tecnica', 'suporte', 'consultor'] as const) {
      expect(decidirRegiao(autor([papel]), { ...PEDIDO, tipo: 'renomear' })).toEqual({
        ok: false,
        erro: { codigo: 'acao_fora_do_papel_na_equipe' },
      });
    }
  });

  it('quem não está ativo na equipe não gere região', () => {
    expect(decidirRegiao(autor([]), PEDIDO)).toEqual({ ok: false, erro: { codigo: 'acao_fora_do_papel_na_equipe' } });
  });

  it('nome só com espaços é recusado', () => {
    expect(decidirRegiao(autor(['diretoria']), { ...PEDIDO, nome: '   ' })).toEqual({
      ok: false,
      erro: { codigo: 'nome_obrigatorio' },
    });
  });
});

describe('B1 · D-950 · recusas na hora do convite da Máxima', () => {
  const MAXIMA: AlvoDoConvite = { tipo: 'maxima', papel: 'consultor', regiaoId: 'r1' };
  const FAZENDA: AlvoDoConvite = { tipo: 'fazenda', fazendaId: 'f1', perfil: 'vaqueiro', retiros: [] };

  it('e-mail de quem já está ativo na equipe é recusado', () => {
    expect(decidirEmailDoConvite(MAXIMA, 'na_equipe')).toEqual({ ok: false, erro: { codigo: 'ja_na_equipe' } });
  });

  it('e-mail de usuário de fazenda é recusado', () => {
    expect(decidirEmailDoConvite(MAXIMA, 'fazenda')).toEqual({ ok: false, erro: { codigo: 'usuario_de_fazenda' } });
  });

  it('e-mail livre passa, e o convite de fazenda não é afetado', () => {
    expect(decidirEmailDoConvite(MAXIMA, 'livre').ok).toBe(true);
    expect(decidirEmailDoConvite(FAZENDA, 'na_equipe').ok).toBe(true);
  });
});
