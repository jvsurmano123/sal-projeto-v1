import type { DadosDaTela, DadosDoContratoDaTelaDeCadastro, Leitura, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerFuso, linhasDa } from '../fazendaDoDono/consultasDaFazenda.ts';
import { diaNoFuso } from '../fazendaDoDono/formatos.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { contratoDaTela, type ContratoLido } from './contratoDaFazenda.ts';

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function contratoDaFazenda(contratos: readonly ContratoLido[], fazendaId: string): ContratoLido | null {
  return (
    contratos.find((contrato) =>
      Array.isArray(contrato.fazendas)
        ? contrato.fazendas.some(
            (item) => typeof item === 'object' && item !== null && Reflect.get(item, 'fazendaId') === fazendaId,
          )
        : false,
    ) ?? null
  );
}

export function criarLeitorDoContrato({ cliente, relogio }: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDoContratoDaTelaDeCadastro>> => {
    const [fuso, pessoas, fazenda] = await Promise.all([
      lerFuso(cliente, fazendaId),
      cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
      cliente.from('fazenda').select('cliente_id').eq('id', fazendaId).maybeSingle(),
    ]);
    if (!fuso.ok) return fuso;
    if (pessoas.error !== null) return falha(falhaDaConsulta(pessoas.status));
    if (fazenda.error !== null) return falha(falhaDaConsulta(fazenda.status));
    if (fazenda.data === null) return falha({ codigo: 'falha_no_servidor' });
    const contratos = linhasDa(
      await cliente
        .from('contrato')
        .select('id, inicio, fim, situacao, fazendas')
        .eq('cliente_id', fazenda.data.cliente_id)
        .eq('situacao', 'vigente'),
    );
    if (!contratos.ok) return contratos;
    const contrato = contratoDaFazenda(contratos.valor, fazendaId);
    let visitasConcluidas = 0;
    if (contrato !== null) {
      const visitas = linhasDa(
        await cliente
          .from('visita')
          .select('id')
          .eq('fazenda_id', fazendaId)
          .eq('situacao', 'concluida')
          .gte('dia', contrato.inicio)
          .lte('dia', contrato.fim),
      );
      if (!visitas.ok) return visitas;
      visitasConcluidas = visitas.valor.length;
    }
    return sucesso({
      origem: 'real',
      conteudo: contratoDaTela({
        fazendaId,
        hojeIso: diaNoFuso(relogio.agora(), fuso.valor),
        contrato,
        visitasConcluidas,
        pessoas: pessoas.data.map(({ nome, papel }) => ({ nome, papel })),
      }),
    });
  };
}
