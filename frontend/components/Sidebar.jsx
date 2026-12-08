import React, { useEffect, useState } from 'react';
import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { showMessage } from './feedback';
import { api } from '../api/client';

function MenuItem({ icon, label, onPress, danger }) {
    return (
        <Button
            onPress={onPress}
            paddingHorizontal={16}
            paddingVertical={10}
            borderRadius={14}
            marginBottom={4}
            backgroundColor={danger ? 'rgba(220,38,38,0.12)' : 'transparent'}
            pressStyle={{ opacity: 0.75 }}
            accessibilityRole='button'
            accessibilityLabel={label}
        >
            <XStack alignItems='center' flex={1}>
                <YStack width={40} height={40} alignItems='center' justifyContent='center' borderRadius={12} marginRight={12} backgroundColor={danger ? '$dangerSoft' : 'rgba(255,255,255,0.12)'}>
                    <Ionicons name={icon} size={19} color={danger ? '#FCA5A5' : '#fff'} />
                </YStack>
                <Text flex={1} fontSize={14.5} fontWeight='700' color={danger ? '#FCA5A5' : 'white'}>
                    {label}
                </Text>
                <Ionicons name='chevron-forward' size={16} color={danger ? '#FCA5A5' : 'rgba(255,255,255,0.5)'} />
            </XStack>
        </Button>
    );
}

