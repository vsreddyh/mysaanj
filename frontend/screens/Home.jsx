import { useEffect, useState } from 'react';
import { RefreshControl, Image } from 'react-native';
import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';
import Count from '../components/Count';

export default function Home({ navigation }) {
    const insets = useSafeAreaInsets();
    const [count, setCount] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    const loadCount = async () => {
        try {
            const response = await api.get('/en/count');
            setCount(response.data);
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        loadCount();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await loadCount();
        setRefreshing(false);
    };

    const roles = [
        {
            key: 'Caretaker',
            title: 'Caretaker',
            tag: 'Old-age home staff',
            desc: 'Add residents, upload lab reports and track verification.',
            icon: 'heart',
            bg: '$brandSoft',
            fg: '#1D4ED8',
            onPress: () => navigation.navigate('Login', { role: 'Caretaker' }),
        },
        {
            key: 'Doctor',
            title: 'Doctor',
            tag: 'Geriatric care',
            desc: 'Review AI-assisted analysis and verify reports.',
            icon: 'medkit',
            bg: '$tealSoft',
            fg: '#0F766E',
            onPress: () => navigation.navigate('Login', { role: 'Doctor' }),
        },
    ];

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <ScrollView
                flex={1}
                contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor='#1D4ED8' />
                }
                showsVerticalScrollIndicator={false}
            >
                <YStack
                    paddingHorizontal={24}
                    paddingBottom={32}
                    borderBottomLeftRadius={32}
                    borderBottomRightRadius={32}
                    backgroundColor='$ink'
                    paddingTop={insets.top + 18}
                >
                    <XStack alignItems='center'>
                        <YStack
                            width={56}
                            height={56}
                            alignItems='center'
                            justifyContent='center'
                            borderRadius={16}
                            backgroundColor='white'
                            overflow='hidden'
                        >
                            <Image
                                source={require('../assets/loader.png')}
                                style={{ width: 44, height: 44, resizeMode: 'contain' }}
                            />
                        </YStack>
                        <YStack marginLeft={12} flex={1}>
                            <Text color='white' fontSize={20} fontWeight='800' letterSpacing={-0.3}>
                                Saanjh Sahayak
                            </Text>
                            <Text color='$faint' fontSize={12.5} fontWeight='500' marginTop={2}>
                                Evening support · Clinical decision aid
                            </Text>
                        </YStack>
                        <XStack gap={8}>
                            <Button
                                circular
                                size='$4'
                                backgroundColor='rgba(255,255,255,0.1)'
                                pressStyle={{ opacity: 0.7 }}
                                onPress={() => navigation.navigate('About')}
                                accessibilityLabel='About'
                                icon={<Ionicons name='information-circle-outline' size={20} color='#fff' />}
                            />
                            <Button
                                circular
                                size='$4'
                                backgroundColor='rgba(255,255,255,0.1)'
                                pressStyle={{ opacity: 0.7 }}
                                onPress={() => navigation.navigate('Feedback')}
                                accessibilityLabel='Feedback'
                                icon={<Ionicons name='chatbubble-ellipses-outline' size={19} color='#fff' />}
                            />
                        </XStack>
                    </XStack>

                    <Text color='white' fontSize={28} fontWeight='800' marginTop={28}>
                        Care continuity{'\n'}for every resident.
                    </Text>
                    <Text color='#CBD5E1' fontSize={14} marginTop={12}>
                        One place for patient records, lab reports and doctor
                        verification — built for old-age homes.
                    </Text>

                    <XStack marginTop={20} gap={8}>
                        <XStack
                            alignItems='center'
                            borderRadius={999}
                            backgroundColor='rgba(255,255,255,0.1)'
                            paddingHorizontal={14}
                            paddingVertical={8}
                            gap={6}
                        >
                            <Ionicons name='shield-checkmark' size={15} color='#6EE7B7' />
                            <Text color='#E2E8F0' fontSize={12} fontWeight='700'>
                                Doctor-verified
                            </Text>
                        </XStack>
                        <XStack
                            alignItems='center'
                            borderRadius={999}
                            backgroundColor='rgba(255,255,255,0.1)'
                            paddingHorizontal={14}
                            paddingVertical={8}
                            gap={6}
                        >
                            <Ionicons name='sparkles' size={15} color='#FCD34D' />
                            <Text color='#E2E8F0' fontSize={12} fontWeight='700'>
                                AI-assisted triage
                            </Text>
                        </XStack>
                    </XStack>
                </YStack>

                <YStack paddingHorizontal={20} paddingTop={24}>
                    <Text
                        fontSize={12}
                        fontWeight='800'
                        letterSpacing={1.5}
                        textTransform='uppercase'
                        color='$muted'
                        marginBottom={12}
                        paddingHorizontal={4}
                    >
                        Choose your role
                    </Text>
                    {roles.map((r) => (
                        <Button
                            key={r.key}
                            onPress={r.onPress}
                            backgroundColor='white'
                            borderColor='$line'
                            borderWidth={1}
                            borderRadius={20}
                            padding={16}
                            marginBottom={12}
                            pressStyle={{ opacity: 0.92, scale: 0.99 }}
                            animation='fast'
                        >
                            <XStack alignItems='center' flex={1}>
                                <YStack
                                    width={62}
                                    height={62}
                                    alignItems='center'
                                    justifyContent='center'
                                    borderRadius={16}
                                    backgroundColor={r.bg}
                                >
                                    <Ionicons name={r.icon} size={30} color={r.fg} />
                                </YStack>
                                <YStack flex={1} marginLeft={16} marginRight={8}>
                                    <XStack alignItems='center' flexWrap='wrap' gap={8}>
                                        <Text fontSize={17} fontWeight='800' color='$ink'>
                                            {r.title}
                                        </Text>
                                        <XStack borderRadius={999} backgroundColor={r.bg} paddingHorizontal={8} paddingVertical={3}>
                                            <Text fontSize={10.5} fontWeight='800' color={r.fg}>
                                                {r.tag}
                                            </Text>
                                        </XStack>
                                    </XStack>
                                    <Text fontSize={13} color='$muted' marginTop={4}>
                                        {r.desc}
                                    </Text>
                                </YStack>
                                <YStack
                                    width={36}
                                    height={36}
                                    alignItems='center'
                                    justifyContent='center'
                                    borderRadius={18}
                                    backgroundColor='$ink'
                                >
                                    <Ionicons name='arrow-forward' size={17} color='#fff' />
                                </YStack>
                            </XStack>
                        </Button>
                    ))}

                    <Text
                        fontSize={12}
                        fontWeight='800'
                        letterSpacing={1.5}
                        textTransform='uppercase'
                        color='$muted'
                        marginTop={12}
                        marginBottom={12}
                        paddingHorizontal={4}
                    >
                        Live impact
                    </Text>
                    {count ? (
                        <Count count={count} />
                    ) : (
                        <YStack
                            backgroundColor='white'
                            borderColor='$line'
                            borderWidth={1}
                            borderRadius={20}
                            padding={24}
                            alignItems='center'
                        >
                            <Text color='$faint' fontSize={14} fontWeight='600'>
                                Fetching live statistics…
                            </Text>
                        </YStack>
                    )}

                    <XStack
                        marginTop={16}
                        borderRadius={20}
                        backgroundColor='$amberSoft'
                        borderColor='#FDE68A'
                        borderWidth={1}
                        padding={16}
                        gap={12}
                    >
                        <Ionicons name='warning-outline' size={20} color='#B45309' style={{ marginTop: 2 }} />
                        <Text flex={1} fontSize={12.5} color='#92400E' fontWeight='600'>
                            Prototype for clinical decision support. AI output is
                            assistive only — a doctor must verify every report.
                        </Text>
                    </XStack>
                </YStack>
            </ScrollView>
            <SafeAreaView edges={['bottom']} />
        </YStack>
    );
}
