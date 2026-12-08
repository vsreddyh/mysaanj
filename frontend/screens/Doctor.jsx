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
import Searchbar4 from '../components/Searchbar4';
import ReportCardD from '../components/ReportCardD';
import Dsidebar from '../components/Dsidebar';
const { width } = Dimensions.get('window');
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import Addkey from '../components/addkey';
import { EmptyView } from '../components/ui';

export default function Doctor({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Doctor');
    const insets = useSafeAreaInsets();
    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1200);
    }, []);
    const isFocused = useIsFocused();
    const drawer = useRef(null);
    const [list, setlist] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [addkey, setaddkey] = useState(false);
    const [linkVersion, setLinkVersion] = useState(0);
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

    const normalizedQuery = query.trim().toLowerCase();
    const filteredList = (list || []).filter((item) => {
        if (!normalizedQuery) return true;
        const haystack = `${item?.patient || ''} ${item?.oldAgeHomeName || ''}`.toLowerCase();
        return haystack.includes(normalizedQuery);
    });

    useEffect(() => {
        if (!ready || !isFocused) return;
        let cancelled = false;
        async function getcurr() {
            try {
                const response1 = await api.get('/en/getreports');
                // Blurred mid-fetch: publish nothing backgrounded; BACK
                // refires this effect and fetches fresh instead.
                if (cancelled) return;
                setlist(response1.data);
                setLoadError(null);
            } catch (error) {
                if (cancelled) return;
                console.log(error);
                setLoadError('Failed to load reports.');
            }
        }
        getcurr();
        return () => {
            cancelled = true;
        };
    }, [ready, isFocused, refreshing, addkey]);

    // Referentially stable navigation-view callback, recreated only when its
    // inputs change — not a fresh closure on every parent render.
    // refreshing/onRefresh/linkVersion stay in deps deliberately: the drawer
    // menu refetches on parent pull-to-refresh, deleting/adding a key
    // refreshes the parent, and linking a home refreshes the doctor drawer
    // via linkVersion. A new callback identity re-renders the same
    // <Dsidebar> element with fresh props (seated in a fixed wrapper,
    // reconciled by type), not remount it — dropdown state and cached menu
    // survive. Dropping them would stale-closure the drawer instead.
    const renderNavView = useCallback(
        () => (
            <Dsidebar drawer={drawer} navigation={navigation} refreshing={refreshing} onRefresh={onRefresh} linkVersion={linkVersion} />
        ),
        [navigation, refreshing, onRefresh, linkVersion]
    );

    if (!ready) return null;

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
                <Searchbar4
                    drawer={drawer}
                    navigation={navigation}
                    setaddkey={setaddkey}
                    query={query}
                    onQueryChange={setQuery}
                />
                <ScrollView
                    flex={1}
                    contentContainerStyle={{ alignItems: 'center', paddingBottom: 110, paddingTop: 6 }}
                    scrollEnabled
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor='#0F766E' />}
                >
                    {loadError && list !== null && (
                        <XStack width='92%' marginTop={16} borderRadius={14} backgroundColor='$amberSoft' borderColor='#FDE68A' borderWidth={1} paddingHorizontal={16} paddingVertical={12} alignItems='center' gap={8}>
                            <Ionicons name='time-outline' size={16} color='#B45309' />
                            <Text flex={1} fontSize={12.5} fontWeight='700' color='#92400E'>
                                Could not refresh. Showing last known reports.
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
                    ) : list === null ? (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1} padding={32} alignItems='center'>
                            <Text fontSize={14} fontWeight='600' color='$muted'>Loading review queue…</Text>
                        </YStack>
                    ) : list && list.length > 0 ? (
                        <>
                            <XStack width='92%' marginTop={16} borderRadius={14} backgroundColor='$tealSoft' borderColor='#99F6E4' borderWidth={1} paddingHorizontal={16} paddingVertical={12} alignItems='center' gap={8}>
                                <Ionicons name='clipboard-outline' size={18} color='#0F766E' />
                                <Text flex={1} fontSize={13} fontWeight='700' color='#115E59'>
                                    {filteredList.length} report{filteredList.length === 1 ? '' : 's'} in queue
                                </Text>
                            </XStack>
                            {filteredList.length > 0 ? (
                                filteredList.map((report, index) => (
                                    <ReportCardD key={report?._id || index} report={report} navigation={navigation} />
                                ))
                            ) : (
                                <YStack width='92%' marginTop={12} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1}>
                                    <EmptyView icon='search-outline' title={`No match for “${query.trim()}”`} subtitle='Try another patient or home name.' />
                                </YStack>
                            )}
                        </>
                    ) : (
                        <YStack width='92%' marginTop={16} borderRadius={20} backgroundColor='white' borderColor='$line' borderWidth={1}>
                            <EmptyView icon='checkmark-circle-outline' title='Queue is clear' subtitle='No unverified reports. Link a home with + if you expected some.' />
                            <Button
                                marginHorizontal={24}
                                marginBottom={24}
                                borderRadius={14}
                                backgroundColor='$tealBrand'
                                paddingVertical={14}
                                pressStyle={{ opacity: 0.85 }}
                                onPress={() => setaddkey(true)}
                                icon={<Ionicons name='key-outline' size={17} color='#fff' />}
                            >
                                <Text color='white' fontSize={14} fontWeight='800'>Link a home key</Text>
                            </Button>
                        </YStack>
                    )}
                </ScrollView>

                <Button
                    circular
                    size='$6'
                    position='absolute'
                    bottom={insets.bottom + 24}
                    right={20}
                    backgroundColor='$tealBrand'
                    pressStyle={{ opacity: 0.85, scale: 0.96 }}
                    animation='fast'
                    onPress={() => setaddkey(true)}
                    accessibilityLabel='Add old age home key'
                    icon={<Ionicons name='key-outline' size={24} color='#fff' />}
                />

                {addkey && <Addkey setaddkey={setaddkey} onLinked={() => { setLinkVersion((v) => v + 1); onRefresh(); }} />}
            </YStack>
        </DrawerLayoutAndroid>
    );
}
