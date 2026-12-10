import type { DadosDeAreasEChuvaDaTelaDePastagem } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import type { Aviso } from './avisoDaGravacao.ts';

const CLASSE_DO_CAMPO = 'h-10 border border-input bg-card px-3 text-sm text-foreground';

function diaPadrao(conteudo: DadosDeAreasEChuvaDaTelaDePastagem): string {
  const mes = String(conteudo.mesEmAndamento).padStart(2, '0');
  return `${String(conteudo.ano)}-${mes}-${conteudo.dataDeCorte.slice(0, 2)}`;
}

function CamposDaChuva(props: {
  readonly pluviometros: DadosDeAreasEChuvaDaTelaDePastagem['pluviometros'];
  readonly pluviometroId: string;
  readonly dia: string;
  readonly milimetros: string;
  readonly aoMudarPluviometro: (valor: string) => void;
  readonly aoMudarDia: (valor: string) => void;
  readonly aoMudarMilimetros: (valor: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-foreground">Pluviômetro</span>
        <select
          className={CLASSE_DO_CAMPO}
          value={props.pluviometroId}
          onChange={(evento) => {
            props.aoMudarPluviometro(evento.target.value);
          }}
        >
          {props.pluviometros.map((pluviometro) => (
            <option key={pluviometro.id} value={pluviometro.id}>
              {pluviometro.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-foreground">Dia</span>
        <input
          type="date"
          className={CLASSE_DO_CAMPO}
          value={props.dia}
          onChange={(evento) => {
            props.aoMudarDia(evento.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-foreground">Milímetros</span>
        <input
          className={CLASSE_DO_CAMPO}
          inputMode="decimal"
          value={props.milimetros}
          onChange={(evento) => {
            props.aoMudarMilimetros(evento.target.value);
          }}
        />
      </label>
    </div>
  );
}

export function FormularioDeChuva(props: {
  readonly conteudo: DadosDeAreasEChuvaDaTelaDePastagem;
  readonly fazendaId: string;
  readonly aoGravar: () => void;
  readonly aoAvisar: (aviso: Aviso) => void;
}) {
  const { paginaDoCliente } = useCasosDeUso();
  const gravador = paginaDoCliente.pastagem.gravacaoDeAreasEChuva;
  const [pluviometroId, setPluviometroId] = useState(props.conteudo.pluviometros[0]?.id ?? '');
  const [dia, setDia] = useState(diaPadrao(props.conteudo));
  const [milimetros, setMilimetros] = useState('');
  const [gravando, setGravando] = useState(false);
  const gravar = async () => {
    if (gravador === undefined) {
      props.aoAvisar({ tom: 'erro', texto: 'Sem conexão para gravar a chuva.' });
      return;
    }
    setGravando(true);
    const resposta = await gravador.registrarChuva({
      fazendaId: props.fazendaId,
      dia,
      leituras: [{ pluviometroId, milimetros: Number(milimetros.replace(',', '.')) }],
    });
    setGravando(false);
    if (!resposta.ok) {
      props.aoAvisar({
        tom: 'erro',
        texto:
          'A leitura de chuva não foi aceita. Confira a data, que não pode ser futura, e os milímetros, até 500 mm por dia.',
      });
      return;
    }
    props.aoAvisar({ tom: 'ok', texto: 'Leitura de chuva gravada.' });
    setMilimetros('');
    props.aoGravar();
  };
  return (
    <section aria-label="Registrar chuva" className="flex flex-col gap-3 border border-border bg-card p-4 lg:p-6">
      <h3 className="text-titulo-3 font-semibold">Registrar chuva</h3>
      <CamposDaChuva
        pluviometros={props.conteudo.pluviometros}
        pluviometroId={pluviometroId}
        dia={dia}
        milimetros={milimetros}
        aoMudarPluviometro={setPluviometroId}
        aoMudarDia={setDia}
        aoMudarMilimetros={setMilimetros}
      />
      <div>
        <Botao variante="primario" onClick={() => void gravar()} carregando={gravando}>
          Gravar chuva
        </Botao>
      </div>
    </section>
  );
}
