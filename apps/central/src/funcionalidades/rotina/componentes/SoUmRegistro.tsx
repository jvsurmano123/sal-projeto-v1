import { useSearchParams } from 'react-router';

export function useRegistroDoEndereco(nome: 'acao' | 'alerta') {
  const [parametros, setParametros] = useSearchParams();
  return {
    id: parametros.get(nome),
    verTodos: () => {
      const outros = new URLSearchParams(parametros);
      outros.delete(nome);
      setParametros(outros, { replace: true });
    },
  };
}

export function SoUmRegistro(props: {
  readonly texto: string;
  readonly rotulo: string;
  readonly aoVerTodos: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-sm">
      <p>{props.texto}</p>
      <button type="button" className="min-h-11 font-medium text-primary hover:underline" onClick={props.aoVerTodos}>
        {props.rotulo}
      </button>
    </div>
  );
}
