import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { CorpoDosSaldos } from '../componentes/CorpoDosSaldos.tsx';
import { DialogoDeEstoque, type ModoDoEstoque } from '../componentes/DialogoDeEstoque.tsx';
import { DialogoDeNovoInsumo } from '../componentes/DialogoDeNovoInsumo.tsx';
import type { AcoesDoSaldo } from '../componentes/TabelaDeSaldos.tsx';
import {
  useEstoqueParaLancar,
  type EstoqueParaLancar,
  type PermissoesDoEstoque,
} from '../dados/useEstoqueParaLancar.ts';
import { useGravacaoNoEstoque } from '../dados/useGravacaoNoEstoque.ts';
import { mensagemDaFalhaDoEstoque } from '../textosDoEstoque.ts';

export const prancheta = 'T-250' as const;

type Aberto = { readonly modo: ModoDoEstoque; readonly insumoId?: string } | { readonly modo: 'novo_insumo' };

type Gravacao = ReturnType<typeof useGravacaoNoEstoque>;

type Pronto = Extract<EstoqueParaLancar, { readonly tipo: 'pronto' }>;

const SEM_ACOES: AcoesDoSaldo = { aoEntrar: null, aoAjustar: null };

function acoesDaLinha(permissoes: PermissoesDoEstoque | null, abrir: (aberto: Aberto) => void): AcoesDoSaldo {
  if (permissoes === null) return SEM_ACOES;
  return {
    aoEntrar: permissoes.lancaEntrada
      ? (insumo) => {
          abrir({ modo: 'entrada', insumoId: insumo.id });
        }
      : null,
    aoAjustar:
      permissoes.ajuste === 'nao'
        ? null
        : (insumo) => {
            abrir({ modo: 'ajuste', insumoId: insumo.id });
          },
  };
}

function BotoesDoEstoque(props: {
  readonly permissoes: PermissoesDoEstoque;
  readonly abrir: (aberto: Aberto) => void;
}) {
  const { permissoes, abrir } = props;
  return (
    <>
      {permissoes.lancaEntrada ? (
        <Botao
          variante="secundario"
          onClick={() => {
            abrir({ modo: 'novo_insumo' });
          }}
        >
          + Novo insumo
        </Botao>
      ) : null}
      {permissoes.ajuste === 'nao' ? null : (
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              abrir({ modo: 'contagem' });
            }}
          >
            Contagem
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              abrir({ modo: 'ajuste' });
            }}
          >
            Ajustar saldo
          </Botao>
        </>
      )}
      {permissoes.lancaEntrada ? (
        <Botao
          onClick={() => {
            abrir({ modo: 'entrada' });
          }}
        >
          Entrada de estoque
        </Botao>
      ) : null}
    </>
  );
}

function DialogoAberto(props: {
  readonly aberto: Aberto;
  readonly pronto: Pronto;
  readonly fazendaId: string;
  readonly gravacao: Gravacao;
  readonly fechar: () => void;
}) {
  const { aberto, pronto, gravacao } = props;
  const { permissoes } = pronto;
  if (aberto.modo === 'novo_insumo') {
    return (
      <DialogoDeNovoInsumo
        fazendaId={props.fazendaId}
        gravando={gravacao.gravando}
        erro={gravacao.erro}
        aoFechar={props.fechar}
        aoConfirmar={(codigo) => {
          void gravacao.cadastrarInsumo(codigo);
        }}
      />
    );
  }
  return (
    <DialogoDeEstoque
      modo={aberto.modo}
      insumoInicial={aberto.insumoId}
      estoque={pronto.estoque}
      veReais={permissoes.veReais}
      ajuste={permissoes.ajuste}
      gravando={gravacao.gravando}
      erro={gravacao.erro}
      aoFechar={props.fechar}
      aoConfirmar={(pedido) => {
        void gravacao.lancar(permissoes.usuarioId, pedido);
      }}
    />
  );
}

function AvisosDoEstoque(props: {
  readonly paraLancar: EstoqueParaLancar;
  readonly aviso: string | null;
  readonly tentarDeNovo: () => void;
}) {
  const { paraLancar } = props;
  return (
    <>
      {props.aviso === null ? null : (
        <p role="status" className="bg-status-ok-soft px-3 py-2 text-sm leading-5 text-foreground">
          {props.aviso}
        </p>
      )}
      {paraLancar.tipo === 'falhou' ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm leading-5 text-destructive">
          {`Não deu para preparar os lançamentos de estoque. ${mensagemDaFalhaDoEstoque(paraLancar.codigo)}`}
          <Botao variante="texto" onClick={props.tentarDeNovo}>
            Tentar de novo
          </Botao>
        </p>
      ) : null}
    </>
  );
}

function Descricao(props: { readonly paraLancar: EstoqueParaLancar; readonly atualizadoHaMin: number | null }) {
  const texto =
    props.paraLancar.tipo === 'so_leitura'
      ? 'Só a fazenda lança o estoque: aqui você acompanha os saldos.'
      : 'Use “Entrada de estoque” ao receber insumo, “Contagem” depois de contar o depósito e “Ajustar saldo” para corrigir com motivo.';
  return (
    <>
      <span>{texto}</span>
      {props.atualizadoHaMin === null ? null : ` Atualizado há ${String(props.atualizadoHaMin)} min.`}
    </>
  );
}

function useSaldosDoEscritorio() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.saldos);
  const [geracao, setGeracao] = useState(0);
  const paraLancar = useEstoqueParaLancar(leitura.fazendaId, geracao);
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const gravacao = useGravacaoNoEstoque(leitura.fazendaId, () => {
    setAberto(null);
    setGeracao((atual) => atual + 1);
    leitura.tentarDeNovo();
  });
  const fechar = () => {
    gravacao.esquecerErro();
    setAberto(null);
  };
  const recarregarLancamentos = () => {
    setGeracao((atual) => atual + 1);
  };
  return { leitura, paraLancar, aberto, abrir: setAberto, fechar, gravacao, recarregarLancamentos };
}

export function TelaSaldos() {
  const tela = useSaldosDoEscritorio();
  const { leitura, paraLancar, aberto, gravacao } = tela;
  const { estado } = leitura;
  const pronto = paraLancar.tipo === 'pronto' ? paraLancar : null;
  return (
    <PaginaDaAba
      titulo="Saldos de estoque"
      descricao={
        <Descricao
          paraLancar={paraLancar}
          atualizadoHaMin={estado.tipo === 'pronta' ? estado.conteudo.atualizadoHaMin : null}
        />
      }
      leitura={leitura}
      acoes={pronto === null ? undefined : <BotoesDoEstoque permissoes={pronto.permissoes} abrir={tela.abrir} />}
    >
      {(conteudo: DadosDosSaldosDaTelaDeEstoque) => (
        <>
          <AvisosDoEstoque paraLancar={paraLancar} aviso={gravacao.aviso} tentarDeNovo={tela.recarregarLancamentos} />
          <CorpoDosSaldos conteudo={conteudo} acoes={acoesDaLinha(pronto?.permissoes ?? null, tela.abrir)} />
          {aberto === null || pronto === null ? null : (
            <DialogoAberto
              aberto={aberto}
              pronto={pronto}
              fazendaId={leitura.fazendaId}
              gravacao={gravacao}
              fechar={tela.fechar}
            />
          )}
        </>
      )}
    </PaginaDaAba>
  );
}
