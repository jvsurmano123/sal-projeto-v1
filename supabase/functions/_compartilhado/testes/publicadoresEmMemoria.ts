import { versaoVigente, type DocumentoVersionado, type Resultado } from '@central/dominio';
import type { VersaoVigenteDoDocumento } from '../documentosDoNucleo.ts';

export type Publicadores = Map<string, string>;

function chaveDaPublicacao(tipo: string, fazendaId: string, numero: number) {
  return `${tipo}|${fazendaId}|${String(numero)}`;
}

export function vigenteEmMemoria<C>(
  [tipo, fazendaId]: readonly [string, string],
  documento: DocumentoVersionado<C> | null | undefined,
  publicadores: Publicadores,
): VersaoVigenteDoDocumento | null {
  const vigente = documento === null || documento === undefined ? undefined : versaoVigente(documento);
  if (vigente === undefined) return null;
  const publicadoPor = publicadores.get(chaveDaPublicacao(tipo, fazendaId, vigente.numero)) ?? null;
  const temRascunho = documento?.rascunho !== null && documento?.rascunho !== undefined;
  return { numero: vigente.numero, vigenteDesde: vigente.vigenteDesde, publicadoPor, temRascunho };
}

export type Publicacao<A, R> = {
  readonly tipo: string;
  readonly publicar: (comando: A) => Promise<R>;
  readonly fazendaDe: (comando: A) => string;
};

export function registrarPublicador<A, R extends Resultado<DocumentoVersionado<unknown>, unknown>>(
  { tipo, publicar, fazendaDe }: Publicacao<A, R>,
  autorId: string,
  publicadores: Publicadores,
) {
  return async (comando: A): Promise<R> => {
    const publicado = await publicar(comando);
    const numero = publicado.ok ? versaoVigente(publicado.valor)?.numero : undefined;
    if (numero !== undefined) publicadores.set(chaveDaPublicacao(tipo, fazendaDe(comando), numero), autorId);
    return publicado;
  };
}
