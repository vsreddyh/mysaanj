import { useEffect, useState } from 'react';
import { api } from './client';

const HOME_BY_ROLE = { Caretaker: 'Caretaker', Doctor: 'Doctor' };

// Bounce logged-out users to Home and wrong-role sessions to their own
// flow. Returns false until the check passes - render nothing until then
// so protected UI never flashes. Call unconditionally at the top of every
// protected screen, then `if (!ready) return null;` after all hooks.
export function useRequireSession(navigation, requiredRole) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        async function check() {
            try {
                const response = await api.get('/en/checksession');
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
    }, []);
    return ready;
}
