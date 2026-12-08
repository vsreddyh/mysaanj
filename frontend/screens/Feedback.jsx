import { useState } from 'react';
import { YStack, XStack, Text, Button, Input, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { showMessage } from '../components/feedback';
import { Card } from '../components/ui';

export default function Feedback({ navigation }) {
    const insets = useSafeAreaInsets();
    const [message, setMessage] = useState('');

    const submit = () => {
        if (!message.trim()) {
            showMessage('Please write some feedback first.');
            return;
        }
        setMessage('');
        showMessage('Feedback is not sent or stored in this version.');
        navigation.goBack();
    };

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <YStack backgroundColor='$ink' paddingHorizontal={20} paddingBottom={24} borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingTop={insets.top + 10}>
                <XStack alignItems='center' gap={12}>
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.12)'
                        pressStyle={{ opacity: 0.7 }}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel='Go back'
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <Text color='white' fontSize={19} fontWeight='800'>Feedback</Text>
                </XStack>
            </YStack>
            <ScrollView flex={1} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps='handled'>
                <YStack paddingHorizontal={20} paddingTop={20}>
                    <Card padding={20}>
                        <YStack width={56} height={56} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='#EDE9FE'>
                            <Ionicons name='chatbubble-ellipses' size={28} color='#6D28D9' />
                        </YStack>
                        <Text fontSize={19} fontWeight='800' color='$ink' marginTop={16}>
                            Help us improve care.
                        </Text>
                        <Text fontSize={13.5} color='$muted' marginTop={6}>
                            Tell us what is working and what is not. Feedback is
                            not sent or stored in this prototype version.
                        </Text>
                        <YStack marginTop={16} borderRadius={14} backgroundColor='#F8FAFC' borderColor='$line' borderWidth={1} padding={14} minHeight={140}>
                            <Input backgroundColor='transparent' borderWidth={0}
                                multiline
                                fontSize={14.5}
                                color='$ink'
                               
                                minHeight={110}
                                value={message}
                                onChangeText={setMessage}
                                placeholder='e.g. Report upload took long on slow network…'
                            />
                        </YStack>
                        <Button
                            marginTop={16}
                            borderRadius={14}
                            backgroundColor='$brand'
                            paddingVertical={14}
                            pressStyle={{ opacity: 0.85 }}
                            animation='fast'
                            onPress={submit}
                            icon={<Ionicons name='send' size={17} color='#fff' />}
                        >
                            <Text color='white' fontSize={15} fontWeight='800'>Submit feedback</Text>
                        </Button>
                    </Card>
                </YStack>
            </ScrollView>
        </YStack>
    );
}
