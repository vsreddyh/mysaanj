import { useMemo } from 'react';
import { YStack, XStack, Text, Button } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';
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

export default function ReportCardD({ navigation, report }) {
    const date = useMemo(() => formatDate(report?.dateOfReport), [report]);
    if (!report) return null;
    return (
        <Button
            backgroundColor='white'
            borderColor='$line'
            borderWidth={1}
            borderRadius={20}
            marginTop={12}
            width='92%'
            padding={16}
            pressStyle={{ opacity: 0.94, scale: 0.99 }}
            animation='fast'
            onPress={() => navigation.navigate('DReport', { data: report })}
        >
            <YStack flex={1} width='100%'>
            <XStack alignItems='center' justifyContent='space-between'>
                <YStack flex={1} marginRight={8}>
                    <Text fontSize={11} fontWeight='800' letterSpacing={1} textTransform='uppercase' color='$faint'>
                        Patient
                    </Text>
                    <Text fontSize={16.5} fontWeight='800' color='$ink' marginTop={2} numberOfLines={1}>
                        {report.patient}
                    </Text>
                </YStack>
                <SeverityBadge value={report.severity} compact />
            </XStack>

            <XStack alignItems='center' marginTop={12} gap={12}>
                <XStack flex={1} alignItems='center' marginRight={8} gap={6}>
                    <Ionicons name='business-outline' size={14} color='#64748B' />
                    <Text fontSize={12.5} fontWeight='600' color='#475569' numberOfLines={1}>
                        {report.oldAgeHomeName || 'Old-age home'}
                    </Text>
                </XStack>
                <XStack alignItems='center' gap={6}>
                    <Ionicons name='calendar-outline' size={14} color='#64748B' />
                    <Text fontSize={12.5} fontWeight='700' color='#475569'>{date}</Text>
                </XStack>
            </XStack>

            <XStack
                alignItems='center'
                justifyContent='space-between'
                marginTop={12}
                paddingTop={12}
                borderTopColor='$canvas'
                borderTopWidth={1}
            >
                <Text fontSize={13} fontWeight='800' color='$tealBrand'>Open for review</Text>
                <YStack width={32} height={32} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$tealSoft'>
                    <Ionicons name='arrow-forward' size={16} color='#0F766E' />
                </YStack>
            </XStack>
            </YStack>
        </Button>
    );
}
