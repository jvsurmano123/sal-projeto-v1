import type { PadroesDocumentaisNaCentral } from '@central/aplicacao';
import { falha, sucesso, versaoVigente } from '@central/dominio';
import type { LeitorDaAjuda } from '../../funcionalidades/ajuda-da-tela/portas.ts';

export function criarLeitorDaAjudaDosPadroes(padroes: PadroesDocumentaisNaCentral): LeitorDaAjuda {
  return {
    lerPopsPublicados: async () => {
      const lido = await padroes.lerPadraoDocumental('pops');
      if (!lido.ok) return falha({ codigo: lido.erro.codigo });
      const vigente = lido.valor === null ? undefined : versaoVigente(lido.valor);
      if (vigente === undefined || vigente.conteudo.tipo !== 'pops') return sucesso({ versao: null, pops: [] });
      return sucesso({ versao: vigente.numero, pops: vigente.conteudo.pops });
    },
  };
}
