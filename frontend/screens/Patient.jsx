import { ScrollView, DrawerLayoutAndroid, Dimensions, View, Text, TouchableOpacity } from 'react-native';
import { useRef, useState, useEffect } from 'react';
import CSidebar from "../components/Sidebar"
import Searchbar3 from '../components/Searchbar3';
import PatientInfo from '../components/PatientInfo';
import { useRequireSession } from '../api/useRequireSession';
const { width, height } = Dimensions.get('window');
export default function Patient({navigation,route}){
    const ready = useRequireSession(navigation, 'Caretaker');
    const drawer = useRef(null);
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