export default function CSidebar({ drawer, navigation, refreshing, onRefresh }) {
    const [dropdown, setDropdown] = useState(false);
    const [caretaker, setcaretaker] = useState(null);
    const [cdetails, setcdetails] = useState(null);
    const [refresh, setrefresh] = useState(false);
    const insets = useSafeAreaInsets();
    const [fetchError, setFetchError] = useState(null);
    // Subscribed here (not via props) so the host screen's render callback
    // stays referentially stable: no focus prop to thread through means no
    // re-creation on focus toggles, and a screen that omits the prop cannot
    // silently break the menu fetch.
    const isFocused = useIsFocused();

    useEffect(() => {
        // Skip while unfocused like every other isFocused-watching fetch:
        // a blur must not refetch menu data for a backgrounded drawer.
        if (!isFocused) return;
        let cancelled = false;
        async function x() {
            try {
                const response1 = await api.get('/en/checksession');
                // Blurred mid-fetch: publish and navigate nothing
                // backgrounded; refocus refires this effect instead.
                if (cancelled) return;
                if (!response1.data?.oldageid) {
                    navigation.replace('Home');
                    return;
                }
                setcdetails(response1.data);
                const response = await api.get(`/en/getoldagehomeinfo?id=${response1.data.oldageid}`);
                if (cancelled) return;
                setcaretaker(response.data);
                setFetchError(null);
            } catch (error) {
                if (cancelled) return;
                console.error(error);
                setFetchError('Could not load the menu. Try again.');
                if (caretaker) showMessage('Could not refresh the menu.');
            }
        }
        x();
        return () => {
            cancelled = true;
        };
    }, [refresh, isFocused, refreshing]);

    async function deletekey(id) {
        try {
            const response = await api.post('/en/deletekey', { id });
            if (response.data === 'done') {
                setrefresh(!refresh);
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
            const response = await api.post('/en/deletesession');
            if (response.data === true) navigation.replace('Home');
            else showMessage('Logout failed. Try again.');
        } catch (error) {
            console.error(error);
            showMessage('Logout failed. Try again.');
        }
    }

    if (fetchError && !caretaker) {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' padding={24} backgroundColor='$ink' paddingTop={insets.top}>
                <Text color='white' textAlign='center'>{fetchError}</Text>
                <Button onPress={() => setrefresh(!refresh)} marginTop={12} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='#93C5FD' fontWeight='800'>Retry</Text>
                </Button>
                <Button onPress={() => drawer.current?.closeDrawer()} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='#93C5FD' fontWeight='800'>Close</Text>
                </Button>
            </YStack>
        );
    }

    const initial = (cdetails?.name || 'C').charAt(0).toUpperCase();

    return (
        <YStack flex={1} backgroundColor='$ink' paddingTop={insets.top}>
            <YStack paddingHorizontal={20} paddingTop={16} paddingBottom={20}>
                <Button
                    circular
                    size='$4'
                    alignSelf='flex-start'
                    backgroundColor='rgba(255,255,255,0.1)'
                    pressStyle={{ opacity: 0.7 }}
                    onPress={() => drawer.current?.closeDrawer()}
                    icon={<Ionicons name='close' size={20} color='#fff' />}
                />
                <XStack alignItems='center' marginTop={20}>
                    <YStack width={56} height={56} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$brand'>
                        <Text color='white' fontSize={22} fontWeight='800'>{initial}</Text>
                    </YStack>
                    <YStack flex={1} marginLeft={14}>
                        <Text color='white' fontSize={17} fontWeight='800' numberOfLines={1}>
                            {cdetails?.name ?? 'Loading…'}
                        </Text>
                        <Text color='#94A3B8' fontSize={12.5} fontWeight='500'>Caretaker workspace</Text>
                    </YStack>
                </XStack>
                <XStack marginTop={16} borderRadius={14} paddingHorizontal={16} paddingVertical={12} alignItems='center' backgroundColor='rgba(255,255,255,0.08)' gap={8}>
                    <Ionicons name='key-outline' size={16} color='#FCD34D' />
                    <Text flex={1} fontSize={12.5} fontWeight='700' color='#E2E8F0' numberOfLines={1}>
                        Home key · {caretaker?.key ?? '…'}
                    </Text>
                </XStack>
                <Text color='#64748B' fontSize={11.5} marginTop={8}>
                    Share this key with your doctor so they can link your home.
                </Text>
            </YStack>

            <YStack flex={1} paddingHorizontal={12} paddingBottom={insets.bottom + 16}>
                <MenuItem icon='home-outline' label='Residents' onPress={() => { drawer.current?.closeDrawer(); navigation.navigate('Caretaker'); }} />
                <Button onPress={() => setDropdown(!dropdown)} paddingHorizontal={16} paddingVertical={10} borderRadius={14} marginBottom={4} backgroundColor='transparent' pressStyle={{ opacity: 0.75 }}>
                    <XStack alignItems='center' flex={1}>
                        <YStack width={40} height={40} alignItems='center' justifyContent='center' borderRadius={12} marginRight={12} backgroundColor='rgba(255,255,255,0.12)'>
                            <Ionicons name='medkit-outline' size={19} color='#fff' />
                        </YStack>
                        <Text flex={1} fontSize={14.5} fontWeight='700' color='white'>
                            Doctors · {(caretaker?.doctors || []).length}
                        </Text>
                        <Ionicons name={dropdown ? 'chevron-up' : 'chevron-down'} size={16} color='rgba(255,255,255,0.5)' />
                    </XStack>
                </Button>

                {dropdown && (
                    <YStack marginLeft={16} marginBottom={8} borderRadius={14} padding={8} backgroundColor='rgba(255,255,255,0.06)'>
                        {(caretaker?.doctors || []).length === 0 ? (
                            <Text color='#94A3B8' fontSize={12.5} paddingHorizontal={12} paddingVertical={8}>
                                No doctors linked yet. Share your home key.
                            </Text>
                        ) : (
                            (caretaker?.doctors || []).map((doctor, index) => (
                                <XStack key={index} alignItems='center' paddingHorizontal={12} paddingVertical={8} gap={10}>
                                    <YStack width={32} height={32} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$tealBrand'>
                                        <Text color='white' fontSize={13} fontWeight='800'>
                                            {(doctor.name || 'D').charAt(0).toUpperCase()}
                                        </Text>
                                    </YStack>
                                    <Text flex={1} fontSize={13.5} fontWeight='600' color='white' numberOfLines={1}>
                                        Dr. {doctor.name}
                                    </Text>
                                    <Button
                                        onPress={() => deletekey(doctor.id)}
                                        width={36}
                                        height={36}
                                        alignItems='center'
                                        justifyContent='center'
                                        borderRadius={18}
                                        backgroundColor='rgba(220,38,38,0.2)'
                                        pressStyle={{ opacity: 0.7 }}
                                    >
                                        <Ionicons name='trash-outline' size={15} color='#FCA5A5' />
                                    </Button>
                                </XStack>
                            ))
                        )}
                    </YStack>
                )}

                <MenuItem icon='information-circle-outline' label='About us' onPress={() => { drawer.current?.closeDrawer(); navigation.navigate('About'); }} />
                <MenuItem icon='chatbubble-ellipses-outline' label='Feedback' onPress={() => { drawer.current?.closeDrawer(); navigation.navigate('Feedback'); }} />
                <YStack flex={1} />
                <MenuItem icon='log-out-outline' label='Log out' danger onPress={logout} />
                <Text textAlign='center' color='#475569' fontSize={11} marginTop={4}>Saanjh Sahayak · v1.0</Text>
            </YStack>
        </YStack>
    );
}
