export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  central: {
    Tables: {
      abertura_da_entrega: {
        Row: {
          aberta_em: string;
          entrega_id: string;
          fazenda_id: string;
          id: string;
          link_id: string;
        };
        ComputedFields: never;
        Insert: {
          aberta_em?: string;
          entrega_id: string;
          fazenda_id: string;
          id?: string;
          link_id: string;
        };
        Update: {
          aberta_em?: string;
          entrega_id?: string;
          fazenda_id?: string;
          id?: string;
          link_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'abertura_da_entrega_entrega_id_fk';
            columns: ['entrega_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'entrega';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'abertura_da_entrega_link_id_fk';
            columns: ['link_id'];
            isOneToOne: false;
            referencedRelation: 'link_da_entrega';
            referencedColumns: ['id'];
          },
        ];
      };
      abertura_da_fazenda: {
        Row: {
          aberta_em: string;
          aberta_por: string;
          fazenda_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          aberta_em?: string;
          aberta_por: string;
          fazenda_id: string;
          id: string;
        };
        Update: {
          aberta_em?: string;
          aberta_por?: string;
          fazenda_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'abertura_da_fazenda_aberta_por_fk';
            columns: ['aberta_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'abertura_da_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: true;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      acao_comentario: {
        Row: {
          acao_id: string;
          autor_id: string;
          criado_em: string;
          id: string;
          texto: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          acao_id: string;
          autor_id: string;
          criado_em?: string;
          id: string;
          texto: string;
          versao?: number;
        };
        Update: {
          acao_id?: string;
          autor_id?: string;
          criado_em?: string;
          id?: string;
          texto?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'acao_comentario_acao_id_fk';
            columns: ['acao_id'];
            isOneToOne: false;
            referencedRelation: 'acao_do_plano';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'acao_comentario_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      acao_do_plano: {
        Row: {
          area: string;
          criada_por: string;
          criado_em: string;
          detalhe: string;
          fazenda_id: string;
          feita_em: string | null;
          feita_por: string | null;
          id: string;
          motivo: string | null;
          origem: string;
          origem_id: string | null;
          prazo: string;
          prioridade: string;
          responsavel_id: string;
          retiro_id: string | null;
          situacao: string;
          titulo: string;
          validada_em: string | null;
          validada_por: string | null;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          area: string;
          criada_por: string;
          criado_em?: string;
          detalhe: string;
          fazenda_id: string;
          feita_em?: string | null;
          feita_por?: string | null;
          id: string;
          motivo?: string | null;
          origem: string;
          origem_id?: string | null;
          prazo: string;
          prioridade: string;
          responsavel_id: string;
          retiro_id?: string | null;
          situacao: string;
          titulo: string;
          validada_em?: string | null;
          validada_por?: string | null;
          versao: number;
        };
        Update: {
          area?: string;
          criada_por?: string;
          criado_em?: string;
          detalhe?: string;
          fazenda_id?: string;
          feita_em?: string | null;
          feita_por?: string | null;
          id?: string;
          motivo?: string | null;
          origem?: string;
          origem_id?: string | null;
          prazo?: string;
          prioridade?: string;
          responsavel_id?: string;
          retiro_id?: string | null;
          situacao?: string;
          titulo?: string;
          validada_em?: string | null;
          validada_por?: string | null;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'acao_do_plano_criada_por_fk';
            columns: ['criada_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'acao_do_plano_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'acao_do_plano_feita_por_fk';
            columns: ['feita_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'acao_do_plano_responsavel_id_fk';
            columns: ['responsavel_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'acao_do_plano_retiro_id_fk';
            columns: ['retiro_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'retiro';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'acao_do_plano_validada_por_fk';
            columns: ['validada_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      aceite_do_termo: {
        Row: {
          aceito_em: string;
          dados_anonimizados: boolean;
          id: string;
          usuario_id: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          aceito_em?: string;
          dados_anonimizados: boolean;
          id?: string;
          usuario_id: string;
          versao: number;
        };
        Update: {
          aceito_em?: string;
          dados_anonimizados?: boolean;
          id?: string;
          usuario_id?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'aceite_do_termo_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aceite_do_termo_versao_fk';
            columns: ['versao'];
            isOneToOne: false;
            referencedRelation: 'termo_de_uso';
            referencedColumns: ['versao'];
          },
        ];
      };
      alerta_da_fazenda: {
        Row: {
          aberto_em: string;
          criado_em: string;
          detalhe: string;
          fazenda_id: string;
          gravidade: string;
          id: string;
          justificativa: string | null;
          origem_id: string | null;
          situacao: string;
          tipo: string;
          titulo: string;
          tratado_em: string | null;
          tratado_por: string | null;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          aberto_em: string;
          criado_em?: string;
          detalhe: string;
          fazenda_id: string;
          gravidade: string;
          id: string;
          justificativa?: string | null;
          origem_id?: string | null;
          situacao: string;
          tipo: string;
          titulo: string;
          tratado_em?: string | null;
          tratado_por?: string | null;
          versao: number;
        };
        Update: {
          aberto_em?: string;
          criado_em?: string;
          detalhe?: string;
          fazenda_id?: string;
          gravidade?: string;
          id?: string;
          justificativa?: string | null;
          origem_id?: string | null;
          situacao?: string;
          tipo?: string;
          titulo?: string;
          tratado_em?: string | null;
          tratado_por?: string | null;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'alerta_da_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'alerta_da_fazenda_tratado_por_fk';
            columns: ['tratado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      anexo: {
        Row: {
          bytes: number;
          caminho: string;
          criado_em: string;
          dono_id: string;
          dono_tipo: string;
          enviado_por: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          caminho: string;
          criado_em?: string;
          dono_id: string;
          dono_tipo: string;
          enviado_por: string;
          id: string;
        };
        Update: {
          bytes?: number;
          caminho?: string;
          criado_em?: string;
          dono_id?: string;
          dono_tipo?: string;
          enviado_por?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'anexo_enviado_por_fk';
            columns: ['enviado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      aparelho: {
        Row: {
          fazenda_id: string;
          id: string;
          pendentes: number;
          ultimo_envio_em: string;
          usuario_id: string;
          versao_app: string | null;
        };
        ComputedFields: never;
        Insert: {
          fazenda_id: string;
          id: string;
          pendentes?: number;
          ultimo_envio_em: string;
          usuario_id: string;
          versao_app?: string | null;
        };
        Update: {
          fazenda_id?: string;
          id?: string;
          pendentes?: number;
          ultimo_envio_em?: string;
          usuario_id?: string;
          versao_app?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'aparelho_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aparelho_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      aparelho_da_pessoa: {
        Row: {
          aparelho_id: string;
          fazenda_id: string;
          registrado_em: string;
          segredo_hash: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          aparelho_id: string;
          fazenda_id: string;
          registrado_em?: string;
          segredo_hash: string;
          usuario_id: string;
        };
        Update: {
          aparelho_id?: string;
          fazenda_id?: string;
          registrado_em?: string;
          segredo_hash?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'aparelho_da_pessoa_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aparelho_da_pessoa_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      aprovacao_do_documento: {
        Row: {
          comentario_decisao: string | null;
          comentario_solicitante: string | null;
          criado_em: string;
          decidido_em: string | null;
          decidido_por: string | null;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          situacao: string;
          solicitante_id: string;
        };
        ComputedFields: never;
        Insert: {
          comentario_decisao?: string | null;
          comentario_solicitante?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          situacao: string;
          solicitante_id: string;
        };
        Update: {
          comentario_decisao?: string | null;
          comentario_solicitante?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          documento_versao_id?: string;
          fazenda_id?: string;
          id?: string;
          situacao?: string;
          solicitante_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'aprovacao_do_documento_decidido_por_fk';
            columns: ['decidido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aprovacao_do_documento_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aprovacao_do_documento_solicitante_id_fk';
            columns: ['solicitante_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aprovacao_do_documento_versao_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      area_integrada: {
        Row: {
          area_ha: number;
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          kg_ms_por_ha: number;
          meses: NonNullable<Json>;
          nome: string;
          origem: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          area_ha: number;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          kg_ms_por_ha: number;
          meses: NonNullable<Json>;
          nome: string;
          origem: string;
          tipo: string;
        };
        Update: {
          area_ha?: number;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          kg_ms_por_ha?: number;
          meses?: NonNullable<Json>;
          nome?: string;
          origem?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'area_integrada_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      atribuicao_cliente: {
        Row: {
          cliente_id: string;
          consultor_id: string;
          criado_em: string;
          fim: string | null;
          id: string;
          inicio: string;
          temporaria: boolean;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          consultor_id: string;
          criado_em?: string;
          fim?: string | null;
          id: string;
          inicio: string;
          temporaria?: boolean;
          tipo: string;
        };
        Update: {
          cliente_id?: string;
          consultor_id?: string;
          criado_em?: string;
          fim?: string | null;
          id?: string;
          inicio?: string;
          temporaria?: boolean;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'atribuicao_cliente_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'atribuicao_cliente_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      auditoria: {
        Row: {
          antes: Json | null;
          autor_id: string | null;
          depois: Json | null;
          em: string;
          id: string;
          operacao: string;
          registro_id: string;
          tabela: string;
          via: string;
        };
        ComputedFields: never;
        Insert: {
          antes?: Json | null;
          autor_id?: string | null;
          depois?: Json | null;
          em?: string;
          id?: string;
          operacao: string;
          registro_id: string;
          tabela: string;
          via: string;
        };
        Update: {
          antes?: Json | null;
          autor_id?: string | null;
          depois?: Json | null;
          em?: string;
          id?: string;
          operacao?: string;
          registro_id?: string;
          tabela?: string;
          via?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'auditoria_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      aviso_do_usuario: {
        Row: {
          assunto: string | null;
          criado_em: string;
          fazenda_id: string | null;
          gravidade: string;
          id: string;
          lida_em: string | null;
          ocorrencia: string;
          origem: string;
          origem_id: string;
          texto: string;
          titulo: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          assunto?: string | null;
          criado_em?: string;
          fazenda_id?: string | null;
          gravidade: string;
          id?: string;
          lida_em?: string | null;
          ocorrencia?: string;
          origem: string;
          origem_id: string;
          texto: string;
          titulo: string;
          usuario_id: string;
        };
        Update: {
          assunto?: string | null;
          criado_em?: string;
          fazenda_id?: string | null;
          gravidade?: string;
          id?: string;
          lida_em?: string | null;
          ocorrencia?: string;
          origem?: string;
          origem_id?: string;
          texto?: string;
          titulo?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'aviso_do_usuario_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'aviso_do_usuario_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      calendario_sanitario_item: {
        Row: {
          categoria_id: string;
          documento_versao_id: string;
          dose: number;
          fazenda_id: string;
          id: string;
          mes: number;
          obrigatorio: boolean;
          produto_id: string;
          unidade_dose: string;
        };
        ComputedFields: never;
        Insert: {
          categoria_id: string;
          documento_versao_id: string;
          dose: number;
          fazenda_id: string;
          id: string;
          mes: number;
          obrigatorio?: boolean;
          produto_id: string;
          unidade_dose: string;
        };
        Update: {
          categoria_id?: string;
          documento_versao_id?: string;
          dose?: number;
          fazenda_id?: string;
          id?: string;
          mes?: number;
          obrigatorio?: boolean;
          produto_id?: string;
          unidade_dose?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'calendario_sanitario_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal_vigente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_produto_id_fk';
            columns: ['produto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      capacidade_do_consultor: {
        Row: {
          autor_id: string;
          criado_em: string;
          horas_por_mes: number;
          id: string;
          usuario_id: string;
          vigente_desde: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          criado_em?: string;
          horas_por_mes: number;
          id?: string;
          usuario_id: string;
          vigente_desde: string;
        };
        Update: {
          autor_id?: string;
          criado_em?: string;
          horas_por_mes?: number;
          id?: string;
          usuario_id?: string;
          vigente_desde?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'capacidade_do_consultor_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'capacidade_do_consultor_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      carga_suporte_recomendacao: {
        Row: {
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          pasto_id: string | null;
          texto: string;
        };
        ComputedFields: never;
        Insert: {
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          pasto_id?: string | null;
          texto: string;
        };
        Update: {
          documento_versao_id?: string;
          fazenda_id?: string;
          id?: string;
          pasto_id?: string | null;
          texto?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'carga_suporte_recomendacao_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'carga_suporte_recomendacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'carga_suporte_recomendacao_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      carga_suporte_resultado: {
        Row: {
          area_efetiva_ha: number;
          cabecas: number | null;
          carga_kg_pv_ha: number | null;
          classificacao: string | null;
          dia_referencia: string;
          documento_versao_id: string;
          epoca: string;
          fazenda_id: string;
          id: string;
          origem_peso: string | null;
          pasto_id: string | null;
          peso_medio_kg: number | null;
          relacao_carga_suporte: number | null;
          situacao: string;
          suporte_kg_pv_ha: number | null;
        };
        ComputedFields: never;
        Insert: {
          area_efetiva_ha: number;
          cabecas?: number | null;
          carga_kg_pv_ha?: number | null;
          classificacao?: string | null;
          dia_referencia: string;
          documento_versao_id: string;
          epoca: string;
          fazenda_id: string;
          id: string;
          origem_peso?: string | null;
          pasto_id?: string | null;
          peso_medio_kg?: number | null;
          relacao_carga_suporte?: number | null;
          situacao: string;
          suporte_kg_pv_ha?: number | null;
        };
        Update: {
          area_efetiva_ha?: number;
          cabecas?: number | null;
          carga_kg_pv_ha?: number | null;
          classificacao?: string | null;
          dia_referencia?: string;
          documento_versao_id?: string;
          epoca?: string;
          fazenda_id?: string;
          id?: string;
          origem_peso?: string | null;
          pasto_id?: string | null;
          peso_medio_kg?: number | null;
          relacao_carga_suporte?: number | null;
          situacao?: string;
          suporte_kg_pv_ha?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'carga_suporte_resultado_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'carga_suporte_resultado_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'carga_suporte_resultado_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      categoria_animal: {
        Row: {
          classe_tamanho_lote: string | null;
          codigo: string;
          id: string;
          idade_maxima_meses: number | null;
          idade_minima_meses: number | null;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          sexo: string | null;
          tecnica: boolean;
          ua_referencia: number | null;
        };
        ComputedFields: never;
        Insert: {
          classe_tamanho_lote?: string | null;
          codigo: string;
          id: string;
          idade_maxima_meses?: number | null;
          idade_minima_meses?: number | null;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          sexo?: string | null;
          tecnica?: boolean;
          ua_referencia?: number | null;
        };
        Update: {
          classe_tamanho_lote?: string | null;
          codigo?: string;
          id?: string;
          idade_maxima_meses?: number | null;
          idade_minima_meses?: number | null;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          sexo?: string | null;
          tecnica?: boolean;
          ua_referencia?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'categoria_animal_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'categoria_animal_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      causa_morte: {
        Row: {
          codigo: string;
          exige_descricao: boolean;
          grupo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
        };
        ComputedFields: never;
        Insert: {
          codigo: string;
          exige_descricao?: boolean;
          grupo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
        };
        Update: {
          codigo?: string;
          exige_descricao?: boolean;
          grupo?: string;
          id?: string;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'causa_morte_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'causa_morte_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      chamada_de_agente: {
        Row: {
          chamada_em: string;
          cliente_oauth_id: string;
          fazenda_id: string | null;
          ferramenta: string;
          id: string;
          requisicao_id: string;
          resultado: string;
          sessao_id: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          chamada_em?: string;
          cliente_oauth_id: string;
          fazenda_id?: string | null;
          ferramenta: string;
          id?: string;
          requisicao_id: string;
          resultado: string;
          sessao_id: string;
          usuario_id: string;
        };
        Update: {
          chamada_em?: string;
          cliente_oauth_id?: string;
          fazenda_id?: string | null;
          ferramenta?: string;
          id?: string;
          requisicao_id?: string;
          resultado?: string;
          sessao_id?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chamada_de_agente_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      chamado: {
        Row: {
          autor_id: string;
          autor_nome: string;
          criado_em: string;
          dados_tecnicos: NonNullable<Json>;
          descricao: string;
          id: string;
          respondido_em: string | null;
          respondido_por: string | null;
          resposta: string | null;
          rota: string;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          autor_nome: string;
          criado_em?: string;
          dados_tecnicos: NonNullable<Json>;
          descricao: string;
          id: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          resposta?: string | null;
          rota: string;
          situacao?: string;
        };
        Update: {
          autor_id?: string;
          autor_nome?: string;
          criado_em?: string;
          dados_tecnicos?: NonNullable<Json>;
          descricao?: string;
          id?: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          resposta?: string | null;
          rota?: string;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'chamado_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'chamado_respondido_por_fk';
            columns: ['respondido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      cliente: {
        Row: {
          aceite_dados_anonimos_em: string | null;
          ativo: boolean;
          cpf_cnpj: string | null;
          criado_em: string;
          id: string;
          nome: string;
          provisorio: boolean;
          tipo_pessoa: string | null;
        };
        ComputedFields: never;
        Insert: {
          aceite_dados_anonimos_em?: string | null;
          ativo?: boolean;
          cpf_cnpj?: string | null;
          criado_em?: string;
          id: string;
          nome: string;
          provisorio?: boolean;
          tipo_pessoa?: string | null;
        };
        Update: {
          aceite_dados_anonimos_em?: string | null;
          ativo?: boolean;
          cpf_cnpj?: string | null;
          criado_em?: string;
          id?: string;
          nome?: string;
          provisorio?: boolean;
          tipo_pessoa?: string | null;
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
          principal: boolean;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          pasto_id: string;
          principal?: boolean;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          pasto_id?: string;
          principal?: boolean;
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
      codigo_provisorio: {
        Row: {
          atualizado_em: string;
          codigo_hash: string;
          criado_em: string;
          erros: number;
          espera_ate: string | null;
          expira_em: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          codigo_hash: string;
          criado_em?: string;
          erros?: number;
          espera_ate?: string | null;
          expira_em: string;
          usuario_id: string;
        };
        Update: {
          atualizado_em?: string;
          codigo_hash?: string;
          criado_em?: string;
          erros?: number;
          espera_ate?: string | null;
          expira_em?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'codigo_provisorio_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: true;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      comando_da_gestao: {
        Row: {
          autor_id: string;
          conteudo: NonNullable<Json>;
          criado_em: string;
          id: string;
          registro_id: string;
          tabela: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          conteudo: NonNullable<Json>;
          criado_em?: string;
          id: string;
          registro_id: string;
          tabela: string;
        };
        Update: {
          autor_id?: string;
          conteudo?: NonNullable<Json>;
          criado_em?: string;
          id?: string;
          registro_id?: string;
          tabela?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comando_da_gestao_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      configuracao_da_fazenda: {
        Row: {
          capacidade_do_veiculo_kg: number | null;
          criado_em: string;
          fazenda_id: string;
          id: string;
          peso_do_saco_kg: number | null;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          capacidade_do_veiculo_kg?: number | null;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          peso_do_saco_kg?: number | null;
          versao: number;
        };
        Update: {
          capacidade_do_veiculo_kg?: number | null;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          peso_do_saco_kg?: number | null;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'configuracao_da_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      confinamento_giro: {
        Row: {
          atualizado_em: string;
          cabecas: number;
          criado_em: string;
          currais: string;
          entrada: string;
          fazenda_id: string;
          id: string;
          lote_id: string | null;
          nutricao_cab_dia: number;
          operacional_cab_dia: number;
          peso_entrada_kg: number;
          peso_saida_kg: number | null;
          preco_arroba_venda: number | null;
          retiro_id: string | null;
          saida: string | null;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          cabecas: number;
          criado_em?: string;
          currais?: string;
          entrada: string;
          fazenda_id: string;
          id: string;
          lote_id?: string | null;
          nutricao_cab_dia?: number;
          operacional_cab_dia?: number;
          peso_entrada_kg: number;
          peso_saida_kg?: number | null;
          preco_arroba_venda?: number | null;
          retiro_id?: string | null;
          saida?: string | null;
          situacao?: string;
        };
        Update: {
          atualizado_em?: string;
          cabecas?: number;
          criado_em?: string;
          currais?: string;
          entrada?: string;
          fazenda_id?: string;
          id?: string;
          lote_id?: string | null;
          nutricao_cab_dia?: number;
          operacional_cab_dia?: number;
          peso_entrada_kg?: number;
          peso_saida_kg?: number | null;
          preco_arroba_venda?: number | null;
          retiro_id?: string | null;
          saida?: string | null;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'confinamento_giro_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'confinamento_giro_lote_id_fk';
            columns: ['lote_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'lote';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'confinamento_giro_retiro_id_fk';
            columns: ['retiro_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'retiro';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      confirmacao_de_agente: {
        Row: {
          autorizacao_id: string;
          cliente_oauth_id: string;
          confirmada_em: string;
          id: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          autorizacao_id: string;
          cliente_oauth_id: string;
          confirmada_em?: string;
          id?: string;
          usuario_id: string;
        };
        Update: {
          autorizacao_id?: string;
          cliente_oauth_id?: string;
          confirmada_em?: string;
          id?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'confirmacao_de_agente_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      consumo_de_servico: {
        Row: {
          confirmado_em: string | null;
          criado_em: string;
          custo: number;
          dia: string;
          id: string;
          mes: string;
          pessoa_id: string | null;
          quantidade: number;
          servico: string;
        };
        ComputedFields: never;
        Insert: {
          confirmado_em?: string | null;
          criado_em?: string;
          custo?: number;
          dia: string;
          id?: string;
          mes: string;
          pessoa_id?: string | null;
          quantidade?: number;
          servico: string;
        };
        Update: {
          confirmado_em?: string | null;
          criado_em?: string;
          custo?: number;
          dia?: string;
          id?: string;
          mes?: string;
          pessoa_id?: string | null;
          quantidade?: number;
          servico?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'consumo_de_servico_pessoa_id_fk';
            columns: ['pessoa_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'consumo_de_servico_servico_fk';
            columns: ['servico'];
            isOneToOne: false;
            referencedRelation: 'servico_externo';
            referencedColumns: ['servico'];
          },
        ];
      };
      contrato: {
        Row: {
          cliente_id: string;
          criado_em: string;
          fazendas: NonNullable<Json>;
          fim: string;
          id: string;
          inicio: string;
          renovacao: string;
          situacao: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          criado_em?: string;
          fazendas: NonNullable<Json>;
          fim: string;
          id: string;
          inicio: string;
          renovacao: string;
          situacao: string;
          versao: number;
        };
        Update: {
          cliente_id?: string;
          criado_em?: string;
          fazendas?: NonNullable<Json>;
          fim?: string;
          id?: string;
          inicio?: string;
          renovacao?: string;
          situacao?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'contrato_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
        ];
      };
      contrato_arquivo: {
        Row: {
          bytes: number;
          caminho: string;
          cliente_id: string;
          contrato_id: string;
          enviado_em: string;
          enviado_por: string;
          id: string;
          sha256: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          caminho: string;
          cliente_id: string;
          contrato_id: string;
          enviado_em?: string;
          enviado_por: string;
          id: string;
          sha256: string;
        };
        Update: {
          bytes?: number;
          caminho?: string;
          cliente_id?: string;
          contrato_id?: string;
          enviado_em?: string;
          enviado_por?: string;
          id?: string;
          sha256?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'contrato_arquivo_contrato_id_fk';
            columns: ['contrato_id', 'cliente_id'];
            isOneToOne: false;
            referencedRelation: 'contrato';
            referencedColumns: ['id', 'cliente_id'];
          },
          {
            foreignKeyName: 'contrato_arquivo_enviado_por_fk';
            columns: ['enviado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      contrato_valor: {
        Row: {
          autor_id: string;
          cliente_id: string;
          contrato_id: string;
          contrato_versao: number;
          criado_em: string;
          id: string;
          mensalidade: number;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          cliente_id: string;
          contrato_id: string;
          contrato_versao: number;
          criado_em?: string;
          id?: string;
          mensalidade: number;
          vigente_desde?: string | null;
        };
        Update: {
          autor_id?: string;
          cliente_id?: string;
          contrato_id?: string;
          contrato_versao?: number;
          criado_em?: string;
          id?: string;
          mensalidade?: number;
          vigente_desde?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'contrato_valor_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'contrato_valor_contrato_id_fk';
            columns: ['contrato_id', 'cliente_id'];
            isOneToOne: false;
            referencedRelation: 'contrato';
            referencedColumns: ['id', 'cliente_id'];
          },
        ];
      };
      convite: {
        Row: {
          aceito_em: string | null;
          aceito_por: string | null;
          alvo: string;
          criado_em: string;
          criado_por: string;
          email: string;
          expira_em: string;
          fazenda_id: string | null;
          id: string;
          nome: string;
          papel_maxima: string | null;
          perfil: string | null;
          regiao_id: string | null;
          retiros: string[];
          revogado_em: string | null;
          situacao: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          aceito_em?: string | null;
          aceito_por?: string | null;
          alvo: string;
          criado_em?: string;
          criado_por: string;
          email: string;
          expira_em: string;
          fazenda_id?: string | null;
          id: string;
          nome: string;
          papel_maxima?: string | null;
          perfil?: string | null;
          regiao_id?: string | null;
          retiros?: string[];
          revogado_em?: string | null;
          situacao?: string;
          versao?: number;
        };
        Update: {
          aceito_em?: string | null;
          aceito_por?: string | null;
          alvo?: string;
          criado_em?: string;
          criado_por?: string;
          email?: string;
          expira_em?: string;
          fazenda_id?: string | null;
          id?: string;
          nome?: string;
          papel_maxima?: string | null;
          perfil?: string | null;
          regiao_id?: string | null;
          retiros?: string[];
          revogado_em?: string | null;
          situacao?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'convite_aceito_por_fk';
            columns: ['aceito_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'convite_criado_por_fk';
            columns: ['criado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'convite_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'convite_regiao_id_fk';
            columns: ['regiao_id'];
            isOneToOne: false;
            referencedRelation: 'regiao';
            referencedColumns: ['id'];
          },
        ];
      };
      curral: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
          sistema_de_terminacao_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
          sistema_de_terminacao_id?: string | null;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          retiro_id?: string;
          sistema_de_terminacao_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'curral_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'curral_retiro_id_fk';
            columns: ['retiro_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'retiro';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'curral_sistema_de_terminacao_id_fk';
            columns: ['sistema_de_terminacao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'sistema_de_terminacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      curva_ganho: {
        Row: {
          fracao_abr: number;
          fracao_ago: number;
          fracao_dez: number;
          fracao_fev: number;
          fracao_jan: number;
          fracao_jul: number;
          fracao_jun: number;
          fracao_mai: number;
          fracao_mar: number;
          fracao_nov: number;
          fracao_out: number;
          fracao_set: number;
          ganho_arrobas_ano: number;
          grupo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          peso_saida_kg: number;
        };
        ComputedFields: never;
        Insert: {
          fracao_abr: number;
          fracao_ago: number;
          fracao_dez: number;
          fracao_fev: number;
          fracao_jan: number;
          fracao_jul: number;
          fracao_jun: number;
          fracao_mai: number;
          fracao_mar: number;
          fracao_nov: number;
          fracao_out: number;
          fracao_set: number;
          ganho_arrobas_ano: number;
          grupo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          peso_saida_kg: number;
        };
        Update: {
          fracao_abr?: number;
          fracao_ago?: number;
          fracao_dez?: number;
          fracao_fev?: number;
          fracao_jan?: number;
          fracao_jul?: number;
          fracao_jun?: number;
          fracao_mai?: number;
          fracao_mar?: number;
          fracao_nov?: number;
          fracao_out?: number;
          fracao_set?: number;
          ganho_arrobas_ano?: number;
          grupo?: string;
          id?: string;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          peso_saida_kg?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'curva_ganho_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'curva_ganho_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      custo_hora_do_consultor: {
        Row: {
          autor_id: string;
          criado_em: string;
          id: string;
          usuario_id: string;
          valor_por_hora: number;
          vigente_desde: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          criado_em?: string;
          id?: string;
          usuario_id: string;
          valor_por_hora: number;
          vigente_desde: string;
        };
        Update: {
          autor_id?: string;
          criado_em?: string;
          id?: string;
          usuario_id?: string;
          valor_por_hora?: number;
          vigente_desde?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'custo_hora_do_consultor_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'custo_hora_do_consultor_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      despesa_do_consultor: {
        Row: {
          categoria: string;
          consultor_id: string;
          criado_em: string;
          decidida_em: string | null;
          decidida_por: string | null;
          detalhe: string;
          dia: string;
          enviada_em: string | null;
          foto_ref: string | null;
          id: string;
          km: number | null;
          motivo: string | null;
          motivo_do_ajuste: string | null;
          motivo_sem_comprovante: string | null;
          repassar: boolean;
          sem_comprovante: boolean;
          situacao: string;
          valor: number | null;
          valor_por_km: number | null;
          versao: number;
          visita_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          categoria: string;
          consultor_id: string;
          criado_em?: string;
          decidida_em?: string | null;
          decidida_por?: string | null;
          detalhe: string;
          dia: string;
          enviada_em?: string | null;
          foto_ref?: string | null;
          id: string;
          km?: number | null;
          motivo?: string | null;
          motivo_do_ajuste?: string | null;
          motivo_sem_comprovante?: string | null;
          repassar?: boolean;
          sem_comprovante?: boolean;
          situacao: string;
          valor?: number | null;
          valor_por_km?: number | null;
          versao: number;
          visita_id?: string | null;
        };
        Update: {
          categoria?: string;
          consultor_id?: string;
          criado_em?: string;
          decidida_em?: string | null;
          decidida_por?: string | null;
          detalhe?: string;
          dia?: string;
          enviada_em?: string | null;
          foto_ref?: string | null;
          id?: string;
          km?: number | null;
          motivo?: string | null;
          motivo_do_ajuste?: string | null;
          motivo_sem_comprovante?: string | null;
          repassar?: boolean;
          sem_comprovante?: boolean;
          situacao?: string;
          valor?: number | null;
          valor_por_km?: number | null;
          versao?: number;
          visita_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'despesa_do_consultor_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_do_consultor_decidida_por_fkey';
            columns: ['decidida_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_do_consultor_visita_id_fk';
            columns: ['visita_id'];
            isOneToOne: false;
            referencedRelation: 'visita';
            referencedColumns: ['id'];
          },
        ];
      };
      despesa_documento: {
        Row: {
          bytes: number;
          caminho: string;
          cliente_id: string | null;
          competencia: string;
          consultor_id: string | null;
          gerado_em: string;
          gerado_por: string;
          id: string;
          sha256: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          caminho: string;
          cliente_id?: string | null;
          competencia: string;
          consultor_id?: string | null;
          gerado_em?: string;
          gerado_por: string;
          id: string;
          sha256: string;
          tipo: string;
        };
        Update: {
          bytes?: number;
          caminho?: string;
          cliente_id?: string | null;
          competencia?: string;
          consultor_id?: string | null;
          gerado_em?: string;
          gerado_por?: string;
          id?: string;
          sha256?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'despesa_documento_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_documento_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_documento_gerado_por_fk';
            columns: ['gerado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      despesa_envio_do_mes: {
        Row: {
          consultor_id: string;
          enviado_em: string;
          enviado_por: string;
          id: string;
          mes: string;
        };
        ComputedFields: never;
        Insert: {
          consultor_id: string;
          enviado_em?: string;
          enviado_por: string;
          id?: string;
          mes: string;
        };
        Update: {
          consultor_id?: string;
          enviado_em?: string;
          enviado_por?: string;
          id?: string;
          mes?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'despesa_envio_do_mes_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_envio_do_mes_enviado_por_fk';
            columns: ['enviado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      despesa_parte: {
        Row: {
          cliente_id: string | null;
          criado_em: string;
          despesa_id: string;
          id: string;
          repassar: boolean;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          cliente_id?: string | null;
          criado_em?: string;
          despesa_id: string;
          id: string;
          repassar?: boolean;
          valor: number;
        };
        Update: {
          cliente_id?: string | null;
          criado_em?: string;
          despesa_id?: string;
          id?: string;
          repassar?: boolean;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'despesa_parte_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_parte_despesa_id_fk';
            columns: ['despesa_id'];
            isOneToOne: false;
            referencedRelation: 'despesa_do_consultor';
            referencedColumns: ['id'];
          },
        ];
      };
      dieta_planejada: {
        Row: {
          atualizado_em: string;
          atualizado_por: string;
          conteudo: NonNullable<Json>;
          fazenda_id: string;
          id: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          atualizado_por: string;
          conteudo: NonNullable<Json>;
          fazenda_id: string;
          id: string;
          versao?: number;
        };
        Update: {
          atualizado_em?: string;
          atualizado_por?: string;
          conteudo?: NonNullable<Json>;
          fazenda_id?: string;
          id?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'dieta_planejada_atualizado_por_fk';
            columns: ['atualizado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dieta_planejada_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: true;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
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
          revisao: number;
          tipo: string;
          travado_em: string | null;
          travado_por: string | null;
          versao_publicada_id: string | null;
          visita_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ano?: number | null;
          criado_em?: string;
          estado?: string;
          fazenda_id: string;
          id: string;
          requer_aprovacao?: boolean;
          revisao?: number;
          tipo: string;
          travado_em?: string | null;
          travado_por?: string | null;
          versao_publicada_id?: string | null;
          visita_id?: string | null;
        };
        Update: {
          ano?: number | null;
          criado_em?: string;
          estado?: string;
          fazenda_id?: string;
          id?: string;
          requer_aprovacao?: boolean;
          revisao?: number;
          tipo?: string;
          travado_em?: string | null;
          travado_por?: string | null;
          versao_publicada_id?: string | null;
          visita_id?: string | null;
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
          {
            foreignKeyName: 'documento_visita_id_fk';
            columns: ['visita_id'];
            isOneToOne: true;
            referencedRelation: 'visita';
            referencedColumns: ['id'];
          },
        ];
      };
      documento_versao: {
        Row: {
          criado_em: string;
          documento_id: string;
          entrada: Json | null;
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
          entrada?: Json | null;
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
          entrada?: Json | null;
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
      embalagem: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          peso_kg: number;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          peso_kg: number;
          suplemento_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          peso_kg?: number;
          suplemento_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'embalagem_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'embalagem_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      entrega: {
        Row: {
          arquivo_bytes: number;
          arquivo_caminho: string;
          arquivo_sha256: string;
          comentario_consultor: string | null;
          documento_versao_id: string;
          entregue_em: string;
          entregue_por: string;
          fazenda_id: string;
          id: string;
          relatorio: Json | null;
          revisao_de_entrega_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          arquivo_bytes: number;
          arquivo_caminho: string;
          arquivo_sha256: string;
          comentario_consultor?: string | null;
          documento_versao_id: string;
          entregue_em?: string;
          entregue_por: string;
          fazenda_id: string;
          id: string;
          relatorio?: Json | null;
          revisao_de_entrega_id?: string | null;
        };
        Update: {
          arquivo_bytes?: number;
          arquivo_caminho?: string;
          arquivo_sha256?: string;
          comentario_consultor?: string | null;
          documento_versao_id?: string;
          entregue_em?: string;
          entregue_por?: string;
          fazenda_id?: string;
          id?: string;
          relatorio?: Json | null;
          revisao_de_entrega_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'entrega_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'entrega_entregue_por_fk';
            columns: ['entregue_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'entrega_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'entrega_revisao_de_entrega_id_fk';
            columns: ['revisao_de_entrega_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'entrega';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      entrega_do_aviso: {
        Row: {
          aviso_id: string;
          canal: string;
          criado_em: string;
          enviado_em: string | null;
          erro: string | null;
          id: string;
          situacao: string;
          tentativas: number;
        };
        ComputedFields: never;
        Insert: {
          aviso_id: string;
          canal: string;
          criado_em?: string;
          enviado_em?: string | null;
          erro?: string | null;
          id?: string;
          situacao?: string;
          tentativas?: number;
        };
        Update: {
          aviso_id?: string;
          canal?: string;
          criado_em?: string;
          enviado_em?: string | null;
          erro?: string | null;
          id?: string;
          situacao?: string;
          tentativas?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'entrega_do_aviso_aviso_id_fk';
            columns: ['aviso_id'];
            isOneToOne: false;
            referencedRelation: 'aviso_do_usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      entrega_leitura: {
        Row: {
          entrega_id: string;
          fazenda_id: string;
          id: string;
          lida_em: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          entrega_id: string;
          fazenda_id: string;
          id?: string;
          lida_em?: string;
          usuario_id: string;
        };
        Update: {
          entrega_id?: string;
          fazenda_id?: string;
          id?: string;
          lida_em?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'entrega_leitura_entrega_id_fk';
            columns: ['entrega_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'entrega';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'entrega_leitura_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      equipe_maxima: {
        Row: {
          ativo: boolean;
          criado_em: string;
          id: string;
          papel: string;
          regiao_id: string | null;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          id: string;
          papel: string;
          regiao_id?: string | null;
          usuario_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          id?: string;
          papel?: string;
          regiao_id?: string | null;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'equipe_maxima_regiao_id_fk';
            columns: ['regiao_id'];
            isOneToOne: false;
            referencedRelation: 'regiao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'equipe_maxima_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      espera_do_primeiro_acesso: {
        Row: {
          atualizado_em: string;
          erros: number;
          espera_ate: string | null;
          rede_hash: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          erros?: number;
          espera_ate?: string | null;
          rede_hash: string;
        };
        Update: {
          atualizado_em?: string;
          erros?: number;
          espera_ate?: string | null;
          rede_hash?: string;
        };
        Relationships: [];
      };
      estoque_camada: {
        Row: {
          batida_evento_id: string;
          criado_em: string;
          fazenda_id: string;
          formula_versao_id: string;
          id: string;
          produzida_em: string;
          sacos_produzidos: number;
          sacos_restantes: number;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          batida_evento_id: string;
          criado_em?: string;
          fazenda_id: string;
          formula_versao_id: string;
          id: string;
          produzida_em: string;
          sacos_produzidos: number;
          sacos_restantes: number;
          suplemento_id: string;
        };
        Update: {
          batida_evento_id?: string;
          criado_em?: string;
          fazenda_id?: string;
          formula_versao_id?: string;
          id?: string;
          produzida_em?: string;
          sacos_produzidos?: number;
          sacos_restantes?: number;
          suplemento_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'estoque_camada_batida_evento_id_fk';
            columns: ['batida_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_camada_batida_evento_id_fk';
            columns: ['batida_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_camada_batida_evento_id_fk';
            columns: ['batida_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_camada_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'estoque_camada_formula_versao_id_fk';
            columns: ['formula_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'formula_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_camada_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      estoque_custo: {
        Row: {
          atualizado_em: string;
          estoque_saldo_id: string;
          fazenda_id: string;
          id: string;
          quilos_com_preco: number;
          valor_pago: number;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          estoque_saldo_id: string;
          fazenda_id: string;
          id: string;
          quilos_com_preco?: number;
          valor_pago?: number;
        };
        Update: {
          atualizado_em?: string;
          estoque_saldo_id?: string;
          fazenda_id?: string;
          id?: string;
          quilos_com_preco?: number;
          valor_pago?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'estoque_custo_estoque_saldo_id_fk';
            columns: ['estoque_saldo_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'estoque_saldo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_custo_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      estoque_entrada_preco: {
        Row: {
          criado_em: string;
          entrada_evento_id: string;
          fazenda_id: string;
          id: string;
          insumo_fazenda_id: string;
          preco_informado_em: string | null;
          preco_informado_por: string | null;
          preco_kg: number | null;
          quilos: number;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          entrada_evento_id: string;
          fazenda_id: string;
          id: string;
          insumo_fazenda_id: string;
          preco_informado_em?: string | null;
          preco_informado_por?: string | null;
          preco_kg?: number | null;
          quilos: number;
        };
        Update: {
          criado_em?: string;
          entrada_evento_id?: string;
          fazenda_id?: string;
          id?: string;
          insumo_fazenda_id?: string;
          preco_informado_em?: string | null;
          preco_informado_por?: string | null;
          preco_kg?: number | null;
          quilos?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'estoque_entrada_preco_entrada_evento_id_fk';
            columns: ['entrada_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_entrada_preco_entrada_evento_id_fk';
            columns: ['entrada_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_entrada_preco_entrada_evento_id_fk';
            columns: ['entrada_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_entrada_preco_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'estoque_entrada_preco_insumo_fazenda_id_fk';
            columns: ['insumo_fazenda_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_entrada_preco_preco_informado_por_fk';
            columns: ['preco_informado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      estoque_saldo: {
        Row: {
          atualizado_em: string;
          fazenda_id: string;
          id: string;
          insumo_fazenda_id: string | null;
          quilos: number | null;
          sacos: number | null;
          suplemento_id: string | null;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          fazenda_id: string;
          id: string;
          insumo_fazenda_id?: string | null;
          quilos?: number | null;
          sacos?: number | null;
          suplemento_id?: string | null;
          versao?: number;
        };
        Update: {
          atualizado_em?: string;
          fazenda_id?: string;
          id?: string;
          insumo_fazenda_id?: string | null;
          quilos?: number | null;
          sacos?: number | null;
          suplemento_id?: string | null;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'estoque_saldo_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'estoque_saldo_insumo_fazenda_id_fk';
            columns: ['insumo_fazenda_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'estoque_saldo_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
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
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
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
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_corrige_evento_id_fk';
            columns: ['corrige_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_corrige_evento_id_fk';
            columns: ['corrige_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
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
      evento_agregado: {
        Row: {
          agregado: string;
          aparelho_id: string | null;
          evento_id: string;
          fazenda_id: string;
          id: string;
          sequencia: number;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          agregado: string;
          aparelho_id?: string | null;
          evento_id: string;
          fazenda_id: string;
          id?: string;
          sequencia?: never;
          versao: number;
        };
        Update: {
          agregado?: string;
          aparelho_id?: string | null;
          evento_id?: string;
          fazenda_id?: string;
          id?: string;
          sequencia?: never;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_agregado_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_agregado_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_agregado_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_agregado_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      evento_aprovacao: {
        Row: {
          decidido_em: string;
          decidido_por: string;
          decisao: string;
          evento_id: string;
          fazenda_id: string;
          id: string;
          motivo: string | null;
          payload_ajustado: Json | null;
        };
        ComputedFields: never;
        Insert: {
          decidido_em: string;
          decidido_por: string;
          decisao: string;
          evento_id: string;
          fazenda_id: string;
          id?: string;
          motivo?: string | null;
          payload_ajustado?: Json | null;
        };
        Update: {
          decidido_em?: string;
          decidido_por?: string;
          decisao?: string;
          evento_id?: string;
          fazenda_id?: string;
          id?: string;
          motivo?: string | null;
          payload_ajustado?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_aprovacao_decidido_por_fk';
            columns: ['decidido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evento_aprovacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_aprovacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_aprovacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_aprovacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      evento_foto: {
        Row: {
          bytes: number;
          caminho: string;
          criado_em: string;
          enviada_por: string;
          evento_id: string;
          fazenda_id: string;
          id: string;
          latitude: number | null;
          longitude: number | null;
          precisao_m: number | null;
          tirada_em: string;
        };
        ComputedFields: never;
        Insert: {
          bytes: number;
          caminho: string;
          criado_em?: string;
          enviada_por: string;
          evento_id: string;
          fazenda_id: string;
          id: string;
          latitude?: number | null;
          longitude?: number | null;
          precisao_m?: number | null;
          tirada_em: string;
        };
        Update: {
          bytes?: number;
          caminho?: string;
          criado_em?: string;
          enviada_por?: string;
          evento_id?: string;
          fazenda_id?: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          precisao_m?: number | null;
          tirada_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_foto_enviada_por_fk';
            columns: ['enviada_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evento_foto_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_foto_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_foto_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_foto_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      evento_revisao: {
        Row: {
          criado_em: string;
          detalhe: NonNullable<Json>;
          evento_id: string;
          fazenda_id: string;
          id: string;
          motivo: string;
          motivo_do_ajuste: string | null;
          payload_ajustado: Json | null;
          resolucao: string | null;
          resolvido_em: string | null;
          resolvido_por: string | null;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          detalhe?: NonNullable<Json>;
          evento_id: string;
          fazenda_id: string;
          id?: string;
          motivo: string;
          motivo_do_ajuste?: string | null;
          payload_ajustado?: Json | null;
          resolucao?: string | null;
          resolvido_em?: string | null;
          resolvido_por?: string | null;
        };
        Update: {
          criado_em?: string;
          detalhe?: NonNullable<Json>;
          evento_id?: string;
          fazenda_id?: string;
          id?: string;
          motivo?: string;
          motivo_do_ajuste?: string | null;
          payload_ajustado?: Json | null;
          resolucao?: string | null;
          resolvido_em?: string | null;
          resolvido_por?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_revisao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_revisao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_revisao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_revisao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evento_revisao_resolvido_por_fk';
            columns: ['resolvido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      fato_de_aviso: {
        Row: {
          criado_em: string;
          fazenda_id: string;
          gravidade: string;
          id: string;
          ocorrencia: string;
          origem_id: string | null;
          papeis_destinatarios: string[];
          perfis_destinatarios: string[];
          texto: string;
          tipo: string;
          titulo: string;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          fazenda_id: string;
          gravidade: string;
          id?: string;
          ocorrencia: string;
          origem_id?: string | null;
          papeis_destinatarios?: string[];
          perfis_destinatarios?: string[];
          texto: string;
          tipo: string;
          titulo: string;
        };
        Update: {
          criado_em?: string;
          fazenda_id?: string;
          gravidade?: string;
          id?: string;
          ocorrencia?: string;
          origem_id?: string | null;
          papeis_destinatarios?: string[];
          perfis_destinatarios?: string[];
          texto?: string;
          tipo?: string;
          titulo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fato_de_aviso_fazenda_id_fk';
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
          regiao_id: string | null;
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
          regiao_id?: string | null;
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
          regiao_id?: string | null;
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
          {
            foreignKeyName: 'fazenda_regiao_id_fk';
            columns: ['regiao_id'];
            isOneToOne: false;
            referencedRelation: 'regiao';
            referencedColumns: ['id'];
          },
        ];
      };
      formula: {
        Row: {
          criado_em: string;
          fazenda_id: string;
          id: string;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          fazenda_id: string;
          id: string;
          suplemento_id: string;
        };
        Update: {
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          suplemento_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'formula_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'formula_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      formula_ingrediente: {
        Row: {
          fazenda_id: string;
          formula_versao_id: string;
          id: string;
          inclusao: number;
          insumo_fazenda_id: string;
        };
        ComputedFields: never;
        Insert: {
          fazenda_id: string;
          formula_versao_id: string;
          id: string;
          inclusao: number;
          insumo_fazenda_id: string;
        };
        Update: {
          fazenda_id?: string;
          formula_versao_id?: string;
          id?: string;
          inclusao?: number;
          insumo_fazenda_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'formula_ingrediente_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'formula_ingrediente_formula_versao_id_fk';
            columns: ['formula_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'formula_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'formula_ingrediente_insumo_fazenda_id_fk';
            columns: ['insumo_fazenda_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      formula_versao: {
        Row: {
          autor_id: string;
          criado_em: string;
          fazenda_id: string;
          formula_id: string;
          id: string;
          motivo: string;
          numero: number;
          vigente_desde: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          criado_em?: string;
          fazenda_id: string;
          formula_id: string;
          id: string;
          motivo: string;
          numero: number;
          vigente_desde: string;
        };
        Update: {
          autor_id?: string;
          criado_em?: string;
          fazenda_id?: string;
          formula_id?: string;
          id?: string;
          motivo?: string;
          numero?: number;
          vigente_desde?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'formula_versao_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'formula_versao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'formula_versao_formula_id_fk';
            columns: ['formula_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'formula';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      forrageira: {
        Row: {
          altura_entrada_cm: number | null;
          altura_saida_cm: number | null;
          codigo: string;
          densidade_kg_ms_cm: number;
          dias_safra: number;
          diferimento_kg_ms_ha: number;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          producao_potencial_kg_ms_ha: number;
          provisorio: boolean;
          sigla: string;
        };
        ComputedFields: never;
        Insert: {
          altura_entrada_cm?: number | null;
          altura_saida_cm?: number | null;
          codigo: string;
          densidade_kg_ms_cm: number;
          dias_safra: number;
          diferimento_kg_ms_ha: number;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          producao_potencial_kg_ms_ha: number;
          provisorio?: boolean;
          sigla: string;
        };
        Update: {
          altura_entrada_cm?: number | null;
          altura_saida_cm?: number | null;
          codigo?: string;
          densidade_kg_ms_cm?: number;
          dias_safra?: number;
          diferimento_kg_ms_ha?: number;
          id?: string;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          producao_potencial_kg_ms_ha?: number;
          provisorio?: boolean;
          sigla?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'forrageira_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'forrageira_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      inscricao_de_push: {
        Row: {
          atualizado_em: string;
          chave_auth: string;
          chave_p256dh: string;
          criado_em: string;
          endpoint: string;
          id: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          chave_auth: string;
          chave_p256dh: string;
          criado_em?: string;
          endpoint: string;
          id?: string;
          usuario_id: string;
        };
        Update: {
          atualizado_em?: string;
          chave_auth?: string;
          chave_p256dh?: string;
          criado_em?: string;
          endpoint?: string;
          id?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'inscricao_de_push_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      insumo_catalogo: {
        Row: {
          ativo: boolean;
          codigo: string;
          criado_em: string;
          id: string;
          nome: string;
          prazo_entrega_dias: number | null;
          tipo: string;
          unidade_uso: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          codigo: string;
          criado_em?: string;
          id: string;
          nome: string;
          prazo_entrega_dias?: number | null;
          tipo: string;
          unidade_uso?: string;
        };
        Update: {
          ativo?: boolean;
          codigo?: string;
          criado_em?: string;
          id?: string;
          nome?: string;
          prazo_entrega_dias?: number | null;
          tipo?: string;
          unidade_uso?: string;
        };
        Relationships: [];
      };
      insumo_catalogo_item: {
        Row: {
          codigo: string;
          id: string;
          insumo_catalogo_id: string | null;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          prazo_entrega_dias: number | null;
          tipo: string;
          unidade_uso: string;
        };
        ComputedFields: never;
        Insert: {
          codigo: string;
          id: string;
          insumo_catalogo_id?: string | null;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          prazo_entrega_dias?: number | null;
          tipo: string;
          unidade_uso?: string;
        };
        Update: {
          codigo?: string;
          id?: string;
          insumo_catalogo_id?: string | null;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          prazo_entrega_dias?: number | null;
          tipo?: string;
          unidade_uso?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'insumo_catalogo_item_insumo_catalogo_id_fk';
            columns: ['insumo_catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_catalogo';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'insumo_catalogo_item_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'insumo_catalogo_item_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      insumo_embalagem: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string | null;
          id: string;
          insumo_catalogo_id: string | null;
          insumo_fazenda_id: string | null;
          nome: string;
          quilos: number;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string | null;
          id: string;
          insumo_catalogo_id?: string | null;
          insumo_fazenda_id?: string | null;
          nome: string;
          quilos: number;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string | null;
          id?: string;
          insumo_catalogo_id?: string | null;
          insumo_fazenda_id?: string | null;
          nome?: string;
          quilos?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'insumo_embalagem_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'insumo_embalagem_insumo_catalogo_id_fk';
            columns: ['insumo_catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_catalogo';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'insumo_embalagem_insumo_fazenda_id_fk';
            columns: ['insumo_fazenda_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      insumo_fazenda: {
        Row: {
          ativo: boolean;
          criado_em: string;
          custo_kg: number | null;
          estoque_seguranca_kg: number | null;
          fazenda_id: string;
          id: string;
          insumo_catalogo_id: string | null;
          nome: string;
          prazo_entrega_dias: number | null;
          tipo: string;
          unidade_uso: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          custo_kg?: number | null;
          estoque_seguranca_kg?: number | null;
          fazenda_id: string;
          id: string;
          insumo_catalogo_id?: string | null;
          nome: string;
          prazo_entrega_dias?: number | null;
          tipo: string;
          unidade_uso?: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          custo_kg?: number | null;
          estoque_seguranca_kg?: number | null;
          fazenda_id?: string;
          id?: string;
          insumo_catalogo_id?: string | null;
          nome?: string;
          prazo_entrega_dias?: number | null;
          tipo?: string;
          unidade_uso?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'insumo_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'insumo_fazenda_insumo_catalogo_id_fk';
            columns: ['insumo_catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_catalogo';
            referencedColumns: ['id'];
          },
        ];
      };
      km_padrao: {
        Row: {
          id: string;
          padrao_tipo: string;
          padrao_versao_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          padrao_tipo?: string;
          padrao_versao_id: string;
          valor: number;
        };
        Update: {
          id?: string;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'km_padrao_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: true;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'km_padrao_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: true;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      limite_do_plano_gratuito: {
        Row: {
          avisado_em: string | null;
          capacidade_bytes: number;
          id: string;
          limite: string;
          medido_bytes: number | null;
          medido_em: string | null;
          percentual_de_aviso: number;
        };
        ComputedFields: never;
        Insert: {
          avisado_em?: string | null;
          capacidade_bytes: number;
          id?: string;
          limite: string;
          medido_bytes?: number | null;
          medido_em?: string | null;
          percentual_de_aviso?: number;
        };
        Update: {
          avisado_em?: string | null;
          capacidade_bytes?: number;
          id?: string;
          limite?: string;
          medido_bytes?: number | null;
          medido_em?: string | null;
          percentual_de_aviso?: number;
        };
        Relationships: [];
      };
      link_da_entrega: {
        Row: {
          criado_em: string;
          criado_por: string;
          entrega_id: string;
          fazenda_id: string;
          id: string;
          revogado_em: string | null;
          revogado_por: string | null;
          token_hash: string;
          vence_em: string;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          criado_por: string;
          entrega_id: string;
          fazenda_id: string;
          id?: string;
          revogado_em?: string | null;
          revogado_por?: string | null;
          token_hash: string;
          vence_em: string;
        };
        Update: {
          criado_em?: string;
          criado_por?: string;
          entrega_id?: string;
          fazenda_id?: string;
          id?: string;
          revogado_em?: string | null;
          revogado_por?: string | null;
          token_hash?: string;
          vence_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'link_da_entrega_criado_por_fk';
            columns: ['criado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'link_da_entrega_entrega_id_fk';
            columns: ['entrega_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'entrega';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'link_da_entrega_revogado_por_fk';
            columns: ['revogado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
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
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'lote_criado_por_evento_id_fk';
            columns: ['criado_por_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'lote_criado_por_evento_id_fk';
            columns: ['criado_por_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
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
          ativo: boolean;
          categorias_atendidas: string[];
          cocho_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          categorias_atendidas?: string[];
          cocho_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          suplemento_id: string;
        };
        Update: {
          ativo?: boolean;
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
          raca_fazenda_id: string | null;
          raca_id: string | null;
          sexo: string | null;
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
          raca_fazenda_id?: string | null;
          raca_id?: string | null;
          sexo?: string | null;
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
          raca_fazenda_id?: string | null;
          raca_id?: string | null;
          sexo?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'lote_composicao_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lote_composicao_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal_vigente';
            referencedColumns: ['id'];
          },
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
          {
            foreignKeyName: 'lote_composicao_raca_fazenda_id_fk';
            columns: ['raca_fazenda_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'raca_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'lote_composicao_raca_id_fk';
            columns: ['raca_id'];
            isOneToOne: false;
            referencedRelation: 'raca';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lote_composicao_raca_id_fk';
            columns: ['raca_id'];
            isOneToOne: false;
            referencedRelation: 'raca_vigente';
            referencedColumns: ['id'];
          },
        ];
      };
      nota_do_pbc: {
        Row: {
          autor_id: string;
          autor_nome: string;
          criado_em: string;
          fazenda_id: string;
          id: string;
          indicador: string | null;
          texto: string;
          visibilidade: string;
        };
        ComputedFields: never;
        Insert: {
          autor_id: string;
          autor_nome: string;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          indicador?: string | null;
          texto: string;
          visibilidade: string;
        };
        Update: {
          autor_id?: string;
          autor_nome?: string;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          indicador?: string | null;
          texto?: string;
          visibilidade?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nota_do_pbc_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nota_do_pbc_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      nota_rapida: {
        Row: {
          dispensada: boolean;
          evento_id: string;
          evento_tipo: string;
          fazenda_id: string;
          id: string;
          nota: number | null;
          respondente_id: string;
          respondido_em: string;
        };
        ComputedFields: never;
        Insert: {
          dispensada?: boolean;
          evento_id: string;
          evento_tipo: string;
          fazenda_id: string;
          id: string;
          nota?: number | null;
          respondente_id: string;
          respondido_em?: string;
        };
        Update: {
          dispensada?: boolean;
          evento_id?: string;
          evento_tipo?: string;
          fazenda_id?: string;
          id?: string;
          nota?: number | null;
          respondente_id?: string;
          respondido_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'nota_rapida_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nota_rapida_respondente_id_fk';
            columns: ['respondente_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      padrao_ajuste_fazenda: {
        Row: {
          afeta_benchmark: boolean;
          ativo: boolean;
          autor_id: string;
          chave: string;
          criado_em: string;
          fazenda_id: string;
          id: string;
          justificativa: string;
          padrao_tipo: string;
          padrao_versao_id: string;
          pasto_id: string | null;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          afeta_benchmark?: boolean;
          ativo?: boolean;
          autor_id: string;
          chave: string;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          justificativa: string;
          padrao_tipo: string;
          padrao_versao_id: string;
          pasto_id?: string | null;
          valor: number;
        };
        Update: {
          afeta_benchmark?: boolean;
          ativo?: boolean;
          autor_id?: string;
          chave?: string;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          justificativa?: string;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          pasto_id?: string | null;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'padrao_ajuste_fazenda_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'padrao_ajuste_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'padrao_ajuste_fazenda_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'padrao_ajuste_fazenda_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'padrao_ajuste_fazenda_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      padrao_documento: {
        Row: {
          conteudo: NonNullable<Json>;
          id: string;
          padrao_tipo: string;
          padrao_versao_id: string;
        };
        ComputedFields: never;
        Insert: {
          conteudo: NonNullable<Json>;
          id: string;
          padrao_tipo: string;
          padrao_versao_id: string;
        };
        Update: {
          conteudo?: NonNullable<Json>;
          id?: string;
          padrao_tipo?: string;
          padrao_versao_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'padrao_documento_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'padrao_documento_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      padrao_rascunho: {
        Row: {
          baseado_na: number | null;
          conteudo: Json | null;
          editado_em: string;
          editado_por: string;
          id: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          baseado_na?: number | null;
          conteudo?: Json | null;
          editado_em?: string;
          editado_por: string;
          id: string;
          tipo: string;
        };
        Update: {
          baseado_na?: number | null;
          conteudo?: Json | null;
          editado_em?: string;
          editado_por?: string;
          id?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'padrao_rascunho_editado_por_fk';
            columns: ['editado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      padrao_versao: {
        Row: {
          criado_em: string;
          estado: string;
          id: string;
          notas: string | null;
          numero: number;
          publicado_em: string | null;
          publicado_por: string | null;
          tipo: string;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          estado?: string;
          id: string;
          notas?: string | null;
          numero: number;
          publicado_em?: string | null;
          publicado_por?: string | null;
          tipo: string;
          vigente_desde?: string | null;
        };
        Update: {
          criado_em?: string;
          estado?: string;
          id?: string;
          notas?: string | null;
          numero?: number;
          publicado_em?: string | null;
          publicado_por?: string | null;
          tipo?: string;
          vigente_desde?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'padrao_versao_publicado_por_fk';
            columns: ['publicado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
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
            foreignKeyName: 'pan_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pan_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal_vigente';
            referencedColumns: ['id'];
          },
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
          {
            foreignKeyName: 'pan_item_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      pan_rebanho_planejado: {
        Row: {
          cabecas: number;
          categoria_id: string;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          mes: number;
        };
        ComputedFields: never;
        Insert: {
          cabecas: number;
          categoria_id: string;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          mes: number;
        };
        Update: {
          cabecas?: number;
          categoria_id?: string;
          documento_versao_id?: string;
          fazenda_id?: string;
          id?: string;
          mes?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pan_rebanho_planejado_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pan_rebanho_planejado_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal_vigente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pan_rebanho_planejado_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'pan_rebanho_planejado_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      pan_suplemento: {
        Row: {
          custo_kg: number | null;
          documento_versao_id: string;
          fazenda_id: string;
          formula_versao_id: string | null;
          id: string;
          peso_saco_kg: number | null;
          suplemento_id: string;
        };
        ComputedFields: never;
        Insert: {
          custo_kg?: number | null;
          documento_versao_id: string;
          fazenda_id: string;
          formula_versao_id?: string | null;
          id: string;
          peso_saco_kg?: number | null;
          suplemento_id: string;
        };
        Update: {
          custo_kg?: number | null;
          documento_versao_id?: string;
          fazenda_id?: string;
          formula_versao_id?: string | null;
          id?: string;
          peso_saco_kg?: number | null;
          suplemento_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pan_suplemento_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'pan_suplemento_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pan_suplemento_formula_versao_id_fk';
            columns: ['formula_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'formula_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'pan_suplemento_suplemento_id_fk';
            columns: ['suplemento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'suplemento';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      parametro_manejo: {
        Row: {
          consumo_pv: number;
          id: string;
          mes_inicio_aguas: number;
          oferta_forragem_aguas: number;
          oferta_forragem_seca: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          relacao_limite_atencao: number;
          relacao_limite_na_meta: number;
          silagem_materia_seca: number;
          silagem_produtividade_t_ha: number;
        };
        ComputedFields: never;
        Insert: {
          consumo_pv: number;
          id: string;
          mes_inicio_aguas: number;
          oferta_forragem_aguas: number;
          oferta_forragem_seca: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          relacao_limite_atencao: number;
          relacao_limite_na_meta: number;
          silagem_materia_seca: number;
          silagem_produtividade_t_ha: number;
        };
        Update: {
          consumo_pv?: number;
          id?: string;
          mes_inicio_aguas?: number;
          oferta_forragem_aguas?: number;
          oferta_forragem_seca?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          relacao_limite_atencao?: number;
          relacao_limite_na_meta?: number;
          silagem_materia_seca?: number;
          silagem_produtividade_t_ha?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'parametro_manejo_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: true;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'parametro_manejo_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: true;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      pasto: {
        Row: {
          area_calculada_ha: number | null;
          area_oficial_ha: number | null;
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          geometria: Json | null;
          id: string;
          nome: string;
          retiro_id: string;
          vale_a_calculada: boolean;
        };
        ComputedFields: never;
        Insert: {
          area_calculada_ha?: number | null;
          area_oficial_ha?: number | null;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          geometria?: Json | null;
          id: string;
          nome: string;
          retiro_id: string;
          vale_a_calculada?: boolean;
        };
        Update: {
          area_calculada_ha?: number | null;
          area_oficial_ha?: number | null;
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          geometria?: Json | null;
          id?: string;
          nome?: string;
          retiro_id?: string;
          vale_a_calculada?: boolean;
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
      pasto_parametro: {
        Row: {
          aee_fracao: number;
          ativo: boolean;
          autor_id: string;
          criado_em: string;
          diferimento_kg_ms_ha: number | null;
          fazenda_id: string;
          forrageira_id: string;
          id: string;
          justificativa: string | null;
          oferta_forragem_aguas: number | null;
          oferta_forragem_seca: number | null;
          pasto_id: string;
          producao_potencial_kg_ms_ha: number | null;
        };
        ComputedFields: never;
        Insert: {
          aee_fracao: number;
          ativo?: boolean;
          autor_id: string;
          criado_em?: string;
          diferimento_kg_ms_ha?: number | null;
          fazenda_id: string;
          forrageira_id: string;
          id: string;
          justificativa?: string | null;
          oferta_forragem_aguas?: number | null;
          oferta_forragem_seca?: number | null;
          pasto_id: string;
          producao_potencial_kg_ms_ha?: number | null;
        };
        Update: {
          aee_fracao?: number;
          ativo?: boolean;
          autor_id?: string;
          criado_em?: string;
          diferimento_kg_ms_ha?: number | null;
          fazenda_id?: string;
          forrageira_id?: string;
          id?: string;
          justificativa?: string | null;
          oferta_forragem_aguas?: number | null;
          oferta_forragem_seca?: number | null;
          pasto_id?: string;
          producao_potencial_kg_ms_ha?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pasto_parametro_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pasto_parametro_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pasto_parametro_forrageira_id_fk';
            columns: ['forrageira_id'];
            isOneToOne: false;
            referencedRelation: 'forrageira';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pasto_parametro_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      pedido_de_aprovacao: {
        Row: {
          aprovacao_do_documento_id: string | null;
          criado_em: string;
          decidido_em: string | null;
          decidido_por: string | null;
          detalhe: string;
          fazenda_id: string;
          id: string;
          motivo: string | null;
          situacao: string;
          solicitado_em: string;
          solicitante_id: string;
          tipo: string;
          titulo: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          aprovacao_do_documento_id?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          detalhe: string;
          fazenda_id: string;
          id: string;
          motivo?: string | null;
          situacao: string;
          solicitado_em: string;
          solicitante_id: string;
          tipo: string;
          titulo: string;
          versao: number;
        };
        Update: {
          aprovacao_do_documento_id?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          detalhe?: string;
          fazenda_id?: string;
          id?: string;
          motivo?: string | null;
          situacao?: string;
          solicitado_em?: string;
          solicitante_id?: string;
          tipo?: string;
          titulo?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pedido_de_aprovacao_aprovacao_do_documento_id_fk';
            columns: ['aprovacao_do_documento_id'];
            isOneToOne: false;
            referencedRelation: 'aprovacao_do_documento';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_de_aprovacao_decidido_por_fk';
            columns: ['decidido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_de_aprovacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_de_aprovacao_solicitante_id_fk';
            columns: ['solicitante_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      pedido_lgpd: {
        Row: {
          atendido_em: string | null;
          atendido_por_id: string | null;
          banco_anonimizado_em: string | null;
          cadastro_anonimizado: boolean | null;
          fazenda_id: string;
          id: string;
          pedido_em: string;
          pedido_por_id: string;
          prazo_em: string;
          resumo: string | null;
          situacao: string;
          tipo: string;
          titular_id: string;
        };
        ComputedFields: never;
        Insert: {
          atendido_em?: string | null;
          atendido_por_id?: string | null;
          banco_anonimizado_em?: string | null;
          cadastro_anonimizado?: boolean | null;
          fazenda_id: string;
          id: string;
          pedido_em?: string;
          pedido_por_id: string;
          prazo_em?: string;
          resumo?: string | null;
          situacao?: string;
          tipo: string;
          titular_id: string;
        };
        Update: {
          atendido_em?: string | null;
          atendido_por_id?: string | null;
          banco_anonimizado_em?: string | null;
          cadastro_anonimizado?: boolean | null;
          fazenda_id?: string;
          id?: string;
          pedido_em?: string;
          pedido_por_id?: string;
          prazo_em?: string;
          resumo?: string | null;
          situacao?: string;
          tipo?: string;
          titular_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pedido_lgpd_atendido_por_id_fk';
            columns: ['atendido_por_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_lgpd_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_lgpd_pedido_por_id_fk';
            columns: ['pedido_por_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pedido_lgpd_titular_id_fk';
            columns: ['titular_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      periodo_vedacao: {
        Row: {
          ativo: boolean;
          criado_em: string;
          evento_id: string;
          fazenda_id: string;
          fim: string;
          id: string;
          inicio: string;
          motivo: string;
          pasto_id: string;
          realizado_em: string | null;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          evento_id: string;
          fazenda_id: string;
          fim: string;
          id: string;
          inicio: string;
          motivo: string;
          pasto_id: string;
          realizado_em?: string | null;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          evento_id?: string;
          fazenda_id?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          motivo?: string;
          pasto_id?: string;
          realizado_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'periodo_vedacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'periodo_vedacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'periodo_vedacao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'periodo_vedacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'periodo_vedacao_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      planejamento_alimentar_lote: {
        Row: {
          curva_ganho_id: string | null;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          peso_saida_kg: number | null;
        };
        ComputedFields: never;
        Insert: {
          curva_ganho_id?: string | null;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          lote_id: string;
          peso_saida_kg?: number | null;
        };
        Update: {
          curva_ganho_id?: string | null;
          documento_versao_id?: string;
          fazenda_id?: string;
          id?: string;
          lote_id?: string;
          peso_saida_kg?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'planejamento_alimentar_lote_curva_ganho_id_fk';
            columns: ['curva_ganho_id'];
            isOneToOne: false;
            referencedRelation: 'curva_ganho';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'planejamento_alimentar_lote_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'planejamento_alimentar_lote_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'planejamento_alimentar_lote_lote_id_fk';
            columns: ['lote_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'lote';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      planejamento_alimentar_resultado: {
        Row: {
          demanda_kg_ms: number;
          documento_versao_id: string;
          epoca: string;
          fazenda_id: string;
          id: string;
          oferta_kg_ms: number;
          origem_peso: string;
          saldo_kg_ms: number;
          silagem_deficit_kg_ms: number | null;
          silagem_hectares: number | null;
          silagem_toneladas: number | null;
        };
        ComputedFields: never;
        Insert: {
          demanda_kg_ms: number;
          documento_versao_id: string;
          epoca: string;
          fazenda_id: string;
          id: string;
          oferta_kg_ms: number;
          origem_peso: string;
          saldo_kg_ms: number;
          silagem_deficit_kg_ms?: number | null;
          silagem_hectares?: number | null;
          silagem_toneladas?: number | null;
        };
        Update: {
          demanda_kg_ms?: number;
          documento_versao_id?: string;
          epoca?: string;
          fazenda_id?: string;
          id?: string;
          oferta_kg_ms?: number;
          origem_peso?: string;
          saldo_kg_ms?: number;
          silagem_deficit_kg_ms?: number | null;
          silagem_hectares?: number | null;
          silagem_toneladas?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'planejamento_alimentar_resultado_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'planejamento_alimentar_resultado_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      pluviometro: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          retiro_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          retiro_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'pluviometro_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'pluviometro_retiro_id_fk';
            columns: ['retiro_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'retiro';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      preferencia_do_usuario: {
        Row: {
          atualizado_em: string;
          canais: NonNullable<Json>;
          fotos_so_no_wifi: boolean;
          id: string;
          tema: string;
          usuario_id: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          canais: NonNullable<Json>;
          fotos_so_no_wifi: boolean;
          id: string;
          tema: string;
          usuario_id: string;
          versao: number;
        };
        Update: {
          atualizado_em?: string;
          canais?: NonNullable<Json>;
          fotos_so_no_wifi?: boolean;
          id?: string;
          tema?: string;
          usuario_id?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'preferencia_do_usuario_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      progresso_da_trilha: {
        Row: {
          artigo_id: string;
          concluido_em: string;
          id: string;
          padrao_versao_id: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          artigo_id: string;
          concluido_em?: string;
          id?: string;
          padrao_versao_id: string;
          usuario_id: string;
        };
        Update: {
          artigo_id?: string;
          concluido_em?: string;
          id?: string;
          padrao_versao_id?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'progresso_da_trilha_padrao_versao_id_fk';
            columns: ['padrao_versao_id'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'progresso_da_trilha_padrao_versao_id_fk';
            columns: ['padrao_versao_id'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'progresso_da_trilha_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      raca: {
        Row: {
          codigo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
        };
        ComputedFields: never;
        Insert: {
          codigo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
        };
        Update: {
          codigo?: string;
          id?: string;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'raca_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'raca_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      raca_fazenda: {
        Row: {
          ativo: boolean;
          codigo: string;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          codigo: string;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
        };
        Update: {
          ativo?: boolean;
          codigo?: string;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'raca_fazenda_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      regiao: {
        Row: {
          ativa: boolean;
          criado_em: string;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          criado_em?: string;
          id: string;
          nome: string;
        };
        Update: {
          ativa?: boolean;
          criado_em?: string;
          id?: string;
          nome?: string;
        };
        Relationships: [];
      };
      relatorio_da_visita: {
        Row: {
          atualizado_em: string;
          atualizado_por: string;
          fazenda_id: string;
          fotos: NonNullable<Json>;
          resumo: string | null;
          versao: number;
          visita_id: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          atualizado_por: string;
          fazenda_id: string;
          fotos?: NonNullable<Json>;
          resumo?: string | null;
          versao: number;
          visita_id: string;
        };
        Update: {
          atualizado_em?: string;
          atualizado_por?: string;
          fazenda_id?: string;
          fotos?: NonNullable<Json>;
          resumo?: string | null;
          versao?: number;
          visita_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'relatorio_da_visita_atualizado_por_fk';
            columns: ['atualizado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'relatorio_da_visita_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'relatorio_da_visita_visita_id_fk';
            columns: ['visita_id'];
            isOneToOne: true;
            referencedRelation: 'visita';
            referencedColumns: ['id'];
          },
        ];
      };
      resposta_de_satisfacao: {
        Row: {
          cliente_id: string;
          comentario: string;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nota: number;
          respondente_id: string;
          respondido_em: string;
          trimestre: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          comentario: string;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nota: number;
          respondente_id: string;
          respondido_em: string;
          trimestre: string;
          versao: number;
        };
        Update: {
          cliente_id?: string;
          comentario?: string;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nota?: number;
          respondente_id?: string;
          respondido_em?: string;
          trimestre?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'resposta_de_satisfacao_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'resposta_de_satisfacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'resposta_de_satisfacao_respondente_id_fk';
            columns: ['respondente_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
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
      saude_do_cliente: {
        Row: {
          areas: NonNullable<Json>;
          calculado_em: string;
          cliente_id: string;
          componentes: NonNullable<Json>;
          criado_em: string;
          faixa_sem_satisfacao: string;
          fazenda_id: string;
          id: string;
          nota_sem_satisfacao: number | null;
          regra_versao: string;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          areas: NonNullable<Json>;
          calculado_em: string;
          cliente_id: string;
          componentes: NonNullable<Json>;
          criado_em?: string;
          faixa_sem_satisfacao: string;
          fazenda_id: string;
          id?: string;
          nota_sem_satisfacao?: number | null;
          regra_versao: string;
          situacao: string;
        };
        Update: {
          areas?: NonNullable<Json>;
          calculado_em?: string;
          cliente_id?: string;
          componentes?: NonNullable<Json>;
          criado_em?: string;
          faixa_sem_satisfacao?: string;
          fazenda_id?: string;
          id?: string;
          nota_sem_satisfacao?: number | null;
          regra_versao?: string;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'saude_do_cliente_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'saude_do_cliente_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: true;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      saude_do_cliente_completa: {
        Row: {
          areas: NonNullable<Json>;
          assinatura: string;
          calculado_em: string;
          cliente_id: string;
          componentes: NonNullable<Json>;
          criado_em: string;
          faixa: string;
          fazenda_id: string;
          id: string;
          nota: number | null;
          regra_versao: string;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          areas: NonNullable<Json>;
          assinatura: string;
          calculado_em: string;
          cliente_id: string;
          componentes: NonNullable<Json>;
          criado_em?: string;
          faixa: string;
          fazenda_id: string;
          id?: string;
          nota?: number | null;
          regra_versao: string;
          situacao: string;
        };
        Update: {
          areas?: NonNullable<Json>;
          assinatura?: string;
          calculado_em?: string;
          cliente_id?: string;
          componentes?: NonNullable<Json>;
          criado_em?: string;
          faixa?: string;
          fazenda_id?: string;
          id?: string;
          nota?: number | null;
          regra_versao?: string;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'saude_do_cliente_completa_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'saude_do_cliente_completa_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: true;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      servico_externo: {
        Row: {
          atualizado_em: string;
          id: string;
          ligado: boolean;
          limite: number | null;
          limite_por_pessoa: number | null;
          servico: string;
          somente_no_cliente: boolean;
          tipo_de_limite: string;
        };
        ComputedFields: never;
        Insert: {
          atualizado_em?: string;
          id?: string;
          ligado?: boolean;
          limite?: number | null;
          limite_por_pessoa?: number | null;
          servico: string;
          somente_no_cliente?: boolean;
          tipo_de_limite: string;
        };
        Update: {
          atualizado_em?: string;
          id?: string;
          ligado?: boolean;
          limite?: number | null;
          limite_por_pessoa?: number | null;
          servico?: string;
          somente_no_cliente?: boolean;
          tipo_de_limite?: string;
        };
        Relationships: [];
      };
      sessao_de_agente: {
        Row: {
          cliente_oauth_id: string;
          confirmacao_id: string;
          sessao_id: string;
          usuario_id: string;
          vinculada_em: string;
        };
        ComputedFields: never;
        Insert: {
          cliente_oauth_id: string;
          confirmacao_id: string;
          sessao_id: string;
          usuario_id: string;
          vinculada_em?: string;
        };
        Update: {
          cliente_oauth_id?: string;
          confirmacao_id?: string;
          sessao_id?: string;
          usuario_id?: string;
          vinculada_em?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sessao_de_agente_confirmacao_id_fk';
            columns: ['confirmacao_id'];
            isOneToOne: true;
            referencedRelation: 'confirmacao_de_agente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sessao_de_agente_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      sistema_de_terminacao: {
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
            foreignKeyName: 'sistema_de_terminacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      socio_do_cliente: {
        Row: {
          cliente_id: string;
          criado_em: string;
          id: string;
          nome: string;
          usuario_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          criado_em?: string;
          id: string;
          nome: string;
          usuario_id?: string | null;
        };
        Update: {
          cliente_id?: string;
          criado_em?: string;
          id?: string;
          nome?: string;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'socio_do_cliente_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'socio_do_cliente_usuario_id_fk';
            columns: ['usuario_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      sugestao_de_correcao: {
        Row: {
          correcao_evento_id: string | null;
          criado_em: string;
          decidido_em: string | null;
          decidido_por: string | null;
          descricao: string;
          destaque: string;
          evento_id: string | null;
          fazenda_id: string;
          id: string;
          motivo: string | null;
          regra: string;
          sacos_sugeridos: number | null;
          situacao: string;
          sugerido_em: string | null;
          sugerido_por: string | null;
          sugestao: string;
          titulo: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          correcao_evento_id?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          descricao: string;
          destaque?: string;
          evento_id?: string | null;
          fazenda_id: string;
          id?: string;
          motivo?: string | null;
          regra: string;
          sacos_sugeridos?: number | null;
          situacao?: string;
          sugerido_em?: string | null;
          sugerido_por?: string | null;
          sugestao: string;
          titulo: string;
          versao?: number;
        };
        Update: {
          correcao_evento_id?: string | null;
          criado_em?: string;
          decidido_em?: string | null;
          decidido_por?: string | null;
          descricao?: string;
          destaque?: string;
          evento_id?: string | null;
          fazenda_id?: string;
          id?: string;
          motivo?: string | null;
          regra?: string;
          sacos_sugeridos?: number | null;
          situacao?: string;
          sugerido_em?: string | null;
          sugerido_por?: string | null;
          sugestao?: string;
          titulo?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'sugestao_de_correcao_correcao_evento_id_fk';
            columns: ['correcao_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_correcao_evento_id_fk';
            columns: ['correcao_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_correcao_evento_id_fk';
            columns: ['correcao_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_decidido_por_fk';
            columns: ['decidido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_evento_id_fk';
            columns: ['evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sugestao_de_correcao_sugerido_por_fk';
            columns: ['sugerido_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      suplemento: {
        Row: {
          ativo: boolean;
          consumo_referencia_g: number | null;
          criado_em: string;
          fazenda_id: string;
          id: string;
          nome: string;
          tipo: string | null;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          consumo_referencia_g?: number | null;
          criado_em?: string;
          fazenda_id: string;
          id: string;
          nome: string;
          tipo?: string | null;
        };
        Update: {
          ativo?: boolean;
          consumo_referencia_g?: number | null;
          criado_em?: string;
          fazenda_id?: string;
          id?: string;
          nome?: string;
          tipo?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'suplemento_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
        ];
      };
      tamanho_maximo_lote: {
        Row: {
          classe: string;
          id: string;
          maximo_cabecas: number;
          nome: string;
          ordem: number;
          padrao_tipo: string;
          padrao_versao_id: string;
          peso_maximo_kg: number | null;
          peso_minimo_kg: number;
          sexo: string;
        };
        ComputedFields: never;
        Insert: {
          classe: string;
          id: string;
          maximo_cabecas: number;
          nome: string;
          ordem: number;
          padrao_tipo?: string;
          padrao_versao_id: string;
          peso_maximo_kg?: number | null;
          peso_minimo_kg: number;
          sexo: string;
        };
        Update: {
          classe?: string;
          id?: string;
          maximo_cabecas?: number;
          nome?: string;
          ordem?: number;
          padrao_tipo?: string;
          padrao_versao_id?: string;
          peso_maximo_kg?: number | null;
          peso_minimo_kg?: number;
          sexo?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tamanho_maximo_lote_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id', 'tipo'];
          },
          {
            foreignKeyName: 'tamanho_maximo_lote_padrao_versao_id_fk';
            columns: ['padrao_versao_id', 'padrao_tipo'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id', 'tipo'];
          },
        ];
      };
      termo_de_uso: {
        Row: {
          criado_em: string;
          paragrafos: string[];
          publicado_em: string;
          resumo: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          paragrafos: string[];
          publicado_em: string;
          resumo: string;
          versao: number;
        };
        Update: {
          criado_em?: string;
          paragrafos?: string[];
          publicado_em?: string;
          resumo?: string;
          versao?: number;
        };
        Relationships: [];
      };
      trato_operacao: {
        Row: {
          documento_versao_id: string;
          dose_kg_ha: number;
          fazenda_id: string;
          id: string;
          insumo_id: string;
          mes: number;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          documento_versao_id: string;
          dose_kg_ha: number;
          fazenda_id: string;
          id: string;
          insumo_id: string;
          mes: number;
          nome: string;
        };
        Update: {
          documento_versao_id?: string;
          dose_kg_ha?: number;
          fazenda_id?: string;
          id?: string;
          insumo_id?: string;
          mes?: number;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trato_operacao_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'trato_operacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trato_operacao_insumo_id_fk';
            columns: ['insumo_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      trato_operacao_pasto: {
        Row: {
          area_ha: number;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          operacao_id: string;
          pasto_id: string;
        };
        ComputedFields: never;
        Insert: {
          area_ha: number;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          operacao_id: string;
          pasto_id: string;
        };
        Update: {
          area_ha?: number;
          documento_versao_id?: string;
          fazenda_id?: string;
          id?: string;
          operacao_id?: string;
          pasto_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trato_operacao_pasto_documento_versao_id_fk';
            columns: ['documento_versao_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'documento_versao';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'trato_operacao_pasto_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trato_operacao_pasto_operacao_id_fk';
            columns: ['operacao_id', 'documento_versao_id'];
            isOneToOne: false;
            referencedRelation: 'trato_operacao';
            referencedColumns: ['id', 'documento_versao_id'];
          },
          {
            foreignKeyName: 'trato_operacao_pasto_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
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
          nome_de_usuario: string | null;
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
          nome_de_usuario?: string | null;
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
          nome_de_usuario?: string | null;
          telefone?: string | null;
          tipo?: string;
        };
        Relationships: [];
      };
      usuario_fazenda: {
        Row: {
          ativo: boolean;
          criado_em: string;
          excecoes: NonNullable<Json>;
          fazenda_id: string;
          id: string;
          perfil: string;
          retiros: string[];
          usuario_id: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          excecoes?: NonNullable<Json>;
          fazenda_id: string;
          id: string;
          perfil: string;
          retiros?: string[];
          usuario_id: string;
          versao?: number;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          excecoes?: NonNullable<Json>;
          fazenda_id?: string;
          id?: string;
          perfil?: string;
          retiros?: string[];
          usuario_id?: string;
          versao?: number;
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
      vedacao_planejada: {
        Row: {
          ativo: boolean;
          criado_em: string;
          fazenda_id: string;
          fim: string;
          id: string;
          inicio: string;
          motivo: string;
          pasto_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id: string;
          fim: string;
          id: string;
          inicio: string;
          motivo?: string;
          pasto_id: string;
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          fazenda_id?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          motivo?: string;
          pasto_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vedacao_planejada_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vedacao_planejada_pasto_id_fk';
            columns: ['pasto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'pasto';
            referencedColumns: ['id', 'fazenda_id'];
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
      visita: {
        Row: {
          checkin_em: string | null;
          checkout_em: string | null;
          consultor_id: string;
          criado_em: string;
          dia: string;
          fazenda_id: string;
          hora: string;
          id: string;
          km_final: number | null;
          km_inicial: number | null;
          motivo: string | null;
          objetivo: string;
          relatorio: string;
          roteiro: NonNullable<Json>;
          roteiro_versao_id: string | null;
          situacao: string;
          versao: number;
        };
        ComputedFields: never;
        Insert: {
          checkin_em?: string | null;
          checkout_em?: string | null;
          consultor_id: string;
          criado_em?: string;
          dia: string;
          fazenda_id: string;
          hora: string;
          id: string;
          km_final?: number | null;
          km_inicial?: number | null;
          motivo?: string | null;
          objetivo: string;
          relatorio: string;
          roteiro: NonNullable<Json>;
          roteiro_versao_id?: string | null;
          situacao: string;
          versao: number;
        };
        Update: {
          checkin_em?: string | null;
          checkout_em?: string | null;
          consultor_id?: string;
          criado_em?: string;
          dia?: string;
          fazenda_id?: string;
          hora?: string;
          id?: string;
          km_final?: number | null;
          km_inicial?: number | null;
          motivo?: string | null;
          objetivo?: string;
          relatorio?: string;
          roteiro?: NonNullable<Json>;
          roteiro_versao_id?: string | null;
          situacao?: string;
          versao?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'visita_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'visita_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'visita_roteiro_versao_id_fk';
            columns: ['roteiro_versao_id'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'visita_roteiro_versao_id_fk';
            columns: ['roteiro_versao_id'];
            isOneToOne: false;
            referencedRelation: 'padrao_versao_vigente';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      calendario_sanitario_item_vigente: {
        Row: {
          ano: number | null;
          categoria_id: string;
          documento_id: string;
          documento_versao_id: string;
          dose: number;
          fazenda_id: string;
          id: string;
          mes: number;
          obrigatorio: boolean;
          produto_id: string;
          unidade_dose: string;
          versao_numero: number;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'calendario_sanitario_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_categoria_id_fk';
            columns: ['categoria_id'];
            isOneToOne: false;
            referencedRelation: 'categoria_animal_vigente';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'calendario_sanitario_item_produto_id_fk';
            columns: ['produto_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
      categoria_animal_vigente: {
        Row: {
          classe_tamanho_lote: string | null;
          codigo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_versao: Json | null;
          sexo: string | null;
          tecnica: boolean;
          ua_referencia: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      causa_morte_vigente: {
        Row: {
          codigo: string;
          exige_descricao: boolean;
          grupo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_versao: Json | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      despesa_custo_da_maxima: {
        Row: {
          absorvido: number | null;
          competencia: string | null;
          consultor_id: string;
          repassado: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'despesa_do_consultor_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      despesa_custo_da_maxima_por_cliente: {
        Row: {
          absorvido: number | null;
          cliente_id: string | null;
          competencia: string | null;
          consultor_id: string;
          repassado: number | null;
          total: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'despesa_do_consultor_consultor_id_fk';
            columns: ['consultor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'despesa_parte_cliente_id_fk';
            columns: ['cliente_id'];
            isOneToOne: false;
            referencedRelation: 'cliente';
            referencedColumns: ['id'];
          },
        ];
      };
      distribuicao_valendo: {
        Row: {
          anula_evento_id: string | null;
          aparelho_id: string | null;
          autor_id: string;
          corrige_evento_id: string | null;
          dia_fato: string;
          fazenda_id: string;
          id: string;
          origem: string;
          payload: Json | null;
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
          autor_id?: string | null;
          corrige_evento_id?: string | null;
          dia_fato?: string | null;
          fazenda_id?: string | null;
          id?: string | null;
          origem?: string | null;
          payload?: never;
          payload_versao?: number | null;
          registrado_em?: string | null;
          regra_versao?: string | null;
          sincronizado_em?: string | null;
          situacao?: string | null;
          tipo?: string | null;
          versoes_conhecidas?: Json | null;
        };
        Update: {
          anula_evento_id?: string | null;
          aparelho_id?: string | null;
          autor_id?: string | null;
          corrige_evento_id?: string | null;
          dia_fato?: string | null;
          fazenda_id?: string | null;
          id?: string | null;
          origem?: string | null;
          payload?: never;
          payload_versao?: number | null;
          registrado_em?: string | null;
          regra_versao?: string | null;
          sincronizado_em?: string | null;
          situacao?: string | null;
          tipo?: string | null;
          versoes_conhecidas?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_anula_evento_id_fk';
            columns: ['anula_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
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
            referencedRelation: 'distribuicao_valendo';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_corrige_evento_id_fk';
            columns: ['corrige_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'evento';
            referencedColumns: ['id', 'fazenda_id'];
          },
          {
            foreignKeyName: 'evento_corrige_evento_id_fk';
            columns: ['corrige_evento_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fila_de_aprovacao';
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
      estado_dos_servicos: {
        Row: {
          ligado: boolean | null;
          servico: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      fila_de_aprovacao: {
        Row: {
          autor_id: string;
          dia_fato: string;
          fazenda_id: string;
          id: string;
          origem: string;
          payload: NonNullable<Json>;
          payload_versao: number;
          registrado_em: string;
          tipo: string;
          versoes_conhecidas: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          autor_id?: string | null;
          dia_fato?: string | null;
          fazenda_id?: string | null;
          id?: string | null;
          origem?: string | null;
          payload?: Json | null;
          payload_versao?: number | null;
          registrado_em?: string | null;
          tipo?: string | null;
          versoes_conhecidas?: Json | null;
        };
        Update: {
          autor_id?: string | null;
          dia_fato?: string | null;
          fazenda_id?: string | null;
          id?: string | null;
          origem?: string | null;
          payload?: Json | null;
          payload_versao?: number | null;
          registrado_em?: string | null;
          tipo?: string | null;
          versoes_conhecidas?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'evento_autor_id_fk';
            columns: ['autor_id'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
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
      insumo_catalogo_vigente: {
        Row: {
          codigo: string;
          id: string;
          insumo_catalogo_id: string | null;
          nome: string;
          ordem: number;
          padrao_versao: Json | null;
          prazo_entrega_dias: number | null;
          tipo: string;
          unidade_uso: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'insumo_catalogo_item_insumo_catalogo_id_fk';
            columns: ['insumo_catalogo_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_catalogo';
            referencedColumns: ['id'];
          },
        ];
      };
      insumo_custo: {
        Row: {
          ativo: boolean | null;
          custo_kg: number | null;
          fazenda_id: string | null;
          id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      km_padrao_vigente: {
        Row: {
          id: string;
          numero: number;
          valor: number;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      padrao_versao_vigente: {
        Row: {
          criado_em: string;
          estado: string;
          id: string;
          notas: string | null;
          numero: number;
          publicado_em: string | null;
          publicado_por: string | null;
          tipo: string;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string | null;
          estado?: string | null;
          id?: string | null;
          notas?: string | null;
          numero?: number | null;
          publicado_em?: string | null;
          publicado_por?: string | null;
          tipo?: string | null;
          vigente_desde?: string | null;
        };
        Update: {
          criado_em?: string | null;
          estado?: string | null;
          id?: string | null;
          notas?: string | null;
          numero?: number | null;
          publicado_em?: string | null;
          publicado_por?: string | null;
          tipo?: string | null;
          vigente_desde?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'padrao_versao_publicado_por_fk';
            columns: ['publicado_por'];
            isOneToOne: false;
            referencedRelation: 'usuario';
            referencedColumns: ['id'];
          },
        ];
      };
      pan_suplemento_custo: {
        Row: {
          custo_kg: number | null;
          documento_versao_id: string | null;
          fazenda_id: string | null;
          id: string | null;
          suplemento_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      raca_vigente: {
        Row: {
          codigo: string;
          id: string;
          nome: string;
          ordem: number;
          padrao_versao: Json | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      trato_operacao_vigente: {
        Row: {
          ano: number | null;
          area_ha: number;
          documento_id: string;
          documento_versao_id: string;
          dose_kg_ha: number;
          fazenda_id: string;
          id: string;
          insumo_id: string;
          mes: number;
          nome: string;
          operacao_id: string;
          pasto_id: string;
          versao_numero: number;
          vigente_desde: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: 'trato_operacao_fazenda_id_fk';
            columns: ['fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'fazenda';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trato_operacao_insumo_id_fk';
            columns: ['insumo_id', 'fazenda_id'];
            isOneToOne: false;
            referencedRelation: 'insumo_fazenda';
            referencedColumns: ['id', 'fazenda_id'];
          },
        ];
      };
    };
    Functions: {
      abrir_alertas_do_motor: { Args: { p_aberto_em: string; p_alertas: Json; p_fazenda_id: string }; Returns: number };
      abrir_chamado: {
        Args: {
          p_autor_id: string;
          p_chamado_id: string;
          p_chave: string;
          p_dados_tecnicos: Json;
          p_descricao: string;
          p_rota: string;
        };
        Returns: undefined;
      };
      abrir_comando_da_gestao: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_registro_id: string; p_tabela: string };
        Returns: boolean;
      };
      abrir_fazenda: { Args: { p_autor_id: string; p_chave: string; p_fazenda_id: string }; Returns: string };
      aceitar_convite: { Args: { p_convite_id: string; p_nome: string; p_usuario_id: string }; Returns: undefined };
      aceitar_termo_de_uso: { Args: { p_versao: number }; Returns: string };
      acoes_do_campo: { Args: { p_fazenda_id: string; p_fuso: string }; Returns: Json };
      ajustar_lancamento_do_campo: {
        Args: {
          p_agregados: string[];
          p_correcao_id: string;
          p_decidido_em: string;
          p_decisor_id: string;
          p_efeitos: Json;
          p_evento_id: string;
          p_fazenda_id: string;
          p_motivo: string;
          p_payload_ajustado: Json;
          p_sequencia: number;
        };
        Returns: Json;
      };
      alcanca_na_equipe_maxima: {
        Args: { p_autor_id: string; p_comando: Json; p_usuario_id: string };
        Returns: boolean;
      };
      anonimizar_titular: { Args: { p_atendente_id: string; p_pedido_id: string }; Returns: undefined };
      anonimizar_titular_na_sessao: {
        Args: { p_atendente_id: string; p_nivel_da_sessao: string; p_pedido_id: string };
        Returns: undefined;
      };
      apagar_inscricao_de_push: { Args: { p_endpoint: string }; Returns: number };
      aplicar_efeitos_do_campo: {
        Args: { p_autor_id: string; p_dia: string; p_efeitos: Json; p_evento_id: string; p_fazenda_id: string };
        Returns: undefined;
      };
      aprovar_desligado_no_campo: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      atendente_do_pedido_lgpd: {
        Args: { p_atendente_id: string; p_nivel_da_sessao: string; p_pedido_id: string };
        Returns: string;
      };
      atualizar_alertas_da_fazenda: { Args: { p_agora?: string; p_dias_sem_lancamento?: number }; Returns: undefined };
      autor_cuida_do_contrato: { Args: { p_autor_id: string; p_fazendas: Json }; Returns: boolean };
      autor_define_a_capacidade_do_consultor: {
        Args: { p_autor_id: string; p_consultor_id: string };
        Returns: boolean;
      };
      autor_e_da_diretoria: { Args: { p_autor_id: string }; Returns: boolean };
      avisar: {
        Args: {
          p_fazenda_id: string;
          p_gravidade: string;
          p_origem: string;
          p_origem_id: string;
          p_texto: string;
          p_titulo: string;
          p_usuarios: string[];
        };
        Returns: undefined;
      };
      avisar_cliente_novo: {
        Args: { p_autor_id: string; p_cliente_id: string; p_regiao_id: string };
        Returns: undefined;
      };
      avisar_com_ocorrencia: {
        Args: {
          p_assunto?: string;
          p_fazenda_id: string;
          p_gravidade: string;
          p_ocorrencia: string;
          p_origem: string;
          p_origem_id: string;
          p_texto: string;
          p_titulo: string;
          p_usuarios: string[];
        };
        Returns: undefined;
      };
      avisar_despesa_recusada: {
        Args: { p_consultor_id: string; p_despesa_id: string; p_motivo: string };
        Returns: undefined;
      };
      avisar_dono_do_codigo: {
        Args: { p_dono_id: string; p_fazenda_id: string; p_nome: string; p_ocorrencia: string; p_usuario_id: string };
        Returns: undefined;
      };
      avisar_extrato_disponivel: {
        Args: { p_cliente_id: string; p_competencia: string; p_documento_id: string };
        Returns: undefined;
      };
      avisar_resposta_do_suporte: {
        Args: { p_autor_id: string; p_chamado_id: string; p_resposta: string };
        Returns: undefined;
      };
      avisos_pendentes: { Args: { p_limite: number }; Returns: Json[] };
      buscar_na_central: {
        Args: { p_deslocamento: number; p_fazenda_id?: string; p_limite: number; p_termo: string; p_tipos: string[] };
        Returns: {
          cliente_id: string;
          fazenda_id: string;
          id: string;
          subtitulo: string;
          tipo: string;
          titulo: string;
          total: number;
        }[];
      };
      canais_de_aviso_validos: { Args: { p_canais: Json }; Returns: boolean };
      categorias_com_plano_no_pan: {
        Args: { p_ano: number; p_fazenda_id: string; p_mes: number };
        Returns: {
          categoria_id: string;
        }[];
      };
      categorias_da_versao_do_documento: {
        Args: { p_documento_versao_id: string };
        Returns: {
          codigo: string;
          id: string;
          nome: string;
          ordem: number;
          tecnica: boolean;
        }[];
      };
      categorias_do_rebanho_ativo: {
        Args: { p_fazenda_id: string };
        Returns: {
          categoria_id: string;
        }[];
      };
      chaves_sanitarias_aplicadas: {
        Args: { p_ano: number; p_fazenda_id: string };
        Returns: {
          categoria_id: string;
          mes: number;
          produto_id: string;
        }[];
      };
      clientes_do_extrato_da_despesa: {
        Args: { p_despesa_id: string };
        Returns: {
          cliente_id: string;
          competencia: string;
        }[];
      };
      completar_preco_da_entrada: {
        Args: { p_autor_id: string; p_entrada_evento_id: string; p_fazenda_id: string; p_preco_kg: number };
        Returns: undefined;
      };
      concluir_artigo_da_trilha: { Args: { p_artigo_id: string; p_versao_id: string }; Returns: boolean };
      concluir_pedido_lgpd: { Args: { p_atendente_id: string; p_pedido_id: string }; Returns: undefined };
      concluir_pedido_lgpd_na_sessao: {
        Args: { p_atendente_id: string; p_nivel_da_sessao: string; p_pedido_id: string };
        Returns: undefined;
      };
      concluir_revisao_da_importacao: {
        Args: { p_concluida_em: string; p_fazenda_id: string; p_revisor_id: string };
        Returns: Json;
      };
      confere_distribuicao_da_sugestao: { Args: { p_evento_id: string; p_fazenda_id: string }; Returns: undefined };
      confere_quem_sugere_a_correcao: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: undefined };
      conferir_link_que_vejo: { Args: { p_link_id: string }; Returns: boolean };
      conferir_plano_tatico: { Args: { p_entrada: Json; p_fazenda_id: string }; Returns: undefined };
      conferir_revisao_do_documento: { Args: { p_documento: string; p_revisao_esperada: number }; Returns: undefined };
      confirmar_conexao_de_agente: { Args: { p_autorizacao: string }; Returns: string };
      confirmar_consumo: { Args: { p_quantidade_ou_custo: number; p_reserva_id: string }; Returns: undefined };
      consultor_da_fazenda: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: boolean };
      consultor_grava_a_formula: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: undefined };
      consultor_publica_o_fechamento: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: undefined };
      consultor_que_o_autor_distribui: { Args: { p_autor_id: string; p_consultor_id: string }; Returns: boolean };
      consumir_codigo_provisorio: { Args: { p_usuario_id: string }; Returns: undefined };
      consumo_de_suplementos_no_periodo: {
        Args: { p_desde: string; p_fazenda_id: string };
        Returns: {
          sacos: number;
          suplemento_id: string;
        }[];
      };
      convite_pelo_resumo: { Args: { p_resumo: string }; Returns: Json };
      corrigir_categoria_do_lote_importado: {
        Args: {
          p_categoria_codigo: string;
          p_chave: string;
          p_fazenda_id: string;
          p_lote_id: string;
          p_revisada_em: string;
          p_revisor_id: string;
        };
        Returns: string;
      };
      criar_convite: { Args: { p_autor_id: string; p_linha: Json; p_resumo: string }; Returns: undefined };
      criar_insumo_da_fazenda_do_catalogo: {
        Args: { p_autor_id: string; p_codigo: string; p_fazenda_id: string };
        Returns: string;
      };
      criar_lote_da_implantacao: { Args: { p_autor_id: string; p_linha: Json }; Returns: undefined };
      criar_pessoa_sem_email: {
        Args: {
          p_codigo_hash: string;
          p_email: string;
          p_expira_em: string;
          p_fazenda_id: string;
          p_nome: string;
          p_nome_de_usuario: string;
          p_perfil: string;
          p_retiros: string[];
          p_usuario_autor_id: string;
          p_usuario_id: string;
        };
        Returns: undefined;
      };
      criar_regiao: { Args: { p_autor_id: string; p_id: string; p_nome: string }; Returns: undefined };
      cuida_dos_socios_do_cliente: { Args: { p_cliente_id: string }; Returns: boolean };
      custo_das_horas_por_cliente: {
        Args: { p_competencia: string };
        Returns: {
          cliente_id: string;
          custo_das_horas: number;
        }[];
      };
      custos_dos_insumos_que_posso_ver: {
        Args: Record<PropertyKey, never>;
        Returns: {
          ativo: boolean;
          custo_kg: number;
          fazenda_id: string;
          id: string;
        }[];
      };
      custos_dos_suplementos_do_pan_que_posso_ver: {
        Args: Record<PropertyKey, never>;
        Returns: {
          custo_kg: number;
          documento_versao_id: string;
          fazenda_id: string;
          id: string;
          suplemento_id: string;
        }[];
      };
      decide_compra_e_abate: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      decide_lancamento_do_campo: {
        Args: { p_fazenda_id: string; p_tipo: string; p_usuario_id: string };
        Returns: boolean;
      };
      decidir_despesa: {
        Args: { p_chave: string; p_decisao: string; p_decisor_id: string; p_despesa_id: string; p_motivo: string };
        Returns: undefined;
      };
      decidir_lancamento_do_campo: {
        Args: {
          p_agregados: string[];
          p_decidido_em: string;
          p_decisao: string;
          p_decisor_id: string;
          p_efeitos: Json;
          p_evento_id: string;
          p_fazenda_id: string;
          p_motivo: string;
          p_sequencia: number;
        };
        Returns: Json;
      };
      decidir_primeiro_acesso: {
        Args: {
          p_agora: string;
          p_codigo_hash: string;
          p_esperas_em_minutos: number[];
          p_nome_de_usuario: string;
          p_rede_hash: string;
        };
        Returns: Json;
      };
      decidir_sugestao: {
        Args: { p_autor_id: string; p_decisao: string; p_motivo: string; p_sugestao_id: string };
        Returns: {
          correcao_evento_id: string | null;
          criado_em: string;
          decidido_em: string | null;
          decidido_por: string | null;
          descricao: string;
          destaque: string;
          evento_id: string | null;
          fazenda_id: string;
          id: string;
          motivo: string | null;
          regra: string;
          sacos_sugeridos: number | null;
          situacao: string;
          sugerido_em: string | null;
          sugerido_por: string | null;
          sugestao: string;
          titulo: string;
          versao: number;
        };
        SetofOptions: {
          from: '*';
          to: 'sugestao_de_correcao';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      decidir_sugestao_pela_fazenda: {
        Args: {
          p_agregados: string[];
          p_autor_id: string;
          p_correcao_id: string;
          p_decidido_em: string;
          p_decisao: string;
          p_efeitos: Json;
          p_fazenda_id: string;
          p_motivo: string;
          p_sequencia: number;
          p_sugestao_id: string;
        };
        Returns: Json;
      };
      definir_capatazes_do_retiro: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_retiro_id: string; p_usuario_ids: string[] };
        Returns: string;
      };
      descartar_marca_do_consultor: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_motivo: string; p_sugestao_id: string };
        Returns: Json;
      };
      documento_do_nucleo: { Args: { p_ano: number; p_fazenda_id: string; p_tipo: string }; Returns: string };
      eh_admin_ativo_da_fazenda: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      eh_da_maxima: { Args: Record<PropertyKey, never>; Returns: boolean };
      eh_socio_na_fazenda: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      encerrar_sessoes_do_usuario: { Args: { p_usuario_id: string }; Returns: undefined };
      enfileirar_distribuicao_de_avisos: { Args: Record<PropertyKey, never>; Returns: number };
      enfileirar_recalculo_das_fazendas: { Args: Record<PropertyKey, never>; Returns: number };
      enfileirar_resumo_diario: { Args: Record<PropertyKey, never>; Returns: number };
      entregar_relatorio_da_visita: {
        Args: {
          p_arquivo_bytes: number;
          p_arquivo_caminho: string;
          p_arquivo_sha256: string;
          p_autor_id: string;
          p_comentario?: string;
          p_documento_id: string;
          p_entrega_id: string;
          p_entregue_em: string;
          p_numero: number;
          p_versao_id: string;
          p_visita_id: string;
        };
        Returns: Json;
      };
      entregar_relatorio_montado_da_visita: {
        Args: {
          p_arquivo_bytes: number;
          p_arquivo_caminho: string;
          p_arquivo_sha256: string;
          p_autor_id: string;
          p_comentario?: string;
          p_documento_id: string;
          p_entrega_id: string;
          p_entregue_em: string;
          p_numero: number;
          p_relatorio: Json;
          p_versao_id: string;
          p_visita_id: string;
        };
        Returns: Json;
      };
      entregas_da_regiao: { Args: { p_desde: string }; Returns: Json };
      entregas_para_o_motor: { Args: { p_fazenda_id: string; p_hoje: string }; Returns: Json };
      enviar_despesas_do_mes: { Args: { p_autor_id: string; p_chave: string; p_mes: string }; Returns: undefined };
      enviar_sugestao_do_consultor: {
        Args: {
          p_autor_id: string;
          p_evento_id?: string;
          p_fazenda_id: string;
          p_motivo?: string;
          p_sacos?: number;
          p_sugestao_id?: string;
        };
        Returns: Json;
      };
      eventos_para_avaliar: { Args: { p_fazenda_id: string }; Returns: Json };
      excecao_desliga_na_fazenda: {
        Args: { p_fazenda_id: string; p_permissao: string; p_usuario_id: string };
        Returns: boolean;
      };
      exige_segundo_fator: { Args: { p_usuario_id: string }; Returns: boolean };
      exigir_atendente_do_pedido_lgpd: {
        Args: { p_atendente_id: string; p_nivel_da_sessao: string; p_pedido_id: string };
        Returns: string;
      };
      exigir_entrega_que_compartilho: { Args: { p_entrega_id: string }; Returns: string };
      faltas_para_abrir_fazenda: { Args: { p_fazenda_id: string }; Returns: string[] };
      fazenda_tem_dono_convidado: { Args: { p_fazenda_id: string }; Returns: boolean };
      fechar_alertas_do_motor: { Args: { p_ids: string[] }; Returns: number };
      fontes_do_relatorio_da_visita: { Args: { p_visita_id: string }; Returns: Json };
      foto_no_extrato_do_cliente: { Args: { p_caminho: string }; Returns: boolean };
      gera_link_da_entrega: { Args: { p_fazenda_id: string }; Returns: boolean };
      gerar_codigos_de_reserva: { Args: Record<PropertyKey, never>; Returns: string[] };
      gerar_link_da_entrega: { Args: { p_entrega_id: string }; Returns: Json };
      gerir_membro_da_equipe_maxima: {
        Args: { p_autor_id: string; p_chave: string; p_comando: Json; p_usuario_id: string };
        Returns: Json;
      };
      gestores_da_regiao_da_fazenda: { Args: { p_fazenda_id: string }; Returns: string[] };
      giros_do_plano_tatico: {
        Args: { p_ano: number; p_fazenda_id: string };
        Returns: {
          cabecas: number;
          data: string;
        }[];
      };
      gravar_conteudo_da_carga_suporte: {
        Args: {
          p_conteudo: Json;
          p_versao: Omit<
            Database['central']['Tables']['documento_versao']['Row'],
            Database['central']['Tables']['documento_versao']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      gravar_conteudo_do_calendario_sanitario: {
        Args: {
          p_conteudo: Json;
          p_padrao_versoes: Json;
          p_versao: Omit<
            Database['central']['Tables']['documento_versao']['Row'],
            Database['central']['Tables']['documento_versao']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      gravar_conteudo_do_pan: {
        Args: {
          p_conteudo: Json;
          p_padrao_versoes: Json;
          p_versao: Omit<
            Database['central']['Tables']['documento_versao']['Row'],
            Database['central']['Tables']['documento_versao']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      gravar_conteudo_do_planejamento_alimentar: {
        Args: {
          p_conteudo: Json;
          p_padrao_versoes: Json;
          p_versao: Omit<
            Database['central']['Tables']['documento_versao']['Row'],
            Database['central']['Tables']['documento_versao']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      gravar_conteudo_dos_tratos: {
        Args: {
          p_conteudo: Json;
          p_versao: Omit<
            Database['central']['Tables']['documento_versao']['Row'],
            Database['central']['Tables']['documento_versao']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      gravar_despesa: {
        Args: {
          p_autor_id: string;
          p_chave: string;
          p_conteudo: Json;
          p_linha: Json;
          p_partes: Json;
          p_versao_esperada: number;
        };
        Returns: undefined;
      };
      gravar_despesa_com_partes: {
        Args: {
          p_autor_id: string;
          p_chave: string;
          p_conteudo: Json;
          p_linha: Json;
          p_partes: Json;
          p_versao_esperada: number;
        };
        Returns: undefined;
      };
      gravar_formula: {
        Args: {
          p_acao: string;
          p_autor_id: string;
          p_fazenda_id: string;
          p_ingredientes: Json;
          p_lotes: string[];
          p_motivo?: string;
          p_suplemento: Json;
          p_suplemento_id?: string;
          p_versao_esperada?: number;
        };
        Returns: Json;
      };
      gravar_lancamento_do_campo: {
        Args: {
          p_agregados: string[];
          p_aparelho_id: string;
          p_autor_id: string;
          p_decisao: string;
          p_detalhe: Json;
          p_efeitos: Json;
          p_evento: Json;
          p_sequencia: number;
        };
        Returns: Json;
      };
      gravar_lancamento_do_campo_em_nome: {
        Args: {
          p_agregados: string[];
          p_aparelho_id: string;
          p_autor_id: string;
          p_decisao: string;
          p_detalhe: Json;
          p_efeitos: Json;
          p_evento: Json;
          p_segredo_hash: string;
          p_sequencia: number;
          p_sessao_id: string;
        };
        Returns: Json;
      };
      gravar_saldo_inicial_da_implantacao: {
        Args: { p_autor_id: string; p_chave: string; p_fazenda_id: string; p_insumo_id: string; p_quilos: number };
        Returns: string;
      };
      guardar_acao_do_plano: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_alerta_da_fazenda: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_area_integrada: {
        Args: {
          p_area_ha: number;
          p_autor_id: string;
          p_chave: string;
          p_fazenda_id: string;
          p_kg_ms_por_ha: number;
          p_meses: Json;
          p_nome: string;
          p_origem: string;
          p_tipo: string;
        };
        Returns: undefined;
      };
      guardar_capacidade_do_consultor: {
        Args: { p_autor_id: string; p_chave: string; p_usuario_id: string; p_valor: number; p_vigente_desde: string };
        Returns: undefined;
      };
      guardar_carteira_do_cliente: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_cliente_novo: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_cocho: {
        Args: {
          p_autor_id: string;
          p_cocho_id: string;
          p_fazenda_id: string;
          p_nome: string;
          p_novo: boolean;
          p_pasto_id: string;
          p_principal: boolean;
        };
        Returns: string;
      };
      guardar_comentario_da_acao: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_configuracao_da_fazenda: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_contrato: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_curral: {
        Args: {
          p_autor_id: string;
          p_curral_id: string;
          p_fazenda_id: string;
          p_nome: string;
          p_novo: boolean;
          p_retiro_id: string;
          p_sistema_id?: string;
        };
        Returns: string;
      };
      guardar_custo_hora_do_consultor: {
        Args: { p_autor_id: string; p_chave: string; p_usuario_id: string; p_valor: number; p_vigente_desde: string };
        Returns: undefined;
      };
      guardar_despesa_do_consultor: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_dieta_planejada: {
        Args: { p_autor_id: string; p_conteudo: Json; p_fazenda_id: string };
        Returns: number;
      };
      guardar_geometria_do_pasto: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_geometria: Json; p_pasto_id: string };
        Returns: undefined;
      };
      guardar_giro_de_confinamento: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_giro: Json };
        Returns: string;
      };
      guardar_item_da_implantacao: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_parametros_do_pasto: {
        Args: {
          p_aee_fracao: number;
          p_autor_id: string;
          p_chave: string;
          p_diferimento_kg_ms_ha?: number;
          p_fazenda_id: string;
          p_forrageira_codigo: string;
          p_justificativa?: string;
          p_oferta_forragem_aguas?: number;
          p_oferta_forragem_seca?: number;
          p_pasto_id: string;
          p_producao_potencial_kg_ms_ha?: number;
        };
        Returns: string;
      };
      guardar_pasto: {
        Args: {
          p_area_ha: number;
          p_autor_id: string;
          p_fazenda_id: string;
          p_nome: string;
          p_novo: boolean;
          p_pasto_id: string;
          p_retiro_id: string;
        };
        Returns: string;
      };
      guardar_pasto_com_area: {
        Args: {
          p_area_calculada_ha: number;
          p_area_ha: number;
          p_autor_id: string;
          p_fazenda_id: string;
          p_nome: string;
          p_novo: boolean;
          p_pasto_id: string;
          p_retiro_id: string;
          p_vale_a_calculada: boolean;
        };
        Returns: string;
      };
      guardar_pedido_de_aprovacao: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_pluviometro: {
        Args: {
          p_autor_id: string;
          p_fazenda_id: string;
          p_nome: string;
          p_novo: boolean;
          p_pluviometro_id: string;
          p_retiro_id: string;
        };
        Returns: string;
      };
      guardar_relatorio_da_visita: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_resposta_de_satisfacao: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_retiro: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_nome: string; p_novo: boolean; p_retiro_id: string };
        Returns: string;
      };
      guardar_sistema_de_terminacao: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_nome: string; p_novo: boolean; p_sistema_id: string };
        Returns: string;
      };
      guardar_usuario_fazenda: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      guardar_vedacao_planejada: {
        Args: {
          p_autor_id: string;
          p_chave: string;
          p_fazenda_id: string;
          p_fim: string;
          p_inicio: string;
          p_motivo: string;
          p_pasto_id: string;
        };
        Returns: string;
      };
      guardar_visita: {
        Args: { p_autor_id: string; p_chave: string; p_conteudo: Json; p_linha: Json; p_versao_esperada: number };
        Returns: undefined;
      };
      ha_outro_admin_ativo_da_fazenda: { Args: { p_fazenda_id: string; p_fora_id: string }; Returns: boolean };
      implantacao_da_fazenda: { Args: { p_fazenda_id: string }; Returns: string };
      inativar_cocho: { Args: { p_autor_id: string; p_cocho_id: string; p_fazenda_id: string }; Returns: string };
      inativar_curral: { Args: { p_autor_id: string; p_curral_id: string; p_fazenda_id: string }; Returns: string };
      inativar_pastos: { Args: { p_autor_id: string; p_fazenda_id: string; p_pasto_ids: string[] }; Returns: string };
      inativar_pluviometro: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_pluviometro_id: string };
        Returns: string;
      };
      inativar_retiro: { Args: { p_autor_id: string; p_fazenda_id: string; p_retiro_id: string }; Returns: string };
      inativar_sistema_de_terminacao: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_sistema_id: string };
        Returns: string;
      };
      insumos_da_formula: {
        Args: { p_fazenda_id: string; p_formula_versao_id: string; p_ingredientes: Json };
        Returns: undefined;
      };
      itens_sanitarios_aplicados: {
        Args: { p_ano: number; p_fazenda_id: string };
        Returns: {
          item_id: string;
        }[];
      };
      json_da_entrega_do_relatorio: { Args: { p_entrega_id: string }; Returns: Json };
      lancamento_na_janela_do_campo: {
        Args: { p_dia: string; p_fuso: string; p_registrado_em: string };
        Returns: boolean;
      };
      ler_extrato_do_cliente: {
        Args: { p_cliente_id: string; p_competencia: string; p_usuario_id: string };
        Returns: {
          categoria: string;
          dia: string;
          foto_ref: string;
          valor: number;
          visita_id: string;
        }[];
      };
      ler_extrato_para_o_documento: {
        Args: { p_cliente_id: string; p_competencia: string };
        Returns: {
          categoria: string;
          dia: string;
          foto_ref: string;
          valor: number;
          visita_id: string;
        }[];
      };
      ler_lote_para_revisar: {
        Args: { p_fazenda_id: string; p_lote_id: string };
        Returns: {
          categoria: string;
          revisao: string;
        }[];
      };
      ler_revisao_da_importacao: { Args: { p_fazenda_id: string }; Returns: Json };
      ler_suplemento_atual_dos_lotes: {
        Args: { p_fazenda_id: string };
        Returns: {
          lote_id: string;
          suplemento_id: string;
        }[];
      };
      liberar_carteira_do_membro: { Args: { p_usuario_id: string }; Returns: Json };
      ligar_socio_do_cliente: { Args: { p_socio_id: string; p_usuario_id?: string }; Returns: undefined };
      link_pelo_hash: { Args: { p_token_hash: string }; Returns: Json };
      lotes_da_formula: {
        Args: { p_fazenda_id: string; p_lotes: string[]; p_suplemento_id: string };
        Returns: undefined;
      };
      marcar_acao_do_campo: {
        Args: { p_autor_id: string; p_dia: string; p_fazenda_id: string; p_id: string };
        Returns: undefined;
      };
      marcar_autor_da_api: { Args: { p_autor_id: string }; Returns: undefined };
      marcar_avisos_como_lidos: { Args: { p_ids: string[] }; Returns: number };
      marcar_entrega_do_aviso: {
        Args: { p_aviso_id: string; p_canal: string; p_situacao: string };
        Returns: undefined;
      };
      marcar_entrega_lida: { Args: { p_entrega_id: string }; Returns: string };
      marcar_push_sem_inscricao: { Args: { p_aviso_id: string }; Returns: undefined };
      marcar_suspeita_do_lancamento: {
        Args: {
          p_descricao: string;
          p_destaque: string;
          p_evento_id: string;
          p_fazenda_id: string;
          p_regra: string;
          p_sugestao: string;
          p_titulo: string;
        };
        Returns: boolean;
      };
      marcar_visita_incompleta: {
        Args: { p_caso: string; p_evento_id: string; p_fazenda_id: string };
        Returns: undefined;
      };
      maxima_le_a_visita_da_fazenda: { Args: { p_fazenda_id: string }; Returns: boolean };
      mes_esta_fechado: { Args: { p_dia: string; p_fazenda_id: string }; Returns: boolean };
      mortes_por_dia_no_periodo: {
        Args: { p_desde: string; p_fazenda_id: string };
        Returns: {
          cabecas: number;
          dia_fato: string;
        }[];
      };
      nomes_para_o_relatorio: { Args: { p_fazenda_id: string }; Returns: Json };
      pacote_do_campo: { Args: { p_fazenda_id: string }; Returns: Json };
      pacote_do_consultor: { Args: { p_fazenda_id: string }; Returns: Json };
      padrao_usado: { Args: { p_padrao_versoes: Json; p_tipo: string }; Returns: string };
      padrao_vigente_numero: { Args: { p_tipo: string }; Returns: number };
      pan_do_pacote: { Args: { p_fazenda_id: string }; Returns: Json };
      pastos_da_visita: { Args: { p_fazenda_id: string; p_roteiro: Json }; Returns: Json };
      pbc_da_fazenda: { Args: { p_fazenda_id: string }; Returns: Json };
      pendencia_da_visita: { Args: { p_autor_id: string; p_evento_id: string; p_fazenda_id: string }; Returns: string };
      pessoa_ativa: { Args: { p_usuario_id: string }; Returns: boolean };
      pessoa_ativa_na_fazenda: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      pessoa_desligou_na_fazenda: {
        Args: { p_fazenda_id: string; p_permissao: string; p_usuario_id: string };
        Returns: boolean;
      };
      pessoas_ativas_para_o_consultor: { Args: { p_fazenda_id: string }; Returns: Json };
      pessoas_da_diretoria_e_do_suporte: { Args: Record<PropertyKey, never>; Returns: string[] };
      pessoas_da_equipe_que_vejo: { Args: Record<PropertyKey, never>; Returns: string[] };
      pessoas_da_fazenda: {
        Args: { p_fazenda_id: string };
        Returns: {
          nome: string;
          papel: string;
          usuario_id: string;
        }[];
      };
      pessoas_da_fazenda_com_papel: {
        Args: { p_fazenda_id: string; p_papeis: string[]; p_perfis: string[] };
        Returns: string[];
      };
      pessoas_do_lado_da_fazenda: { Args: { p_fazenda_id: string }; Returns: string[] };
      pessoas_do_pacote_do_campo: { Args: { p_fazenda_id: string }; Returns: Json };
      pode_configurar_a_fazenda: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: boolean };
      pode_convidar: {
        Args: {
          p_autor_id: string;
          p_convite: Omit<
            Database['central']['Tables']['convite']['Row'],
            Database['central']['Tables']['convite']['ComputedFields']
          >;
        };
        Returns: boolean;
      };
      pode_criar_admin_da_fazenda: { Args: { p_autor_id: string; p_fazenda_id: string }; Returns: boolean };
      pode_ler_padrao_maxima: { Args: Record<PropertyKey, never>; Returns: boolean };
      pode_ser_socio_do_cliente: { Args: { p_cliente_id: string; p_usuario_id: string }; Returns: boolean };
      pode_ver_acao_do_plano: {
        Args: { p_fazenda_id: string; p_responsavel_id: string; p_retiro_id: string };
        Returns: boolean;
      };
      preparo_da_visita: { Args: { p_fazenda_id: string; p_visita_id?: string }; Returns: Json };
      projetar_visita_do_campo: {
        Args: { p_autor_id: string; p_dia: string; p_evento_id: string; p_fazenda_id: string };
        Returns: undefined;
      };
      publicar_documento: {
        Args: {
          p_ano?: number;
          p_autor_id: string;
          p_conteudo: Json;
          p_entrada: Json;
          p_fazenda_id: string;
          p_numero: number;
          p_padrao_versoes: Json;
          p_regra_versao: string;
          p_revisao_esperada?: number;
          p_tipo: string;
          p_vigente_desde: string;
        };
        Returns: string;
      };
      publicar_documento_do_cliente: {
        Args: {
          p_ano: number;
          p_autor_id: string;
          p_entrada: Json;
          p_fazenda_id: string;
          p_revisao_esperada?: number;
          p_tipo: string;
          p_vigente_desde: string;
        };
        Returns: string;
      };
      publicar_fechamento: {
        Args: {
          p_ano: number;
          p_autor_id: string;
          p_comentario?: string;
          p_entrada: Json;
          p_fazenda_id: string;
          p_mes: number;
        };
        Returns: Json;
      };
      publicar_padrao_de_manejo: {
        Args: { p_autor_id: string; p_conteudo: Json; p_numero: number; p_vigente_desde: string };
        Returns: string;
      };
      publicar_padrao_de_tabela: {
        Args: { p_autor_id: string; p_conteudo: Json; p_numero: number; p_tipo: string; p_vigente_desde: string };
        Returns: string;
      };
      publicar_padrao_de_tabela_com_chave: {
        Args: { p_autor_id: string; p_chave?: string; p_conteudo: Json; p_tipo: string };
        Returns: string;
      };
      publicar_padrao_documental: {
        Args: { p_autor_id: string; p_conteudo: Json; p_numero: number; p_tipo: string; p_vigente_desde: string };
        Returns: string;
      };
      publicar_plano_tatico: {
        Args: {
          p_ano: number;
          p_autor_id: string;
          p_entrada: Json;
          p_fazenda_id: string;
          p_revisao_esperada?: number;
          p_vigente_desde: string;
        };
        Returns: string;
      };
      publicar_tabela_de_forrageiras: {
        Args: { p_autor_id: string; p_conteudo: Json; p_numero: number; p_vigente_desde: string };
        Returns: string;
      };
      reabrir_acao_do_campo: { Args: { p_fazenda_id: string; p_id: string; p_motivo: string }; Returns: undefined };
      realizado_das_metas: {
        Args: { p_ano: number; p_fazenda_id: string };
        Returns: {
          indicador: string;
          mes: number;
          valor: number;
        }[];
      };
      recalcular_vinculos_da_equipe_maxima: { Args: { p_agora?: string }; Returns: undefined };
      regioes_geridas_por: { Args: { p_usuario_id: string }; Returns: string[] };
      regioes_que_gerencio: { Args: Record<PropertyKey, never>; Returns: string[] };
      registrar_abertura_do_link: { Args: { p_link_id: string }; Returns: string };
      registrar_agregados_do_campo: {
        Args: { p_agregados: string[]; p_aparelho_id: string; p_evento_id: string; p_fazenda_id: string };
        Returns: undefined;
      };
      registrar_ajuste_do_padrao_da_fazenda: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_justificativa: string; p_valores: Json };
        Returns: string;
      };
      registrar_ajuste_dos_alertas_da_fazenda: {
        Args: { p_autor_id: string; p_fazenda_id: string; p_justificativa: string; p_valores: Json };
        Returns: string;
      };
      registrar_aparelho_da_pessoa: {
        Args: { p_aparelho_id: string; p_segredo_hash: string; p_usuario_id: string };
        Returns: number;
      };
      registrar_aviso_do_limite: { Args: { p_limite: string }; Returns: string };
      registrar_chuva: {
        Args: { p_autor_id: string; p_chave: string; p_dia: string; p_fazenda_id: string; p_leituras: Json };
        Returns: string;
      };
      registrar_contrato_arquivo: {
        Args: {
          p_autor_id: string;
          p_bytes: number;
          p_caminho: string;
          p_contrato_id: string;
          p_id: string;
          p_sha256: string;
        };
        Returns: {
          bytes: number;
          caminho: string;
          cliente_id: string;
          contrato_id: string;
          enviado_em: string;
          enviado_por: string;
          id: string;
          sha256: string;
        };
        SetofOptions: {
          from: '*';
          to: 'contrato_arquivo';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      registrar_entrega: {
        Args: {
          p_arquivo_bytes: number;
          p_arquivo_caminho: string;
          p_arquivo_sha256: string;
          p_autor_id: string;
          p_comentario?: string;
          p_documento_versao_id: string;
          p_entregue_em: string;
          p_fazenda_id: string;
          p_id: string;
        };
        Returns: Json;
      };
      registrar_erro_da_rede: {
        Args: { p_agora: string; p_esperas_em_minutos: number[]; p_rede_hash: string };
        Returns: undefined;
      };
      registrar_inscricao_de_push: { Args: { p_auth: string; p_endpoint: string; p_p256dh: string }; Returns: string };
      registrar_negativa_de_decisao: {
        Args: { p_codigo: string; p_decisor_id: string; p_evento_id: string; p_fazenda_id: string };
        Returns: undefined;
      };
      registrar_nota_do_pbc: {
        Args: {
          p_autor_id: string;
          p_chave: string;
          p_fazenda_id: string;
          p_indicador: string;
          p_texto: string;
          p_visibilidade: string;
        };
        Returns: string;
      };
      registrar_primeiro_acesso: {
        Args: { p_agente?: string; p_aparelho_id?: string; p_usuario_id: string };
        Returns: undefined;
      };
      registrar_vedacao_do_pasto: {
        Args: {
          p_autor_id: string;
          p_chave: string;
          p_fazenda_id: string;
          p_fim: string;
          p_inicio: string;
          p_motivo: string;
          p_pasto_id: string;
          p_registrada_em: string;
        };
        Returns: string;
      };
      renomear_regiao: { Args: { p_autor_id: string; p_id: string; p_nome: string }; Returns: undefined };
      renovar_link_da_entrega: { Args: { p_link_id: string }; Returns: Json };
      reservar_consumo: {
        Args: { p_pessoa_id?: string; p_quantidade_ou_custo: number; p_servico: string };
        Returns: {
          liberado: boolean;
          motivo: string;
          reserva_id: string;
        }[];
      };
      responde_nota_rapida: { Args: { p_fazenda_id: string }; Returns: boolean };
      responder_chamado: {
        Args: { p_autor_id: string; p_chamado_id: string; p_chave: string; p_resposta: string };
        Returns: undefined;
      };
      responder_nota_rapida: {
        Args: { p_evento_id: string; p_evento_tipo: string; p_fazenda_id: string; p_id: string; p_nota?: number };
        Returns: undefined;
      };
      resumo_para_abrir_fazenda: {
        Args: { p_fazenda_id: string };
        Returns: {
          aberta_em: string;
          aberta_por: string;
          dono_convidado: boolean;
          fazenda_id: string;
          lotes: number;
          lotes_incompletos: number;
          pastos: number;
          retiros: number;
        }[];
      };
      retiro_da_origem: { Args: { p_origem: string; p_origem_id: string }; Returns: string };
      revogar_convite: { Args: { p_autor_id: string; p_id: string; p_versao_esperada: number }; Returns: undefined };
      revogar_link_da_entrega: { Args: { p_link_id: string }; Returns: undefined };
      roteiro_sem_medida: { Args: { p_conteudo: Json }; Returns: Json };
      roteiros_publicados: { Args: Record<PropertyKey, never>; Returns: Json };
      salvar_minhas_preferencias: {
        Args: { p_canais: Json; p_fotos_so_no_wifi: boolean; p_tema: string; p_versao_esperada: number };
        Returns: number;
      };
      salvar_rascunho_de_documento: {
        Args: {
          p_ano?: number;
          p_autor_id: string;
          p_entrada: Json;
          p_fazenda_id: string;
          p_revisao_esperada?: number;
          p_tipo: string;
        };
        Returns: number;
      };
      salvar_rascunho_do_cliente: {
        Args: {
          p_ano?: number;
          p_autor_id: string;
          p_entrada: Json;
          p_fazenda_id: string;
          p_revisao_esperada?: number;
          p_tipo: string;
        };
        Returns: number;
      };
      salvar_rascunho_do_padrao: {
        Args: { p_autor_id: string; p_baseado_na?: number; p_conteudo: Json; p_tipo: string };
        Returns: undefined;
      };
      salvar_rascunho_do_plano_tatico: {
        Args: { p_ano: number; p_autor_id: string; p_entrada: Json; p_fazenda_id: string; p_revisao_esperada?: number };
        Returns: number;
      };
      sem_quem_desligou: {
        Args: { p_fazenda_id: string; p_permissao: string; p_usuarios: string[] };
        Returns: string[];
      };
      sessao_cumpre_o_segundo_fator: { Args: Record<PropertyKey, never>; Returns: boolean };
      sessao_de_agente_confirmada: { Args: Record<PropertyKey, never>; Returns: boolean };
      sessao_de_pessoa_ativa: { Args: Record<PropertyKey, never>; Returns: boolean };
      situacao_do_saldo_inicial: {
        Args: { p_fazenda_id: string; p_insumo_id: string };
        Returns: {
          fazenda_aberta: boolean;
          insumo_ativo: boolean;
          ja_tem_saldo_inicial: boolean;
        }[];
      };
      situacao_dos_servicos: {
        Args: Record<PropertyKey, never>;
        Returns: {
          ligado: boolean;
          servico: string;
        }[];
      };
      socios_do_cliente_da_fazenda: { Args: { p_fazenda_id: string }; Returns: Json };
      sou_da_diretoria: { Args: Record<PropertyKey, never>; Returns: boolean };
      sou_do_suporte: { Args: Record<PropertyKey, never>; Returns: boolean };
      tamanho_dos_arquivos: { Args: Record<PropertyKey, never>; Returns: number };
      tem_outro_vinculo_ativo_de_fazenda: {
        Args: { p_fora_fazenda_id: string; p_usuario_id: string };
        Returns: boolean;
      };
      tempo_padrao_de_escritorio: {
        Args: Record<PropertyKey, never>;
        Returns: {
          horas: number;
          tipo: string;
        }[];
      };
      texto_da_busca_na_central: { Args: { p_texto: string }; Returns: string };
      titulo_do_pedido_de_entrega: { Args: { p_documento_versao_id: string; p_fazenda_id: string }; Returns: string };
      total_de_cabecas_ativas: { Args: { p_fazenda_id: string }; Returns: number };
      trocar_atribuicao_fixa: {
        Args: { p_cliente_id: string; p_consultor_id: string; p_inicio: string; p_tipo: string };
        Returns: undefined;
      };
      trocar_codigo_provisorio: {
        Args: { p_codigo_hash: string; p_expira_em: string; p_usuario_id: string };
        Returns: undefined;
      };
      ultima_entrega_do_relatorio: { Args: { p_visita_id: string }; Returns: Json };
      ultima_visita_concluida: {
        Args: { p_antes_de: string; p_exceto_id: string; p_fazenda_id: string };
        Returns: Json;
      };
      ultima_visita_entregue: {
        Args: { p_antes_de: string; p_exceto_id: string; p_fazenda_id: string };
        Returns: Json;
      };
      usar_codigo_de_reserva: { Args: { p_codigo: string }; Returns: boolean };
      uuid_da_sessao: { Args: { p_claim: string }; Returns: string };
      validar_acao_do_campo: {
        Args: { p_autor_id: string; p_evento_id: string; p_fazenda_id: string; p_id: string };
        Returns: undefined;
      };
      ve_pbc_da_pessoa: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      ve_pbc_e_entregas: { Args: { p_fazenda_id: string }; Returns: boolean };
      ve_pedido_da_pessoa: { Args: { p_fazenda_id: string; p_tipo: string; p_usuario_id: string }; Returns: boolean };
      ve_pedido_de_aprovacao: { Args: { p_fazenda_id: string; p_tipo: string }; Returns: boolean };
      ve_valores_em_reais: { Args: { p_fazenda_id: string }; Returns: boolean };
      ve_valores_em_reais_da_pessoa: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
      ve_valores_em_reais_do_cliente: { Args: { p_cliente_id: string }; Returns: boolean };
      verificar_limites_do_plano_gratuito: {
        Args: { p_arquivos_bytes?: number; p_banco_bytes?: number };
        Returns: {
          avisado: boolean;
          avisar_a: string[];
          capacidade_bytes: number;
          limite: string;
          no_aviso: boolean;
          percentual: number;
          usado_bytes: number;
        }[];
      };
      versao_do_roteiro_da_visita: { Args: { p_informada: string; p_instante: string }; Returns: string };
      vincular_sessao_do_agente: { Args: Record<PropertyKey, never>; Returns: boolean };
      vinculo_excluido_por_lgpd: { Args: { p_fazenda_id: string; p_usuario_id: string }; Returns: boolean };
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
