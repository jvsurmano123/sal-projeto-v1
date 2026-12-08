import type { CategoriaDaDespesa } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, useEnvio, useIndisponivel } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { ResumoDasDespesas, semComprovante, TabelaDasDespesas } from '../componentes/DespesasDoMes.tsx';
import { GavetaDeDespesa, type DespesaDoFormulario } from '../componentes/GavetaDeDespesa.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { DespesasDoMes, EnvioDoMes, LancamentoDeDespesa } from '../tipos.ts';

export const prancheta = 'T-108' as const;

const CATEGORIA_DO_TIPO: Readonly<Record<DespesaDoFormulario['tipo'], CategoriaDaDespesa>> = {
  Pedágio: 'pedagio',
  Hospedagem: 'hospedagem',
  Alimentação: 'alimentacao',
  Outra: 'outra',
};

function FaixaDoPrazo(props: { readonly envio: EnvioDoMes; readonly aoGerarRelatorio: () => void }) {
  const { envio } = props;
  return (
    <div className="flex flex-wrap items-center gap-3 border-l-3 border-status-info bg-status-info-soft p-3 text-sm">
      <span className="grow">
        Envie até {envio.prazo} para {envio.aprovador} aprovar. Mês anterior: {envio.mesAnterior}.
      </span>
      <Botao variante="secundario" onClick={props.aoGerarRelatorio}>
        Relatório de reembolso (PDF)
      </Botao>
    </div>
  );
}

function lancamentoLocal(despesa: DespesaDoFormulario): LancamentoDeDespesa {
  return {
    id: `novo-${despesa.dia}-${despesa.tipo}`,
    dia: despesa.dia,
    visita: despesa.visita,
    tipo: despesa.tipo,
    detalhe: 'Lançado agora',
    km: 0,
    fotos: despesa.recibo === 'sim' ? 1 : 0,
    valor: despesa.valor,
  };
}

function useLancarDespesa(despesas: DespesasDoMes, atualizar: () => void) {
  const { consultor, gestao } = useCasosDeUso();
  const [locais, setLocais] = useState<ReadonlyArray<LancamentoDeDespesa>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const envio = useEnvio(atualizar);
  const lancar = (despesa: DespesaDoFormulario) => {
    if (despesas.origem === 'exemplo') {
      setLocais((atual) => [lancamentoLocal(despesa), ...atual]);
      setAviso('A despesa só aparece nesta tela.');
      return;
    }
    const id = gestao.novoId();
    envio.enviar(consultor.enviarDespesa, {
      id,
      comando: {
        tipo: 'lancar',
        despesa: {
          id,
          dia: despesa.diaIso,
          categoria: CATEGORIA_DO_TIPO[despesa.tipo],
          km: null,
          valor: despesa.valor,
          detalhe: '',
          fotoRef: null,
          visitaId: despesa.visitaId,
        },
      },
    });
  };
  return { lancamentos: [...locais, ...despesas.lancamentos], aviso, lancar, situacao: envio.situacao };
}

function CorpoDasDespesas(props: { readonly despesas: DespesasDoMes; readonly atualizar: () => void }) {
  const { despesas } = props;
  const { lancamentos, aviso, lancar, situacao } = useLancarDespesa(despesas, props.atualizar);
  const relatorio = useIndisponivel('O relatório de reembolso em PDF ainda não está disponível. Nada é simulado.');
  const envioDoMes = useIndisponivel('Enviar o mês para aprovação ainda não está disponível. Nada é simulado.');
  const [gaveta, setGaveta] = useState<'fechada' | 'aberta'>('fechada');
  const faltam = semComprovante(lancamentos);
  return (
    <>
      {despesas.envio === null ? null : <FaixaDoPrazo envio={despesas.envio} aoGerarRelatorio={relatorio.tentar} />}
      <div className="flex flex-wrap gap-3">
        <Botao
          variante="secundario"
          onClick={() => {
            setGaveta('aberta');
          }}
        >
          Lançar despesa
        </Botao>
        <Botao disabled={faltam > 0} onClick={envioDoMes.tentar}>
          {faltam > 0 ? `Anexe ${String(faltam)} foto(s) para enviar` : 'Enviar para aprovação'}
        </Botao>
      </div>
      <AvisoDeExemplo mensagem={aviso} />
      {relatorio.aviso}
      {envioDoMes.aviso}
      <AvisoDoEnvio situacao={situacao} />
      <ResumoDasDespesas lancamentos={lancamentos} valorPorKm={despesas.valorPorKm} />
      <TabelaDasDespesas lancamentos={lancamentos} mes={despesas.mes} />
      <p className="text-[13px] text-muted-foreground">
        Depois de enviado, o mês fica travado. Se o gestor devolver, você vê o motivo aqui e pode corrigir.
      </p>
      {gaveta === 'aberta' ? (
        <GavetaDeDespesa
          visitas={despesas.visitas}
          hoje={despesas.hoje}
          foto={despesas.origem === 'exemplo' ? 'marcador' : 'indisponivel'}
          aoFechar={() => {
            setGaveta('fechada');
          }}
          aoSalvar={(despesa) => {
            lancar(despesa);
            setGaveta('fechada');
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
