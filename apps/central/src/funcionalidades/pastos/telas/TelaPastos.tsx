import type { PastosDaFazenda } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { Botao } from '@central/ui';
import { Plus } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { CAMINHO_DA_CARTEIRA } from '../../casca';
import { AvisosDosPastos } from '../componentes/AvisosDosPastos.tsx';
import { DialogoDeExclusao } from '../componentes/DialogoDeExclusao.tsx';
import { DialogoDoNovoPasto } from '../componentes/DialogoDoNovoPasto.tsx';
import { AvisoDosPastos, EsperaDosPastos, FalhaDosPastos } from '../componentes/EstadosDosPastos.tsx';
import {
  contarPastos,
  ehFaixaDoFiltro,
  faixaDoPasto,
  filtrarPastos,
  type FaixaDoFiltro,
  type Filtros,
} from '../componentes/faixaDoPasto.ts';
import { FiltrosDosPastos } from '../componentes/FiltrosDosPastos.tsx';
import { ListaDePastos } from '../componentes/ListaDePastos.tsx';
import { anoAgricola, nomeDaEpoca } from '../componentes/textos.ts';
import { enderecoDoPasto } from '../caminhos.ts';
import { usePastosDaFazenda } from '../dados/usePastosDaFazenda.ts';
import { useAcoesDaLista, type AcoesDaLista } from './useAcoesDaLista.ts';

export const prancheta = 'T-230' as const;

const MOLDURA = 'flex flex-col gap-6 px-4 pt-8 pb-12 md:px-12';

function useFiltros(): readonly [Filtros, (filtros: Filtros) => void] {
  const [parametros, setParametros] = useSearchParams();
  const faixa = parametros.get('faixa');
  const filtros: Filtros = {
    busca: parametros.get('busca') ?? '',
    retiroId: parametros.get('retiro') ?? undefined,
    faixa: ehFaixaDoFiltro(faixa) ? faixa : undefined,
  };
  const mudar = (novos: Filtros) => {
    const proximos = new URLSearchParams();
    if (novos.busca !== '') proximos.set('busca', novos.busca);
    if (novos.retiroId !== undefined) proximos.set('retiro', novos.retiroId);
    if (novos.faixa !== undefined) proximos.set('faixa', novos.faixa);
    setParametros(proximos, { replace: true });
  };
  return [filtros, mudar];
}

type PropsDaLista = { readonly pastos: PastosDaFazenda; readonly fazendaId: string; readonly acoes: AcoesDaLista };

function ConteudoDosPastos({ pastos, fazendaId, acoes }: PropsDaLista) {
  const [filtros, mudarFiltros] = useFiltros();
  const total = contarPastos(pastos.retiros);
  const semFaixa = filtrarPastos(pastos.retiros, filtros, 'sem_faixa');
  const visiveis = filtrarPastos(pastos.retiros, filtros, 'com_faixa');
  const contagem = (faixa: FaixaDoFiltro | undefined) =>
    semFaixa.flatMap((retiro) => retiro.pastos).filter((pasto) => faixa === undefined || faixaDoPasto(pasto) === faixa)
      .length;
  return (
    <>
      <AvisosDosPastos pastos={pastos} />
      <FiltrosDosPastos retiros={pastos.retiros} filtros={filtros} contagem={contagem} aoMudar={mudarFiltros} />
      {visiveis.length === 0 ? (
        <AvisoDosPastos
          titulo={filtros.busca === '' ? 'Nenhum pasto nesta seleção' : `Nenhum pasto corresponde a “${filtros.busca}”`}
          acao={
            <button
              type="button"
              className="text-sm leading-[18px] font-medium text-primary hover:underline"
              onClick={() => {
                mudarFiltros({ busca: '', retiroId: undefined, faixa: undefined });
              }}
            >
              Limpar busca
            </button>
          }
        >
          A busca olha nome do pasto, retiro e lote.
        </AvisoDosPastos>
      ) : (
        <ListaDePastos
          retiros={visiveis}
          mostrando={contarPastos(visiveis)}
          total={total}
          enderecoDoPasto={(pastoId) => enderecoDoPasto(fazendaId, pastoId)}
          selecao={acoes.selecao}
          aoExcluir={() => {
            acoes.abrir('excluir');
          }}
        />
      )}
    </>
  );
}

