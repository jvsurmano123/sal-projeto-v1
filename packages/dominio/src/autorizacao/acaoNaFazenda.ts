export type AcaoNaFazenda =
  | { readonly tipo: 'ver_a_fazenda' }
  | { readonly tipo: 'lancar_distribuicao'; readonly retiroId: string }
  | { readonly tipo: 'editar_lotacao' }
  | { readonly tipo: 'publicar_lotacao' }
  | { readonly tipo: 'editar_planejamento_forrageiro' }
  | { readonly tipo: 'publicar_planejamento_forrageiro' }
  | { readonly tipo: 'editar_pan' }
  | { readonly tipo: 'publicar_pan' }
  | { readonly tipo: 'editar_formula' }
  | { readonly tipo: 'publicar_fechamento' }
  | { readonly tipo: 'editar_plano_tatico' }
  | { readonly tipo: 'publicar_plano_tatico' }
  | { readonly tipo: 'editar_calendario_sanitario' }
  | { readonly tipo: 'publicar_calendario_sanitario' }
  | { readonly tipo: 'editar_tratos' }
  | { readonly tipo: 'publicar_tratos' }
  | { readonly tipo: 'ajustar_parametros_do_pasto'; readonly justificativa: string }
  | { readonly tipo: 'ajustar_padrao_da_fazenda'; readonly justificativa: string }
  | { readonly tipo: 'registrar_vedacao' }
  | { readonly tipo: 'confirmar_vedacao' }
  | { readonly tipo: 'cadastrar_pasto' }
  | { readonly tipo: 'corrigir_categoria_do_lote' }
  | { readonly tipo: 'corrigir_evento'; readonly autorId: string; readonly mes: 'aberto' | 'fechado' }
  | { readonly tipo: 'anular_evento' }
  | { readonly tipo: 'lancar_rebanho'; readonly retiroId: string }
  | { readonly tipo: 'lancar_pasto_e_chuva'; readonly retiroId: string }
  | { readonly tipo: 'dar_baixa_sanitaria'; readonly retiroId: string }
  | { readonly tipo: 'dar_baixa_de_tratos'; readonly retiroId: string }
  | { readonly tipo: 'transferir_entre_pastos' }
  | { readonly tipo: 'transferir_no_mesmo_retiro' }
  | { readonly tipo: 'comprar_vender_ou_abater' }
  | { readonly tipo: 'lancar_batida' }
  | { readonly tipo: 'lancar_entrada_e_baixa_de_insumo' }
  | { readonly tipo: 'completar_preco_da_entrada' }
  | { readonly tipo: 'ajustar_estoque' }
  | { readonly tipo: 'gravar_saldo_inicial_da_implantacao' }
  | { readonly tipo: 'aprovar' }
  | { readonly tipo: 'ver_pbc_e_entregas' }
  | { readonly tipo: 'compartilhar_entrega' }
  | { readonly tipo: 'ver_valores_em_reais' }
  | { readonly tipo: 'marcar_acao_como_feita'; readonly responsavelId: string }
  | { readonly tipo: 'lancar_distribuicao_retroativa' }
  | { readonly tipo: 'configurar_cocho' }
  | { readonly tipo: 'visitar_fazenda' }
  | { readonly tipo: 'validar_acao' }
  | { readonly tipo: 'escrever_relatorio_da_visita'; readonly consultorId: string }
  | { readonly tipo: 'entregar_relatorio_da_visita' };
