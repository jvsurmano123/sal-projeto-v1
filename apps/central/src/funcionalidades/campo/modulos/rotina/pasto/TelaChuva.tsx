import { chuvaDoMes } from '@central/dominio';
import { CloudRain } from 'lucide-react';
import { useState } from 'react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { diaCurto } from '../../../componentes/formatos.ts';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { lerNumero } from '../compartilhado/numeros.ts';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { SeletorNativo } from '../compartilhado/SeletorNativo.tsx';
import { useLancar } from '../compartilhado/useLancar.ts';
import { CartaoDoPluviometro, LEITURA_VAZIA, type Leitura } from './CartaoDoPluviometro.tsx';

export const prancheta = 'T-551' as const;

function textoDoQueFalta(retiroId: string | null, lidas: number): string | undefined {
  if (retiroId === null) return 'Escolha o retiro';
  return lidas === 0 ? 'Informe a chuva lida' : undefined;
}

function leiturasValidas(
  pluviometros: ReadonlyArray<{ readonly id: string }>,
  leituras: Readonly<Record<string, Leitura>>,
) {
  return pluviometros.flatMap(({ id }) => {
    const leitura = leituras[id] ?? LEITURA_VAZIA;
    const milimetros = leitura.naoLido ? null : lerNumero(leitura.texto);
    return milimetros === null ? [] : [{ pluviometroId: id, milimetros }];
  });
}

export function TelaChuva() {
  const { campo, retiros, retiroId: retiroPadrao, diaDoLancamento } = useFazendaNoCampo();
  const { estado, enviar, reiniciar } = useLancar();
  const [retiroEscolhido, setRetiroEscolhido] = useState('');
  const [leituras, setLeituras] = useState<Readonly<Record<string, Leitura>>>({});
  const retiroId = retiroPadrao ?? (retiroEscolhido === '' ? null : retiroEscolhido);
  const pluviometros = campo.foto.pluviometros.filter((item) => item.retiroId === retiroId);
  const opcoesDeRetiro = campo.foto.retiros
    .filter(({ id }) => retiros.includes(id))
    .map(({ id, nome }) => ({ valor: id, rotulo: nome }));
  const lidas = leiturasValidas(pluviometros, leituras);

  return (
    <TelaDoCampo
      titulo="Chuva"
      subtitulo={`Dia da leitura · ${diaCurto(diaDoLancamento)}`}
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
      {pluviometros.map(({ id, nome }) => (
        <CartaoDoPluviometro
          key={id}
          nome={nome}
          totalDoMes={chuvaDoMes(campo.foto, id, campo.hoje)}
          leitura={leituras[id] ?? LEITURA_VAZIA}
          aoMudar={(leitura) => {
            reiniciar();
            setLeituras((atual) => ({ ...atual, [id]: leitura }));
          }}
        />
      ))}
      <AvisoDeErro estado={estado} />
    </TelaDoCampo>
  );
}
