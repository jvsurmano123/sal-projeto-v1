import React from 'react';
import { cn } from '@/lib/utils';

interface AuthLayoutProps {
  children: React.ReactNode;
  className?: string;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, className }) => {
  return (
    <div className={cn(
      "min-h-screen flex items-center justify-center relative",
      "bg-[#080706] grafismo-m",
      "px-5 py-5",
      className
    )}>
      <div className="w-full max-w-[420px] relative z-10">
        {children}
      </div>
    </div>
  );
};
