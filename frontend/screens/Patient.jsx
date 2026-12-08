import { DrawerLayoutAndroid, Dimensions, BackHandler } from 'react-native';
import { YStack, Text, Button } from 'tamagui';
import { useRef, useState, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import CSidebar from '../components/Sidebar';
import Searchbar3 from '../components/Searchbar3';
import PatientInfo from '../components/PatientInfo';
import { useRequireSession } from '../api/useRequireSession';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
const { width } = Dimensions.get('window');

export default function Patient({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const drawer = useRef(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    // Passed to the drawer content so its menu fetch runs on focus and
    // skips while this screen sits backgrounded under pushed screens.
    const isFocused = useIsFocused();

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

    const { info } = route.params ?? {};
    // Stable navigation-view reference so DrawerLayoutAndroid does not remount
    // the drawer content on every parent render (dim-scrim-only opens).
    const renderNavView = useCallback(
        () => <CSidebar drawer={drawer} navigation={navigation} isFocused={isFocused} />,
        [navigation, isFocused]
    );
    if (!ready) return null;
    if (!info) {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$canvas' padding={32}>
                <YStack width={64} height={64} alignItems='center' justifyContent='center' borderRadius={32} backgroundColor='white' borderColor='$line' borderWidth={1}>
                    <Ionicons name='person-outline' size={28} color='#94A3B8' />
                </YStack>
                <Text marginTop={12} fontSize={16} fontWeight='800' color='$ink'>No resident selected.</Text>
                <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='$brand' fontWeight='800'>Go home</Text>
                </Button>
            </YStack>
        );
    }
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
                <Searchbar3 drawer={drawer} navigation={navigation} info={info} />
                <PatientInfo navigation={navigation} info={info} ready={ready} />
            </YStack>
        </DrawerLayoutAndroid>
    );
}
