export const TIPOS_DE_AVISO = [
  'alerta',
  'pedido_de_aprovacao',
  'decisao_do_pedido',
  'entrega',
  'lembrete_do_dia',
  'nps',
  'transferencia_a_receber',
  'extrato_de_despesas',
  'resposta_do_suporte',
  'acao_atribuida_ou_vencendo',
  'padrao_publicado',
  'codigo_provisorio',
  'cliente_novo',
  'admin_novo',
  'pedido_lgpd_do_unico_admin',
] as const;
export const CANAIS_DO_AVISO = ['central', 'push', 'whatsapp', 'email'] as const;
export const TEMAS_DA_PESSOA = ['aparelho', 'claro', 'escuro'] as const;

export type TipoDeAviso = (typeof TIPOS_DE_AVISO)[number];
export type CanalDoAviso = (typeof CANAIS_DO_AVISO)[number];
export type TemaDaPessoa = (typeof TEMAS_DA_PESSOA)[number];

export type CanaisPorTipoDeAviso = Readonly<Partial<Record<TipoDeAviso, ReadonlyArray<CanalDoAviso>>>>;

export type PreferenciasDoUsuario = {
  readonly versao: number;
  readonly tema: TemaDaPessoa;
  readonly fotosSoNoWifi: boolean;
  readonly canais: CanaisPorTipoDeAviso;
};

export const CANAIS_QUANDO_NADA_FOI_ESCOLHIDO: ReadonlyArray<CanalDoAviso> = ['central'];

export const PREFERENCIAS_SEM_ESCOLHA: PreferenciasDoUsuario = {
  versao: 0,
  tema: 'aparelho',
  fotosSoNoWifi: true,
  canais: {},
};

export function canaisDoTipo(canais: CanaisPorTipoDeAviso, tipo: TipoDeAviso): ReadonlyArray<CanalDoAviso> {
  return canais[tipo] ?? CANAIS_QUANDO_NADA_FOI_ESCOLHIDO;
}

export function canalLigadoEmTodos(canais: CanaisPorTipoDeAviso, canal: CanalDoAviso): boolean {
  return TIPOS_DE_AVISO.every((tipo) => canaisDoTipo(canais, tipo).includes(canal));
}

export function comCanalEmTodos(
  canais: CanaisPorTipoDeAviso,
  canal: CanalDoAviso,
  ligado: 'liga' | 'desliga',
): CanaisPorTipoDeAviso {
  return Object.fromEntries(
    TIPOS_DE_AVISO.map((tipo) => {
      const sem = canaisDoTipo(canais, tipo).filter((atual) => atual !== canal);
      return [tipo, ligado === 'liga' ? [...sem, canal] : sem];
    }),
  );
}

export type DestinatariosDoAviso = {
  readonly papeis: ReadonlyArray<string>;
  readonly perfis: ReadonlyArray<string>;
};

export type LinhaDaJornadaDeAvisos = {
  readonly tipo: TipoDeAviso;
  readonly destinatarios: DestinatariosDoAviso;
  readonly push: boolean;
  readonly email: boolean;
  readonly whatsapp: boolean;
};

export const JORNADA_DOS_AVISOS: ReadonlyArray<LinhaDaJornadaDeAvisos> = [
  {
    tipo: 'pedido_de_aprovacao',
    destinatarios: { papeis: ['dono_cliente'], perfis: [] },
    push: true,
    email: true,
    whatsapp: true,
  },
  {
    tipo: 'alerta',
    destinatarios: { papeis: ['consultor_responsavel', 'consultor_secundario'], perfis: [] },
    push: true,
    email: true,
    whatsapp: true,
  },
  {
    tipo: 'entrega',
    destinatarios: { papeis: ['dono_cliente'], perfis: ['admin', 'gerente'] },
    push: true,
    email: true,
    whatsapp: true,
  },
  {
    tipo: 'lembrete_do_dia',
    destinatarios: { papeis: [], perfis: ['capataz', 'vaqueiro', 'suplementador'] },
    push: true,
    email: true,
    whatsapp: true,
  },
  {
    tipo: 'nps',
    destinatarios: { papeis: ['dono_cliente'], perfis: [] },
    push: true,
    email: true,
    whatsapp: true,
  },
  {
    tipo: 'decisao_do_pedido',
    destinatarios: { papeis: [], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'transferencia_a_receber',
    destinatarios: { papeis: ['consultor_responsavel', 'consultor_secundario'], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'extrato_de_despesas',
    destinatarios: { papeis: ['dono_cliente'], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'resposta_do_suporte',
    destinatarios: { papeis: [], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'acao_atribuida_ou_vencendo',
    destinatarios: { papeis: [], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'padrao_publicado',
    destinatarios: { papeis: ['consultor_responsavel', 'consultor_secundario'], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
  {
    tipo: 'codigo_provisorio',
    destinatarios: { papeis: ['dono_cliente'], perfis: ['admin'] },
    push: false,
    email: false,
    whatsapp: false,
  },
  {
    tipo: 'cliente_novo',
    destinatarios: { papeis: ['gestor_regiao'], perfis: [] },
    push: true,
    email: false,
    whatsapp: false,
  },
  {
    tipo: 'admin_novo',
    destinatarios: { papeis: ['consultor_responsavel'], perfis: [] },
    push: true,
    email: false,
    whatsapp: false,
  },
  {
    tipo: 'pedido_lgpd_do_unico_admin',
    destinatarios: { papeis: ['consultor_responsavel', 'diretoria'], perfis: [] },
    push: true,
    email: true,
    whatsapp: false,
  },
];

export function canaisDaJornada(tipo: TipoDeAviso): ReadonlyArray<CanalDoAviso> {
  const linha = JORNADA_DOS_AVISOS.find((item) => item.tipo === tipo);
  if (linha === undefined) return ['central'];
  return [
    'central',
    ...(linha.push ? (['push'] as const) : []),
    ...(linha.email ? (['email'] as const) : []),
    ...(linha.whatsapp ? (['whatsapp'] as const) : []),
  ];
}

export function canaisDoAviso(
  canais: CanaisPorTipoDeAviso,
  tipo: TipoDeAviso,
  disponiveis: ReadonlyArray<CanalDoAviso>,
): ReadonlyArray<CanalDoAviso> {
  const ligados = canaisDoTipo(canais, tipo);
  return canaisDaJornada(tipo).filter((canal) => ligados.includes(canal) && disponiveis.includes(canal));
}
