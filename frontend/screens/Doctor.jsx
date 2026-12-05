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
import Searchbar4 from '../components/Searchbar4';
import ReportCardD from '../components/ReportCardD';
import Dsidebar from '../components/Dsidebar';
const { width, height } = Dimensions.get('window');
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import Addkey from '../components/addkey';
export default function Doctor({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Doctor');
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
    const [addkey, setaddkey] = useState(false);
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
    const normalizedQuery = query.trim().toLowerCase();
    const filteredList = (list || []).filter((item) => {
        if (!normalizedQuery) return true;
        const haystack = `${item?.patient || ''} ${item?.oldAgeHomeName || ''}`.toLowerCase();
        return haystack.includes(normalizedQuery);
    });
    useEffect(() => {
        if (!ready) {
            return;
        }
        async function getcurr() {
            try {
                const response1 = await api.get(
                    '/en/getreports'
                );
                setlist(response1.data);
                setLoadError(null);
            } catch (error) {
                console.log(error);
                setLoadError('Failed to load reports.');
            }
        }
        getcurr();
    }, [ready, isFocused, refreshing,setaddkey]);
    if (!ready) {
        return null;
    }
    return (
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition='left'
            onDrawerOpen={() => setDrawerOpen(true)}
            onDrawerClose={() => setDrawerOpen(false)}
            renderNavigationView={() => (
                <Dsidebar
                    drawer={drawer}
                    navigation={navigation}
                    isFocused={isFocused}
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                />
            )}
        >
            <Searchbar4
                drawer={drawer}
                navigation={navigation}
                setaddkey={setaddkey}
                query={query}
                onQueryChange={setQuery}
            />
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
                ) : list === null ? (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>Loading reports…</Text>
                    </View>
                ) : list && list.length > 0 ? (
                    filteredList.length > 0 ? (
                    filteredList.map((report, index) => (
                        <ReportCardD
                            key={index}
                            report={report}
                            navigation={navigation}
                        />
                    ))
                    ) : (
                        <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                            <Text>No reports match “{query.trim()}”.</Text>
                        </View>
                    )
                ) : (
                    <View className='h-[80vh] w-[100vh] flex justify-center items-center'>
                        <Text>No Reports. Try Refreshing</Text>
                        <Text>Click + to add a key of Old Age Home</Text>
                    </View>
                )}
            </ScrollView>
            {addkey && <Addkey setaddkey={setaddkey} />}
        </DrawerLayoutAndroid>
    );
}
