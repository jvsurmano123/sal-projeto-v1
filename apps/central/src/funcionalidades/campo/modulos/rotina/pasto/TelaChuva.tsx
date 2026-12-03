import { chuvaDoMes, type PacoteDoCampo } from '@central/dominio';
import { CloudRain } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { diaPorExtenso } from '../compartilhado/dia.ts';
import { DiaDoLancamento } from '../compartilhado/DiaDoLancamento.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { lerNumero } from '../compartilhado/numeros.ts';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { SeletorNativo } from '../compartilhado/SeletorNativo.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';
import { LinhaDoPluviometro } from './LinhaDoPluviometro.tsx';

export const prancheta = 'T-551' as const;

function textoDoQueFalta(retiroId: string | null, lidas: number): string | undefined {
  if (retiroId === null) return 'Escolha o retiro';
  return lidas === 0 ? 'Informe a chuva lida' : undefined;
}

function leiturasValidas(
  pluviometros: ReadonlyArray<{ readonly id: string }>,
  leituras: Readonly<Record<string, string>>,
) {
  return pluviometros.flatMap(({ id }) => {
    const milimetros = lerNumero(leituras[id] ?? '');
    return milimetros === null ? [] : [{ pluviometroId: id, milimetros }];
  });
}

type PropsDaLista = {
  readonly pluviometros: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly leituras: Readonly<Record<string, string>>;
  readonly pacote: PacoteDoCampo;
  readonly hoje: string;
  readonly aoMudar: (id: string, texto: string) => void;
};

function ListaDePluviometros({ pluviometros, leituras, pacote, hoje, aoMudar }: PropsDaLista) {
  return (
    <>
      <h2 className="font-body text-base leading-5 font-semibold">Quanto choveu em cada pluviômetro?</h2>
      <ul aria-label="Pluviômetros" className="flex flex-col border border-border bg-card">
        {pluviometros.map(({ id, nome }) => (
          <LinhaDoPluviometro
            key={id}
            nome={nome}
            totalDoMes={chuvaDoMes(pacote, id, hoje)}
            texto={leituras[id] ?? ''}
            aoMudar={(texto) => {
              aoMudar(id, texto);
            }}
          />
        ))}
      </ul>
      <p className="text-base leading-5">Sem chuva? Lance 0. Em branco fica &quot;não lido&quot;.</p>
    </>
  );
}

export function TelaChuva() {
  const { campo, retiros, retiroId: retiroPadrao, diaDoLancamento } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const [retiroEscolhido, setRetiroEscolhido] = useState('');
  const [leituras, setLeituras] = useState<Readonly<Record<string, string>>>({});
  const retiroId = retiroPadrao ?? (retiroEscolhido === '' ? null : retiroEscolhido);
  const pluviometros = campo.foto.pluviometros.filter((item) => item.retiroId === retiroId);
  const opcoesDeRetiro = campo.foto.retiros
    .filter(({ id }) => retiros.includes(id))
    .map(({ id, nome }) => ({ valor: id, rotulo: nome }));
  const lidas = leiturasValidas(pluviometros, leituras);

  return (
    <TelaDoCampo
      titulo="Chuva"
      subtitulo="Leitura dos pluviômetros"
      voltarPara={`/campo/${campo.foto.fazendaId}/pasto`}
      rodape={
        <RodapeDaRotina
          tela="chuva"
          rotulo="Salvar chuva"
          confirmacao={`Salvo · ${String(lidas.length)} leitura${lidas.length === 1 ? '' : 's'}`}
          estado={estado}
          oQueFalta={textoDoQueFalta(retiroId, lidas.length)}
          aoSalvar={() => {
            if (retiroId !== null) void enviar({ tipo: 'chuva', payload: { retiroId, leituras: lidas } });
          }}
        />
      }
    >
      {retiroPadrao === null ? (
        <SeletorNativo
          rotulo="Retiro"
          vazio="Escolha o retiro"
          valor={retiroEscolhido}
          opcoes={opcoesDeRetiro}
          aoEscolher={setRetiroEscolhido}
        />
      ) : null}
      {retiroId !== null && pluviometros.length === 0 ? (
        <EstadoDoCampo icone={CloudRain} titulo="Sem pluviômetro neste retiro">
          Peça ao gerente para cadastrar o pluviômetro.
        </EstadoDoCampo>
      ) : null}
      <DiaDoLancamento comIcone rotulo="Dia da leitura" texto={diaPorExtenso(diaDoLancamento, campo.hoje)} />
      {pluviometros.length === 0 ? null : (
        <ListaDePluviometros
          pluviometros={pluviometros}
          leituras={leituras}
          pacote={campo.foto}
          hoje={campo.hoje}
          aoMudar={(id, texto) => {
            reiniciar();
            setLeituras((atual) => ({ ...atual, [id]: texto }));
          }}
        />
      )}
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
