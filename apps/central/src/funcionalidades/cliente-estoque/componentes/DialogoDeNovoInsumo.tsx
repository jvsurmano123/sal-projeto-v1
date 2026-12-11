import type { ItemDoCatalogoDeInsumos } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Dialogo, Seletor } from '../../cliente/index.ts';
import { mensagemDaFalhaDoEstoque } from '../textosDoEstoque.ts';

type Catalogo =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'pronto'; readonly itens: ReadonlyArray<ItemDoCatalogoDeInsumos> }
  | { readonly tipo: 'falhou'; readonly mensagem: string };

const SEM_CATALOGO: Catalogo = { tipo: 'falhou', mensagem: mensagemDaFalhaDoEstoque('indisponivel') };

function useCatalogoDeInsumos(fazendaId: string): Catalogo {
  const { paginaDoCliente } = useCasosDeUso();
  const ler = paginaDoCliente.estoque.catalogoDeInsumos;
  const [lido, setLido] = useState<Catalogo>({ tipo: 'carregando' });

  useEffect(() => {
    if (ler === undefined) return undefined;
    let ativo = true;
    void ler(fazendaId).then((resultado) => {
      if (!ativo) return;
      setLido(
        resultado.ok
          ? { tipo: 'pronto', itens: resultado.valor }
          : { tipo: 'falhou', mensagem: mensagemDaFalhaDoEstoque(resultado.erro.codigo) },
      );
    });
    return () => {
      ativo = false;
    };
  }, [ler, fazendaId]);

  return ler === undefined ? SEM_CATALOGO : lido;
}

export type PropsDoDialogoDeNovoInsumo = {
  readonly fazendaId: string;
  readonly gravando: boolean;
  readonly erro: string | null;
  readonly aoFechar: () => void;
  readonly aoConfirmar: (codigo: string) => void;
};

function oQueFaltaNoCatalogo(catalogo: Catalogo, codigo: string): string | null {
  if (catalogo.tipo === 'carregando') return 'Carregando o catálogo';
  if (catalogo.tipo === 'falhou' || catalogo.itens.length === 0) return 'Nenhum insumo para cadastrar';
  return codigo === '' ? 'Escolha o insumo' : null;
}

function ConteudoDoCatalogo(props: {
  readonly catalogo: Catalogo;
  readonly codigo: string;
  readonly aoEscolher: (codigo: string) => void;
}) {
  const { catalogo } = props;
  if (catalogo.tipo === 'carregando') {
    return (
      <p role="status" className="text-sm leading-5 text-muted-foreground">
        Carregando o catálogo de insumos…
      </p>
    );
  }
  if (catalogo.tipo === 'falhou') return <p className="text-sm leading-5 text-destructive">{catalogo.mensagem}</p>;
  if (catalogo.itens.length === 0) {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        Todos os insumos do catálogo vigente já estão cadastrados nesta fazenda.
      </p>
    );
  }
  return (
    <Seletor
      rotulo="Insumo do catálogo vigente"
      valor={props.codigo}
      aoMudar={props.aoEscolher}
      opcoes={catalogo.itens.map((item) => ({ valor: item.codigo, rotulo: `${item.nome} · ${item.unidade}` }))}
    />
  );
}

export function DialogoDeNovoInsumo(props: PropsDoDialogoDeNovoInsumo) {
  const catalogo = useCatalogoDeInsumos(props.fazendaId);
  const [escolhido, setEscolhido] = useState('');
  const codigo = escolhido !== '' || catalogo.tipo !== 'pronto' ? escolhido : (catalogo.itens[0]?.codigo ?? '');
  const falta = oQueFaltaNoCatalogo(catalogo, codigo);
  return (
    <Dialogo
      forma="modal"
      sobretitulo="Saldos de estoque"
      titulo="Novo insumo"
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            disabled={falta !== null}
            carregando={props.gravando}
            textoCarregando="Cadastrando…"
            onClick={() => {
              if (falta === null) props.aoConfirmar(codigo);
            }}
          >
            {falta ?? 'Cadastrar insumo'}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-muted-foreground">
        O insumo novo vem do catálogo vigente do padrão de insumos da Máxima e começa com o saldo inicial desconhecido.
      </p>
      <ConteudoDoCatalogo catalogo={catalogo} codigo={codigo} aoEscolher={setEscolhido} />
      {props.erro === null ? null : (
        <p role="alert" className="text-[13px] leading-[18px] text-destructive">
          {props.erro}
        </p>
      )}
    </Dialogo>
  );
}
