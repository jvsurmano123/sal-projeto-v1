import type { ExtratoDeDespesas } from '../../../funcionalidades/fazenda-do-dono/tiposDasDespesas.ts';

export const EXTRATO_DE_DESPESAS: ExtratoDeDespesas = {
  cliente: 'Agropecuária Santa Luzia',
  competencia: 'novembro de 2026',
  competenciaIso: '2026-11-01',
  itens: [
    { id: 'e1', data: '27/11', visita: 'Fazenda Boa Vista', tipo: 'Km (odômetro)', valor: 189.2, fotoUrl: null },
    { id: 'e2', data: '27/11', visita: 'Fazenda Boa Vista', tipo: 'Pedágio', valor: 11.7, fotoUrl: null },
    { id: 'e3', data: '24/11', visita: 'Fazenda Rio Manso', tipo: 'Alimentação', valor: 86.5, fotoUrl: null },
  ],
  total: 287.4,
  documentoUrl: null,
};
