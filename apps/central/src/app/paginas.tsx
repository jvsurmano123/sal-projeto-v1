import { Link } from 'react-router';

export function Inicio() {
  return (
    <main>
      <h1>Central Máxima</h1>
      <p>Em construção. As telas entram atrás da flag de cada bloco.</p>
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
