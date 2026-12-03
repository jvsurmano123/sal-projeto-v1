import type { DetalheDoLoteDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Cartao, FaixaDeNumeros, Numero, TabelaDeLeitura } from '../../cliente/index.ts';
import { inteiro, somar } from './formatar.ts';

export function IndicadoresDoLote({ detalhe }: { readonly detalhe: DetalheDoLoteDaTelaDeRebanho }) {
  const cabecas = somar(detalhe.composicao.map((linha) => linha.cabecas)) + detalhe.naoClassificadas;
  return (
    <FaixaDeNumeros>
      {detalhe.indicadores.map((indicador) => (
        <Numero
          key={indicador.rotulo}
          rotulo={indicador.rotulo}
          valor={indicador.rotulo === 'Cabeças' ? inteiro(cabecas) : indicador.valor}
          detalhe={indicador.detalhe}
          tom={indicador.estimado === 'sim' ? 'estimado' : 'neutro'}
        />
      ))}
    </FaixaDeNumeros>
  );
}

export function ComposicaoDoLote(props: {
  readonly detalhe: DetalheDoLoteDaTelaDeRebanho;
  readonly simular: () => void;
}) {
  const { detalhe } = props;
  const total = somar(detalhe.composicao.map((linha) => linha.cabecas)) + detalhe.naoClassificadas;
  return (
    <Cartao
      titulo="Composição"
      acao={
        <Botao variante="texto" onClick={props.simular}>
          Mudar categoria / desmama →
        </Botao>
      }
    >
      <TabelaDeLeitura
        rotulo="Composição do lote"
        chaveDaLinha={(linha) => `${linha.categoria}-${linha.sexo}-${linha.era}-${linha.raca}`}
        vazio="Lote sem animais classificados."
        linhas={detalhe.composicao}
        colunas={[
          { id: 'categoria', titulo: 'Categoria', tipo: 'texto', celula: (linha) => linha.categoria },
          { id: 'sexo', titulo: 'Sexo', tipo: 'texto', celula: (linha) => linha.sexo },
          { id: 'era', titulo: 'Era', tipo: 'texto', celula: (linha) => linha.era },
          { id: 'raca', titulo: 'Raça', tipo: 'texto', celula: (linha) => linha.raca },
          { id: 'cabecas', titulo: 'Cabeças', tipo: 'numero', celula: (linha) => inteiro(linha.cabecas) },
          {
            id: 'peso',
            titulo: 'Peso médio',
            tipo: 'numero',
            celula: (linha) =>
              linha.pesoKg === null ? (
                <span className="text-muted-foreground">sem pesagem</span>
              ) : (
                `${inteiro(linha.pesoKg)} kg`
              ),
          },
        ]}
      />
      {detalhe.naoClassificadas > 0 ? (
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm leading-5 text-muted-foreground">
          <span>Não classificadas · vieram de transferência · {inteiro(detalhe.naoClassificadas)} cabeças</span>
          <Botao variante="texto" onClick={props.simular}>
            Classificar →
          </Botao>
        </p>
      ) : null}
      <p className="flex justify-between border-t border-foreground pt-2 text-sm font-semibold tabular-nums">
        <span>Total</span>
        <span>{inteiro(total)}</span>
      </p>
      {detalhe.aviso === null ? null : (
        <p className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-[13px] leading-5 text-foreground">
          <strong className="text-status-warning">Atenção</strong> {detalhe.aviso}
        </p>
      )}
    </Cartao>
  );
}

export function CochosDoLote({ detalhe }: { readonly detalhe: DetalheDoLoteDaTelaDeRebanho }) {
  return (
    <Cartao titulo="Cochos e suplementos">
      <TabelaDeLeitura
        rotulo="Cochos e suplementos"
        chaveDaLinha={(cocho) => cocho.cocho}
        vazio="Nenhum cocho ligado a este lote."
        linhas={detalhe.cochos}
        colunas={[
          { id: 'cocho', titulo: 'Cocho', tipo: 'texto', celula: (cocho) => cocho.cocho },
          { id: 'suplemento', titulo: 'Suplemento', tipo: 'texto', celula: (cocho) => cocho.suplemento },
          { id: 'atende', titulo: 'Atende', tipo: 'texto', celula: (cocho) => cocho.atende },
          { id: 'alvo', titulo: 'Alvo PAN', tipo: 'numero', celula: (cocho) => `${inteiro(cocho.alvoGramas)} g` },
          {
            id: 'instrucao',
            titulo: 'Instrução (7 d)',
            tipo: 'numero',
            celula: (cocho) => `${inteiro(cocho.sacos)} sacos`,
          },
        ]}
      />
    </Cartao>
  );
}

export function GmdDoLote({ detalhe }: { readonly detalhe: DetalheDoLoteDaTelaDeRebanho }) {
  return (
    <Cartao titulo="Ganho médio diário">
      <ul className="flex flex-col gap-4">
        {detalhe.gmd.map((linha) => (
          <li key={linha.rotulo} className="flex items-start justify-between gap-4">
            <span className="flex flex-col">
              <span className="text-sm font-medium text-foreground">{linha.rotulo}</span>
              <span className="text-xs leading-4 text-muted-foreground">{linha.detalhe}</span>
            </span>
            <span
              className={
                linha.valor === null
                  ? 'text-sm text-muted-foreground'
                  : 'text-xl font-semibold text-foreground tabular-nums'
              }
            >
              {linha.valor ?? linha.semValor}
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

export function LinhaDoTempoDoLote(props: {
  readonly detalhe: DetalheDoLoteDaTelaDeRebanho;
  readonly simular: () => void;
}) {
  return (
    <Cartao
      titulo="Linha do tempo do lote"
      acao={
        <Botao variante="texto" onClick={props.simular}>
          Ver tudo →
        </Botao>
      }
    >
      <ul className="flex flex-col">
        {props.detalhe.linhaDoTempo.map((evento) => (
          <li
            key={`${evento.quando}-${evento.texto}`}
            className="flex gap-4 border-t border-border py-2 text-sm leading-5 first:border-t-0"
          >
            <span className="w-12 shrink-0 text-muted-foreground tabular-nums">{evento.quando}</span>
            <span className="text-foreground">
              {evento.texto}
              {evento.alerta === 'sim' ? ' ⚠' : ''}
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
