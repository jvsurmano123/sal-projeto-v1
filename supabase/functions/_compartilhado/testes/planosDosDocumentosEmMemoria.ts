import {
  criarLeitorDoCadastroDoCalendarioEmMemoria,
  criarLeitorDoCadastroDoPlanoDeTratosEmMemoria,
} from '@central/aplicacao/testes/planosEmMemoria.ts';
import { criarRepositorioDeDocumentosDoAnoEmMemoria } from '@central/aplicacao/testes/lotacaoEmMemoria.ts';
import type { CalendarioSanitarioInformado, PlanoDeTratosInformado } from '@central/dominio';

export const CATEGORIA_VACA = '0190f3a2-7c4e-7a10-9b1d-0000000006a1';
export const VACINA_AFTOSA = '0190f3a2-7c4e-7a10-9b1d-0000000006b1';
export const CALCARIO = '0190f3a2-7c4e-7a10-9b1d-0000000006c1';
export const PASTO_DA_AROEIRA = '0190f3a2-7c4e-7a10-9b1d-0000000006d1';
export const VERSAO_DAS_CATEGORIAS = 1;
const AREA_OFICIAL_DA_AROEIRA = 40;

export function planosEmMemoria(fazendaId: string) {
  return {
    calendarios: criarRepositorioDeDocumentosDoAnoEmMemoria<CalendarioSanitarioInformado>(),
    cadastroDoCalendario: criarLeitorDoCadastroDoCalendarioEmMemoria({
      categorias: { numero: VERSAO_DAS_CATEGORIAS, ids: [CATEGORIA_VACA] },
      produtosSanitarios: { [fazendaId]: [VACINA_AFTOSA] },
    }),
    planosDeTratos: criarRepositorioDeDocumentosDoAnoEmMemoria<PlanoDeTratosInformado>(),
    cadastroDosTratos: criarLeitorDoCadastroDoPlanoDeTratosEmMemoria({
      insumos: { [fazendaId]: [CALCARIO] },
      pastos: { [fazendaId]: [{ id: PASTO_DA_AROEIRA, areaOficialHa: AREA_OFICIAL_DA_AROEIRA }] },
    }),
  };
}
