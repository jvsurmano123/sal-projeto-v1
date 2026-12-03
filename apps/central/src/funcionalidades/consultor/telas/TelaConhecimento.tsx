import { Abas } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { CasosDaBase, MateriaisDaBase, NovosNaBase } from '../componentes/NovosNaBase.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import { TrilhaDeFormacao } from '../componentes/TrilhaDeFormacao.tsx';
import type { ConhecimentoDoConsultor } from '../tipos.ts';

export const prancheta = 'T-109' as const;

type IdDaAba = 'trilha' | 'materiais' | 'casos';

function CorpoDoConhecimento({ conhecimento }: { readonly conhecimento: ConhecimentoDoConsultor }) {
  const [modulos, setModulos] = useState(conhecimento.modulos);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ativa, setAtiva] = useState<IdDaAba>('trilha');
  const abas = [
    { id: 'trilha', rotulo: 'Trilha de formação' },
    { id: 'materiais', rotulo: `Materiais técnicos · ${String(conhecimento.materiais.length)}` },
    { id: 'casos', rotulo: `Casos de clientes · ${String(conhecimento.casos.length)}` },
  ] as const;
  return (
    <>
      <AvisoDeExemplo mensagem={aviso} />
      <Abas
        rotulo="Conhecimento"
        abas={abas}
        ativa={ativa}
        aoMudar={(id) => {
          setAtiva(id === 'materiais' || id === 'casos' ? id : 'trilha');
        }}
      >
        <div className="pt-6">
          {ativa === 'materiais' ? <MateriaisDaBase materiais={conhecimento.materiais} /> : null}
          {ativa === 'casos' ? <CasosDaBase casos={conhecimento.casos} /> : null}
          {ativa === 'trilha' ? (
            <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
              <TrilhaDeFormacao
                titulo={conhecimento.trilha}
                modulos={modulos}
                aoConcluir={(id) => {
                  setModulos((atual) =>
                    atual.map((modulo) => (modulo.id === id ? { ...modulo, situacao: 'concluido' } : modulo)),
                  );
                  setAviso('O progresso só vale nesta tela.');
                }}
              />
              <NovosNaBase materiais={conhecimento.materiais} casos={conhecimento.casos} />
            </div>
          ) : null}
        </div>
      </Abas>
    </>
  );
}

export function TelaConhecimento() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerConhecimento}
      sobretitulo="Planejamento e apoio"
      titulo="Conhecimento"
      descricao="Só para a equipe Máxima · conteúdo mantido pela diretoria técnica"
    >
      {(conhecimento) => <CorpoDoConhecimento conhecimento={conhecimento} />}
    </TelaDeExemplo>
  );
}
