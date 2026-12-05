import {
    ScrollView,
    DrawerLayoutAndroid,
    Dimensions,
    View,
    RefreshControl,
    Text,
} from 'react-native';
import { useEffect, useRef, useState, useCallback } from 'react';
import Searchbar1 from '../components/Searchbar1';
import PatientCard from '../components/PatientCard';
import CSidebar from '../components/Sidebar';
const { width, height } = Dimensions.get('window');
import { useIsFocused } from '@react-navigation/native';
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
    if (!ready) {
        return null;
    }
    return (
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition={'left'}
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
                ) : list && list.length > 0 ? (
                    list.map((patientinfo, index) => (
                        <PatientCard
                            key={index}
                            patientinfo={patientinfo}
                            navigation={navigation}
                            searchQuery={query}
                        />
                    ))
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
