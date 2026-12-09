import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const TEXTO_DA_FAIXA = 'Ambiente de validação';
export const ROTULO_DOS_DADOS = 'Dados de teste';

const EXTENSOES = ['.js', '.mjs', '.css', '.html', '.json', '.webmanifest'];

function arquivos(diretorio) {
  return readdirSync(diretorio).flatMap((nome) => {
    const caminho = join(diretorio, nome);
    const informacao = statSync(caminho);
    if (informacao.isDirectory()) return arquivos(caminho);
    return EXTENSOES.some((extensao) => nome.endsWith(extensao)) ? [caminho] : [];
  });
}

export function encontrarFaixa(diretorio) {
  return arquivos(diretorio).filter((caminho) => {
    const conteudo = readFileSync(caminho, 'utf8');
    return conteudo.includes(TEXTO_DA_FAIXA) || conteudo.includes(ROTULO_DOS_DADOS);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const diretorio = resolve(process.argv[2] ?? 'apps/central/dist');
  let achados;
  try {
    achados = encontrarFaixa(diretorio);
  } catch {
    console.error(`ERRO: não encontrei o build em ${diretorio}. Rode o build da Central antes.`);
    process.exit(1);
  }
  if (achados.length > 0) {
    console.error(`ERRO: o build de produção tem a faixa da homologação em ${achados.join(', ')} (D-997).`);
    process.exit(1);
  }
  console.log(`ok: o build de ${diretorio} não tem o texto da faixa da homologação (D-997)`);
}
