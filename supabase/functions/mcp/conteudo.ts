const SUFIXO_DE_ARQUIVO = 'EmBase64';
const NOME_PADRAO = 'arquivo.pdf';

export type ConteudoDoMcp =
  | { readonly type: 'text'; readonly text: string }
  | {
      readonly type: 'resource';
      readonly resource: { readonly uri: string; readonly mimeType: string; readonly blob: string };
    };

function texto(valor: unknown): ConteudoDoMcp {
  return { type: 'text', text: JSON.stringify(valor ?? null) };
}

function tipoDoArquivo(chave: string): string {
  return chave.startsWith('pdf') ? 'application/pdf' : 'application/octet-stream';
}

function separarArquivos(valor: object) {
  const arquivos: Array<{ readonly chave: string; readonly blob: string }> = [];
  const resto: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor)) {
    if (chave.endsWith(SUFIXO_DE_ARQUIVO) && typeof item === 'string') arquivos.push({ chave, blob: item });
    else resto[chave] = item;
  }
  return { arquivos, resto };
}

export function conteudoDoResultado(valor: unknown): ReadonlyArray<ConteudoDoMcp> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return [texto(valor)];
  const { arquivos, resto } = separarArquivos(valor);
  if (arquivos.length === 0) return [texto(valor)];
  const nome = typeof resto['nome'] === 'string' ? resto['nome'] : NOME_PADRAO;
  const uri = `central://arquivo/${encodeURIComponent(nome)}`;
  return [
    texto({ ...resto, arquivo: `anexado como recurso: ${nome}` }),
    ...arquivos.map(({ chave, blob }): ConteudoDoMcp => ({
      type: 'resource',
      resource: { uri, mimeType: tipoDoArquivo(chave), blob },
    })),
  ];
}
