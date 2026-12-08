import React, { useEffect, useState } from 'react';
import { StyleSheet, Dimensions, ActivityIndicator } from 'react-native';
import { YStack, XStack, Text, Button } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Pdf from 'react-native-pdf';
import { api } from '../api/client';
import { encode as btoa } from 'base-64';
import { useRequireSession } from '../api/useRequireSession';

export default function PDF({ navigation, route }) {
    const ready = useRequireSession(navigation);
    const insets = useSafeAreaInsets();
    const { fileId } = route.params ?? {};
    const [pdf, setpdf] = useState(null);
    const [loadError, setLoadError] = useState(null);

    useEffect(() => {
        if (!ready) return;
        async function f1() {
            if (!fileId) {
                setLoadError('No report selected.');
                return;
            }
            try {
                const response = await api.get(`/en/getpdf?id=${fileId}`, {
                    responseType: 'arraybuffer',
                });
                const arrayBufferToBase64 = (buffer) => {
                    let binary = '';
                    const bytes = new Uint8Array(buffer);
                    for (let i = 0; i < bytes.byteLength; i++) {
                        binary += String.fromCharCode(bytes[i]);
                    }
                    return `data:application/pdf;base64,${btoa(binary)}`;
                };
                setpdf(arrayBufferToBase64(response.data));
            } catch (error) {
                console.log(error);
                setLoadError('Failed to load the PDF. Try again.');
            }
        }
        f1();
    }, [ready, fileId]);

    if (!ready) return null;
    const source = pdf ? { uri: pdf, cache: true } : null;

    return (
        <YStack flex={1} backgroundColor='$ink'>
            <XStack paddingHorizontal={20} paddingBottom={16} alignItems='center' paddingTop={insets.top + 10} gap={12}>
                <Button
                    circular
                    size='$4'
                    backgroundColor='rgba(255,255,255,0.12)'
                    pressStyle={{ opacity: 0.7 }}
                    onPress={() => navigation.goBack()}
                    icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                />
                <YStack flex={1}>
                    <Text color='white' fontSize={16.5} fontWeight='800'>Medical report</Text>
                    <Text color='#94A3B8' fontSize={12}>Original lab PDF</Text>
                </YStack>
                <YStack width={40} height={40} alignItems='center' justifyContent='center' borderRadius={20} backgroundColor='rgba(255,255,255,0.1)'>
                    <Ionicons name='document-text-outline' size={19} color='#fff' />
                </YStack>
            </XStack>
            <YStack flex={1} backgroundColor='$canvas' borderTopLeftRadius={24} borderTopRightRadius={24} overflow='hidden'>
                {loadError ? (
                    <YStack flex={1} alignItems='center' justifyContent='center' padding={32}>
                        <YStack width={64} height={64} alignItems='center' justifyContent='center' borderRadius={32} backgroundColor='white' borderColor='$line' borderWidth={1}>
                            <Ionicons name='alert-circle-outline' size={30} color='#DC2626' />
                        </YStack>
                        <Text marginTop={12} fontSize={15} fontWeight='700' color='$ink' textAlign='center'>{loadError}</Text>
                        <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                            <Text color='$brand' fontWeight='800'>Go home</Text>
                        </Button>
                    </YStack>
                ) : pdf ? (
                    <Pdf
                        source={source}
                        trustAllCerts={false}
                        onLoadComplete={(n) => console.log(`Pages: ${n}`)}
                        onError={(error) => {
                            console.log(error);
                            setLoadError('Failed to load the PDF. Try again.');
                        }}
                        style={styles.pdf}
                    />
                ) : (
                    <YStack flex={1} alignItems='center' justifyContent='center' gap={12}>
                        <ActivityIndicator size='large' color='#1D4ED8' />
                        <Text fontSize={14} fontWeight='600' color='$muted'>Loading document…</Text>
                    </YStack>
                )}
            </YStack>
        </YStack>
    );
}

const styles = StyleSheet.create({
    pdf: {
        flex: 1,
        width: Dimensions.get('window').width,
        height: Dimensions.get('window').height,
    },
});
