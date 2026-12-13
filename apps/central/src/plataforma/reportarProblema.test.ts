import { esquemaDeAbrirChamado, TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 } from '@central/contratos';
import { describe, expect, it } from 'vitest';
import { criarCapturaDaTela, type OpcoesDaCaptura } from './capturaDaTela.ts';
import { aparelhoResumido, criarLeitorDosDadosTecnicos } from './dadosTecnicosDoAparelho.ts';
import { comGuardaDoUltimoErro, criarGuardaDoUltimoErro, resumoDoErro } from './rastreio/ultimoErro.ts';
import { chamadosDaPessoa, corpoDaCaptura, falhaDoChamado } from './supabase/chamadoSupabase.ts';
import { avisosDaPessoa } from './supabase/linhasDoConsultor.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-000000000001';

describe('D-962 · E15 · adaptadores do reportar problema', () => {
  it('a captura vai para guardar-anexo como dono chamado, com o id do chamado', () => {
    expect(corpoDaCaptura({ id: 'a1', chamadoId: ID, jpegBase64: 'AAAA' })).toEqual({
      id: 'a1',
      donoTipo: 'chamado',
      donoId: ID,
      jpegBase64: 'AAAA',
    });
  });

  it('o contrato de abrir-chamado recusa chave fora da lista nos dados técnicos', () => {
    const pedido = {
      chave: ID,
      id: ID,
      rota: '/despesas',
      descricao: 'Travou.',
      dadosTecnicos: { versao: 'v1', aparelho: 'Android', tela: '360×800', conexao: 'online', ultimoErro: null },
    };
    expect(esquemaDeAbrirChamado.safeParse(pedido).success).toBe(true);
    const comToken = { ...pedido, dadosTecnicos: { ...pedido.dadosTecnicos, token: 'x' } };
    expect(esquemaDeAbrirChamado.safeParse(comToken).success).toBe(false);
  });

  it('traduz as falhas da função e lê os chamados com a situação conhecida', () => {
    expect(falhaDoChamado({ codigo: 'sem_conexao' })).toEqual({ codigo: 'sem_conexao' });
    expect(falhaDoChamado({ codigo: 'nao_autenticado' })).toEqual({ codigo: 'sem_permissao' });
    expect(falhaDoChamado({ codigo: 'anexo_grande' })).toEqual({ codigo: 'recusado', motivo: 'anexo_grande' });
    const [lido] = chamadosDaPessoa([
      {
        id: ID,
        situacao: 'respondido',
        descricao: 'Travou.',
        rota: '/despesas',
        criado_em: '2026-12-10T13:00:00Z',
        resposta: 'Resolvido.',
        respondido_em: '2026-12-11T18:30:00Z',
      },
    ]);
    expect(lido).toMatchObject({
      situacao: 'respondido',
      abertoEm: '10/12/2026, 09:00',
      respondidoEm: '11/12/2026, 14:30',
    });
  });

  it('só o aviso de resposta do suporte leva o id do chamado', () => {
    const base = { gravidade: 'info', titulo: 't', texto: 'x', criado_em: '2026-12-10T13:00:00Z', lida_em: null };
    const { avisos } = avisosDaPessoa([
      { ...base, id: 'a', origem: 'resposta_do_suporte', origem_id: ID },
      { ...base, id: 'b', origem: 'alerta', origem_id: 'outro' },
    ]);
    expect(avisos[0]?.chamadoId).toBe(ID);
    expect(avisos[1]).not.toHaveProperty('chamadoId');
  });

  it('resume o aparelho sem o user agent inteiro e lê tela e conexão', () => {
    expect(
      aparelhoResumido(
        'Mozilla/5.0 (Linux; Android 13; SM-A135M) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Android 13 · Chrome 120');
    const ler = criarLeitorDosDadosTecnicos(window, { versao: 'abc', ultimoErro: () => null });
    expect(Object.keys(ler())).toEqual(['versao', 'aparelho', 'tela', 'conexao', 'ultimoErro']);
  });

  it('o último erro guarda só nome e primeira linha da mensagem, com o código do rastreio', async () => {
    const guarda = criarGuardaDoUltimoErro();
    const erro = new TypeError('falhou\n    at stack com dado');
    expect(resumoDoErro(erro)).toBe('TypeError: falhou');
    const rastreio = comGuardaDoUltimoErro({ capturar: () => Promise.resolve('E-42') }, guarda);
    await rastreio.capturar(erro);
    expect(guarda.ler()).toBe('E-42 · TypeError: falhou');
  });

  it('o último erro passa pelo filtro de segredos e tem tamanho limitado', async () => {
    const jwt = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiJ0ZXN0ZSJ9', 'assinatura'].join('.');
    const resumo = resumoDoErro(new Error(`falhou com Bearer ${jwt} senha=segredo-de-teste ${'x'.repeat(400)}`));
    expect(resumo).not.toContain(jwt);
    expect(resumo).not.toContain('segredo-de-teste');
    expect(resumo.length).toBeLessThanOrEqual(160);
    const guarda = criarGuardaDoUltimoErro();
    guarda.guardar(`token=${jwt} ${'y'.repeat(400)}`);
    expect(guarda.ler()).not.toContain(jwt);
    expect(guarda.ler()?.length).toBeLessThanOrEqual(160);
    const rastreio = comGuardaDoUltimoErro({ capturar: () => Promise.resolve('E-7') }, guarda);
    await rastreio.capturar(`access_token=${jwt}`);
    expect(guarda.ler()).toBe('E-7 · [removido]');
  });

  it('a captura reduz escala e qualidade até caber em 2 MiB e devolve nada se não couber', async () => {
    const grande = 'A'.repeat(TAMANHO_MAXIMO_DO_ANEXO_EM_BASE64 + 4);
    const escalas: number[] = [];
    const capturar = criarCapturaDaTela(window, () =>
      Promise.resolve({
        domToJpeg: (_no: Node, opcoes: OpcoesDaCaptura) => {
          escalas.push(opcoes.scale);
          return Promise.resolve(`data:image/jpeg;base64,${escalas.length < 3 ? grande : 'QUJD'}`);
        },
      }),
    );
    expect(await capturar()).toEqual({ jpegBase64: 'QUJD' });
    expect(escalas).toEqual([1, 0.75, 0.5]);
    const falha = criarCapturaDaTela(window, () => Promise.reject(new Error('sem módulo')));
    expect(await falha()).toBeNull();
  });
});
