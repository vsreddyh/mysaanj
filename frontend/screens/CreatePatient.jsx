import { DrawerLayoutAndroid, Dimensions, BackHandler } from 'react-native';
import { YStack } from 'tamagui';
import { useRef, useState, useCallback, useEffect } from 'react';
import Searchbar2 from '../components/Searchbar2';
import CSidebar from '../components/Sidebar';
import PatientForm from '../components/PatientForm';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { useFocusEffect } from '@react-navigation/native';
import { showMessage } from '../components/feedback';
import { ScrollView } from 'tamagui';
const { width } = Dimensions.get('window');

export default function CreatePatient({ navigation }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const drawer = useRef(null);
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
                const response = await api.post('/en/setPatient', {
                    ...info,
                    name: info.name.trim(),
                });
                return response.data;
            };
            savepatient()
                .then((savedId) => {
                    setsave(false);
                    setok(false);
                    if (!savedId) {
                        console.log('create patient failed: empty response');
                        showMessage('Could not save patient. Try again.');
                        return;
                    }
                    navigation.navigate('Caretaker');
                })
                .catch((error) => {
                    console.log(error);
                    setsave(false);
                    setok(false);
                    showMessage('Could not save patient. Try again.');
                });
        }
    }, [save, ok]);

    // Stable navigation-view reference so DrawerLayoutAndroid does not remount
    // the drawer content on every parent render (dim-scrim-only opens).
    // Must stay a useCallback above the `!ready` early return: an inline
    // lambda here would recreate the function on every keystroke in
    // PatientForm (info/setinfo live in this screen).
    const renderNavView = useCallback(
        () => <CSidebar drawer={drawer} navigation={navigation} />,
        [navigation]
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
                <Searchbar2 drawer={drawer} navigation={navigation} setsave={setsave} />
                <ScrollView
                    flex={1}
                    contentContainerStyle={{ alignItems: 'center', paddingBottom: 32 }}
                    scrollEnabled
                    keyboardShouldPersistTaps='handled'
                    showsVerticalScrollIndicator={false}
                >
                    <PatientForm info={info} setinfo={setinfo} save={save} setsave={setsave} setok={setok} />
                </ScrollView>
            </YStack>
        </DrawerLayoutAndroid>
    );
}
