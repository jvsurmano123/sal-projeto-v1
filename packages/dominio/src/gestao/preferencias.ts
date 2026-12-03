export const TIPOS_DE_AVISO = ['alerta', 'pedido_de_aprovacao', 'decisao_do_pedido', 'entrega'] as const;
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
