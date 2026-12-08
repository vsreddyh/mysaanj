import { YStack, XStack, Text, Button, Input, Sheet } from 'tamagui';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';

export default function Addkey({ setaddkey, onLinked }) {
    const [key, setkey] = useState('');
    const [invalid, setInvalid] = useState(false);
    const [busy, setBusy] = useState(false);
    // Sheet mounts open; closing it (backdrop tap / swipe) reports to parent
    // so the `addkey` flag in the Doctor screen stays in sync.
    const [open, setOpen] = useState(true);

    const close = (v) => {
        setOpen(v);
        if (!v) setaddkey(false);
    };

    async function addkey() {
        if (busy) return;
        setInvalid(false);
        if (!key.trim()) {
            setInvalid(true);
            return;
        }
        setBusy(true);
        try {
            const response = await api.post('/en/addkey', { key: key.trim() });
            if (response.data === 'success') {
                onLinked?.();
                close(false);
            } else {
                setInvalid(true);
            }
        } catch (error) {
            console.log(error);
            setInvalid(true);
        } finally {
            setBusy(false);
        }
    }

    return (
        <Sheet open={open} onOpenChange={close} snapPoints={[46]} dismissOnSnapToBottom modal animation='medium'>
            <Sheet.Overlay backgroundColor='rgba(0,0,0,0.45)' animation='fast' />
            <Sheet.Handle
                width={48}
                height={5}
                borderRadius={3}
                backgroundColor='$line'
                alignSelf='center'
                marginTop={12}
                opacity={0.9}
            />
            <Sheet.Container paddingHorizontal={24} paddingTop={12} paddingBottom={28}>
                <Sheet.Background backgroundColor='white' borderTopLeftRadius={28} borderTopRightRadius={28} />
                <Sheet.ScrollView keyboardShouldPersistTaps='handled'>
                <YStack width={56} height={56} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$tealSoft'>
                    <Ionicons name='key' size={26} color='#0F766E' />
                </YStack>
                <Text fontSize={19} fontWeight='800' color='$ink' marginTop={16}>
                    Link an old-age home
                </Text>
                <Text fontSize={13.5} color='$muted' marginTop={6}>
                    Ask the caretaker for the home key shown in their menu, then enter it below.
                </Text>

                {invalid && (
                    <XStack marginTop={12} alignItems='center' borderRadius={12} backgroundColor='$dangerSoft' borderColor='#FECACA' borderWidth={1} paddingHorizontal={12} paddingVertical={10} gap={8}>
                        <Ionicons name='alert-circle' size={16} color='#DC2626' />
                        <Text fontSize={13} fontWeight='700' color='#991B1B'>
                            Invalid key. Check and try again.
                        </Text>
                    </XStack>
                )}

                <XStack marginTop={16} alignItems='center' borderRadius={14} borderColor='$line' borderWidth={1} backgroundColor='#F8FAFC' paddingHorizontal={14} gap={10}>
                    <Ionicons name='key-outline' size={18} color='#94A3B8' />
                    <Input backgroundColor='transparent' borderWidth={0}
                        flex={1}
                        paddingVertical={13}
                        fontSize={15}
                        color='$ink'
                        placeholder='Paste home key'
                        autoCapitalize='none'
                        autoCorrect={false}
                        value={key}
                        onChangeText={(text) => {
                            setkey(text);
                            setInvalid(false);
                        }}
                        onSubmitEditing={addkey}
                    />
                </XStack>

                <XStack marginTop={16} gap={8}>
                    <Button
                        flex={1}
                        borderRadius={14}
                        borderColor='$line'
                        borderWidth={1}
                        backgroundColor='white'
                        paddingVertical={14}
                        pressStyle={{ opacity: 0.8 }}
                        onPress={() => close(false)}
                    >
                        <Text fontSize={14.5} fontWeight='800' color='#475569'>Cancel</Text>
                    </Button>
                    <Button
                        flex={1.4}
                        borderRadius={14}
                        backgroundColor='$tealBrand'
                        paddingVertical={14}
                        pressStyle={{ opacity: 0.85 }}
                        onPress={addkey}
                        disabled={busy}
                        icon={busy ? undefined : <Ionicons name='link' size={17} color='#fff' />}
                    >
                        {busy ? <ActivityIndicator color='#fff' /> : <Text fontSize={14.5} fontWeight='800' color='white'>Link home</Text>}
                    </Button>
                </XStack>
                </Sheet.ScrollView>
            </Sheet.Container>
        </Sheet>
    );
}
