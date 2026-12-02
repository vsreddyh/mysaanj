import { ScrollView, DrawerLayoutAndroid, Dimensions, ToastAndroid } from 'react-native';
import { useRef, useState, useEffect } from 'react';
import Searchbar2 from '../components/Searchbar2';
import CSidebar from '../components/Sidebar';
import PatientForm from '../components/PatientForm';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
const { width, height } = Dimensions.get('window');

export default function CreatePatient({ navigation }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const drawer = useRef(null);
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
                    info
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
