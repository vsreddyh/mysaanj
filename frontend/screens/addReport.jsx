import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useState } from 'react';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { Card, ErrorBox, SectionLabel } from '../components/ui';

export default function NewReport({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const insets = useSafeAreaInsets();
    const { info } = route.params ?? {};
    const [base64, setbase64] = useState(null);
    const [fileName, setFileName] = useState('');
    const [loading, setloading] = useState(false);
    const [error, setError] = useState(null);

    const safeCacheFileName = (asset) => {
        const raw =
            (asset && asset.name) ||
            (asset && asset.uri ? String(asset.uri).split('/').pop() : '');
        let decoded = String(raw || '');
        try {
            decoded = decodeURIComponent(decoded);
        } catch { /* keep raw */ }
        const base = decoded.split('/').pop().split('\\').pop().trim();
        const safe = base.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 100);
        return safe || `report-${Date.now()}.pdf`;
    };

    const convertFileToBase64 = async (asset) => {
        const uri = asset && asset.uri;
        if (!uri) throw new Error('Invalid file URI provided');
        let sourceUri = uri;
        if (!uri.startsWith('file://')) {
            const destUri = `${FileSystem.cacheDirectory}${safeCacheFileName(asset)}`;
            await FileSystem.deleteAsync(destUri, { idempotent: true });
            await FileSystem.copyAsync({ from: uri, to: destUri });
            sourceUri = destUri;
        }
        return FileSystem.readAsStringAsync(sourceUri, {
            encoding: FileSystem.EncodingType.Base64,
        });
    };

    const pickDocument = async () => {
        setError(null);
        let result;
        try {
            result = await DocumentPicker.getDocumentAsync({
                type: 'application/pdf',
                copyToCacheDirectory: true,
            });
        } catch (err) {
            console.error('Error picking document:', err);
            setError('Could not open the document picker.');
            return;
        }
        if (result.canceled === false) {
            const asset = result.assets[0];
            try {
                const base64String = await convertFileToBase64(asset);
                if (!base64String) throw new Error('Empty conversion result');
                setbase64(base64String);
                setFileName(asset.name || 'Report.pdf');
            } catch (err) {
                console.error('Error converting file to Base64:', err);
                setError('Could not read the file. Try another PDF.');
            }
        }
    };

    const submitreport = async () => {
        if (!info?._id) {
            setError('No resident selected.');
            return;
        }
        if (!base64) {
            setError('Pick a lab-report PDF first.');
            return;
        }
        setloading(true);
        setError(null);
        try {
            const response = await api.post('/en/upload', {
                file: base64,
                filename: 'Report',
                patientId: info._id,
                name: info?.name,
                // Bound the spinner: the server caps every upload at 150 s
                // total (UPLOAD_TOTAL_TIMEOUT_MS, hard ceiling), so 180 s
                // here always outlives it and a late fallback success is
                // still observed. A timeout lands in the catch below and
                // shows the same Upload-failed banner.
            }, { timeout: 180000 });
            setloading(false);
            if (response.data?.data === true) {
                navigation.navigate('Patient', { info });
            } else {
                setbase64(null);
                setError('That file was not recognised as a medical report. Try a lab PDF.');
            }
        } catch (err) {
            console.error(err);
            setloading(false);
            setError('Upload failed. Check your connection and try again.');
        }
    };

    if (!ready) return null;
    if (!info) {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$canvas' padding={32}>
                <Text fontSize={15} fontWeight='700' color='$ink'>No resident selected.</Text>
                <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='$brand' fontWeight='800'>Go home</Text>
                </Button>
            </YStack>
        );
    }

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <YStack backgroundColor='$ink' paddingHorizontal={20} paddingBottom={24} borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingTop={insets.top + 10}>
                <XStack alignItems='center'>
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.12)'
                        pressStyle={{ opacity: 0.7 }}
                        onPress={() => navigation.navigate('Patient', { info })}
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <YStack flex={1} marginLeft={12}>
                        <Text color='white' fontSize={18} fontWeight='800' numberOfLines={1}>
                            New report
                        </Text>
                        <Text color='#94A3B8' fontSize={12.5}>
                            For {info?.name || 'resident'}
                        </Text>
                    </YStack>
                </XStack>
                <XStack alignItems='center' marginTop={20}>
                    {['Pick PDF', 'AI extract', 'Doctor review'].map((s, i) => (
                        <XStack key={s} flex={1} alignItems='center'>
                            <XStack alignItems='center' gap={6}>
                                <YStack width={28} height={28} alignItems='center' justifyContent='center' borderRadius={14} backgroundColor={i === 0 ? '$brand' : 'rgba(255,255,255,0.14)'}>
                                    <Text color='white' fontSize={12} fontWeight='800'>{i + 1}</Text>
                                </YStack>
                                <Text fontSize={11} fontWeight='700' color={i === 0 ? 'white' : '#94A3B8'}>
                                    {s}
                                </Text>
                            </XStack>
                            {i < 2 && <YStack flex={1} height={1.5} backgroundColor='rgba(255,255,255,0.15)' borderRadius={1} marginHorizontal={8} />}
                        </XStack>
                    ))}
                </XStack>
            </YStack>

            <ScrollView flex={1} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
                <YStack paddingHorizontal={20} paddingTop={20}>
                    <SectionLabel>Step 1 · Choose file</SectionLabel>
                    <Button
                        marginTop={8}
                        padding={24}
                        borderRadius={20}
                        backgroundColor={base64 ? '#F0FDF4' : 'white'}
                        borderColor={base64 ? '#16A34A' : '$line'}
                        borderWidth={1.5}
                        pressStyle={{ opacity: 0.92 }}
                        onPress={pickDocument}
                    >
                        <YStack alignItems='center' flex={1} width='100%'>
                            <YStack width={64} height={64} alignItems='center' justifyContent='center' borderRadius={20} backgroundColor={base64 ? '$okSoft' : '$brandSoft'}>
                                <Ionicons name={base64 ? 'checkmark-circle' : 'cloud-upload-outline'} size={32} color={base64 ? '#15803D' : '#1D4ED8'} />
                            </YStack>
                            <Text fontSize={16} fontWeight='800' color='$ink' marginTop={16} textAlign='center'>
                                {base64 ? 'Report ready' : 'Tap to pick a lab PDF'}
                            </Text>
                            <Text fontSize={13} color='$muted' marginTop={4} textAlign='center'>
                                {base64 ? fileName : "Only PDF files · stays in your home's workspace"}
                            </Text>
                            {!base64 && (
                                <YStack marginTop={16} borderRadius={999} backgroundColor='$ink' paddingHorizontal={20} paddingVertical={10}>
                                    <Text color='white' fontSize={13} fontWeight='800'>Browse files</Text>
                                </YStack>
                            )}
                            {base64 && (
                                <YStack marginTop={12} borderRadius={999} borderColor='#BBF7D0' borderWidth={1} backgroundColor='white' paddingHorizontal={16} paddingVertical={8}>
                                    <Text fontSize={12.5} fontWeight='800' color='$okBrand'>Choose a different file</Text>
                                </YStack>
                            )}
                        </YStack>
                    </Button>

                    <YStack marginTop={12}>
                        <ErrorBox message={error} />
                    </YStack>

                    <XStack borderRadius={14} backgroundColor='#EFF6FF' borderColor='#BFDBFE' borderWidth={1} paddingHorizontal={16} paddingVertical={14} marginTop={4} gap={8}>
                        <Ionicons name='sparkles' size={18} color='#1D4ED8' style={{ marginTop: 1 }} />
                        <Text flex={1} fontSize={12.5} color='#1E40AF' fontWeight='600'>
                            After upload, Gemini extracts health parameters and drafts a summary. A doctor must still verify it.
                        </Text>
                    </XStack>

                    <Button
                        onPress={submitreport}
                        disabled={loading || !base64}
                        backgroundColor={base64 ? '$brand' : '#CBD5E1'}
                        color={base64 ? 'white' : '#64748B'}
                        fontWeight='800'
                        fontSize={15.5}
                        borderRadius={14}
                        paddingVertical={14}
                        marginTop={16}
                        pressStyle={{ opacity: 0.85 }}
                        animation='fast'
                        icon={loading || !base64 ? undefined : <Ionicons name='cloud-upload' size={19} color='#fff' />}
                    >
                        {loading ? 'Uploading & analysing…' : <Text fontSize={15.5} fontWeight='800' color={base64 ? 'white' : '#64748B'}>Submit report</Text>}
                    </Button>
                    {loading && (
                        <Text textAlign='center' fontSize={12.5} color='$muted' marginTop={12}>
                            This can take a few minutes — please keep the app open.
                        </Text>
                    )}
                </YStack>
            </ScrollView>
        </YStack>
    );
}
