import {
  baseDoPbcDaRpc,
  criarLerLeituraDoPbc,
  pbcDaFazenda,
  type BaseDoPbc,
  type DadosDoPbcDaTelaDeVisao,
  type FalhaDaLeituraDoPbc,
  type FonteDoPbc,
  type LeitorDaTela,
} from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import type { DependenciasDoPbc } from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerComplementosDoPbc } from './consultasDoPbc.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { criarConsultaDaJanelaDaLinhaDeBase, lerRegistrosDoPbc } from './registrosDoPbc.ts';

type Dependencias = DependenciasDoPbc & { readonly lerFuso: ReturnType<typeof criarLeitorDoFuso> };

const MOTIVO_SEM_ACESSO_AO_PBC = 'Seu acesso não inclui o PBC desta fazenda.';

async function carregarBase(
  { cliente, relogio, lerFuso }: Dependencias,
  fazendaId: string,
): Promise<Resultado<BaseDoPbc, FalhaDaLeituraDoPbc>> {
  const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
  if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
  const resposta = await cliente.rpc('pbc_da_fazenda', { p_fazenda_id: fazendaId });
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  if (resposta.data === null) return falha({ codigo: 'sem_acesso_ao_pbc' });
  const base = baseDoPbcDaRpc(resposta.data, hojeIso);
  return base === undefined ? falha({ codigo: 'falha_no_servidor' }) : sucesso(base);
}

export function criarFonteDoPbcSupabase({ cliente, relogio }: DependenciasDoPbc): FonteDoPbc {
  const lerFuso = criarLeitorDoFuso(cliente);
  const dependencias: Dependencias = { cliente, relogio, lerFuso };
  return {
    lerBase: (fazendaId) => carregarBase(dependencias, fazendaId),
    lerPastagem: (fazendaId) => lerPastosDaFazenda(dependencias, fazendaId),
    lerComplementos: (pedido) => lerComplementosDoPbc(dependencias, pedido),
    lerNotasEImplantacao: (fazendaId) => lerRegistrosDoPbc(cliente, fazendaId),
    consultarJanelaDaLinhaDeBase: (fazendaId) => criarConsultaDaJanelaDaLinhaDeBase(cliente, fazendaId),
  };
}

export function criarLeitorDaLeituraDoPbc(dependencias: DependenciasDoPbc) {
  return criarLerLeituraDoPbc(criarFonteDoPbcSupabase(dependencias));
}

export function criarLeitorDoPbc(dependencias: DependenciasDoPbc): LeitorDaTela<DadosDoPbcDaTelaDeVisao> {
  const lerLeitura = criarLeitorDaLeituraDoPbc(dependencias);
  return async (fazendaId) => {
    const leitura = await lerLeitura(fazendaId);
    if (leitura.ok) return sucesso({ origem: 'real', conteudo: pbcDaFazenda(leitura.valor) });
    if (leitura.erro.codigo === 'sem_acesso_ao_pbc') {
      return falha({ codigo: 'indisponivel', motivo: MOTIVO_SEM_ACESSO_AO_PBC });
    }
    return falha(leitura.erro);
  };
}
