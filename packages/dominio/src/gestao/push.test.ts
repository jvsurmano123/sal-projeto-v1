import { describe, expect, it } from 'vitest';
import {
  destinoDoAvisoNoPush,
  ehDestinoInterno,
  ehTipoDePessoaDoAviso,
  LIMITE_DO_TEXTO_DO_PUSH,
  LIMITE_DO_TITULO_DO_PUSH,
  montarMensagemDePush,
} from './push.ts';

describe('D5 · destino do aviso no push', () => {
  it('leva a pessoa da Máxima à tela do assunto', () => {
    expect(destinoDoAvisoNoPush({ tipo: 'alerta', tipoDaPessoa: 'maxima', fazendaId: null })).toBe('/alertas');
    expect(destinoDoAvisoNoPush({ tipo: 'acao_atribuida_ou_vencendo', tipoDaPessoa: 'maxima', fazendaId: 'f' })).toBe(
      '/acoes',
    );
    expect(destinoDoAvisoNoPush({ tipo: 'extrato_de_despesas', tipoDaPessoa: 'maxima', fazendaId: null })).toBe(
      '/despesas',
    );
    expect(destinoDoAvisoNoPush({ tipo: 'entrega', tipoDaPessoa: 'maxima', fazendaId: null })).toBe('/notificacoes');
  });

  it('leva a pessoa da fazenda aos avisos da fazenda do aviso', () => {
    expect(destinoDoAvisoNoPush({ tipo: 'entrega', tipoDaPessoa: 'fazenda', fazendaId: 'faz 1' })).toBe(
      '/fazenda/faz%201/notificacoes',
    );
  });

  it('sem fazenda ou sem tipo de pessoa abre o início', () => {
    expect(destinoDoAvisoNoPush({ tipo: 'entrega', tipoDaPessoa: 'fazenda', fazendaId: null })).toBe('/');
    expect(destinoDoAvisoNoPush({ tipo: 'entrega', tipoDaPessoa: 'fazenda', fazendaId: '' })).toBe('/');
    expect(destinoDoAvisoNoPush({ tipo: 'entrega', tipoDaPessoa: null, fazendaId: 'f' })).toBe('/');
  });

  it('reconhece o tipo de pessoa', () => {
    expect(ehTipoDePessoaDoAviso('maxima')).toBe(true);
    expect(ehTipoDePessoaDoAviso('outro')).toBe(false);
  });

  it('só aceita destino dentro da Central', () => {
    expect(ehDestinoInterno('/alertas')).toBe(true);
    expect(ehDestinoInterno('//golpe.com')).toBe(false);
    expect(ehDestinoInterno('https://golpe.com')).toBe(false);
    expect(ehDestinoInterno('/\\golpe.com')).toBe(false);
    expect(ehDestinoInterno('/\t/golpe.com')).toBe(false);
    expect(ehDestinoInterno('/\n/golpe.com')).toBe(false);
    expect(ehDestinoInterno('/\r/golpe.com')).toBe(false);
    expect(ehDestinoInterno('/ /golpe.com')).toBe(false);
    expect(ehDestinoInterno('/alertas\u007f')).toBe(false);
    expect(ehDestinoInterno('/fazenda/f%201/notificacoes?aba=1')).toBe(true);
  });

  it('corta título e texto longos e troca destino de fora pelo início', () => {
    const mensagem = montarMensagemDePush({
      titulo: 't'.repeat(300),
      texto: `  ${'x'.repeat(900)}  `,
      destino: 'https://golpe.com',
      etiqueta: 'u1|alerta',
    });
    expect(mensagem.titulo).toHaveLength(LIMITE_DO_TITULO_DO_PUSH);
    expect(mensagem.titulo.endsWith('…')).toBe(true);
    expect(mensagem.texto).toHaveLength(LIMITE_DO_TEXTO_DO_PUSH);
    expect(mensagem.destino).toBe('/');
    expect(mensagem.etiqueta).toBe('u1|alerta');
  });

  it('mantém mensagem curta como veio', () => {
    expect(montarMensagemDePush({ titulo: ' Oi ', texto: 'Tudo certo', destino: '/acoes', etiqueta: 'e' })).toEqual({
      titulo: 'Oi',
      texto: 'Tudo certo',
      destino: '/acoes',
      etiqueta: 'e',
    });
  });
});
