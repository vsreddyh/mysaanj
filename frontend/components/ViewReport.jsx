import { useEffect, useState } from 'react';
import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Disclaimer from './Disclaimer';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { Avatar, Card, Chip, EmptyView, LoadingView, SectionLabel, SeverityBadge } from './ui';

function Accordion({ title, icon, count, open, onToggle, children, tone = '#1D4ED8' }) {
    return (
        <Card marginTop={12} padded={0}>
            <Button
                onPress={onToggle}
                paddingHorizontal={16}
                paddingVertical={16}
                backgroundColor='transparent'
                pressStyle={{ opacity: 0.7 }}
                accessibilityRole='button'
                accessibilityLabel={`Toggle ${title}`}
            >
                <XStack alignItems='center' flex={1} width='100%'>
                    <YStack width={36} height={36} alignItems='center' justifyContent='center' borderRadius={12} backgroundColor='$canvas' marginRight={12}>
                        <Ionicons name={icon} size={17} color={tone} />
                    </YStack>
                    <XStack flex={1} alignItems='center' flexWrap='wrap'>
                        <Text fontSize={15} fontWeight='800' color='$ink'>
                            {title}
                        </Text>
                        {typeof count === 'number' ? (
                            <Text color='$muted' fontWeight='600' fontSize={15}> · {count}</Text>
                        ) : null}
                    </XStack>
                    <YStack width={32} height={32} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$canvas'>
                        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color='#64748B' />
                    </YStack>
                </XStack>
            </Button>
            {open && <YStack paddingHorizontal={16} paddingBottom={16}>{children}</YStack>}
        </Card>
    );
}

function BulletList({ items, emptyText, dotColor = '#1D4ED8' }) {
    if (!items || items.length === 0) {
        return <Text fontSize={13.5} color='$faint' fontStyle='italic'>{emptyText}</Text>;
    }
    return (
        <YStack>
            {items.map((it, i) => (
                <XStack key={i} alignItems='flex-start' marginBottom={8} gap={10}>
                    <YStack borderRadius={4} marginTop={7} width={7} height={7} backgroundColor={dotColor} />
                    <Text flex={1} fontSize={13.5} color='#334155'>{it}</Text>
                </XStack>
            ))}
        </YStack>
    );
}

