import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { YStack, XStack, Text, Button } from 'tamagui';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';
import { SeverityBadge } from './ui';

function formatDate(dat) {
    try {
        const date = new Date(dat);
        if (Number.isNaN(date.getTime())) return '—';
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
    } catch {
        return '—';
    }
}

export default function ReportCard({ navigation, reportid }) {
    const [data, setdata] = useState(null);
    const [loadError, setLoadError] = useState(false);
    // Refetch on focus, not just mount: report docs can change
    // server-side (verified by doctor, file replaced) while this card
    // stays mounted underneath the detail screens. Skipped while
    // unfocused so BACK-navigation doesn't fire background refetches.
    const isFocused = useIsFocused();

    useEffect(() => {
        if (!isFocused) return;
        let cancelled = false;
        setLoadError(false);
        async function f1(id) {
            try {
                const response = await api.get(`/en/getreport?id=${id}`);
                if (!cancelled) setdata(response.data);
            } catch (error) {
                console.log(error);
                if (!cancelled) setLoadError(true);
            }
        }
        f1(reportid);
        return () => {
            cancelled = true;
        };
    }, [reportid, isFocused]);

    if (loadError && !data) {
        return (
            <XStack
                width='100%'
                backgroundColor='$dangerSoft'
                borderColor='#FECACA'
                borderWidth={1}
                borderRadius={14}
                paddingHorizontal={16}
                paddingVertical={14}
                marginTop={10}
                alignItems='center'
                gap={8}
            >
                <Ionicons name='alert-circle-outline' size={18} color='#DC2626' />
                <Text fontSize={13} fontWeight='600' color='#991B1B'>Could not load report.</Text>
            </XStack>
        );
    }

    if (!data) {
        return (
            <XStack
                width='100%'
                backgroundColor='white'
                borderColor='$line'
                borderWidth={1}
                borderRadius={14}
                paddingHorizontal={16}
                paddingVertical={16}
                marginTop={10}
                alignItems='center'
                gap={10}
            >
                <ActivityIndicator size='small' color='#1D4ED8' />
                <Text fontSize={13} color='$muted' fontWeight='600'>Loading report…</Text>
            </XStack>
        );
    }

    const reviewed = Boolean(data.doctor);

    return (
        <>
            {loadError && (
                <XStack
                    width='100%'
                    backgroundColor='$amberSoft'
                    borderColor='#FDE68A'
                    borderWidth={1}
                    borderRadius={14}
                    paddingHorizontal={16}
                    paddingVertical={10}
                    marginTop={10}
                    alignItems='center'
                    gap={8}
                >
                    <Ionicons name='time-outline' size={15} color='#B45309' />
                    <Text fontSize={12.5} fontWeight='700' color='#92400E'>
                        Could not refresh. Showing last known report.
                    </Text>
                </XStack>
            )}
        <Button
            width='100%'
            backgroundColor='white'
            borderColor='$line'
            borderWidth={1}
            borderRadius={14}
            padding={16}
            marginTop={10}
            pressStyle={{ opacity: 0.94 }}
            onPress={() => navigation.navigate('Report', { data })}
        >
            <YStack flex={1} width='100%'>
            <XStack alignItems='center' justifyContent='space-between'>
                <SeverityBadge value={data.severity} compact />
                <XStack alignItems='center' gap={5}>
                    <Ionicons name='calendar-outline' size={13} color='#64748B' />
                    <Text fontSize={12.5} fontWeight='700' color='#475569'>
                        {formatDate(data.dateOfReport)}
                    </Text>
                </XStack>
            </XStack>
            <XStack alignItems='center' justifyContent='space-between' marginTop={10}>
                <XStack alignItems='center' flex={1} marginRight={8} gap={6}>
                    {reviewed ? (
                        <>
                            <Ionicons name='checkmark-circle' size={15} color='#16A34A' />
                            <Text fontSize={12.5} fontWeight='600' color='#475569' numberOfLines={1}>
                                Dr. {data.doctor}
                            </Text>
                        </>
                    ) : (
                        <>
                            <Ionicons name='time-outline' size={15} color='#D97706' />
                            <Text fontSize={12.5} fontWeight='700' color='$amberBrand'>
                                Awaiting review
                            </Text>
                        </>
                    )}
                </XStack>
                <Ionicons name='chevron-forward' size={17} color='#94A3B8' />
            </XStack>
            </YStack>
        </Button>
        </>
    );
}
