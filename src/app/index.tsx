import { Redirect } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';

// A standalone build cold-launches at syncore:///, so "/" needs a real route.
// The root layout mounts routes only after auth has settled.
export default function Index() {
  const { status } = useAuth();
  return <Redirect href={status === 'signedIn' ? '/today' : '/sign-in'} />;
}
