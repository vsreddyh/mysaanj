import { ScrollView, DrawerLayoutAndroid, Dimensions, View, Text, TouchableOpacity, BackHandler } from 'react-native';
import { useRef, useState, useEffect, useCallback } from 'react';
import CSidebar from "../components/Sidebar"
import Searchbar3 from '../components/Searchbar3';
import PatientInfo from '../components/PatientInfo';
import { useRequireSession } from '../api/useRequireSession';
import { useFocusEffect } from '@react-navigation/native';
const { width, height } = Dimensions.get('window');
export default function Patient({navigation,route}){
    const ready = useRequireSession(navigation, 'Caretaker');
    const drawer = useRef(null);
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
    const {info} = route.params ?? {}
    if (!ready) {
        return null;
    }
    if (!info) {
        return (
            <View className='flex-1 items-center justify-center'>
                <Text>No patient selected.</Text>
                <TouchableOpacity onPress={() => navigation.replace('Home')}>
                    <Text className='text-blue-600 mt-2'>Go home</Text>
                </TouchableOpacity>
            </View>
        );
    }
    if (!ready) {
        return null;
    }
    return(
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition={'left'}
            onDrawerOpen={() => setDrawerOpen(true)}
            onDrawerClose={() => setDrawerOpen(false)}
            renderNavigationView={() => <CSidebar drawer={drawer} navigation={navigation}/>}
        >
            <Searchbar3
                drawer={drawer}
                navigation={navigation}
                info={info}
            />
            <PatientInfo navigation={navigation} info={info} ready={ready}/>
        </DrawerLayoutAndroid>
    )
}
