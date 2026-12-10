import type { PastoDaLista, PastosDaFazenda } from '@central/aplicacao';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { CAMINHO_DA_CARTEIRA } from '../../casca';
import { enderecoDosPastos } from '../caminhos.ts';
import { CabecalhoDoPasto } from '../componentes/CabecalhoDoPasto.tsx';
import { CartaoDaArea } from '../componentes/CartaoDaArea.tsx';
import { SecoesDaFichaDoPasto } from '../componentes/SecoesDaFichaDoPasto.tsx';
import { CartaoDoCadastro } from '../componentes/CartaoDoCadastro.tsx';
import { CartaoDoSuporte } from '../componentes/CartaoDoSuporte.tsx';
import { AvisoDosPastos, EsperaDosPastos, FalhaDosPastos } from '../componentes/EstadosDosPastos.tsx';
import {
  camposAjustados,
  formularioInicial,
  padraoDoCampo,
  type CampoAjustavel,
} from '../componentes/formularioDoAjuste.ts';
import { numero } from '../componentes/formatos.ts';
import { errosDaVedacao, SecaoDaVedacao, type PedidoDaVedacao } from '../componentes/SecaoDaVedacao.tsx';
import { TabelaDaProducao } from '../componentes/TabelaDaProducao.tsx';
import { useAjusteDoPasto } from '../dados/useAjusteDoPasto.ts';
import { useCadastroDosPastos } from '../dados/useCadastroDosPastos.ts';
import { useCadastroDoPasto, type CadastroDoPastoEmEdicao } from './useCadastroDoPasto.ts';
import { useFichaDoPasto } from '../dados/useFichaDoPasto.ts';
import { usePastosDaFazenda } from '../dados/usePastosDaFazenda.ts';
import { useFormularioDoAjuste, type FormularioEmEdicao } from './useFormularioDoAjuste.ts';

export const prancheta = 'T-231' as const;

const MOLDURA = 'flex flex-col gap-6 px-4 pt-8 pb-12 md:px-12';

type PropsDoPasto = {
  readonly pastos: PastosDaFazenda;
  readonly pasto: PastoDaLista;
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly aoMudarOCadastro: () => void;
};

function Confirmacao({ texto }: { readonly texto: string | undefined }) {
  return (
    <p role="status" className="min-h-4 text-[13px] leading-4 font-medium text-status-ok">
      {texto}
    </p>
  );
}

function useEdicaoDoPasto(props: PropsDoPasto) {
  const { pasto } = props;
  const forrageiras = props.pastos.padrao.forrageiras;
  const acoes = useAjusteDoPasto({ usuario: props.usuario, fazendaId: props.fazendaId, pastoId: pasto.pastoId });
  const cadastro = useCadastroDoPasto(pasto, useCadastroDosPastos(props));
  const [confirmacao, setConfirmacao] = useState<string | undefined>(undefined);
  const edicao = useFormularioDoAjuste({
    pasto,
    padrao: forrageiras,
    acoes,
    aoSalvar: () => {
      setConfirmacao('Ajuste salvo · a lotação foi recalculada');
      props.aoMudarOCadastro();
    },
  });
  const vedar = async (pedido: PedidoDaVedacao) => {
    const vedado = await acoes.vedar(pedido);
    if (!vedado.ok) return errosDaVedacao(vedado.erro, pedido);
    setConfirmacao('Vedação registrada · a lotação foi recalculada');
    props.aoMudarOCadastro();
    return undefined;
  };
  const mudarForrageira = (forrageiraId: string) => {
    const valor = (campo: CampoAjustavel) => numero(padraoDoCampo(forrageiras, forrageiraId, campo) ?? 0);
    edicao.mudar({
      ...edicao.formulario,
      forrageiraId,
      valores: { producaoPotencial: valor('producaoPotencial'), diferimento: valor('diferimento') },
    });
  };
  const alterado = JSON.stringify(edicao.formulario) !== JSON.stringify(formularioInicial(pasto, forrageiras));
  const salvar = async () => {
    const doCadastro = await cadastro.salvarSeMudou();
    if (doCadastro === 'recusado') return;
    if (doCadastro === 'salvo' && !alterado) {
      setConfirmacao('Cadastro salvo · a lotação foi recalculada');
      props.aoMudarOCadastro();
      return;
    }
    await edicao.salvar();
  };
  return { edicao, cadastro, alterado, confirmacao, vedar, mudarForrageira, salvar };
}

