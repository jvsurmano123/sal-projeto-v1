import type { DadosDoMapaDaTelaDePastagem, PastoDaTelaDePastagem } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { CloudDownload, Plus, Upload } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisoSimulado } from '../componentes/AvisoSimulado.tsx';
import { DialogoDeExclusao } from '../componentes/DialogoDeExclusao.tsx';
import { FiltrosDoMapa, TODOS_OS_RETIROS, type FiltrosDoMapaAtuais } from '../componentes/FiltrosDoMapa.tsx';
import { LinkDeAcao } from '../componentes/LinkDeAcao.tsx';
import { ListaDePastos } from '../componentes/ListaDePastos.tsx';
import { MapaComPainel } from '../componentes/MapaComPainel.tsx';
import { useMarcacaoDePastos } from '../componentes/useMarcacaoDePastos.ts';

export const prancheta = 'T-230' as const;

const FILTROS_INICIAIS: FiltrosDoMapaAtuais = { retiro: TODOS_OS_RETIROS, busca: '', indicador: 'lotacao' };

function filtrar(pastos: readonly PastoDaTelaDePastagem[], filtros: FiltrosDoMapaAtuais) {
  const termo = filtros.busca.trim().toLowerCase();
  return pastos.filter(
    (pasto) =>
      (filtros.retiro === TODOS_OS_RETIROS || pasto.retiro === filtros.retiro) &&
      `${pasto.nome} ${pasto.retiro} ${pasto.lote ?? ''}`.toLowerCase().includes(termo),
  );
}

function MapaIndisponivel({ mensagem }: { readonly mensagem: string }) {
  return (
    <section className="flex flex-col gap-2 border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">Mapa indisponível</h3>
      <p className="text-sm leading-5 text-muted-foreground">{mensagem}</p>
      <p className="text-sm leading-5 text-muted-foreground">
        O cadastro de pastos continua disponível na aba Cadastro e na lista de pastos.
      </p>
    </section>
  );
}

function Corpo(props: {
  readonly conteudo: DadosDoMapaDaTelaDePastagem;
  readonly fazendaId: string;
  readonly simulado: 'sim' | 'nao';
  readonly aoSimular: () => void;
}) {
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [selecionadoId, setSelecionadoId] = useState<string | undefined>('baixadao');
  const [excluindo, setExcluindo] = useState<'sim' | 'nao'>('nao');
  const pastos = filtrar(props.conteudo.pastos, filtros);
  const retiros = [...new Set(props.conteudo.pastos.map((pasto) => pasto.retiro))];
  const selecionado = pastos.find((pasto) => pasto.id === selecionadoId);
  const marcacao = useMarcacaoDePastos(pastos);
  if (props.conteudo.dadosDe.startsWith('Indisponível')) return <MapaIndisponivel mensagem={props.conteudo.dadosDe} />;
  return (
    <>
      <FiltrosDoMapa
        filtros={filtros}
        retiros={retiros}
        aoMudar={(novos) => {
          setFiltros((atual) => ({ ...atual, ...novos }));
        }}
      />
      <MapaComPainel
        conteudo={props.conteudo}
        pastos={pastos}
        indicador={filtros.indicador}
        selecionado={selecionado}
        fazendaId={props.fazendaId}
        aoSelecionar={setSelecionadoId}
      />
      <ListaDePastos
        pastos={pastos}
        total={props.conteudo.pastos.length}
        {...marcacao}
        aoExcluir={() => {
          setExcluindo('sim');
        }}
        aoExportar={props.aoSimular}
        selecionadoId={selecionado?.id}
        aoSelecionar={setSelecionadoId}
      />
      <AvisoSimulado ativo={props.simulado} />
      {excluindo === 'sim' ? (
        <DialogoDeExclusao
          quantidade={marcacao.marcados.size}
          aoFechar={() => {
            setExcluindo('nao');
          }}
          aoConfirmar={() => {
            setExcluindo('nao');
            marcacao.aoLimpar();
            props.aoSimular();
          }}
        />
      ) : null}
    </>
  );
}

function resumo(conteudo: DadosDoMapaDaTelaDePastagem) {
  const area = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  const efetiva = conteudo.pastos.reduce((soma, pasto) => soma + pasto.areaEfetivaHa, 0);
  const ha = (valor: number) => valor.toLocaleString('pt-BR');
  return `Pastagem · ${String(conteudo.pastos.length)} pastos · ${ha(area)} ha · ${ha(efetiva)} ha efetivos`;
}

function AcoesDoMapa(props: { readonly fazendaId: string; readonly aoBaixar: () => void }) {
  return (
    <>
      <LinkDeAcao tipo="secundario" icone={Upload} para={enderecoDaFazenda(props.fazendaId, 'importar-pastos')}>
        Importar KML/KMZ
      </LinkDeAcao>
      <LinkDeAcao tipo="secundario" icone={Plus} para={enderecoDaFazenda(props.fazendaId, 'estrutura')}>
        Novo pasto
      </LinkDeAcao>
      <Botao variante="secundario" onClick={props.aoBaixar}>
        <CloudDownload aria-hidden="true" className="size-4" />
        Baixar mapa offline
      </Botao>
    </>
  );
}

export function TelaMapa() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.mapa);
  const [simulado, setSimulado] = useState<'sim' | 'nao'>('nao');
  const pronta = leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo : undefined;
  const simular = () => {
    setSimulado('sim');
  };
  return (
    <PaginaDaAba
      {...(pronta ? { sobretitulo: resumo(pronta), descricao: `${pronta.dadosDe} · ${pronta.avaliacoesDe}` } : {})}
      titulo="Mapa e pastos"
      leitura={leitura}
      acoes={<AcoesDoMapa fazendaId={leitura.fazendaId} aoBaixar={simular} />}
    >
      {(conteudo) => (
        <Corpo conteudo={conteudo} fazendaId={leitura.fazendaId} simulado={simulado} aoSimular={simular} />
      )}
    </PaginaDaAba>
  );
}
