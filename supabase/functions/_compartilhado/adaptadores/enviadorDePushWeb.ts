import type { EnviadorDePush, ErroDeEnvioDePush, InscricaoDePush } from '@central/aplicacao';
import { falha, sucesso, type MensagemDePush } from '@central/dominio';
import type { LerVariavel } from './ambiente.ts';
import { assinaturaVapid, cifrarParaWebPush, deBase64Url, type ChavesVapid } from './cifraDoWebPush.ts';

const PRAZO_PADRAO_MS = 5000;
const VALIDADE_DO_TOKEN_SEGUNDOS = 12 * 60 * 60;
const VIDA_DO_AVISO_SEGUNDOS = 24 * 60 * 60;
const SITUACOES_DE_INSCRICAO_EXPIRADA = new Set([404, 410]);
const SERVICOS_DE_PUSH_CONHECIDOS: ReadonlyArray<string> = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  '.push.apple.com',
  '.notify.windows.com',
];

type Buscar = (endereco: string, pedido: RequestInit) => Promise<Response>;

type Configuracao = { readonly chaves: ChavesVapid; readonly contato: string };

export type OpcoesDoEnviadorDePushWeb = {
  readonly lerVariavel?: LerVariavel;
  readonly prazoMs?: number;
  readonly agoraEmSegundos?: () => number;
  readonly buscar?: Buscar;
};

function configuracaoDe(lerVariavel: LerVariavel): Configuracao | undefined {
  const publica = (lerVariavel('PUSH_VAPID_CHAVE_PUBLICA') ?? '').trim();
  const privada = (lerVariavel('PUSH_VAPID_CHAVE_PRIVADA') ?? '').trim();
  const contato = (lerVariavel('PUSH_VAPID_CONTATO') ?? '').trim();
  if (publica === '' || privada === '' || contato === '') return undefined;
  return { chaves: { publica, privada }, contato: contato.includes(':') ? contato : `mailto:${contato}` };
}

function servicoConhecido(host: string): boolean {
  return SERVICOS_DE_PUSH_CONHECIDOS.some((conhecido) =>
    conhecido.startsWith('.') ? host.endsWith(conhecido) : host === conhecido,
  );
}

function audienciaDe(endpoint: string): string | undefined {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && url.port === '' && servicoConhecido(url.hostname) ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

function nomeDoErro(erro: unknown): string | undefined {
  if (typeof erro !== 'object' || erro === null || !('name' in erro)) return undefined;
  return String(erro.name);
}

function corpoDaMensagem(mensagem: MensagemDePush): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(mensagem));
}

async function pedirAoServico(
  buscar: Buscar,
  inscricao: InscricaoDePush,
  corpo: Uint8Array,
  autorizacao: string,
  prazoMs: number,
): Promise<Response | ErroDeEnvioDePush> {
  try {
    return await buscar(inscricao.endpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        authorization: autorizacao,
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: String(VIDA_DO_AVISO_SEGUNDOS),
        urgency: 'normal',
      },
      body: corpo,
      signal: AbortSignal.timeout(prazoMs),
    });
  } catch (erro) {
    return nomeDoErro(erro) === 'TimeoutError'
      ? { codigo: 'tempo_esgotado' }
      : { codigo: 'falha_do_fornecedor', situacao: 0 };
  }
}

export function criarEnviadorDePushWeb(opcoes: OpcoesDoEnviadorDePushWeb = {}): EnviadorDePush {
  const lerVariavel = opcoes.lerVariavel ?? ((nome: string) => Deno.env.get(nome));
  const prazoMs = opcoes.prazoMs ?? PRAZO_PADRAO_MS;
  const agoraEmSegundos = opcoes.agoraEmSegundos ?? (() => Math.floor(Date.now() / 1000));
  const buscar: Buscar = opcoes.buscar ?? ((endereco, pedido) => fetch(endereco, pedido));

  return {
    enviar: async (inscricao, mensagem) => {
      const configuracao = configuracaoDe(lerVariavel);
      if (configuracao === undefined) return falha({ codigo: 'push_nao_configurado' });
      const audiencia = audienciaDe(inscricao.endpoint);
      if (audiencia === undefined) return falha({ codigo: 'inscricao_expirada' });
      let corpo: Uint8Array;
      try {
        corpo = await cifrarParaWebPush({
          chavePublicaDoAparelho: deBase64Url(inscricao.chaveP256dh),
          segredoDoAparelho: deBase64Url(inscricao.chaveAuth),
          conteudo: corpoDaMensagem(mensagem),
        });
      } catch {
        return falha({ codigo: 'inscricao_expirada' });
      }
      const autorizacao = await assinaturaVapid({
        chaves: configuracao.chaves,
        audiencia,
        contato: configuracao.contato,
        expiraEmSegundos: agoraEmSegundos() + VALIDADE_DO_TOKEN_SEGUNDOS,
      });
      const resposta = await pedirAoServico(buscar, inscricao, corpo, autorizacao, prazoMs);
      if (!(resposta instanceof Response)) return falha(resposta);
      await resposta.body?.cancel().catch(() => undefined);
      if (resposta.status >= 200 && resposta.status < 300) return sucesso(null);
      if (SITUACOES_DE_INSCRICAO_EXPIRADA.has(resposta.status)) return falha({ codigo: 'inscricao_expirada' });
      return falha({ codigo: 'falha_do_fornecedor', situacao: resposta.status });
    },
  };
}