function CartoesDoPasto(
  props: PropsDoPasto & {
    readonly edicao: FormularioEmEdicao;
    readonly cadastro: CadastroDoPastoEmEdicao;
    readonly alterado: boolean;
    readonly aoMudarForrageira: (forrageiraId: string) => void;
  },
) {
  const { pasto, edicao, cadastro } = props;
  const forrageiras = props.pastos.padrao.forrageiras;
  const { formulario } = edicao;
  return (
    <div className="flex flex-col gap-4 md:flex-row">
      <CartaoDoCadastro
        cadastro={{
          retiros: props.pastos.retiros.map((retiro) => ({ id: retiro.retiroId, nome: retiro.nome })),
          retiroId: cadastro.cadastro.retiroId,
          areaFormada: cadastro.cadastro.areaFormada,
          erros: cadastro.erros,
          aoMudarRetiro: (retiroId) => {
            cadastro.mudar({ ...cadastro.cadastro, retiroId });
          },
          aoMudarAreaFormada: (areaFormada) => {
            cadastro.mudar({ ...cadastro.cadastro, areaFormada });
          },
        }}
        forrageiras={forrageiras}
        formulario={formulario}
        erros={edicao.erros}
        aoMudarForrageira={props.aoMudarForrageira}
        aoMudarAreaEfetiva={(areaEfetiva) => {
          edicao.mudar({ ...formulario, areaEfetiva });
        }}
      />
      <CartaoDoSuporte
        lotacao={pasto.lotacao}
        previa={edicao.previa}
        formulario={props.alterado ? 'alterado' : 'igual_ao_salvo'}
      />
    </div>
  );
}

function PastoAberto(props: PropsDoPasto) {
  const { pastos, pasto } = props;
  const forrageiras = pastos.padrao.forrageiras;
  const { edicao, cadastro, alterado, confirmacao, vedar, mudarForrageira, salvar } = useEdicaoDoPasto(props);
  const { formulario } = edicao;
  const ajustados = camposAjustados(formulario, forrageiras);
  const { ficha, recarregar: recarregarFicha } = useFichaDoPasto(props.fazendaId, pasto.pastoId);
  const aoMudarTudo = () => {
    props.aoMudarOCadastro();
    recarregarFicha();
  };
  const retiro = pastos.retiros.find((candidato) => candidato.retiroId === pasto.retiroId)?.nome ?? pasto.retiroId;
  return (
    <section className={MOLDURA} aria-label={`Pasto ${pasto.nome}`}>
      <CabecalhoDoPasto
        pasto={pasto}
        retiro={retiro}
        epoca={pastos.referencia.epoca}
        enderecoDosPastos={enderecoDosPastos(props.fazendaId)}
        salvamento={edicao.situacao === 'salvando' ? 'salvando' : 'parado'}
        aoSalvar={() => void salvar()}
      />
      <Confirmacao texto={confirmacao} />
      <CartaoDaArea pasto={pasto} />
      {edicao.erros.geral === undefined ? null : (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {edicao.erros.geral}
        </p>
      )}
      <CartoesDoPasto
        {...props}
        edicao={edicao}
        cadastro={cadastro}
        alterado={alterado}
        aoMudarForrageira={mudarForrageira}
      />
      <TabelaDaProducao
        forrageira={forrageiras.find((forrageira) => forrageira.forrageiraId === formulario.forrageiraId)}
        padrao={pastos.padrao}
        fracaoDeProducaoEfetiva={pasto.cadastro?.fracaoDeProducaoEfetiva ?? 1}
        formulario={formulario}
        ajustados={ajustados}
        erros={edicao.erros}
        aoMudar={edicao.mudar}
        aoVoltarAoPadrao={() => {
          edicao.voltarAoPadrao(ajustados);
        }}
      />
      <SecoesDaFichaDoPasto pasto={pasto} fazendaId={props.fazendaId} ficha={ficha} aoMudar={aoMudarTudo} />
      <SecaoDaVedacao pasto={pasto} aoVedar={vedar} />
    </section>
  );
}

function PastoNaoEncontrado({ fazendaId }: { readonly fazendaId: string }) {
  return (
    <div className={MOLDURA}>
      <AvisoDosPastos
        titulo="Pasto não encontrado"
        acao={
          <Link to={enderecoDosPastos(fazendaId)} className="text-sm font-medium text-primary hover:underline">
            Voltar aos pastos
          </Link>
        }
      >
        Ele pode ter sido excluído ou o endereço está errado.
      </AvisoDosPastos>
    </div>
  );
}

export function TelaPasto() {
  const { fazendaId = '', pastoId = '' } = useParams();
  const { leitura, recarregar, tentarDeNovo } = usePastosDaFazenda(fazendaId);
  switch (leitura.tipo) {
    case 'carregando':
      return (
        <div className={MOLDURA}>
          <EsperaDosPastos rotulo="Carregando o pasto…" />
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
          <FalhaDosPastos falha={leitura.falha} oQue="o pasto" aoTentarDeNovo={tentarDeNovo} />
        </div>
      );
    case 'pronta': {
      const pasto = leitura.pastos.retiros.flatMap((retiro) => retiro.pastos).find((p) => p.pastoId === pastoId);
      if (pasto === undefined) return <PastoNaoEncontrado fazendaId={fazendaId} />;
      return (
        <PastoAberto
          key={pasto.pastoId}
          pastos={leitura.pastos}
          pasto={pasto}
          usuario={leitura.usuario}
          fazendaId={fazendaId}
          aoMudarOCadastro={recarregar}
        />
      );
    }
  }
}
