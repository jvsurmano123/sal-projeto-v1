export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  central: {
    Tables: {
      cliente: {
        Row: {
          aceite_dados_anonimos_em: string | null;
          ativo: boolean;
          cpf_cnpj: string;
          criado_em: string;
          id: string;
          nome: string;
          tipo_pessoa: string;
        };
        ComputedFields: never;
        Insert: {
          aceite_dados_anonimos_em?: string | null;
          ativo?: boolean;
          cpf_cnpj: string;
          criado_em?: string;
          id: string;
          nome: string;
          tipo_pessoa: string;
        };
        Update: {
          aceite_dados_anonimos_em?: string | null;
          ativo?: boolean;
          cpf_cnpj?: string;
          criado_em?: string;
          id?: string;
          nome?: string;
          tipo_pessoa?: string;
        };
        Relationships: [];
      };
      cocho: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          pasto_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          pasto_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          pasto_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cocho_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cocho_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      documento: {
        Row: {
          ano: number | null;
          criado_em: string;
          estado: string;
          fazenda_id: string;
          id: string;
          requer_aprovacao: boolean;
          tipo: string;
          travado_em: string | null;
          travado_por: string | null;
          versao_publicada_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ano?: number | null;
          criado_em?: string;
          estado?: string;
          fazenda_id: string;
          id: string;
          requer_aprovacao?: boolean;
          tipo: string;
          travado_em?: string | null;
          travado_por?: string | null;
          versao_publicada_id?: string | null;
        };
        Update: {
          ano?: number | null;
          criado_em?: string;
          estado?: string;
          fazenda_id?: string;
          id?: string;
          requer_aprovacao?: boolean;
          tipo?: string;
          travado_em?: string | null;
          travado_por?: string | null;
          versao_publicada_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'documento_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'documento_travado_por_fk';
            columns: ['travado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'documento_versao_publicada_id_fk';
            columns: ['versao_publicada_id', 'id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'documento_id'];
          },
        ];
      };
      documento_versao: {
        Row: {
          criado_em: string;
          documento_id: string;
          estado: string;
          fazenda_id: string;
          id: string;
          numero: number;
          padrao_versoes: NonNullable<Json>;
          publicado_em: string | null;
          publicado_por: string | null;
          regra_versao: string | null;
          resumo_impacto: string | null;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          documento_id: string;
          estado?: string;
          fazenda_id: string;
          id: string;
          numero: number;
          padrao_versoes?: NonNullable<Json>;
          publicado_em?: string | null;
          publicado_por?: string | null;
          regra_versao?: string | null;
          resumo_impacto?: string | null;
          vigente_desde?: string | null;
        };
        Update: {
          criado_em?: string;
          documento_id?: string;
          estado?: string;
          fazenda_id?: string;
          id?: string;
          numero?: number;
          padrao_versoes?: NonNullable<Json>;
          publicado_em?: string | null;
          publicado_por?: string | null;
          regra_versao?: string | null;
          resumo_impacto?: string | null;
          vigente_desde?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'documento_versao_documento_id_fk';
            columns: ['documento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'documento_versao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'documento_versao_publicado_por_fk';
            columns: ['publicado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      evento: {
        Row: {
          anula_evento_id: string | null;
          aparelho_id: string | null;
          autor_id: string;
          corrige_evento_id: string | null;
          dia_fato: string;
          fazenda_id: string;
          id: string;
          origem: string;
          payload: NonNullable<Json>;
          payload_versao: number;
          registrado_em: string;
          regra_versao: string;
          sincronizado_em: string;
          situacao: string;
          tipo: string;
          versoes_conhecidas: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          anula_evento_id?: string | null;
          aparelho_id?: string | null;
          autor_id: string;
          corrige_evento_id?: string | null;
          dia_fato: string;
          fazenda_id: string;
          id: string;
          origem: string;
          payload: NonNullable<Json>;
          payload_versao: number;
          registrado_em: string;
          regra_versao: string;
          sincronizado_em?: string;
          situacao: string;
          tipo: string;
          versoes_conhecidas?: NonNullable<Json>;
        };
        Update: {
          anula_evento_id?: string | null;
          aparelho_id?: string | null;
          autor_id?: string;
          corrige_evento_id?: string | null;
          dia_fato?: string;
          fazenda_id?: string;
          id?: string;
          origem?: string;
          payload?: NonNullable<Json>;
          payload_versao?: number;
          registrado_em?: string;
          regra_versao?: string;
          sincronizado_em?: string;
          situacao?: string;
          tipo?: string;
          versoes_conhecidas?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evento_corrige_evento_id_fk';
            columns: ['corrige_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      fazenda: {
        Row: {
          ativa: boolean;
          cliente_id: string;
          criado_em: string;
          fuso: string;
          id: string;
          municipio: string | null;
          nome: string;
          uf: string | null;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          cliente_id: string;
          criado_em?: string;
          fuso: string;
          id: string;
          municipio?: string | null;
          nome: string;
          uf?: string | null;
        };
        Update: {
          ativa?: boolean;
          cliente_id?: string;
          criado_em?: string;
          fuso?: string;
          id?: string;
          municipio?: string | null;
          nome?: string;
          uf?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'fazenda_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
        ];
      };
      lote: {
        Row: {
          codigo: string;
          criado_em: string;
          criado_por_evento_id: string;
          fazenda_id: string;
          id: string;
          local_id: string;
          local_tipo: string;
          nome: string;
          situacao: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          codigo: string;
          criado_em?: string;
          criado_por_evento_id: string;
          fazenda_id: string;
          id: string;
          local_id: string;
          local_tipo: string;
          nome: string;
          situacao?: string;
          versao?: number;
        };
        Update: {
          codigo?: string;
          criado_em?: string;
          criado_por_evento_id?: string;
          fazenda_id?: string;
          id?: string;
          local_id?: string;
          local_tipo?: string;
          nome?: string;
          situacao?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'lote_criado_por_evento_id_fk';
            columns: ['criado_por_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'lote_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      lote_cocho: {
        Row: {
          categorias_atendidas: string[];
          cocho_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          categorias_atendidas?: string[];
          cocho_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          suplemento_id: string;
        };
        Update: {
          categorias_atendidas?: string[];
          cocho_id?: string;
          fazenda_id?: string;
          id?: string;
          lote_id?: string;
          suplemento_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lote_cocho_cocho_id_fk';
            columns: ['cocho_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'cocho';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'lote_cocho_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lote_cocho_lote_id_fk';
            columns: ['lote_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'lote';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      lote_composicao: {
        Row: {
          cabecas: number;
          categoria_id: string;
          era: string;
          era_estimada: boolean;
          fazenda_id: string;
          id: string;
          lote_id: string;
          peso_data: string | null;
          peso_estimado: boolean;
          peso_medio_kg: number | null;
          raca_id: string | null;
          sexo: string;
        };
        ComputedFields: never;
        Insert: {
          cabecas: number;
          categoria_id: string;
          era: string;
          era_estimada?: boolean;
          fazenda_id: string;
          id: string;
          lote_id: string;
          peso_data?: string | null;
          peso_estimado?: boolean;
          peso_medio_kg?: number | null;
          raca_id?: string | null;
          sexo: string;
        };
        Update: {
          cabecas?: number;
          categoria_id?: string;
          era?: string;
          era_estimada?: boolean;
          fazenda_id?: string;
          id?: string;
          lote_id?: string;
          peso_data?: string | null;
          peso_estimado?: boolean;
          peso_medio_kg?: number | null;
          raca_id?: string | null;
          sexo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lote_composicao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lote_composicao_lote_id_fk';
            columns: ['lote_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'lote';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      pan_item: {
        Row: {
          categoria_id: string;
          documento_versao_id: string;
          fazenda_id: string;
          g_cab_dia: number | null;
          id: string;
          mes: number;
          sem_suplementacao: boolean;
          suplemento_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          categoria_id: string;
          documento_versao_id: string;
          fazenda_id: string;
          g_cab_dia?: number | null;
          id: string;
          mes: number;
          sem_suplementacao?: boolean;
          suplemento_id?: string | null;
        };
        Update: {
          categoria_id?: string;
          documento_versao_id?: string;
          fazenda_id?: string;
          g_cab_dia?: number | null;
          id?: string;
          mes?: number;
          sem_suplementacao?: boolean;
          suplemento_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pan_item_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'pan_item_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      pasto: {
        Row: {
          area_oficial_ha: number | null;
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
        };
        ComputedFields: never;
        Insert: {
          area_oficial_ha?: number | null;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
        };
        Update: {
          area_oficial_ha?: number | null;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          retiro_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pasto_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pasto_retiro_id_fk';
            columns: ['retiro_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'retiro';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      retiro: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'retiro_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      usuario: {
        Row: {
          ativo: boolean;
          criado_em: string;
          dois_fatores_obrigatorio: boolean;
          email: string | null;
          id: string;
          nome: string;
          telefone: string | null;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          dois_fatores_obrigatorio?: boolean;
          email?: string | null;
          id: string;
          nome: string;
          telefone?: string | null;
          tipo: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          dois_fatores_obrigatorio?: boolean;
          email?: string | null;
          id?: string;
          nome?: string;
          telefone?: string | null;
          tipo?: string;
        };
        Relationships: [];
      };
      usuario_fazenda: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          perfil: string;
          retiros: string[];
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          perfil: string;
          retiros?: string[];
          usuario_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          perfil?: string;
          retiros?: string[];
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'usuario_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'usuario_fazenda_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      vinculo_fazenda: {
        Row: {
          criado_em: string;
          fazenda_id: string;
          id: string;
          origem: string;
          papel_vinculo: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          fazenda_id: string;
          id: string;
          origem: string;
          papel_vinculo: string;
          usuario_id: string;
        };
        Update: {
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          origem?: string;
          papel_vinculo?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vinculo_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vinculo_fazenda_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'central'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  central: {
    Enums: {},
  },
} as const;
