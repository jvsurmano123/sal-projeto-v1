import type { PrecoDoClienteDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Dialogo, TabelaDeLeitura } from '../../cliente/index.ts';
import { reais } from './formatacao.ts';

export function GavetaDoHistorico(props: {
  readonly preco: PrecoDoClienteDaTelaDeEstoque;
  readonly aoFechar: () => void;
}) {
  return (
    <Dialogo
      forma="gaveta"
      sobretitulo="Histórico de preços"
      titulo={props.preco.insumo}
      aoFechar={props.aoFechar}
      rodape={
        <Botao variante="secundario" onClick={props.aoFechar}>
          Fechar
        </Botao>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">
        Cada preço vale a partir da data indicada. O custo de um lançamento usa o preço vigente no dia.
      </p>
      <TabelaDeLeitura
        rotulo={`Versões de preço de ${props.preco.insumo}`}
        colunas={[
          { id: 'desde', titulo: 'Vale desde', tipo: 'texto', celula: (versao) => versao.valeDesde },
          {
            id: 'preco',
            titulo: 'Preço',
            tipo: 'numero',
            celula: (versao) => `${reais(versao.preco)} / ${props.preco.unidade}`,
          },
          { id: 'fornecedor', titulo: 'Fornecedor', tipo: 'texto', celula: (versao) => versao.fornecedor },
        ]}
        linhas={props.preco.historico}
        chaveDaLinha={(versao) => versao.valeDesde}
        vazio="Sem versões anteriores."
      />
    </Dialogo>
  );
}
