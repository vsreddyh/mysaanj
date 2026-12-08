import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { YStack, XStack, Text, Button, Input, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Disclaimer from '../components/Disclaimer';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { Avatar, Card, Chip, EmptyView, LoadingView, SectionLabel, SeverityBadge, ErrorBox } from '../components/ui';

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

export default function ReviewReport({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Doctor');
    const insets = useSafeAreaInsets();
    const { data } = route.params ?? {};
    const [patient, setpatient] = useState(null);
    const [age, setAge] = useState(null);
    const [reportdata, setreportdata] = useState(null);
    const [showPrecautions, setShowPrecautions] = useState(true);
    const [showDiseases, setShowDiseases] = useState(true);
    const [note, setnote] = useState('');
    const [showWarning, setShowWarning] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [loadError, setLoadError] = useState(null);

    const goBackToDoctorList = () => {
        if (navigation.canGoBack()) navigation.goBack();
        else navigation.replace('Doctor');
    };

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
                const response1 = await api.get(`/en/getreport?id=${data._id}`);
                setreportdata(response1.data);
                const c = new Date(response.data.DOB);
                if (!Number.isNaN(c.getTime())) setAge(new Date().getFullYear() - c.getFullYear());
            } catch (error) {
                console.error(error);
                setLoadError('Failed to load the report. Try again.');
            }
        }
        f1();
    }, [ready, data]);

    async function review() {
        setShowWarning(false);
        setSubmitError(null);
        if (note.trim() === '') {
            setShowWarning(true);
            return;
        }
        setSubmitting(true);
        try {
            const response = await api.post('/en/reviewreport', { id: reportdata._id, note: note.trim() });
            if (response.data === 'reviewed') {
                goBackToDoctorList();
            } else {
                setSubmitError('Could not submit the review. Try again.');
            }
        } catch (error) {
            console.error(error);
            setSubmitError('Could not submit the review. Try again.');
        } finally {
            setSubmitting(false);
        }
    }

    if (!ready) return null;
    if (loadError) {
        return (
            <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$canvas' padding={32}>
                <EmptyView icon='alert-circle-outline' title={loadError} />
                <Button onPress={() => navigation.replace('Home')} marginTop={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                    <Text color='$brand' fontWeight='800'>Go home</Text>
                </Button>
            </YStack>
        );
    }
    if (!patient || !reportdata) return <LoadingView message='Loading report for review…' />;

    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <YStack backgroundColor='$tealBrand' paddingHorizontal={20} paddingBottom={20} borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingTop={insets.top + 16}>
                <XStack alignItems='center' minHeight={48}>
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.15)'
                        pressStyle={{ opacity: 0.7 }}
                        hitSlop={12}
                        onPress={goBackToDoctorList}
                        accessibilityRole='button'
                        accessibilityLabel='Go back to review queue'
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <YStack flex={1} marginLeft={12}>
                        <Text color='white' fontSize={17} fontWeight='800' numberOfLines={1}>
                            {reportdata.patient}
                        </Text>
                        <Text color='rgba(255,255,255,0.7)' fontSize={12}>Verify & sign off</Text>
                    </YStack>
                    <SeverityBadge value={reportdata.severity} compact />
                </XStack>
            </YStack>

            <ScrollView
                flex={1}
                contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
                keyboardShouldPersistTaps='handled'
                showsVerticalScrollIndicator={false}
            >
                <YStack paddingHorizontal={20} paddingTop={16}>
                    <Card padding={16}>
                        <XStack alignItems='center'>
                            <Avatar name={reportdata.patient} size={48} tone='teal' />
                            <YStack flex={1} marginLeft={12}>
                                <SectionLabel>Patient</SectionLabel>
                                <Text fontSize={17} fontWeight='800' color='$ink' marginTop={2}>
                                    {reportdata.patient}
                                </Text>
                            </YStack>
                        </XStack>
                        <XStack flexWrap='wrap' marginTop={14}>
                            <Chip icon='calendar-outline' label={age != null ? `${age} yrs` : 'Age —'} />
                            <Chip icon='water-outline' label={`Blood ${patient.bloodGroup || '—'}`} tone='blue' />
                            <Chip icon='barbell-outline' label={patient.weight ? `${patient.weight} kg` : 'Weight —'} />
                            <Chip icon='person-outline' label={patient.gender || '—'} tone='amber' />
                        </XStack>
                    </Card>

                    <Disclaimer text={reportdata.disclaimer} />

                    <Button
                        marginTop={12}
                        borderRadius={20}
                        backgroundColor='$ink'
                        padding={16}
                        pressStyle={{ opacity: 0.92 }}
                        onPress={() => navigation.navigate('Pdf', { fileId: reportdata.file })}
                    >
                        <XStack alignItems='center' flex={1}>
                            <YStack width={48} height={48} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='rgba(255,255,255,0.1)'>
                                <Ionicons name='document-text' size={24} color='#fff' />
                            </YStack>
                            <YStack flex={1} marginLeft={14}>
                                <Text color='white' fontSize={15} fontWeight='800'>View source PDF</Text>
                                <Text color='rgba(255,255,255,0.6)' fontSize={12.5} marginTop={2}>Cross-check before signing</Text>
                            </YStack>
                            <Ionicons name='open-outline' size={20} color='#fff' />
                        </XStack>
                    </Button>

                    <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                        <SectionLabel>AI-assisted summary</SectionLabel>
                    </YStack>
                    <Card padding={16}>
                        <XStack alignItems='center' marginBottom={8} gap={8}>
                            <Ionicons name='sparkles' size={16} color='#0F766E' />
                            <Text fontSize={13} fontWeight='800' color='$tealBrand'>Model findings · verify carefully</Text>
                        </XStack>
                        <Text fontSize={14} color='#1E293B'>{reportdata.summary}</Text>
                    </Card>

                    <Accordion title='Precautions' icon='shield-checkmark-outline' count={(reportdata.precautions || []).length} open={showPrecautions} onToggle={() => setShowPrecautions((s) => !s)} tone='#0F766E'>
                        {(reportdata.precautions || []).map((p, i) => (
                            <XStack key={i} alignItems='flex-start' marginBottom={8} gap={10}>
                                <YStack borderRadius={4} marginTop={7} width={7} height={7} backgroundColor='#0F766E' />
                                <Text flex={1} fontSize={13.5} color='#334155'>{p}</Text>
                            </XStack>
                        ))}
                    </Accordion>

                    <Accordion title='Possible conditions' icon='pulse-outline' count={(reportdata.possibleDiseases || []).length} open={showDiseases} onToggle={() => setShowDiseases((s) => !s)} tone='#B45309'>
                        {(reportdata.possibleDiseases || []).map((d, i) => (
                            <XStack key={i} alignItems='flex-start' marginBottom={8} gap={10}>
                                <YStack borderRadius={4} marginTop={7} width={7} height={7} backgroundColor='#D97706' />
                                <Text flex={1} fontSize={13.5} color='#334155'>{d}</Text>
                            </XStack>
                        ))}
                    </Accordion>

                    <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                        <SectionLabel>Your verification note</SectionLabel>
                    </YStack>
                    <Card padding={16}>
                        <YStack borderRadius={14} backgroundColor='#F8FAFC' borderColor='$line' borderWidth={1} padding={12} minHeight={140}>
                            <Input backgroundColor='transparent' borderWidth={0}
                                multiline
                                fontSize={14.5}
                                color='$ink'
                               
                                minHeight={110}
                                placeholder='Diagnosis confirmed, dosage, follow-up date… (required)'
                                value={note}
                                onChangeText={(t) => {
                                    setnote(t);
                                    setShowWarning(false);
                                    setSubmitError(null);
                                }}
                            />
                        </YStack>
                        {showWarning && (
                            <XStack marginTop={10} alignItems='center' borderRadius={12} backgroundColor='$amberSoft' borderColor='#FDE68A' borderWidth={1} paddingHorizontal={12} paddingVertical={10} gap={8}>
                                <Ionicons name='warning-outline' size={16} color='#B45309' />
                                <Text fontSize={13} fontWeight='700' color='#92400E'>
                                    A note is required to verify.
                                </Text>
                            </XStack>
                        )}
                        <YStack marginTop={8}>
                            <ErrorBox message={submitError} />
                        </YStack>
                        <Button
                            onPress={review}
                            disabled={submitting}
                            backgroundColor='$tealBrand'
                            opacity={submitting ? 0.7 : 1}
                            color='white'
                            fontWeight='800'
                            fontSize={15.5}
                            borderRadius={14}
                            paddingVertical={14}
                            marginTop={8}
                            pressStyle={{ opacity: 0.85 }}
                            animation='fast'
                            icon={submitting ? undefined : <Ionicons name='checkmark-circle' size={19} color='#fff' />}
                        >
                            {submitting ? <ActivityIndicator color='#fff' /> : 'Verify & submit'}
                        </Button>
                        <Text fontSize={12} color='$faint' textAlign='center' marginTop={10}>
                            Submitting moves this report to verified and records your name.
                        </Text>
                    </Card>
                </YStack>
            </ScrollView>
        </YStack>
    );
}
