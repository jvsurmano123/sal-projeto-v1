import type { ConteudoDaLotacao, Relogio } from '@central/aplicacao';
import { analisarPastagens, falha, sucesso, type DocumentoVersionado, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { PastagemDaFazenda, PastoDaFazenda } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerPastosDaFazenda } from '../nucleo/lerPastosDaFazenda.ts';
import { pastosDaTela } from '../nucleo/pastosDaTela.ts';

const FAIXAS_DA_EFICIENCIA = { boa: 80, media: 60 };

type DocumentoDeLotacao = DocumentoVersionado<ConteudoDaLotacao>;

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly documentosDaLotacao: () => {
    readonly buscar: (fazendaId: string) => Promise<DocumentoDeLotacao | undefined>;
  };
};

function seloDaLotacao(pasto: {
  readonly situacao: string;
  readonly lotacao?: { readonly situacao: string; readonly classificacao?: { readonly faixa: string } };
}): PastoDaFazenda['lotacao'] {
  if (pasto.situacao === 'sem_parametros') return 'sem_entrega';
  if (pasto.lotacao === undefined) return 'sem_entrega';
  if (pasto.lotacao.situacao === 'vedado') return 'vedado';
  if (pasto.lotacao.situacao === 'vazio') return 'ok';
  const faixa = pasto.lotacao.classificacao?.faixa;
  if (faixa === 'verde') return 'ok';
  if (faixa === 'amarelo') return 'warning';
  return 'danger';
}

export async function lerPastagemDaFazenda(
  dependencias: Dependencias,
  fazendaId: string,
): Promise<Resultado<PastagemDaFazenda, ErroDeExemplo>> {
  const leitura = await lerPastosDaFazenda({ cliente: dependencias.cliente, relogio: dependencias.relogio }, fazendaId);
  if (!leitura.ok) return falha(leitura.erro);
  const conferidos = await conferirEntrega(dependencias.documentosDaLotacao, fazendaId);
  if (!conferidos.ok) return conferidos;
  const pastos = pastosDaTela(leitura.valor);
  const analise = analisarPastagens(
    pastos.map((pasto) => ({
      areaHa: pasto.areaHa,
      areaEfetivaHa: pasto.areaEfetivaHa,
      infestacao: pasto.perfilDeInvasoras === 'sem base' ? null : pasto.nivelDeInfestacao,
    })),
    FAIXAS_DA_EFICIENCIA,
  );
  const entregues = new Map(conferidos.valor.pastos.map((pasto) => [pasto.pastoId, pasto]));
  return sucesso({
    versaoEntregue: conferidos.valor.versaoEntregue,
    eficienciaPercentual: Math.round(analise.eficienciaDeArea ?? 0),
    pastos: pastos.map((pasto): PastoDaFazenda => {
      const entregue = entregues.get(pasto.id);
      return {
        id: pasto.id,
        nome: pasto.nome,
        retiro: pasto.retiro,
        areaHa: pasto.areaHa,
        cabecas: pasto.cabecas,
        lotacao:
          entregue === undefined ? (pasto.vedadoHaDias !== null ? 'vedado' : 'sem_entrega') : seloDaLotacao(entregue),
        invasoras: pasto.perfilDeInvasoras === 'sem base' ? null : pasto.nivelDeInfestacao,
      };
    }),
  });
}

type EntregaConferida = {
  readonly versaoEntregue: string | null;
  readonly pastos: ReadonlyArray<{
    readonly pastoId: string;
    readonly situacao: string;
    readonly lotacao?: { readonly situacao: string; readonly classificacao?: { readonly faixa: string } };
  }>;
};

async function conferirEntrega(
  documentos: Dependencias['documentosDaLotacao'],
  fazendaId: string,
): Promise<Resultado<EntregaConferida, ErroDeExemplo>> {
  try {
    const documento = await documentos().buscar(fazendaId);
    const versao = documento?.versoes[documento.versoes.length - 1];
    if (documento === undefined || versao === undefined) return sucesso({ versaoEntregue: null, pastos: [] });
    return sucesso({
      versaoEntregue: `Versão ${String(versao.numero)} · ${versao.vigenteDesde}`,
      pastos: versao.conteudo.lotacao.pastos,
    });
  } catch {
    return falha({ codigo: 'falha_no_servidor' });
  }
}
