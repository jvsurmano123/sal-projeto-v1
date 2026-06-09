import React from 'react';
import { AuthLayout, LoginForm } from '@/features/auth';

const Login: React.FC = () => {
  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
};

export default Login;
