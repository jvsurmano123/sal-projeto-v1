import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, type SituacaoDoEnvio } from '../../comum';
import { faltamComprovantes, ResumoDasDespesas, TabelaDasDespesas } from '../componentes/DespesasDoMes.tsx';
import { GavetaDeDespesa, type DespesaDoFormulario } from '../componentes/GavetaDeDespesa.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { DespesasDoMes, LancamentoDeDespesa } from '../tipos.ts';
import {
  textoDoMes,
  useEnvioDoMes,
  useLancamentoDeDespesa,
  useRelatorioDeReembolso,
  type SituacaoDoRelatorio,
} from './useDespesas.ts';

export const prancheta = 'T-108' as const;

function FaixaDoMes(props: {
  readonly despesas: DespesasDoMes;
  readonly relatorio: SituacaoDoRelatorio;
  readonly aoGerarRelatorio: () => void;
}) {
  const enviado = props.despesas.envio.situacao === 'enviado';
  const enviadoEm = props.despesas.envio.enviadoEm;
  return (
    <div className="flex flex-wrap items-center gap-3 border-l-3 border-status-info bg-status-info-soft p-3 text-sm">
      <span className="grow">
        {enviado
          ? `Mês enviado${enviadoEm === null ? '' : ` em ${enviadoEm.slice(8, 10)}/${enviadoEm.slice(5, 7)}`} e travado. O gestor da região aprova ou devolve item a item.`
          : `Mês aberto para lançamento. Envie até o fim de ${props.despesas.mes} para o gestor da região aprovar.`}
      </span>
      <Botao
        variante="secundario"
        carregando={props.relatorio.tipo === 'gerando'}
        textoCarregando="Gerando…"
        onClick={props.aoGerarRelatorio}
      >
        Relatório de reembolso (PDF)
      </Botao>
      {props.relatorio.tipo === 'pronto' ? (
        <a href={props.relatorio.url} target="_blank" rel="noreferrer" className="font-medium text-primary underline">
          Abrir o PDF de {textoDoMes(props.relatorio.competencia)}
        </a>
      ) : null}
      {props.relatorio.tipo === 'falhou' ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {props.relatorio.texto}
        </p>
      ) : null}
    </div>
  );
}

function AcoesDoMes(props: {
  readonly despesas: DespesasDoMes;
  readonly aoLancar: () => void;
  readonly aoEnviar: () => void;
  readonly estado: 'parado' | 'enviando';
}) {
  const travado = props.despesas.envio.situacao === 'enviado';
  const faltam = faltamComprovantes(props.despesas.lancamentos);
  const lancadas = props.despesas.lancamentos.filter(({ situacao }) => situacao === 'lancada').length;
  const rotulo = travado
    ? 'Mês enviado'
    : faltam > 0
      ? `Anexe ${String(faltam)} foto(s) para enviar`
      : lancadas === 0
        ? 'Nenhuma despesa lançada'
        : 'Enviar para aprovação';
  return (
    <div className="flex flex-wrap gap-3">
      <Botao variante="secundario" disabled={travado} onClick={props.aoLancar}>
        Lançar despesa
      </Botao>
      <Botao
        disabled={travado || faltam > 0 || lancadas === 0}
        carregando={props.estado === 'enviando'}
        textoCarregando="Enviando…"
        onClick={props.aoEnviar}
      >
        {rotulo}
      </Botao>
    </div>
  );
}

type EstadoDaGaveta =
  { readonly tipo: 'fechada' } | { readonly tipo: 'aberta'; readonly corrigindo: LancamentoDeDespesa | null };

function AvisoDoLancamento(props: { readonly situacao: SituacaoDoEnvio; readonly ultimo: 'lancada' | 'reenviada' }) {
  if (props.ultimo === 'reenviada' && props.situacao.tipo === 'gravado') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Reenviada para aprovação.
      </p>
    );
  }
  return <AvisoDoEnvio situacao={props.situacao} />;
}

function NotaDoMes({ envio }: { readonly envio: DespesasDoMes['envio']['situacao'] }) {
  return (
    <p className="text-[13px] text-muted-foreground">
      {envio === 'enviado'
        ? 'O mês enviado fica travado. Uma despesa recusada volta com o motivo e fica fora do reembolso e do extrato até você corrigir e reenviar.'
        : 'Depois de enviado, o mês fica travado. Se o gestor devolver uma despesa, você vê o motivo na lista e pode corrigir e reenviar.'}
    </p>
  );
}

function CorpoDasDespesas(props: { readonly despesas: DespesasDoMes; readonly atualizar: () => void }) {
  const { despesas } = props;
  const [gaveta, setGaveta] = useState<EstadoDaGaveta>({ tipo: 'fechada' });
  const lancamento = useLancamentoDeDespesa(despesas, props.atualizar);
  const envio = useEnvioDoMes(despesas, props.atualizar);
  const relatorio = useRelatorioDeReembolso(despesas);
  const abrir = (corrigindo: LancamentoDeDespesa | null) => {
    lancamento.limpar();
    setGaveta({ tipo: 'aberta', corrigindo });
  };
  const fechar = () => {
    setGaveta({ tipo: 'fechada' });
  };
  const salvar = async (despesa: DespesaDoFormulario, corrigindo: LancamentoDeDespesa | null) => {
    if (await lancamento.lancar(despesa, corrigindo)) fechar();
  };
  return (
    <>
      <FaixaDoMes despesas={despesas} relatorio={relatorio.situacao} aoGerarRelatorio={() => void relatorio.gerar()} />
      <AcoesDoMes
        despesas={despesas}
        estado={envio.situacao.tipo === 'enviando' ? 'enviando' : 'parado'}
        aoLancar={() => {
          abrir(null);
        }}
        aoEnviar={() => void envio.enviar()}
      />
      <AvisoDoLancamento situacao={lancamento.situacao} ultimo={lancamento.ultimo} />
      <AvisoDoEnvio situacao={envio.situacao} />
      <ResumoDasDespesas despesas={despesas} />
      <TabelaDasDespesas lancamentos={despesas.lancamentos} mes={despesas.mes} aoCorrigir={abrir} />
      <NotaDoMes envio={despesas.envio.situacao} />
      {gaveta.tipo === 'aberta' ? (
        <GavetaDeDespesa
          key={gaveta.corrigindo?.id ?? 'nova'}
          visitas={despesas.visitas}
          clientes={despesas.clientes}
          hoje={despesas.hoje}
          valorPorKm={despesas.valorPorKm}
          corrigindo={gaveta.corrigindo}
          situacao={lancamento.situacao}
          aoFechar={fechar}
          aoSalvar={(despesa) => {
            void salvar(despesa, gaveta.corrigindo);
          }}
        />
      ) : null}
    </>
  );
}

export function TelaDespesas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerDespesas}
      origemDe={origemDosDados}
      sobretitulo="Planejamento e apoio"
      titulo="Despesas e km"
      descricao="Cada despesa e cada km ficam ligados à visita e ao cliente."
    >
      {(despesas, atualizar) => <CorpoDasDespesas despesas={despesas} atualizar={atualizar} />}
    </TelaDeExemplo>
  );
}
