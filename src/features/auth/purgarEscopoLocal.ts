/**
 * Purga o que o aparelho guardava de uma fazenda de que a pessoa saiu (foi
 * removida ou trocou de fazenda), issue #20: linhas do escopo `farmId:userId`
 * no banco local e os caches `cache_*` daquela fazenda.
 *
 * Não mexe na outbox (lançamentos ainda não enviados): quem decide o que fazer
 * com eles é o usuário (exportar/descartar na tela de Pendências).
 */
import { bancoLocal, escopoDe } from '@/lib/bancoLocal';
import { removerCachePorTrecho } from '@/lib/CacheEngine';

const TABELAS_QUE_NAO_SAO_DE_ESCOPO = new Set(['outbox', 'outbox_meta', 'kv']);

export async function purgarEscopoLocal(farmId: string, userId: string): Promise<void> {
  try {
    const escopo = escopoDe(farmId, userId);
    const db = bancoLocal();
    const tabelas = db.tables.filter((t) => !TABELAS_QUE_NAO_SAO_DE_ESCOPO.has(t.name));
    await db.transaction('rw', tabelas, async () => {
      for (const tabela of tabelas) {
        if (tabela.schema.idxByName.escopo) {
          await tabela.where('escopo').equals(escopo).delete();
        } else if (tabela.schema.primKey.name === 'escopo') {
          await tabela.delete(escopo);
        }
      }
    });
  } catch (erro) {
    console.warn('[purgarEscopoLocal] Não foi possível limpar o banco local da fazenda antiga:', erro);
  }
  try {
    await removerCachePorTrecho(farmId);
  } catch (erro) {
    console.warn('[purgarEscopoLocal] Não foi possível limpar os caches da fazenda antiga:', erro);
  }
}
