import {
    DrawerLayoutAndroid,
    Dimensions,
    RefreshControl,
    BackHandler,
} from 'react-native';
import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef, useState, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import Searchbar1 from '../components/Searchbar1';
import PatientCard from '../components/PatientCard';
import CSidebar from '../components/Sidebar';
const { width } = Dimensions.get('window');
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { EmptyView } from '../components/ui';

export default function Caretaker({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const insets = useSafeAreaInsets();
    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1200);
    }, []);
    const isFocused = useIsFocused();
    // Live focus for post-await checks: blur does not re-run effects that
    // deliberately omit isFocused from deps (the chained bulk), so their
    // cleanup flags cannot catch blur-during-fetch. Read the ref instead.
    const isFocusedRef = useRef(isFocused);
    isFocusedRef.current = isFocused;
    const drawer = useRef(null);
    const [list, setlist] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [query, setQuery] = useState('');
    const [drawerOpen, setDrawerOpen] = useState(false);

    useFocusEffect(
        useCallback(() => {
            const sub = BackHandler.addEventListener('hardwareBackPress', () => {
                if (drawerOpen) {
                    drawer.current?.closeDrawer();
                    return true;
                }
                return false;
            });
            return () => sub.remove();
        }, [drawerOpen])
    );

    const [cards, setCards] = useState({});
    const [cardsLoading, setCardsLoading] = useState(false);
    const [summariesDone, setSummariesDone] = useState(false);
    // Identity of the list the last completed bulk published for. A card
    // with no data suppresses its individual fetch while a bulk covering
    // the current list is in flight or not yet run — otherwise every cold
    // open and every newly added resident costs its card twice (bulk +
    // individual for the same ids).
    const bulkedListRef = useRef(null);

    useEffect(() => {
        if (!ready || !isFocused) return;
        let cancelled = false;
        async function getcurr() {
            try {
                const response1 = await api.get('/en/getpatients');
                // Blurred mid-fetch: the screen is backgrounded, so publish
                // nothing — otherwise setlist lands unfocused and fires the
                // chained bulk fetch in the background.
                if (cancelled) return;
                setlist(response1.data);
                setLoadError(null);
            } catch (error) {
                if (cancelled) return;
                console.log(error);
                setLoadError('Failed to load residents.');
            }
        }
        getcurr();
        return () => {
            cancelled = true;
        };
    }, [ready, isFocused, refreshing]);

    useEffect(() => {
        // Chained off the list result alone — not off focus and not off
        // the refresh toggle. The list effect above watches both, so one
        // BACK fires one list fetch and this runs once when its result
        // lands: never bulk(old list) + bulk(new list). Background runs
        // are cut off at the source: a refresh timer expiring after blur
        // finds no setlist, and a list resolving after blur is discarded
        // by the list effect's cancelled flag. A failed list fetch sets no
        // list, so cached cards are left alone.
        // Same ids must still refetch (card data changes under stable
        // patient ids), so no id-compare bail-out.
        if (!ready) return;
        // Focus re-check WITHOUT a dep: a setlist landing just before a
        // blur (resolve-then-blur race) must not fire N fetches
        // backgrounded. No dep on purpose — watching isFocused would
        // re-run the bulk on every BACK with the old list (the double-fire
        // this chain removed). Values here are always from the running
        // render, and BACK refires the list fetch, so freshness self-heals
        // on return.
        if (!isFocused) return;
        if (!list || list.length === 0) {
            setCards({});
            setCardsLoading(false);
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
                        const res = await api.get(`/en/getpatientcard?id=${key}`);
                        return [key, res.data];
                    } catch (error) {
                        console.log(error);
                        return [key, null];
                    }
                })
            );
            // Blurred mid-fetch: publish nothing backgrounded. Blur does
            // not re-run this effect (no focus dep by design), so the
            // cleanup flag above cannot catch it — read live focus from
            // the ref instead. Suppression then stays on until the next
            // successful list fetch drives a fresh bulk: there is
            // deliberately no per-card retry after a discard, since
            // retrying individually on return would race the chained bulk
            // and double the fetch. Reset the loading flag so a stuck
            // spinner does not outlive the discarded run.
            if (cancelled) return;
            if (!isFocusedRef.current) {
                setCardsLoading(false);
                return;
            }
            bulkedListRef.current = list;
            const ids = new Set(list.map((id) => String(id)));
            const next = {};
            for (const [key, value] of entries) {
                if (value) next[key] = value;
            }
            // Merge, don't replace: a partially failed bulk keeps the
            // previous data for failed keys instead of blanking them
            // until their individual fallback succeeds. Drop ids no longer
            // in the list so deleted residents don't linger in totals.
            setCards((prev) => {
                const merged = {};
                for (const [key, value] of Object.entries(prev)) {
                    if (ids.has(key)) merged[key] = value;
                }
                return { ...merged, ...next };
            });
            setCardsLoading(false);
            setSummariesDone(true);
        }
        fetchCards();
        return () => {
            cancelled = true;
        };
    }, [ready, list]);

    // Referentially stable navigation-view callback, recreated only when its
    // inputs change — not a fresh closure on every parent render.
    // NOTE: must stay above the `!ready` early return — hooks cannot run
    // conditionally or the hook count changes between renders (redbox).
    // refreshing/onRefresh stay in deps deliberately: the drawer menu
    // refetches on parent pull-to-refresh via the refreshing prop, and
    // deleting a key refreshes the parent via onRefresh. A new callback
    // identity re-renders the same <CSidebar> element with fresh props
    // (the result is seated in a fixed wrapper and reconciled by type),
    // not remount it — dropdown state and cached menu survive. Dropping
    // them would stale-closure the drawer instead.
    const renderNavView = useCallback(
        () => (
            <CSidebar drawer={drawer} navigation={navigation} refreshing={refreshing} onRefresh={onRefresh} />
        ),
        [navigation, refreshing, onRefresh]
    );

    if (!ready) return null;

    const normalizedQuery = query.trim().toLowerCase();
    const filteredList = (list || []).filter((id) => {
        if (!normalizedQuery) return true;
        const info = cards[String(id)];
        if (!info) return cardsLoading;
        return (info.name || '').toLowerCase().includes(normalizedQuery);
    });
    const showNoMatch =
        normalizedQuery.length > 0 &&
        summariesDone &&
        !cardsLoading &&
        list &&
        list.length > 0 &&
        filteredList.length === 0;
    const waitingForSummaries = list && list.length > 0 && !summariesDone;

    const totalPending = Object.values(cards).reduce(
        (n, c) => n + ((c?.unverifiedreports || []).length),
        0
    );

    return (
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition='left'
            onDrawerOpen={() => setDrawerOpen(true)}
            onDrawerClose={() => setDrawerOpen(false)}
            renderNavigationView={renderNavView}
        >
            <YStack flex={1} backgroundColor='$canvas'>
                <Searchbar1 drawer={drawer} navigation={navigation} query={query} onQueryChange={setQuery} />
                <ScrollView
                    flex={1}
                    contentContainerStyle={{ alignItems: 'center', paddingBottom: 110, paddingTop: 6 }}
                    scrollEnabled
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor='#1D4ED8' />}
                >
                    {loadError && list !== null && (
                        <XStack width='92%' marginTop={16} borderRadius={14} backgroundColor='$amberSoft' borderColor='#FDE68A' borderWidth={1} paddingHorizontal={16} paddingVertical={12} alignItems='center' gap={8}>
                            <Ionicons name='time-outline' size={16} color='#B45309' />
                            <Text flex={1} fontSize={12.5} fontWeight='700' color='#92400E'>
                                Could not refresh. Showing last known residents.
                            </Text>
                        </XStack>
                    )}
                    {loadError && list === null ? (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='#FECACA' borderWidth={1} padding={24} alignItems='center'>
                            <YStack width={56} height={56} alignItems='center' justifyContent='center' borderRadius={28} backgroundColor='$dangerSoft'>
                                <Ionicons name='cloud-offline-outline' size={26} color='#DC2626' />
                            </YStack>
                            <Text marginTop={12} fontSize={16} fontWeight='800' color='$ink'>{loadError}</Text>
                            <Text fontSize={13} color='$muted' marginTop={4}>Pull down to retry.</Text>
                        </YStack>
                    ) : waitingForSummaries ? (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1} padding={32} alignItems='center'>
                            <Text fontSize={14} fontWeight='600' color='$muted'>Loading residents…</Text>
                        </YStack>
                    ) : showNoMatch ? (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1}>
                            <EmptyView icon='search-outline' title={`No match for “${query.trim()}”`} subtitle='Try a different spelling or clear the search.' />
                        </YStack>
                    ) : list && list.length > 0 ? (
                        <>
                            {totalPending > 0 && (
                                <XStack width='92%' marginTop={16} borderRadius={14} backgroundColor='$amberSoft' borderColor='#FDE68A' borderWidth={1} paddingHorizontal={16} paddingVertical={12} alignItems='center' gap={8}>
                                    <Ionicons name='time-outline' size={18} color='#B45309' />
                                    <Text flex={1} fontSize={13} fontWeight='700' color='#92400E'>
                                        {totalPending} report{totalPending === 1 ? '' : 's'} awaiting doctor review
                                    </Text>
                                </XStack>
                            )}
                            {filteredList.map((patientinfo) => (
                                <PatientCard
                                    key={String(patientinfo)}
                                    patientinfo={patientinfo}
                                    navigation={navigation}
                                    initialInfo={cards[String(patientinfo)] || null}
                                    bulkPending={bulkedListRef.current !== list}
                                />
                            ))}
                        </>
                    ) : list === null ? (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1} padding={32} alignItems='center'>
                            <Text fontSize={14} fontWeight='600' color='$muted'>Loading residents…</Text>
                        </YStack>
                    ) : (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1}>
                            <EmptyView icon='people-outline' title='No residents yet' subtitle='Tap + to add your first resident profile.' />
                        </YStack>
                    )}
                </ScrollView>

                <Button
                    circular
                    size='$6'
                    position='absolute'
                    bottom={insets.bottom + 24}
                    right={20}
                    backgroundColor='$brand'
                    pressStyle={{ opacity: 0.85, scale: 0.96 }}
                    animation='fast'
                    onPress={() => navigation.navigate('CreatePatient')}
                    accessibilityLabel='Add resident'
                    icon={<Ionicons name='add' size={30} color='#fff' />}
                />
            </YStack>
        </DrawerLayoutAndroid>
    );
}
