import type {
  Contrato,
  PedidoDeAprovacao,
  PerfilDaFazenda,
  PermissaoDaFazenda,
  FREQUENCIAS_DE_VISITA,
} from '@central/dominio';

export const ROTULO_DO_PERFIL: Readonly<Record<PerfilDaFazenda, string>> = {
  admin: 'Dono (admin)',
  gerente: 'Gerente',
  capataz: 'Capataz',
  vaqueiro: 'Vaqueiro',
  suplementador: 'Suplementador',
  leitura: 'Só leitura',
};

export const ROTULO_DA_PERMISSAO: Readonly<Record<PermissaoDaFazenda, string>> = {
  ver_pbc: 'Ver o painel da fazenda (PBC)',
  ver_valores: 'Ver valores em R$',
  aprovar: 'Responder aprovações',
  lancar_cocho: 'Lançar distribuição no cocho',
  lancar_rebanho: 'Lançar rebanho',
  lancar_pasto: 'Lançar pasto',
  lancar_sanitario: 'Lançar sanitário',
  lancar_tratos: 'Lançar tratos',
  lancar_batida: 'Lançar batida',
  lancar_insumo: 'Lançar insumo',
};

export const ROTULO_DO_PEDIDO: Readonly<Record<PedidoDeAprovacao['tipo'], string>> = {
  transferencia: 'Transferência',
  compra_venda: 'Compra e venda',
  abate: 'Abate',
  ajuste_estoque: 'Ajuste de estoque',
  entrega: 'Entrega para aprovar',
};

export const ROTULO_DA_FREQUENCIA: Readonly<Record<(typeof FREQUENCIAS_DE_VISITA)[number], string>> = {
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
  bimestral: 'Bimestral',
};

export const ROTULO_DA_RENOVACAO: Readonly<Record<Contrato['renovacao'], string>> = {
  automatica: 'Renovação automática',
  manual: 'Sem renovação automática',
};
