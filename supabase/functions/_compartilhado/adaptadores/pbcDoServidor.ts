import { criarLerLeituraDoPbc, pbcDaFazenda } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { ligarNotasDoPbc, type ServidorDasNotasDoPbc, type ServidorDoPbcEmPdf } from '../pbc.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, criarClienteDoUsuario } from './clienteDoServidor.ts';
import { criarFonteDoPbcNoServidor } from './fonteDoPbcNoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { gerarPdfDoPbc } from './pdf-da-entrega/pbcEmPdf.ts';
import { relogioDoServidor } from './relogio.ts';
import { criarRepositorioDasNotasDoPbcSupabase } from './repositorioDasNotasDoPbcSupabase.ts';

export function comporNotasDoPbc(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDasNotasDoPbc {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarNotasDoPbc(criarLeitorDoUsuarioSupabase(cliente), criarRepositorioDasNotasDoPbcSupabase(cliente));
}

function criarLeitorDoPbcNoServidor(ambiente: AmbienteDoServidor): ServidorDoPbcEmPdf['lerPbc'] {
  return async (fazendaId, token) => {
    const fonte = criarFonteDoPbcNoServidor(criarClienteDoUsuario(ambiente, token), relogioDoServidor);
    const leitura = await criarLerLeituraDoPbc(fonte)(fazendaId);
    if (leitura.ok) return sucesso(pbcDaFazenda(leitura.valor));
    if (leitura.erro.codigo === 'sem_acesso_ao_pbc') return falha({ codigo: 'sem_vinculo_com_a_fazenda' });
    return falha(leitura.erro);
  };
}

export function comporPbcEmPdf(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDoPbcEmPdf {
  return {
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(criarClienteDoServidor(ambiente)),
    lerPbc: criarLeitorDoPbcNoServidor(ambiente),
    gerarPdf: gerarPdfDoPbc,
    agora: () => new Date(relogioDoServidor.agora()),
  };
}