function DialogosDosPastos({ pastos, acoes }: Omit<PropsDaLista, 'fazendaId'>) {
  if (acoes.dialogo === 'excluir') {
    return (
      <DialogoDeExclusao
        pastos={acoes.selecionados}
        excluindo={acoes.salvando}
        erro={acoes.erroDaExclusao}
        aoConfirmar={() => void acoes.excluir()}
        aoCancelar={acoes.fechar}
      />
    );
  }
  if (acoes.dialogo === 'novo') {
    return (
      <DialogoDoNovoPasto
        retiros={pastos.retiros.map((retiro) => ({ id: retiro.retiroId, nome: retiro.nome }))}
        salvando={acoes.salvando}
        erros={acoes.errosDoNovo}
        aoCadastrar={(novo) => void acoes.cadastrar(novo)}
        aoCancelar={acoes.fechar}
      />
    );
  }
  return null;
}

function PastosProntos(props: {
  readonly pastos: PastosDaFazenda;
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly aoMudar: () => void;
}) {
  const { pastos, fazendaId } = props;
  const { referencia } = pastos;
  const acoes = useAcoesDaLista(props);
  return (
    <section className={MOLDURA} aria-labelledby="titulo-dos-pastos">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            Pastagem · {nomeDaEpoca(referencia.epoca)} {anoAgricola(referencia.dia)}
          </p>
          <h2 id="titulo-dos-pastos" className="font-display text-titulo-1 font-semibold text-foreground">
            Pastos
          </h2>
        </div>
        <Botao
          variante="primario"
          onClick={() => {
            acoes.abrir('novo');
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Novo pasto
        </Botao>
      </header>
      {contarPastos(pastos.retiros) === 0 ? (
        <AvisoDosPastos titulo="Nenhum pasto cadastrado">
          Os pastos desta fazenda entram pela importação da planilha ou por “Novo pasto”. Depois de cadastrados, eles
          aparecem aqui por retiro.
        </AvisoDosPastos>
      ) : (
        <ConteudoDosPastos pastos={pastos} fazendaId={fazendaId} acoes={acoes} />
      )}
      <DialogosDosPastos pastos={pastos} acoes={acoes} />
    </section>
  );
}

export function TelaPastos() {
  const { fazendaId = '' } = useParams();
  const { leitura, recarregar, tentarDeNovo } = usePastosDaFazenda(fazendaId);
  switch (leitura.tipo) {
    case 'carregando':
      return (
        <div className={MOLDURA}>
          <EsperaDosPastos rotulo="Carregando os pastos…" />
        </div>
      );
    case 'sem_permissao':
      return (
        <div className={MOLDURA}>
          <AvisoDosPastos
            titulo="Você não tem acesso aos pastos desta fazenda"
            acao={
              <Link to={CAMINHO_DA_CARTEIRA} className="text-sm font-medium text-primary hover:underline">
                Voltar à carteira
              </Link>
            }
          >
            Peça ao administrador da fazenda para incluir você.
          </AvisoDosPastos>
        </div>
      );
    case 'falhou':
      return (
        <div className={MOLDURA}>
          <FalhaDosPastos falha={leitura.falha} oQue="os pastos" aoTentarDeNovo={tentarDeNovo} />
        </div>
      );
    case 'pronta':
      return (
        <PastosProntos pastos={leitura.pastos} usuario={leitura.usuario} fazendaId={fazendaId} aoMudar={recarregar} />
      );
  }
}
