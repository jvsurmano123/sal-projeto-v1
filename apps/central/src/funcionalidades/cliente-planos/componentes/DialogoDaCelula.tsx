import type { ItemDoCalendarioDaTelaDePlanos } from '@central/aplicacao';
import { Botao, NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { decimal } from './calculosDeEntrada.ts';

type Unidade = ItemDoCalendarioDaTelaDePlanos['unidadeDose'];

type Produto = { readonly id: string; readonly nome: string };

type Linha = {
  readonly produtoId: string;
  readonly dose: string;
  readonly unidadeDose: Unidade;
  readonly obrigatorio: 'sim' | 'nao';
};

const UNIDADES: readonly { readonly valor: Unidade; readonly rotulo: string }[] = [
  { valor: 'ml', rotulo: 'ml' },
  { valor: 'g', rotulo: 'g' },
  { valor: 'dose', rotulo: 'dose' },
];

function unidadeDoTexto(texto: string): Unidade {
  return UNIDADES.find((unidade) => unidade.valor === texto)?.valor ?? 'ml';
}

function linhaDoItem(item: ItemDoCalendarioDaTelaDePlanos): Linha {
  return {
    produtoId: item.produtoId,
    dose: String(item.dose).replace('.', ','),
    unidadeDose: item.unidadeDose,
    obrigatorio: item.obrigatorio ? 'sim' : 'nao',
  };
}

function linhaNova(produtos: readonly Produto[]): Linha {
  return { produtoId: produtos[0]?.id ?? '', dose: '', unidadeDose: 'ml', obrigatorio: 'nao' };
}

function itensDasLinhas(
  linhas: readonly Linha[],
  alvo: { readonly categoriaId: string; readonly mes: number },
): ItemDoCalendarioDaTelaDePlanos[] | string {
  const itens = linhas.map((linha) => ({
    ...alvo,
    produtoId: linha.produtoId,
    dose: decimal(linha.dose),
    unidadeDose: linha.unidadeDose,
    obrigatorio: linha.obrigatorio === 'sim',
  }));
  if (itens.some((item) => item.produtoId === '')) return 'Escolha o produto de cada linha.';
  if (itens.some((item) => !Number.isFinite(item.dose) || item.dose <= 0)) {
    return 'Informe a dose de cada produto (maior que zero).';
  }
  const chaves = new Set(itens.map((item) => item.produtoId));
  if (chaves.size < itens.length) return 'Cada produto entra uma vez só no mesmo mês.';
  return itens;
}

function LinhaDoProduto(props: {
  readonly numero: number;
  readonly linha: Linha;
  readonly produtos: readonly Produto[];
  readonly aoMudar: (nova: Partial<Linha>) => void;
  readonly aoRemover: () => void;
}) {
  const { linha, numero } = props;
  return (
    <fieldset className="flex flex-col gap-3 border border-border p-3">
      <legend className="px-1 text-[13px] font-medium">Produto {numero}</legend>
      <Seletor
        rotulo="Produto"
        valor={linha.produtoId}
        opcoes={props.produtos.map((produto) => ({ valor: produto.id, rotulo: produto.nome }))}
        aoMudar={(produtoId) => {
          props.aoMudar({ produtoId });
        }}
      />
      <div className="grid grid-cols-2 gap-3">
        <NumeroComUnidade
          rotulo="Dose"
          unidade={linha.unidadeDose}
          inputMode="decimal"
          value={linha.dose}
          onChange={(evento) => {
            props.aoMudar({ dose: evento.target.value });
          }}
        />
        <Seletor
          rotulo="Unidade da dose"
          valor={linha.unidadeDose}
          opcoes={UNIDADES}
          aoMudar={(texto) => {
            props.aoMudar({ unidadeDose: unidadeDoTexto(texto) });
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={linha.obrigatorio === 'sim'}
            onChange={(evento) => {
              props.aoMudar({ obrigatorio: evento.target.checked ? 'sim' : 'nao' });
            }}
            className="size-5 accent-primary"
          />
          Obrigatória (Padrão Máxima ou legislação)
        </label>
        <Botao variante="texto" onClick={props.aoRemover}>
          Remover produto {numero}
        </Botao>
      </div>
    </fieldset>
  );
}

function AvisosDoDialogo(props: { readonly semProdutos: 'sim' | 'nao'; readonly erro: string | undefined }) {
  return (
    <>
      {props.semProdutos === 'sim' ? (
        <p className="text-sm text-muted-foreground">
          A fazenda não tem produto de sanidade ativo. Cadastre no estoque antes.
        </p>
      ) : null}
      {props.erro === undefined ? null : (
        <p role="alert" className="text-sm text-destructive">
          {props.erro}
        </p>
      )}
    </>
  );
}

export function DialogoDaCelula(props: {
  readonly rotulo: string;
  readonly alvo: { readonly categoriaId: string; readonly mes: number };
  readonly itens: readonly ItemDoCalendarioDaTelaDePlanos[];
  readonly produtos: readonly Produto[];
  readonly aoFechar: () => void;
  readonly aoAplicar: (itens: ItemDoCalendarioDaTelaDePlanos[]) => void;
}) {
  const [linhas, setLinhas] = useState<readonly Linha[]>(props.itens.map(linhaDoItem));
  const [erro, setErro] = useState<string>();
  const aplicar = () => {
    const itens = itensDasLinhas(linhas, props.alvo);
    if (typeof itens === 'string') setErro(itens);
    else props.aoAplicar(itens);
  };
  return (
    <Dialogo
      forma="modal"
      titulo={props.rotulo}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao onClick={aplicar}>Aplicar no rascunho</Botao>
        </>
      }
    >
      {linhas.map((linha, indice) => (
        <LinhaDoProduto
          key={indice}
          numero={indice + 1}
          linha={linha}
          produtos={props.produtos}
          aoMudar={(nova) => {
            setLinhas((atuais) => atuais.map((atual, outro) => (outro === indice ? { ...atual, ...nova } : atual)));
          }}
          aoRemover={() => {
            setLinhas((atuais) => atuais.filter((_, outro) => outro !== indice));
          }}
        />
      ))}
      {linhas.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum produto neste mês.</p> : null}
      <Botao
        variante="secundario"
        disabled={props.produtos.length === 0}
        onClick={() => {
          setLinhas((atuais) => [...atuais, linhaNova(props.produtos)]);
        }}
      >
        Adicionar produto
      </Botao>
      <AvisosDoDialogo semProdutos={props.produtos.length === 0 ? 'sim' : 'nao'} erro={erro} />
    </Dialogo>
  );
}
