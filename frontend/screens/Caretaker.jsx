import {
    ScrollView,
    DrawerLayoutAndroid,
    Dimensions,
    View,
    RefreshControl,
    Text,
    BackHandler,
} from 'react-native';
import { useEffect, useRef, useState, useCallback } from 'react';
import Searchbar1 from '../components/Searchbar1';
import PatientCard from '../components/PatientCard';
import CSidebar from '../components/Sidebar';
const { width, height } = Dimensions.get('window');
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
export default function Caretaker({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => {
            setRefreshing(false);
        }, 2000);
    }, []);
    const isFocused = useIsFocused();
    const drawer = useRef(null);
    const [list, setlist] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [query, setQuery] = useState('');
    const [drawerOpen, setDrawerOpen] = useState(false);
    // BACK with an open drawer closes only the drawer (this subscribes
    // after App's handler, so it runs first; returning false falls through
    // to the root-exit logic there).
    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener(
                'hardwareBackPress',
                () => {
                    if (drawerOpen) {
                        drawer.current?.closeDrawer();
                        return true;
                    }
                    return false;
                }
            );
            return () => sub.remove();
        }, [drawerOpen])
    );
    // Card summaries for search filtering, keyed by String(id). Fetching
    // here lets us filter before rendering cards, so hidden patients never
    // mount (no per-hidden-card GET, no flash) and we can show an aggregate
    // empty state like the doctor list does.
    const [cards, setCards] = useState({});
    const [cardsLoading, setCardsLoading] = useState(false);
    // First-fetch gate: the fetch effect runs after the first render, so on
    // first paint cards={} with cardsLoading=false. Without this flag that
    // paint would mount every card with initialInfo=null (each doing its own
    // GET while the parent fetches the same rows = 2x GETs) and, with a
    // query typed, briefly show the "No patients match" empty state.
    const [summariesDone, setSummariesDone] = useState(false);
    useEffect(() => {
        if (!ready) {
            return;
        }
        async function getcurr() {
            try {
                const response1 = await api.get(
                    '/en/getpatients'
                );
                setlist(response1.data);
                setLoadError(null);
            } catch (error) {
                console.log(error);
                setLoadError('Failed to load patients.');
            }
        }
        getcurr();
    }, [ready, isFocused, refreshing]);
    useEffect(() => {
        if (!ready || !list || list.length === 0) {
            setCards({});
            setCardsLoading(false);
            // No summaries to wait for: an empty list can render its empty
            // state immediately, and a null list is still loading patients.
            // Only mark done when there is no pending patient list.
            setSummariesDone(!list || list.length === 0);
            return;
        }
        let cancelled = false;
        setCardsLoading(true);
        async function fetchCards() {
            const entries = await Promise.all(
                list.map(async (id) => {
                    const key = String(id);
                    try {
                        const res = await api.get(
                            `/en/getpatientcard?id=${key}`
                        );
                        return [key, res.data];
                    } catch (error) {
                        console.log(error);
                        // Leave missing so the card still renders and can
                        // show its own load error.
                        return [key, null];
                    }
                })
            );
            if (!cancelled) {
                const next = {};
                for (const [key, value] of entries) {
                    if (value) {
                        next[key] = value;
                    }
                }
                setCards(next);
                setCardsLoading(false);
                setSummariesDone(true);
            }
        }
        fetchCards();
        return () => {
            cancelled = true;
        };
    }, [ready, list, isFocused, refreshing]);
    if (!ready) {
        return null;
    }
    const normalizedQuery = query.trim().toLowerCase();
    const filteredList = (list || []).filter((id) => {
        if (!normalizedQuery) {
            return true;
        }
        const info = cards[String(id)];
        // While summaries are loading, keep the row mounted so the list
        // does not flash empty; once loaded, non-matches are excluded.
        if (!info) {
            return cardsLoading;
        }
        return (info.name || '').toLowerCase().includes(normalizedQuery);
    });
    const showNoMatch =
        normalizedQuery.length > 0 &&
        summariesDone &&
        !cardsLoading &&
        list &&
        list.length > 0 &&
        filteredList.length === 0;
    // First paint after setlist happens before the summaries fetch effect
    // runs: mounting cards then would double-fetch every row and flash a
    // false empty state under a query. Render a loading row instead until
    // the first summaries fetch resolves; cards then mount with data.
    const waitingForSummaries =
        list && list.length > 0 && !summariesDone;
    return (
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition={'left'}
            onDrawerOpen={() => setDrawerOpen(true)}
            onDrawerClose={() => setDrawerOpen(false)}
            renderNavigationView={() => (
                <CSidebar drawer={drawer} navigation={navigation} 
                isFocused={isFocused}
                refreshing={refreshing}
                onRefresh={onRefresh}/>
            )}
        >
            <Searchbar1 drawer={drawer} navigation={navigation} query={query} onQueryChange={setQuery} />
            <ScrollView
                contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
                className='w-screen'
                scrollEnabled={true}
                nestedScrollEnabled={true}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
            >
                {loadError ? (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>{loadError}</Text>
                        <Text>Try Refreshing</Text>
                    </View>
                ) : waitingForSummaries ? (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>Loading patients…</Text>
                    </View>
                ) : showNoMatch ? (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>No patients match “{query.trim()}”.</Text>
                    </View>
                ) : list && list.length > 0 ? (
                    filteredList.map((patientinfo, index) => (
                        <PatientCard
                            key={String(patientinfo)}
                            patientinfo={patientinfo}
                            navigation={navigation}
                            initialInfo={cards[String(patientinfo)] || null}
                        />
                    ))
                ) : list === null ? (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>Loading patients…</Text>
                    </View>
                ) : (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>No Patients.</Text>
                        <Text>Click + to add a Patient</Text>
                    </View>
                )}
            </ScrollView>
        </DrawerLayoutAndroid>
    );
}
