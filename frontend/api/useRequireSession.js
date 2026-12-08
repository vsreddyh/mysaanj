import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { api } from './client';

const HOME_BY_ROLE = { Caretaker: 'Caretaker', Doctor: 'Doctor' };

// Bounce logged-out users to Home and wrong-role sessions to their own
// flow. Returns ready=false until the check passes - render nothing until
// then so protected UI never flashes. Re-checks on every focus so a
// back-navigation after logout/expiry re-redirects instead of showing
// stale UI. Call unconditionally at the top of every protected screen,
// then `if (!ready) return null;` after all hooks.
export function useRequireSession(navigation, requiredRole) {
    const [ready, setReady] = useState(false);
    const isFocused = useIsFocused();
    useEffect(() => {
        if (!isFocused) {
            return;
        }
        let cancelled = false;
        async function check() {
            try {
                const response = await api.get('/en/checksession');
                // Blurred mid-check: navigate/set nothing backgrounded;
                // refocus refires this effect and checks again.
                if (cancelled) return;
                const session = response.data;
                if (!session || !session.type) {
                    navigation.replace('Home');
                    return;
                }
                if (requiredRole && session.type !== requiredRole) {
                    navigation.replace(HOME_BY_ROLE[session.type] ?? 'Home');
                    return;
                }
                setReady(true);
            } catch (error) {
                if (cancelled) return;
                console.error(error);
                if (error?.response?.status === 401) {
                    navigation.replace('Home');
                } else {
                    // Backend unreachable etc: stay - data fetches below
                    // already surface their own error views.
                    setReady(true);
                }
            }
        }
        check();
        return () => {
            cancelled = true;
        };
    }, [isFocused]);
    return ready;
}
