import React from 'react';

interface CowIconProps {
  size?: number;
  className?: string;
}

/** Ícone de boi/vaca — silhueta de cabeça bovina com chifres */
export const CowIcon: React.FC<CowIconProps> = ({ size = 24, className }) => (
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
    {/* Chifre esquerdo */}
    <path d="M6 5 C4 2, 2 3, 2 5 C2 7, 3 8, 4 8" />
    {/* Chifre direito */}
    <path d="M18 5 C20 2, 22 3, 22 5 C22 7, 21 8, 20 8" />
    {/* Orelha esquerda */}
    <ellipse cx="5" cy="10" rx="2" ry="1.5" transform="rotate(-20 5 10)" />
    {/* Orelha direita */}
    <ellipse cx="19" cy="10" rx="2" ry="1.5" transform="rotate(20 19 10)" />
    {/* Cabeça */}
    <ellipse cx="12" cy="12" rx="8" ry="7" />
    {/* Focinho */}
    <ellipse cx="12" cy="16" rx="4" ry="2.5" />
    {/* Narinas */}
    <circle cx="10.5" cy="16" r="0.6" fill="currentColor" />
    <circle cx="13.5" cy="16" r="0.6" fill="currentColor" />
    {/* Olhos */}
    <circle cx="9" cy="12" r="0.8" fill="currentColor" />
    <circle cx="15" cy="12" r="0.8" fill="currentColor" />
  </svg>
);

export default CowIcon;
