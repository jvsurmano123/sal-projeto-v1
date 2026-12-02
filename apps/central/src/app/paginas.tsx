import { Link } from 'react-router';
import { BotaoSair } from '../funcionalidades/acesso';

export function Inicio() {
  return (
    <main className="flex flex-col items-start gap-4 p-6">
      <h1>Central Máxima</h1>
      <p>Em construção. As telas entram atrás da flag de cada bloco.</p>
      <BotaoSair />
    </main>
  );
}

export function InicioDoCampo() {
  return (
    <main>
      <h1>Campo</h1>
      <p>Em construção.</p>
    </main>
  );
}

export function PaginaNaoEncontrada() {
  return (
    <main>
      <h1>Página não encontrada</h1>
      <Link to="/">Voltar ao início</Link>
    </main>
  );
}
