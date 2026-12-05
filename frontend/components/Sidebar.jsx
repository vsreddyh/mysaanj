import React, { useEffect, useState } from 'react';
import {
    View,
    Image,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showMessage } from './feedback';
import { api } from '../api/client';
export default function CSidebar({ drawer, navigation,
    isFocused,
    refreshing,
    onRefresh }) {
    const [dropdown, setDropdown] = useState(false);
    const [caretaker, setcaretaker] = useState(null);
    const [cdetails, setcdetails] = useState(null);
    const [refresh,setrefresh]=useState(false);
    // Keep the drawer header below the status bar on edge-to-edge Android.
    const insets = useSafeAreaInsets();
    const [fetchError, setFetchError] = useState(null);
    useEffect(() => {
        async function x() {
            try {
                const response1 = await api.get(
                    '/en/checksession'
                );
                if (!response1.data?.oldageid) {
                    navigation.replace('Home');
                    return;
                }
                setcdetails(response1.data);
                const response = await api.get(
                    `/en/getoldagehomeinfo?id=${response1.data.oldageid}`
                );
                console.log(response.data);
                setcaretaker(response.data);
                setFetchError(null);
            } catch (error) {
                console.error(error);
                setFetchError('Could not load the menu. Try again.');
                if (caretaker) {
                    showMessage('Could not refresh the menu.');
                }
            }
        }
        x();
    }, [refresh,isFocused,refreshing]);
    async function deletekey(x){
        try {
            const response = await api.post("/en/deletekey",{id:x});
            if(response.data === "done"){
                setrefresh(!refresh)
                onRefresh?.();
            } else {
                showMessage('Could not remove. Try again.');
            }
        } catch (error) {
            console.error(error);
            showMessage('Could not remove. Try again.');
        }
    }
    async function logout() {
        try {
            const response = await api.post(
                '/en/deletesession'
            );
            if (response.data === true) {
                navigation.replace('Home');
            } else {
                showMessage('Logout failed. Try again.');
            }
        } catch (error) {
            console.error(error);
            showMessage('Logout failed. Try again.');
        }
    }
    if (fetchError && !caretaker) {
        return (
            <View className='flex-1 items-center justify-center p-4' style={{ paddingTop: insets.top }}>
                <Text>{fetchError}</Text>
                <TouchableOpacity onPress={() => setrefresh(!refresh)}>
                    <Text className='text-blue-600 mt-2'>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => drawer.current?.closeDrawer()}>
                    <Text className='text-blue-600 mt-2'>Close</Text>
                </TouchableOpacity>
            </View>
        );
    }
    return (
        <View>
            <View className='w-full h-screen bg-white' style={{ paddingTop: insets.top }}>
                <View className='w-full h-[20%]'>
                    <TouchableOpacity
                        onPress={() => drawer.current?.closeDrawer()}
                        className='w-[25%] h-[25%] m-2 mt-4'
                    >
                        <Image
                            source={require('../assets/leftarrow.png')}
                            className='w-full h-full object-contain'
                        />
                    </TouchableOpacity>
                    <View className='flex justify-center items-center h-[75%]'>
                        <Text className='text-xl font-semibold'>
                            {cdetails?.name ?? 'Loading…'}
                        </Text>
                        <Text className=''>Key:- {caretaker?.key ?? '…'}</Text>
                    </View>
                </View>
                    <View className='flex w-full h-[80%] bg-blue-600'>
                        <TouchableOpacity
                            className='flex-row items-center p-2 h-[7%] w-full'
                            onPress={() => {
                                drawer.current?.closeDrawer();
                                navigation.navigate('Caretaker');
                            }}
                            accessibilityRole='button'
                            accessibilityLabel='Home'
                        >
                            <View className='h-[100%] w-[10%]'>
                                <Image
                                    source={require('../assets/home.png')}
                                    className='object-contain h-full w-full'
                                />
                            </View>
                            <Text className='text-base pl-1 text-white'>
                                Home
                            </Text>
                        </TouchableOpacity>
                        <View className='flex-row p-2 h-[7%] w-full items-center'>
                            <TouchableWithoutFeedback
                                className='flex w-full h-full'
                                onPress={() => setDropdown(!dropdown)}
                            >
                                <View className='flex-row items-center w-full h-full'>
                                    <View className='h-[100%] w-[10%]'>
                                        <Image
                                            source={require('../assets/keys.png')}
                                            className='object-contain h-full w-full'
                                        />
                                    </View>
                                    <Text className='text-base pl-1 text-white'>
                                        Manage Doctors
                                    </Text>
                                    <View className='flex items-center justify-center h-full w-[20%]'>
                                        {dropdown ? (
                                            <Image
                                                source={require('../assets/arrow_up.png')}
                                                className='object-contain h-[60%] w-[60%]'
                                            />
                                        ) : (
                                            <Image
                                                source={require('../assets/arrow_down.png')}
                                                className='object-contain h-[60%] w-[60%]'
                                            />
                                        )}
                                    </View>
                                </View>
                            </TouchableWithoutFeedback>
                        </View>
                        {dropdown && (
                            <View className='flex h-fit ml-6 w-full'>
                                {(caretaker?.doctors || []).map((doctor, index) => (
                                    <View
                                        key={index}
                                        className='flex-row items-center h-fit w-[90%]'
                                    >
                                        <Text className='text-base text-white'>
                                            Dr.{doctor.name}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => deletekey(doctor.id)}
                                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                            accessibilityRole='button'
                                            accessibilityLabel={`Remove Dr. ${doctor.name}`}
                                            className='h-11 w-11 justify-center items-center ml-auto'
                                        >
                                            <Image
                                                source={require('../assets/delete.png')}
                                                className='h-5 w-5'
                                            />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </View>
                        )}
                        <TouchableOpacity
                            className='flex-row p-2 items-center h-[7%] w-full'
                            onPress={() => {
                                drawer.current?.closeDrawer();
                                navigation.navigate('About');
                            }}
                            accessibilityRole='button'
                            accessibilityLabel='About us'
                        >
                            <View className='h-[100%] w-[10%]'>
                                <Image
                                    source={require('../assets/info.png')}
                                    className='object-contain h-full w-full'
                                />
                            </View>
                            <Text className='text-base pl-1 text-white'>
                                About us
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            className='flex-row p-2 items-center h-[7%] w-full'
                            onPress={() => {
                                drawer.current?.closeDrawer();
                                navigation.navigate('Feedback');
                            }}
                            accessibilityRole='button'
                            accessibilityLabel='Feedback'
                        >
                            <View className='h-[100%] w-[10%]'>
                                <Image
                                    source={require('../assets/feedback.png')}
                                    className='object-contain h-full w-full'
                                />
                            </View>
                            <Text className='text-base pl-1 text-white'>
                                Feedback
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            className='flex-row p-2 items-center h-[7%] w-full'
                            onPress={logout}
                        >
                            <View className='h-[100%] w-[10%]'>
                                <Image
                                    source={require('../assets/logout.png')}
                                    className='object-contain h-full w-full'
                                />
                            </View>
                            <Text className='text-base pl-1 text-white'>
                                Logout
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
    );
}
