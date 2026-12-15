import { falha, sucesso } from '@central/dominio';
import { describe, expect, it, vi } from 'vitest';
import {
  bytesDaChaveBase64Url,
  criarAvisoNoAparelho,
  type InscricaoNoNavegador,
  type NavegadorDoPush,
  type PermissaoDoAparelho,
  type ServidorDoPush,
} from './avisoNoAparelho.ts';

const CHAVE_PUBLICA = 'BAEC';

function inscricao(): InscricaoNoNavegador & { readonly cancelar: ReturnType<typeof vi.fn> } {
  return { endpoint: 'https://push.teste/1', p256dh: 'p', auth: 'a', cancelar: vi.fn(() => Promise.resolve(true)) };
}

function navegador(
  opcoes: {
    readonly iphone?: boolean;
    readonly suporte?: boolean;
    readonly permissao?: PermissaoDoAparelho;
    readonly resposta?: PermissaoDoAparelho;
    readonly atual?: InscricaoNoNavegador | null;
    readonly nova?: InscricaoNoNavegador;
  } = {},
) {
  let permissao = opcoes.permissao ?? 'default';
  const pedir = vi.fn(() => {
    permissao = opcoes.resposta ?? 'granted';
    return Promise.resolve(permissao);
  });
  const inscrever = vi.fn((chave: Uint8Array) => {
    expect([...chave]).toEqual([4, 1, 2]);
    return Promise.resolve(opcoes.nova ?? inscricao());
  });
  const alvo: NavegadorDoPush = {
    ehIphoneSemInstalar: () => opcoes.iphone ?? false,
    temSuporte: () => opcoes.suporte ?? true,
    permissao: () => permissao,
    pedirPermissao: pedir,
    inscricaoAtual: () => Promise.resolve(opcoes.atual ?? null),
    inscrever,
  };
  return { alvo, pedir, inscrever };
}

function servidor(registro: 'ok' | 'falha' = 'ok') {
  const alvo: ServidorDoPush = {
    registrar: vi.fn(() =>
      Promise.resolve(registro === 'ok' ? sucesso(null) : falha({ codigo: 'sem_conexao' as const })),
    ),
    apagar: vi.fn(() => Promise.resolve(sucesso(null))),
  };
  return alvo;
}

