import { useState } from 'react';
import { lerAmbienteDoBuild } from '../../../app/ambiente';
import { clienteSupabaseCompartilhado } from '../../../plataforma/supabase/clienteSupabase';
import {
  salvarDocumentoDoCliente,
  type PedidoDoDocumentoDoCliente,
} from '../../../plataforma/supabase/nucleo/documentoDoCliente';

const MENSAGENS: Readonly<Record<string, string>> = {
  sem_permissao: 'Seu perfil não altera este documento nesta fazenda.',
  sem_vinculo_com_a_fazenda: 'Sua conta não tem vínculo com esta fazenda.',
  sem_conexao: 'Sem conexão com a Central. Tente de novo quando o sinal voltar.',
  falha_no_servidor: 'A Central não respondeu. Tente de novo.',
  acao_fora_do_perfil: 'Seu perfil não altera este documento.',
};

function clienteDaCentral() {
  return clienteSupabaseCompartilhado(lerAmbienteDoBuild().supabase);
}

export function useGravacaoDeDocumento() {
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  async function gravar(pedido: PedidoDoDocumentoDoCliente) {
    setErro(null);
    setGravando(true);
    const resultado = await salvarDocumentoDoCliente(clienteDaCentral(), pedido);
    setGravando(false);
    if (resultado.ok) return true;
    setErro(MENSAGENS[resultado.erro.codigo] ?? 'O documento não foi gravado.');
    return false;
  }
  return { erro, gravando, gravar };
}