export default function ViewReport({ navigation, route }) {
    const ready = useRequireSession(navigation);
    const insets = useSafeAreaInsets();
    const { data } = route.params ?? {};
    const [patient, setpatient] = useState(null);
    const [age, setAge] = useState(null);
    const [showPrecautions, setShowPrecautions] = useState(true);
    const [showDiseases, setShowDiseases] = useState(false);
    const [showRx, setShowRx] = useState(true);
    const [loadError, setLoadError] = useState(null);

    useEffect(() => {
        if (!ready) return;
        async function f1() {
            if (!data) {
                setLoadError('No report selected.');
                return;
            }
            try {
                const response = await api.get(`/en/getpatient?id=${data.patientId}`);
                setpatient(response.data);
                const c = new Date(response.data.DOB);
                if (!Number.isNaN(c.getTime())) {
                    setAge(new Date().getFullYear() - c.getFullYear());
                }
            } catch (error) {
                console.error(error);
                setLoadError('Failed to load the report. Try again.');
            }
        }
        f1();
    }, [ready, data]);

    if (!ready) return null;
    if (loadError) {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$canvas' padding={32}>
                <EmptyView icon='alert-circle-outline' title={loadError} subtitle='Go back and try again.' />
                <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='$brand' fontWeight='800'>Go home</Text>
                </Button>
            </YStack>
        );
    }
    if (!patient || !data) return <LoadingView message='Loading report…' />;

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <YStack backgroundColor='$ink' paddingHorizontal={20} paddingBottom={20} borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingTop={insets.top + 16}>
                <XStack alignItems='center' minHeight={48}>
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.12)'
                        pressStyle={{ opacity: 0.7 }}
                        hitSlop={12}
                        onPress={() => navigation.navigate('Patient', { info: patient })}
                        accessibilityRole='button'
                        accessibilityLabel='Go back to resident'
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <YStack flex={1} marginLeft={12}>
                        <Text color='white' fontSize={17} fontWeight='800' numberOfLines={1}>
                            {data.patient}
                        </Text>
                        <Text color='#94A3B8' fontSize={12}>Lab report detail</Text>
                    </YStack>
                    <SeverityBadge value={data.severity} compact />
                </XStack>
            </YStack>

            <ScrollView flex={1} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
                <YStack paddingHorizontal={20} paddingTop={16}>
                    <Card padding={16}>
                        <XStack alignItems='center'>
                            <Avatar name={data.patient} size={48} tone='teal' />
                            <YStack flex={1} marginLeft={12}>
                                <SectionLabel>Patient</SectionLabel>
                                <Text fontSize={17} fontWeight='800' color='$ink' marginTop={2}>
                                    {data.patient}
                                </Text>
                            </YStack>
                        </XStack>
                        <XStack flexWrap='wrap' marginTop={14}>
                            <Chip icon='calendar-outline' label={age != null ? `${age} yrs` : 'Age —'} />
                            <Chip icon='water-outline' label={`Blood ${patient.bloodGroup || '—'}`} tone='blue' />
                            <Chip icon='barbell-outline' label={patient.weight ? `${patient.weight} kg` : 'Weight —'} />
                            <Chip icon='person-outline' label={patient.gender === 'M' ? 'Male' : patient.gender === 'F' ? 'Female' : patient.gender || '—'} tone='amber' />
                        </XStack>
                    </Card>

                    <Disclaimer text={data.disclaimer} />

                    <Button
                        marginTop={12}
                        borderRadius={20}
                        backgroundColor='$brand'
                        padding={16}
                        pressStyle={{ opacity: 0.9, scale: 0.99 }}
                        animation='fast'
                        onPress={() => navigation.navigate('Pdf', { fileId: data.file })}
                    >
                        <XStack alignItems='center' flex={1}>
                            <YStack width={48} height={48} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='rgba(255,255,255,0.2)'>
                                <Ionicons name='document-text' size={24} color='#fff' />
                            </YStack>
                            <YStack flex={1} marginLeft={14}>
                                <Text color='white' fontSize={15} fontWeight='800'>View original PDF</Text>
                                <Text color='rgba(255,255,255,0.7)' fontSize={12.5} marginTop={2}>Source lab document</Text>
                            </YStack>
                            <Ionicons name='open-outline' size={20} color='#fff' />
                        </XStack>
                    </Button>

                    <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                        <SectionLabel>AI-assisted summary</SectionLabel>
                    </YStack>
                    <Card padding={16}>
                        <XStack alignItems='center' marginBottom={8} gap={8}>
                            <Ionicons name='sparkles' size={16} color='#6D28D9' />
                            <Text fontSize={13} fontWeight='800' color='#6D28D9'>Generated findings</Text>
                        </XStack>
                        <Text fontSize={14} color='#1E293B'>{data.summary}</Text>
                    </Card>

                    <Accordion title='Precautions' icon='shield-checkmark-outline' count={(data.precautions || []).length} open={showPrecautions} onToggle={() => setShowPrecautions((s) => !s)} tone='#0F766E'>
                        <BulletList items={data.precautions} emptyText='No precautions listed.' dotColor='#0F766E' />
                    </Accordion>

                    <Accordion title='Possible conditions' icon='pulse-outline' count={(data.possibleDiseases || []).length} open={showDiseases} onToggle={() => setShowDiseases((s) => !s)} tone='#B45309'>
                        <BulletList items={data.possibleDiseases} emptyText='No conditions listed.' dotColor='#D97706' />
                    </Accordion>

                    {data.doctorNotes ? (
                        <Accordion title={`Doctor's note · Dr. ${data.doctor || ''}`} icon='medkit-outline' open={showRx} onToggle={() => setShowRx((s) => !s)} tone='#15803D'>
                            <YStack borderRadius={14} backgroundColor='$okSoft' borderColor='#BBF7D0' borderWidth={1} padding={14}>
                                <Text fontSize={14} color='#14532D'>{data.doctorNotes}</Text>
                            </YStack>
                        </Accordion>
                    ) : (
                        <XStack marginTop={12} borderRadius={16} borderStyle='dashed' borderColor='#CBD5E1' borderWidth={1.5} backgroundColor='white' paddingHorizontal={16} paddingVertical={16} alignItems='center' gap={10}>
                            <Ionicons name='time-outline' size={18} color='#D97706' />
                            <Text flex={1} fontSize={13} fontWeight='600' color='#92400E'>
                                Awaiting doctor verification. No note yet.
                            </Text>
                        </XStack>
                    )}
                </YStack>
            </ScrollView>
        </YStack>
    );
}
