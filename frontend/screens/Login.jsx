import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { YStack, XStack, Text, Button, Input, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';
import { ErrorBox } from '../components/ui';

const ENDPOINT = {
    Caretaker: '/en/logincaretaker',
    Doctor: '/en/logindoctor',
};

export default function Login({ navigation, route }) {
    const insets = useSafeAreaInsets();
    const { role } = route.params ?? {};
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    if (role !== 'Caretaker' && role !== 'Doctor') {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$canvas' padding={32}>
                <Text fontSize={16} fontWeight='700' color='$ink'>Unknown role.</Text>
                <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='$brand' fontWeight='800'>Go home</Text>
                </Button>
            </YStack>
        );
    }

    const isDoctor = role === 'Doctor';
    const accent = isDoctor ? '$tealBrand' : '$brand';
    const accentSoft = isDoctor ? '$tealSoft' : '$brandSoft';
    const accentFg = isDoctor ? '#0F766E' : '#1D4ED8';

    async function submit() {
        if (busy) return;
        setError(null);
        if (!email.trim() || !password) {
            setError('Enter your email and password to continue.');
            return;
        }
        setBusy(true);
        try {
            await api.post(ENDPOINT[role], { email: email.trim(), password });
            navigation.replace(role);
        } catch (err) {
            console.error(err);
            if (err?.response?.status === 401) {
                setError('Invalid email or password. Please try again.');
            } else {
                setError('Login failed. Check your connection and try again.');
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <ScrollView
                flex={1}
                contentContainerStyle={{ paddingBottom: 32 }}
                keyboardShouldPersistTaps='handled'
                showsVerticalScrollIndicator={false}
            >
                <YStack
                    paddingHorizontal={24}
                    paddingBottom={40}
                    borderBottomLeftRadius={32}
                    borderBottomRightRadius={32}
                    backgroundColor={isDoctor ? '$tealBrand' : '$ink'}
                    paddingTop={insets.top + 12}
                >
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.15)'
                        pressStyle={{ opacity: 0.7 }}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel='Back'
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <YStack
                        marginTop={24}
                        width={56}
                        height={56}
                        alignItems='center'
                        justifyContent='center'
                        borderRadius={16}
                        backgroundColor={accentSoft}
                    >
                        <Ionicons name={isDoctor ? 'medkit' : 'heart'} size={28} color={accentFg} />
                    </YStack>
                    <Text color='white' fontSize={26} fontWeight='800' marginTop={16}>
                        Welcome back
                    </Text>
                    <Text color='rgba(255,255,255,0.7)' fontSize={14} marginTop={4}>
                        Log in to your {role.toLowerCase()} workspace
                    </Text>
                </YStack>

                <YStack paddingHorizontal={20} paddingTop={24}>
                    <YStack
                        backgroundColor='white'
                        borderColor='$line'
                        borderWidth={1}
                        borderRadius={20}
                        padding={20}
                    >
                        <XStack marginBottom={20}>
                            <XStack
                                borderRadius={999}
                                backgroundColor={accentSoft}
                                paddingHorizontal={12}
                                paddingVertical={7}
                                alignItems='center'
                                gap={6}
                            >
                                <Ionicons name={isDoctor ? 'medkit' : 'people'} size={13} color={accentFg} />
                                <Text fontSize={12} fontWeight='800' color={accentFg}>
                                    {role} login
                                </Text>
                            </XStack>
                        </XStack>

                        <Text fontSize={12} fontWeight='800' letterSpacing={1} textTransform='uppercase' color='$muted' marginBottom={8}>
                            Email
                        </Text>
                        <XStack
                            alignItems='center'
                            borderRadius={14}
                            borderColor='$line'
                            borderWidth={1}
                            backgroundColor='#F8FAFC'
                            paddingHorizontal={14}
                            marginBottom={16}
                            gap={10}
                        >
                            <Ionicons name='mail-outline' size={18} color='#94A3B8' />
                            <Input backgroundColor='transparent' borderWidth={0}
                                flex={1}
                                paddingVertical={13}
                                fontSize={15}
                                color='$ink'
                                placeholder='you@example.com'
                                autoCapitalize='none'
                                keyboardType='email-address'
                                value={email}
                                onChangeText={(t) => {
                                    setEmail(t);
                                    setError(null);
                                }}
                            />
                        </XStack>

                        <Text fontSize={12} fontWeight='800' letterSpacing={1} textTransform='uppercase' color='$muted' marginBottom={8}>
                            Password
                        </Text>
                        <XStack
                            alignItems='center'
                            borderRadius={14}
                            borderColor='$line'
                            borderWidth={1}
                            backgroundColor='#F8FAFC'
                            paddingHorizontal={14}
                            marginBottom={8}
                            gap={10}
                        >
                            <Ionicons name='lock-closed-outline' size={18} color='#94A3B8' />
                            <Input backgroundColor='transparent' borderWidth={0}
                                flex={1}
                                paddingVertical={13}
                                fontSize={15}
                                color='$ink'
                                placeholder='Your password'
                                secureTextEntry={!showPw}
                                value={password}
                                onChangeText={(t) => {
                                    setPassword(t);
                                    setError(null);
                                }}
                                onSubmitEditing={submit}
                            />
                            <Button onPress={() => setShowPw((s) => !s)} hitSlop={12} padding={4} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                                <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={19} color='#64748B' />
                            </Button>
                        </XStack>

                        <YStack marginTop={8}>
                            <ErrorBox message={error} />
                        </YStack>

                        <Button
                            onPress={submit}
                            disabled={busy}
                            backgroundColor={accent}
                            opacity={busy ? 0.7 : 1}
                            color='white'
                            fontWeight='800'
                            fontSize={16}
                            borderRadius={14}
                            paddingVertical={14}
                            marginTop={8}
                            pressStyle={{ opacity: 0.85 }}
                            animation='fast'
                            icon={busy ? undefined : <Ionicons name='arrow-forward' size={18} color='#fff' />}
                        >
                            {busy ? <ActivityIndicator color='#fff' /> : 'Log in'}
                        </Button>
                    </YStack>

                    <Button
                        marginTop={20}
                        alignItems='center'
                        borderRadius={16}
                        borderColor='#CBD5E1'
                        borderWidth={1}
                        backgroundColor='white'
                        paddingVertical={16}
                        pressStyle={{ opacity: 0.8 }}
                        onPress={() => navigation.navigate('Signup', { role })}
                    >
                        <XStack alignItems='center' justifyContent='center' flexWrap='wrap'>
                            <Text fontSize={14.5} fontWeight='600' color='#334155'>
                                New here?{' '}
                            </Text>
                            <Text fontWeight='800' color='$brand' fontSize={14.5}>Create a {role.toLowerCase()} account</Text>
                        </XStack>
                    </Button>

                    <Text textAlign='center' fontSize={12} color='$faint' marginTop={20} paddingHorizontal={16}>
                        Session-protected. Your home's data stays scoped to your old-age home.
                    </Text>
                </YStack>
            </ScrollView>
        </YStack>
    );
}