describe('D5 · aviso no aparelho pelo navegador', () => {
  it('converte a chave pública base64url em bytes', () => {
    expect([...bytesDaChaveBase64Url('-_8')]).toEqual([251, 255]);
  });

  it('lê a situação: iPhone sem instalar, sem suporte, sem chave, bloqueado, desligado e ligado', async () => {
    const s = servidor();
    expect(
      await criarAvisoNoAparelho({
        navegador: navegador({ iphone: true }).alvo,
        servidor: s,
        chavePublica: CHAVE_PUBLICA,
      }).ler(),
    ).toBe('instalar_no_iphone');
    expect(
      await criarAvisoNoAparelho({
        navegador: navegador({ suporte: false }).alvo,
        servidor: s,
        chavePublica: CHAVE_PUBLICA,
      }).ler(),
    ).toBe('sem_suporte');
    expect(
      await criarAvisoNoAparelho({ navegador: navegador().alvo, servidor: s, chavePublica: undefined }).ler(),
    ).toBe('indisponivel');
    expect(
      await criarAvisoNoAparelho({
        navegador: navegador({ permissao: 'denied' }).alvo,
        servidor: s,
        chavePublica: CHAVE_PUBLICA,
      }).ler(),
    ).toBe('bloqueado');
    expect(
      await criarAvisoNoAparelho({
        navegador: navegador({ permissao: 'granted' }).alvo,
        servidor: s,
        chavePublica: CHAVE_PUBLICA,
      }).ler(),
    ).toBe('desligado');
    expect(
      await criarAvisoNoAparelho({
        navegador: navegador({ permissao: 'granted', atual: inscricao() }).alvo,
        servidor: s,
        chavePublica: CHAVE_PUBLICA,
      }).ler(),
    ).toBe('ligado');
  });

  it('ligar pede a permissão, inscreve com a chave e registra no servidor', async () => {
    const { alvo, pedir, inscrever } = navegador();
    const s = servidor();

    const resultado = await criarAvisoNoAparelho({ navegador: alvo, servidor: s, chavePublica: CHAVE_PUBLICA }).ligar();

    expect(resultado).toEqual({ ok: true, valor: 'ligado' });
    expect(pedir).toHaveBeenCalledOnce();
    expect(inscrever).toHaveBeenCalledOnce();
    expect(s.registrar).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'https://push.teste/1' }));
  });

  it('permissão negada não inscreve', async () => {
    const { alvo, inscrever } = navegador({ resposta: 'denied' });

    const resultado = await criarAvisoNoAparelho({
      navegador: alvo,
      servidor: servidor(),
      chavePublica: CHAVE_PUBLICA,
    }).ligar();

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'negado' } });
    expect(inscrever).not.toHaveBeenCalled();
  });

  it('sem registrar no servidor, desfaz a inscrição do aparelho', async () => {
    const nova = inscricao();
    const { alvo } = navegador({ nova });

    const resultado = await criarAvisoNoAparelho({
      navegador: alvo,
      servidor: servidor('falha'),
      chavePublica: CHAVE_PUBLICA,
    }).ligar();

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(nova.cancelar).toHaveBeenCalledOnce();
  });

  it('desligar apaga no servidor e cancela no aparelho', async () => {
    const atual = inscricao();
    const s = servidor();

    const resultado = await criarAvisoNoAparelho({
      navegador: navegador({ permissao: 'granted', atual }).alvo,
      servidor: s,
      chavePublica: CHAVE_PUBLICA,
    }).desligar();

    expect(resultado).toEqual({ ok: true, valor: 'desligado' });
    expect(s.apagar).toHaveBeenCalledWith('https://push.teste/1');
    expect(atual.cancelar).toHaveBeenCalledOnce();
  });

  it('ao sair, apaga a inscrição no servidor e cancela no aparelho', async () => {
    const atual = inscricao();
    const s = servidor();

    await criarAvisoNoAparelho({
      navegador: navegador({ atual }).alvo,
      servidor: s,
      chavePublica: CHAVE_PUBLICA,
    }).esquecerAoSair();

    expect(s.apagar).toHaveBeenCalledWith('https://push.teste/1');
    expect(atual.cancelar).toHaveBeenCalledOnce();
  });

  it('ao sair sem sinal, não segura a saída além do prazo', async () => {
    const atual = inscricao();
    const s: ServidorDoPush = {
      registrar: () => Promise.resolve(sucesso(null)),
      apagar: () => new Promise(() => undefined),
    };

    await criarAvisoNoAparelho({
      navegador: navegador({ atual }).alvo,
      servidor: s,
      chavePublica: CHAVE_PUBLICA,
      prazoDaSaidaMs: 10,
    }).esquecerAoSair();

    expect(atual.cancelar).toHaveBeenCalledOnce();
  });

  it('sem sinal ao sair, guarda o endereço e apaga no servidor na próxima sessão', async () => {
    const guardadas: string[][] = [];
    let atuais: ReadonlyArray<string> = [];
    const pendencias = {
      ler: () => atuais,
      guardar: (lista: ReadonlyArray<string>) => {
        atuais = lista;
        guardadas.push([...lista]);
      },
    };
    const semSinal: ServidorDoPush = {
      registrar: () => Promise.resolve(sucesso(null)),
      apagar: vi.fn(() => Promise.resolve(falha({ codigo: 'sem_conexao' as const }))),
    };
    await criarAvisoNoAparelho({
      navegador: navegador({ atual: inscricao() }).alvo,
      servidor: semSinal,
      pendencias,
      chavePublica: CHAVE_PUBLICA,
    }).esquecerAoSair();
    expect(atuais).toEqual(['https://push.teste/1']);

    const comSinal = servidor();
    await criarAvisoNoAparelho({
      navegador: navegador().alvo,
      servidor: comSinal,
      pendencias,
      chavePublica: CHAVE_PUBLICA,
    }).retomarPendencias();

    expect(comSinal.apagar).toHaveBeenCalledWith('https://push.teste/1');
    expect(atuais).toEqual([]);
  });

  it('a pendência que falha de novo continua guardada', async () => {
    let atuais: ReadonlyArray<string> = ['https://push.teste/velho'];
    const semSinal: ServidorDoPush = {
      registrar: () => Promise.resolve(sucesso(null)),
      apagar: () => Promise.reject(new Error('sem sinal')),
    };

    await criarAvisoNoAparelho({
      navegador: navegador().alvo,
      servidor: semSinal,
      pendencias: { ler: () => atuais, guardar: (lista) => (atuais = lista) },
      chavePublica: CHAVE_PUBLICA,
    }).retomarPendencias();

    expect(atuais).toEqual(['https://push.teste/velho']);
  });
});
