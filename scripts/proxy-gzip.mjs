import { createServer, request as requisitar } from 'node:http';
import { gzipSync } from 'node:zlib';

const TIPOS_COMPRIMIVEIS = /^(application\/(?:json|javascript|xml)|text\/|image\/svg)/i;

function argumento(nome) {
  const posicao = process.argv.indexOf(nome);
  return posicao === -1 ? undefined : process.argv[posicao + 1];
}

const alvo = new URL(argumento('--alvo') ?? process.env['API_URL'] ?? 'http://127.0.0.1:54321');
const porta = Number(argumento('--porta') ?? '54350');

const servidor = createServer((requisicao, resposta) => {
  console.log(`${requisicao.method ?? '?'} ${requisicao.url ?? '?'}`);
  const pedido = requisitar(
    {
      hostname: alvo.hostname,
      port: alvo.port,
      path: requisicao.url,
      method: requisicao.method,
      headers: { ...requisicao.headers, host: alvo.host },
    },
    (retorno) => {
      console.log(`  -> ${String(retorno.statusCode ?? '?')}`);
      const tipo = String(retorno.headers['content-type'] ?? '');
      const aceita = String(requisicao.headers['accept-encoding'] ?? '').includes('gzip');
      if (!aceita || retorno.headers['content-encoding'] !== undefined || !TIPOS_COMPRIMIVEIS.test(tipo)) {
        resposta.writeHead(retorno.statusCode ?? 502, retorno.headers);
        retorno.pipe(resposta);
        return;
      }
      const partes = [];
      retorno.on('data', (parte) => partes.push(parte));
      retorno.on('end', () => {
        const corpo = gzipSync(Buffer.concat(partes));
        const cabecalhos = {
          ...retorno.headers,
          'content-encoding': 'gzip',
          'content-length': String(corpo.length),
        };
        delete cabecalhos['transfer-encoding'];
        resposta.writeHead(retorno.statusCode ?? 502, cabecalhos);
        resposta.end(corpo);
      });
    },
  );
  pedido.on('error', (erro) => {
    console.error(`  erro no upstream: ${erro.message}`);
    if (!resposta.headersSent) resposta.writeHead(502, { 'content-type': 'application/json' });
    resposta.end('{}');
  });
  requisicao.pipe(pedido);
});

servidor.listen(porta, '127.0.0.1', () => {
  console.log(`proxy gzip em http://127.0.0.1:${String(porta)} -> ${alvo.origin}`);
});
