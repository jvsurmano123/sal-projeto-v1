import type { EnviadorDeEmail, ErroDeEnvioDeEmail } from '@central/aplicacao';
import { ehEmailDoDominioInterno, falha, sucesso } from '@central/dominio';
import { z } from 'zod';
import type { LerVariavel } from './ambiente.ts';

const URL_PADRAO = 'https://api.brevo.com/v3/smtp/email';
const PRAZO_PADRAO_MS = 5000;
const TENTATIVAS_PADRAO = 2;

const respostaDoBrevo = z.object({ messageId: z.string().min(1) });

const FORMATO_COM_NOME = /^(.+?)\s*<([^>]+)>$/;

type Remetente = { readonly email: string; readonly name?: string };

type Configuracao = { readonly chave: string; readonly remetente: Remetente };

type PedidoAoFornecedor = {
  readonly url: string;
  readonly configuracao: Configuracao;
  readonly corpo: string;
  readonly prazoMs: number;
};

type Tentativa =
  { readonly ok: true } | { readonly ok: false; readonly erro: ErroDeEnvioDeEmail; readonly repetivel: boolean };

export type OpcoesDoEnviadorBrevo = {
  readonly lerVariavel?: LerVariavel;
  readonly url?: string;
  readonly prazoMs?: number;
  readonly tentativas?: number;
};

function remetenteDe(texto: string): Remetente | undefined {
  const limpo = texto.trim();
  const comNome = FORMATO_COM_NOME.exec(limpo);
  if (comNome !== null) {
    const nome = (comNome[1] ?? '').trim();
    const email = (comNome[2] ?? '').trim();
    if (email === '') return undefined;
    return nome === '' ? { email } : { email, name: nome };
  }
  return limpo === '' ? undefined : { email: limpo };
}

function configuracaoDe(lerVariavel: LerVariavel): Configuracao | undefined {
  const chave = (lerVariavel('BREVO_API_KEY') ?? '').trim();
  const remetente = remetenteDe(lerVariavel('EMAIL_REMETENTE') ?? '');
  if (chave === '' || remetente === undefined) return undefined;
  return { chave, remetente };
}

function corpoDoEmail(remetente: Remetente, mensagem: { para: string; assunto: string; texto: string }): string {
  return JSON.stringify({
    sender: remetente,
    to: [{ email: mensagem.para.trim() }],
    subject: mensagem.assunto,
    textContent: mensagem.texto,
  });
}

function nomeDoErro(erro: unknown): string | undefined {
  if (typeof erro !== 'object' || erro === null || !('name' in erro)) return undefined;
  return String(erro.name);
}

function falhaDeRede(erro: unknown): { readonly erro: ErroDeEnvioDeEmail; readonly repetivel: boolean } {
  if (nomeDoErro(erro) === 'TimeoutError') {
    return { erro: { codigo: 'tempo_esgotado' }, repetivel: false };
  }
  return {
    erro: { codigo: 'falha_do_fornecedor', situacao: 0 },
    repetivel: erro instanceof TypeError,
  };
}

async function respostaLida(resposta: Response): Promise<ErroDeEnvioDeEmail | null> {
  const lida = respostaDoBrevo.safeParse(await resposta.json().catch(() => undefined));
  return lida.success ? null : { codigo: 'resposta_do_fornecedor_invalida' };
}

async function tentarEnvio(pedido: PedidoAoFornecedor): Promise<Tentativa> {
  let resposta: Response;
  try {
    resposta = await fetch(pedido.url, {
      method: 'POST',
      headers: { 'api-key': pedido.configuracao.chave, 'content-type': 'application/json', accept: 'application/json' },
      body: pedido.corpo,
      signal: AbortSignal.timeout(pedido.prazoMs),
    });
  } catch (erro) {
    return { ok: false, ...falhaDeRede(erro) };
  }
  if (!resposta.ok) {
    await resposta.body?.cancel().catch(() => undefined);
    return {
      ok: false,
      erro: { codigo: 'falha_do_fornecedor', situacao: resposta.status },
      repetivel: resposta.status >= 500,
    };
  }
  const invalida = await respostaLida(resposta);
  return invalida === null ? { ok: true } : { ok: false, erro: invalida, repetivel: false };
}

export function criarEnviadorDeEmailBrevo(opcoes: OpcoesDoEnviadorBrevo = {}): EnviadorDeEmail {
  const lerVariavel = opcoes.lerVariavel ?? ((nome: string) => Deno.env.get(nome));
  const url = opcoes.url ?? URL_PADRAO;
  const prazoMs = opcoes.prazoMs ?? PRAZO_PADRAO_MS;
  const tentativas = Math.max(1, opcoes.tentativas ?? TENTATIVAS_PADRAO);

  return {
    enviar: async (mensagem) => {
      if (ehEmailDoDominioInterno(mensagem.para)) return falha({ codigo: 'destinatario_interno' });
      const configuracao = configuracaoDe(lerVariavel);
      if (configuracao === undefined) return falha({ codigo: 'email_nao_configurado' });

      const corpo = corpoDoEmail(configuracao.remetente, mensagem);
      let ultimo: ErroDeEnvioDeEmail = { codigo: 'falha_do_fornecedor', situacao: 0 };
      for (let tentativa = 1; tentativa <= tentativas; tentativa += 1) {
        const resultado = await tentarEnvio({ url, configuracao, corpo, prazoMs });
        if (resultado.ok) return sucesso(null);
        ultimo = resultado.erro;
        if (!resultado.repetivel) return falha(ultimo);
      }
      return falha(ultimo);
    },
  };
}
