
"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to login as public registration is disabled for the boutique portal
    router.replace('/login');
  }, [router]);

  return null;
}
