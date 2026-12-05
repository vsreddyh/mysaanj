import { ScrollView, DrawerLayoutAndroid, Dimensions, ToastAndroid, BackHandler } from 'react-native';
import { useRef, useState, useEffect, useCallback } from 'react';
import Searchbar2 from '../components/Searchbar2';
import CSidebar from '../components/Sidebar';
import PatientForm from '../components/PatientForm';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { useFocusEffect } from '@react-navigation/native';
const { width, height } = Dimensions.get('window');

export default function CreatePatient({ navigation }) {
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
    const [save, setsave] = useState(false);
    const [ok, setok] = useState(false);
    const [info, setinfo] = useState({
        name: '',
        DOB: new Date(),
        chronics: '',
        bloodGroup: 'AB+',
        gender: 'M',
        Medications: '',
        weight: '',
    });
    useEffect(() => {
        if (save && ok) {
            const savepatient = async () => {
                const response = await api.post(
                    '/en/setPatient',
                    // Store the trimmed name the validation approved, not
                    // surrounding whitespace (#51).
                    { ...info, name: info.name.trim() }
                );
                return response.data;
            };
            savepatient()
                .then((savedId) => {
                    setsave(false);
                    setok(false);
                    if (!savedId) {
                        console.log('create patient failed: empty response');
                        ToastAndroid.show(
                            'Could not save patient. Try again.',
                            ToastAndroid.SHORT
                        );
                        return;
                    }
                    navigation.navigate('Caretaker');
                })
                .catch((error) => {
                    console.log(error);
                    setsave(false);
                    setok(false);
                    ToastAndroid.show(
                        'Could not save patient. Try again.',
                        ToastAndroid.SHORT
                    );
                });
        }
    }, [save, ok]);
    if (!ready) {
        return null;
    }
    return (
        <DrawerLayoutAndroid
            ref={drawer}
            drawerWidth={(2 * width) / 3}
            drawerPosition={'left'}
            onDrawerOpen={() => setDrawerOpen(true)}
            onDrawerClose={() => setDrawerOpen(false)}
            renderNavigationView={() => (
                <CSidebar drawer={drawer} navigation={navigation} />
            )}
        >
            <Searchbar2
                drawer={drawer}
                navigation={navigation}
                setsave={setsave}
            />
            <ScrollView
                contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
                className='w-screen'
                scrollEnabled={true}
                nestedScrollEnabled={true}
            >
                <PatientForm
                    info={info}
                    setinfo={setinfo}
                    save={save}
                    setsave={setsave}
                    setok={setok}
                />
            </ScrollView>
        </DrawerLayoutAndroid>
    );
}
