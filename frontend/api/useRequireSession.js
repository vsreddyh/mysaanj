import { useEffect } from 'react';
import { api } from './client';

const HOME_BY_ROLE = { Caretaker: 'Caretaker', Doctor: 'Doctor' };

// Bounce logged-out users to Home and wrong-role sessions to their own
// flow. Call at the top of every protected screen.
export function useRequireSession(navigation, requiredRole) {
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
                }
            } catch (error) {
                console.error(error);
            }
        }
        check();
    }, []);
}
