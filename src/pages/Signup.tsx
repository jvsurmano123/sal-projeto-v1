import React from 'react';
import { AuthLayout, SignupForm } from '@/features/auth';

const Signup: React.FC = () => {
  return (
    <AuthLayout>
      <SignupForm />
    </AuthLayout>
  );
};

export default Signup;
