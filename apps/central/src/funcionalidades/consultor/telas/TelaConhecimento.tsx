import { Botao, SeloDeStatus } from '@central/ui';
import { BookOpen, Circle } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BarraDeUso, Cartao, GradeDeNumeros, Numero } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ConhecimentoDoConsultor, ModuloDaTrilha } from '../tipos.ts';

export const prancheta = 'T-109' as const;

function SeloDoModulo({ situacao }: { readonly situacao: ModuloDaTrilha['situacao'] }) {
  if (situacao === 'concluido') return <SeloDeStatus estado="ok" palavra="Concluído" />;
  if (situacao === 'andamento') return <SeloDeStatus estado="info" palavra="Em andamento" icone={BookOpen} />;
  return <SeloDeStatus estado="offline" palavra="A fazer" icone={Circle} />;
}

function ListaDeModulos(props: {
  readonly modulos: ReadonlyArray<ModuloDaTrilha>;
  readonly aoConcluir: (id: string) => void;
}) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {props.modulos.map((modulo) => (
        <li key={modulo.id} className="flex flex-wrap items-center gap-3 py-2">
          <span className="grow text-sm font-medium text-foreground">{modulo.titulo}</span>
          <span className="text-[13px] text-muted-foreground tabular-nums">{modulo.minutos} min</span>
          <SeloDoModulo situacao={modulo.situacao} />
          {modulo.situacao === 'concluido' ? null : (
            <Botao
              variante="secundario"
              aria-label={`Marcar como concluído: ${modulo.titulo}`}
              onClick={() => {
                props.aoConcluir(modulo.id);
              }}
            >
              Marcar como concluído
            </Botao>
          )}
        </li>
      ))}
    </ul>
  );
}

function CorpoDoConhecimento({ conhecimento }: { readonly conhecimento: ConhecimentoDoConsultor }) {
  const [modulos, setModulos] = useState(conhecimento.modulos);
  const [aviso, setAviso] = useState<string | null>(null);
  const feitos = modulos.filter((modulo) => modulo.situacao === 'concluido').length;
  const progresso = Math.round((feitos / modulos.length) * 100);
  return (
    <>
      <GradeDeNumeros>
        <Numero rotulo="Módulos concluídos" valor={`${String(feitos)} de ${String(modulos.length)}`} tom="ok" />
        <Numero rotulo="Materiais de apoio" valor={String(conhecimento.materiais.length)} />
        <Numero rotulo="Casos recentes" valor={String(conhecimento.casos.length)} />
      </GradeDeNumeros>
      <AvisoDeExemplo mensagem={aviso} />
      <Cartao titulo={`Trilha · ${conhecimento.trilha}`}>
        <BarraDeUso rotulo="Progresso da trilha" percentual={progresso} />
        <ListaDeModulos
          modulos={modulos}
          aoConcluir={(id) => {
            setModulos((atual) =>
              atual.map((modulo) => (modulo.id === id ? { ...modulo, situacao: 'concluido' } : modulo)),
            );
            setAviso('O progresso só vale nesta tela.');
          }}
        />
      </Cartao>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Materiais">
          <ul className="flex flex-col gap-2 text-sm">
            {conhecimento.materiais.map((material) => (
              <li key={material.id}>
                <span className="font-medium">{material.titulo}</span>{' '}
                <span className="text-muted-foreground">
                  · {material.tipo} · {material.origem}
                </span>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao titulo="Casos recentes">
          <ul className="flex flex-col gap-2 text-sm">
            {conhecimento.casos.map((caso) => (
              <li key={caso.id}>
                <span className="font-medium">{caso.titulo}</span>{' '}
                <span className="text-muted-foreground">· {caso.data}</span>
                <p className="text-muted-foreground">{caso.resumo}</p>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>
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
      descricao="Trilha de formação, materiais e casos da equipe."
    >
      {(conhecimento) => <CorpoDoConhecimento conhecimento={conhecimento} />}
    </TelaDeExemplo>
  );
}
