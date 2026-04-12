import React from 'react';

interface PastoListSkeletonProps {
  count?: number;
}

const PastoListSkeleton: React.FC<PastoListSkeletonProps> = ({ count = 6 }) => {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '16px',
      }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            padding: '16px',
            borderRadius: '12px',
            border: '1px solid var(--border, #E0E0E0)',
            background: 'var(--bg-primary, #FFFFFF)',
            animation: 'pulse 1.5s ease-in-out infinite',
          }}
        >
          <div
            style={{
              height: '20px',
              width: '60%',
              borderRadius: '4px',
              background: 'var(--bg-secondary, #F5F5F5)',
              marginBottom: '12px',
            }}
          />
          <div
            style={{
              height: '16px',
              width: '40%',
              borderRadius: '4px',
              background: 'var(--bg-secondary, #F5F5F5)',
              marginBottom: '8px',
            }}
          />
          <div
            style={{
              height: '14px',
              width: '30%',
              borderRadius: '4px',
              background: 'var(--bg-secondary, #F5F5F5)',
            }}
          />
        </div>
      ))}
    </div>
  );
};

export default PastoListSkeleton;
