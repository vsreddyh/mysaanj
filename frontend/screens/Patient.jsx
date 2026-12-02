import { ScrollView, DrawerLayoutAndroid, Dimensions, View, Text, TouchableOpacity } from 'react-native';
import { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import CSidebar from "../components/Sidebar"
import Searchbar3 from '../components/Searchbar3';
import PatientInfo from '../components/PatientInfo';
const { width, height } = Dimensions.get('window');
export default function Patient({navigation,route}){
    const drawer = useRef(null);
    const {info} = route.params ?? {}
    if (!info) {
        return (
            <View className='flex-1 items-center justify-center'>
                <Text>No patient selected.</Text>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text className='text-blue-600 mt-2'>Go back</Text>
                </TouchableOpacity>
            </View>
        );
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
            <PatientInfo navigation={navigation} info={info}/>
        </DrawerLayoutAndroid>
    )
}