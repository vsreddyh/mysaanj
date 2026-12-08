import { useEffect, useState, useCallback } from 'react';
import { RefreshControl, ActivityIndicator } from 'react-native';
import { YStack, XStack, Text, Button, Input, ScrollView } from 'tamagui';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ReportCard from './ReportCard';
import { showMessage } from './feedback';
import { api } from '../api/client';
import { Avatar, Card, Chip, EmptyView, SectionLabel } from './ui';

export default function PatientInfo({ navigation, info, ready }) {
    const [data, setdata] = useState(info);
    const [age, setAge] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshFailed, setRefreshFailed] = useState(false);
    const [editingField, setEditingField] = useState(null);
    const [draftValue, setDraftValue] = useState('');
    const [saving, setSaving] = useState(false);
    const isFocused = useIsFocused();

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1200);
    }, []);

    useEffect(() => {
        if (!ready || !isFocused || !info) return;
        let cancelled = false;
        async function load() {
            try {
                const response = await api.get(`/en/getpatient?id=${info._id}`);
                if (cancelled) return;
                setdata(response.data);
                setRefreshFailed(false);
                const y = new Date(response.data.DOB);
                if (!Number.isNaN(y.getTime())) {
                    setAge(new Date().getFullYear() - y.getFullYear());
                }
            } catch (error) {
                console.error(error);
                if (!cancelled) setRefreshFailed(true);
            }
        }
        load();
        return () => {
            cancelled = true;
        };
    }, [ready, refreshing, isFocused, info]);

    const startEditing = (field) => {
        setEditingField(field);
        setDraftValue(data[field] || '');
    };
    const cancelEditing = () => {
        setEditingField(null);
        setDraftValue('');
    };
    const saveEditing = async () => {
        if (!data?._id || editingField === null) return;
        const value = draftValue.trim();
        if (!value) {
            showMessage('Value cannot be empty.');
            return;
        }
        setSaving(true);
        try {
            const response = await api.post('/en/updatepatient', {
                id: data._id,
                [editingField]: value,
            });
            setdata(response.data);
            setEditingField(null);
            setDraftValue('');
            showMessage('Saved.');
        } catch (error) {
            console.error(error);
            showMessage('Could not save. Try again.');
        } finally {
            setSaving(false);
        }
    };

    const renderEditable = (label, field, icon) => (
        <Card marginTop={12} padding={16}>
            <XStack alignItems='center' justifyContent='space-between'>
                <XStack alignItems='center' gap={10}>
                    <YStack width={36} height={36} alignItems='center' justifyContent='center' borderRadius={12} backgroundColor='$canvas'>
                        <Ionicons name={icon} size={17} color='#1D4ED8' />
                    </YStack>
                    <Text fontSize={14.5} fontWeight='800' color='$ink'>{label}</Text>
                </XStack>
                {editingField !== field && (
                    <Button
                        circular
                        size='$3'
                        backgroundColor='#EFF6FF'
                        pressStyle={{ opacity: 0.7 }}
                        onPress={() => startEditing(field)}
                        accessibilityLabel={`Edit ${label}`}
                        icon={<Ionicons name='pencil' size={15} color='#1D4ED8' />}
                    />
                )}
            </XStack>
            {editingField === field ? (
                <YStack marginTop={12} borderRadius={14} backgroundColor='#F8FAFC' borderColor='$line' borderWidth={1} padding={12}>
                    <Input backgroundColor='transparent' borderWidth={0}
                        multiline
                        fontSize={14.5}
                        color='$ink'
                       
                        minHeight={64}
                        value={draftValue}
                        onChangeText={setDraftValue}
                        placeholder={`Enter ${label.toLowerCase()}`}
                        autoFocus
                    />
                    <XStack justifyContent='flex-end' marginTop={8} gap={4}>
                        <Button onPress={cancelEditing} disabled={saving} paddingHorizontal={16} paddingVertical={8} backgroundColor='transparent' pressStyle={{ opacity: 0.7 }}>
                            <Text fontSize={14} fontWeight='600' color='$muted'>Cancel</Text>
                        </Button>
                        <Button
                            onPress={saveEditing}
                            disabled={saving}
                            paddingHorizontal={16}
                            paddingVertical={8}
                            borderRadius={999}
                            backgroundColor='$brand'
                        >
                            <XStack alignItems='center' gap={6}>
                                {saving && <ActivityIndicator size='small' color='#fff' />}
                                <Text fontSize={14} fontWeight='800' color='white'>
                                    {saving ? 'Saving…' : 'Save'}
                                </Text>
                            </XStack>
                        </Button>
                    </XStack>
                </YStack>
            ) : (
                <Text fontSize={14} color='#334155' marginTop={10}>
                    {(data[field] || '').trim() ? data[field] : '—'}
                </Text>
            )}
        </Card>
    );

    const unverified = data.unverifiedreports || [];
    const verified = data.verifiedreports || [];

    return (
        <ScrollView
            flex={1}
            contentContainerStyle={{ paddingBottom: 32 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor='#1D4ED8' />}
            backgroundColor='$canvas'
            showsVerticalScrollIndicator={false}
        >
            <YStack paddingHorizontal={20} paddingTop={20}>
                {refreshFailed && (
                    <XStack borderRadius={14} backgroundColor='$amberSoft' borderColor='#FDE68A' borderWidth={1} paddingHorizontal={16} paddingVertical={12} marginBottom={12} alignItems='center' gap={8}>
                        <Ionicons name='warning-outline' size={17} color='#B45309' />
                        <Text flex={1} fontSize={13} fontWeight='600' color='#92400E'>
                            Could not refresh. Showing last known info.
                        </Text>
                    </XStack>
                )}

                <Card padding={20}>
                    <XStack alignItems='center'>
                        <Avatar name={data.name} size={64} tone='blue' />
                        <YStack flex={1} marginLeft={16}>
                            <Text fontSize={20} fontWeight='800' color='$ink' numberOfLines={2}>
                                {data.name}
                            </Text>
                            <Text fontSize={13} color='$muted' fontWeight='500' marginTop={2}>
                                Resident profile
                            </Text>
                        </YStack>
                    </XStack>
                    <XStack flexWrap='wrap' marginTop={16}>
                        <Chip icon='calendar-outline' label={age != null ? `${age} years` : 'Age —'} />
                        <Chip icon='person-outline' label={data.gender === 'M' ? 'Male' : data.gender === 'F' ? 'Female' : data.gender || '—'} tone='blue' />
                        <Chip icon='water-outline' label={`Blood ${data.bloodGroup || '—'}`} tone='teal' />
                        <Chip icon='barbell-outline' label={data.weight ? `${data.weight} kg` : 'Weight —'} />
                    </XStack>
                    <XStack alignItems='center' marginTop={8} borderRadius={14} backgroundColor='#F8FAFC' borderColor='$canvas' borderWidth={1} paddingHorizontal={14} paddingVertical={12} gap={8}>
                        <Ionicons name='call-outline' size={16} color='#64748B' />
                        <Text fontSize={13.5} fontWeight='700' color='#334155'>
                            {data.phone || 'No phone on file'}
                        </Text>
                    </XStack>
                    <Button
                        marginTop={16}
                        borderRadius={14}
                        backgroundColor='$ink'
                        paddingVertical={14}
                        pressStyle={{ opacity: 0.88 }}
                        animation='fast'
                        onPress={() => navigation.navigate('NewReport', { info: data })}
                        icon={<Ionicons name='document-attach' size={17} color='#fff' />}
                    >
                        <Text color='white' fontSize={14.5} fontWeight='800'>Upload lab report</Text>
                    </Button>
                </Card>

                <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                    <SectionLabel>Health background</SectionLabel>
                </YStack>
                {renderEditable('Known health conditions', 'chronics', 'fitness-outline')}
                {renderEditable('Current medications', 'Medications', 'medkit-outline')}

                <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                    <SectionLabel>Pending review · {unverified.length}</SectionLabel>
                </YStack>
                {unverified.length !== 0 ? (
                    unverified.map((reportid, index) => (
                        <ReportCard key={String(reportid) + index} reportid={reportid} navigation={navigation} />
                    ))
                ) : (
                    <Card padding={4}>
                        <EmptyView icon='checkmark-circle-outline' title='Nothing pending' subtitle='All reports for this resident are verified.' />
                    </Card>
                )}

                <YStack marginTop={20} marginBottom={4} paddingHorizontal={4}>
                    <SectionLabel>Verified · {verified.length}</SectionLabel>
                </YStack>
                {verified.length !== 0 ? (
                    verified.map((reportid, index) => (
                        <ReportCard key={String(reportid) + index} reportid={reportid} navigation={navigation} />
                    ))
                ) : (
                    <Card padding={4}>
                        <EmptyView icon='document-text-outline' title='No verified reports yet' subtitle='Reviewed reports will appear here.' />
                    </Card>
                )}
            </YStack>
        </ScrollView>
    );
}
