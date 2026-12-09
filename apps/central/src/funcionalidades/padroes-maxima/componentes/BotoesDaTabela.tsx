import { Botao } from '@central/ui';

export function BotoesDaTabela(props: {
  readonly textoAdicionar: string;
  readonly linhas: ReadonlyArray<{ readonly id: string; readonly codigo: string }>;
  readonly aoAdicionar: () => void;
  readonly aoRemover: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Botao variante="secundario" onClick={props.aoAdicionar}>
        {props.textoAdicionar}
      </Botao>
      {props.linhas.map((linha) => (
        <Botao
          key={`remover-${linha.id}`}
          variante="secundario"
          onClick={() => {
            props.aoRemover(linha.id);
          }}
        >
          {`Remover ${linha.codigo === '' ? 'nova' : linha.codigo}`}
        </Botao>
      ))}
    </div>
  );
}
