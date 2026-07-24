import React from 'react';

interface CalfIconProps {
  size?: number;
  className?: string;
}

/** Ícone de bezerro — silhueta de cabeça de bezerro (menor, sem chifres pronunciados) */
export const CalfIcon: React.FC<CalfIconProps> = ({ size = 24, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* Botões de chifre (pequenos) */}
    <path d="M7 6 C6 4.5, 5 4.5, 5 5.5" />
    <path d="M17 6 C18 4.5, 19 4.5, 19 5.5" />
    {/* Orelhas (proporcionalmente maiores = bezerro) */}
    <ellipse cx="4.5" cy="10" rx="2.5" ry="1.8" transform="rotate(-25 4.5 10)" />
    <ellipse cx="19.5" cy="10" rx="2.5" ry="1.8" transform="rotate(25 19.5 10)" />
    {/* Cabeça (mais arredondada = jovem) */}
    <ellipse cx="12" cy="12" rx="7" ry="6.5" />
    {/* Focinho */}
    <ellipse cx="12" cy="15.5" rx="3.5" ry="2.2" />
    {/* Narinas */}
    <circle cx="10.8" cy="15.5" r="0.5" fill="currentColor" />
    <circle cx="13.2" cy="15.5" r="0.5" fill="currentColor" />
    {/* Olhos (maiores = jovem) */}
    <circle cx="9.5" cy="12" r="1" />
    <circle cx="14.5" cy="12" r="1" />
    {/* Pintinhos nos olhos */}
    <circle cx="9.8" cy="11.7" r="0.4" fill="currentColor" />
    <circle cx="14.8" cy="11.7" r="0.4" fill="currentColor" />
  </svg>
);

export default CalfIcon;
