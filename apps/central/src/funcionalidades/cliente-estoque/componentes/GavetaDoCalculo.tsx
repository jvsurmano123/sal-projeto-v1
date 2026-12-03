import type { InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Dialogo, TabelaDeLeitura, inteiroPtBr } from '../../cliente/index.ts';

export function GavetaDoCalculo(props: {
  readonly insumo: InsumoDaProjecaoDaTelaDeEstoque;
  readonly aoFechar: () => void;
}) {
  const { calculo } = props.insumo;
  if (calculo === null) return null;
  const total = calculo.categorias.reduce((soma, categoria) => soma + categoria.kg, 0);
  return (
    <Dialogo
      forma="gaveta"
      sobretitulo="Como a necessidade foi calculada"
      titulo={`${props.insumo.nome} · ${calculo.mes}`}
      aoFechar={props.aoFechar}
      rodape={
        <Botao variante="secundario" onClick={props.aoFechar}>
          Fechar
        </Botao>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">
        Cabeças × g/cab/dia × dias do mês, por categoria, conforme o PAN publicado.
      </p>
      <TabelaDeLeitura
        rotulo={`Cálculo de ${props.insumo.nome}`}
        colunas={[
          { id: 'categoria', titulo: 'Categoria', tipo: 'texto', celula: (linha) => linha.categoria },
          { id: 'cabecas', titulo: 'Cabeças', tipo: 'numero', celula: (linha) => inteiroPtBr(linha.cabecas) },
          {
            id: 'g',
            titulo: 'g/cab/dia',
            tipo: 'numero',
            celula: (linha) => inteiroPtBr(linha.gramasPorCabecaDia),
          },
          { id: 'kg', titulo: 'kg no mês', tipo: 'numero', celula: (linha) => inteiroPtBr(linha.kg) },
        ]}
        linhas={calculo.categorias}
        chaveDaLinha={(linha) => linha.categoria}
        vazio="Sem categorias no cálculo."
      />
      <p className="text-sm leading-5 font-semibold text-foreground tabular-nums">
        Total: ≈ {inteiroPtBr(total)} kg
      </p>
    </Dialogo>
  );
}
