import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import type { PedidoDoEstoque } from '../componentes/calculosDoDialogo.ts';
import { avisoDoLancamento, INSUMO_CADASTRADO, mensagemDaFalhaDoEstoque } from '../textosDoEstoque.ts';

export function useGravacaoNoEstoque(fazendaId: string, aoGravar: () => void) {
  const casos = useCasosDeUso();
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function comecar() {
    setErro(null);
    setAviso(null);
    setGravando(true);
  }

  function falhar(codigo: string) {
    setGravando(false);
    setErro(mensagemDaFalhaDoEstoque(codigo));
  }

  function concluir(texto: string) {
    setGravando(false);
    setAviso(texto);
    aoGravar();
  }

  async function lancar(usuarioId: string, pedido: PedidoDoEstoque) {
    comecar();
    const lancado = await casos.lancarEstoqueDoEscritorio({ fazendaId, fato: pedido.fato, usuarioId });
    if (!lancado.ok) {
      falhar(lancado.erro.codigo);
      return;
    }
    const { id, situacao } = lancado.valor;
    const preco =
      pedido.precoKg === null || situacao !== 'gravado'
        ? null
        : await casos.informarPrecoDaEntrada({ fazendaId, entradaEventoId: id, precoKg: pedido.precoKg });
    concluir(avisoDoLancamento(pedido.fato.tipo, situacao, preco === null || preco.ok ? null : preco.erro.codigo));
  }

  async function cadastrarInsumo(codigo: string) {
    comecar();
    const cadastrado = await casos.cadastrarInsumoDoCatalogo({ fazendaId, codigo });
    if (!cadastrado.ok) {
      falhar(cadastrado.erro.codigo);
      return;
    }
    concluir(INSUMO_CADASTRADO);
  }

  function esquecerErro() {
    setErro(null);
  }

  return { gravando, erro, aviso, lancar, cadastrarInsumo, esquecerErro };
}
