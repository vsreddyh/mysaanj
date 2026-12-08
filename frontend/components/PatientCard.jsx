import { YStack, XStack, Text, Button } from 'tamagui';
import React, { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api/client';
import { Avatar } from './ui';

export default function PatientCard({ patientinfo, navigation, initialInfo, bulkPending = false }) {
    const [totinfo, settotinfo] = useState(initialInfo || null);
    const [age, setage] = useState(() => {
        if (initialInfo?.DOB) {
            const f = new Date(initialInfo.DOB);
            if (!Number.isNaN(f.getTime())) {
                return new Date().getFullYear() - f.getFullYear();
            }
        }
        return null;
    });
    const [loadError, setLoadError] = useState(false);
    // Same freshness rule as ReportCard: re-resolve on focus so edits
    // made elsewhere (new reports, verified notes) show on return.
    // Skipped while unfocused so BACK-navigation doesn't fire
    // background refetches. NOTE: with initialInfo (the Caretaker path)
    // this re-applies the parent's data; real freshness there comes from
    // the parent bulk fetch in Caretaker.jsx, which is chained off the
    // focus-watched list result (not off focus directly).
    const isFocused = useIsFocused();

    useEffect(() => {
        if (!isFocused) return;
        setLoadError(false);
        if (initialInfo) {
            settotinfo(initialInfo);
            const f = new Date(initialInfo.DOB);
            if (!Number.isNaN(f.getTime())) {
                setage(new Date().getFullYear() - f.getFullYear());
            }
            return;
        }
        // No parent data and the bulk hasn't covered the current list yet
        // (in flight or not yet run): wait for it instead of firing an
        // individual fetch for the same ids. The card renders null until
        // totinfo lands regardless, so this only removes duplicate
        // requests. Once the bulk has published for this list, a
        // still-missing card falls through to its individual fetch below.
        if (bulkPending) return;
        let cancelled = false;
        async function x() {
            try {
                const response = await api.get(`/en/getpatientcard?id=${patientinfo}`);
                if (cancelled) return;
                settotinfo(response.data);
                const f = new Date(response.data.DOB);
                setage(new Date().getFullYear() - f.getFullYear());
            } catch (error) {
                console.log(error);
                if (!cancelled) setLoadError(true);
            }
        }
        x();
        return () => {
            cancelled = true;
        };
    }, [patientinfo, initialInfo, isFocused, bulkPending]);

    if (loadError && !totinfo) {
        return (
            <XStack
                backgroundColor='white'
                borderColor='#FECACA'
                borderWidth={1}
                borderRadius={20}
                marginTop={12}
                width='92%'
                paddingHorizontal={20}
                paddingVertical={16}
                alignItems='center'
                gap={8}
            >
                <Ionicons name='alert-circle-outline' size={20} color='#DC2626' />
                <Text fontSize={13.5} fontWeight='600' color='#991B1B'>
                    Could not load this resident.
                </Text>
            </XStack>
        );
    }
    if (!totinfo) return null;

    const verified = (totinfo.verifiedreports || []).length;
    const unverified = (totinfo.unverifiedreports || []).length;

    return (
        <>
            {loadError && (
                <XStack
                    backgroundColor='$amberSoft'
                    borderColor='#FDE68A'
                    borderWidth={1}
                    borderRadius={14}
                    marginTop={12}
                    width='92%'
                    paddingHorizontal={16}
                    paddingVertical={10}
                    alignItems='center'
                    gap={8}
                >
                    <Ionicons name='time-outline' size={15} color='#B45309' />
                    <Text fontSize={12.5} fontWeight='700' color='#92400E'>
                        Could not refresh. Showing last known info.
                    </Text>
                </XStack>
            )}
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
            onPress={() => navigation.navigate('Patient', { info: totinfo })}
        >
            <YStack flex={1} width='100%'>
            <XStack alignItems='center'>
                <Avatar name={totinfo.name} size={54} tone='blue' />
                <YStack flex={1} marginLeft={14} marginRight={4}>
                    <Text fontSize={16.5} fontWeight='800' color='$ink' numberOfLines={1}>
                        {totinfo.name}
                    </Text>
                    <XStack marginTop={7} flexWrap='wrap' gap={6}>
                        {age != null && (
                            <XStack borderRadius={999} backgroundColor='$canvas' paddingHorizontal={10} paddingVertical={4}>
                                <Text fontSize={12} fontWeight='700' color='#475569'>{age} yrs</Text>
                            </XStack>
                        )}
                        <XStack borderRadius={999} backgroundColor='$canvas' paddingHorizontal={10} paddingVertical={4}>
                            <Text fontSize={12} fontWeight='700' color='#475569'>
                                {totinfo.gender === 'M' ? 'Male' : totinfo.gender === 'F' ? 'Female' : totinfo.gender}
                            </Text>
                        </XStack>
                        <XStack borderRadius={999} backgroundColor='$brandSoft' paddingHorizontal={10} paddingVertical={4}>
                            <Text fontSize={12} fontWeight='800' color='$brand'>{totinfo.bloodGroup}</Text>
                        </XStack>
                    </XStack>
                </YStack>
                <YStack width={36} height={36} alignItems='center' justifyContent='center' borderRadius={18} backgroundColor='$canvas'>
                    <Ionicons name='chevron-forward' size={18} color='#64748B' />
                </YStack>
            </XStack>

            <XStack
                marginTop={14}
                paddingTop={12}
                borderTopColor='$canvas'
                borderTopWidth={1}
            >
                <XStack flex={1} alignItems='center' gap={8}>
                    <YStack width={8} height={8} borderRadius={4} backgroundColor='#16A34A' />
                    <Text fontSize={12.5} fontWeight='800' color='$okBrand'>{verified} verified</Text>
                </XStack>
                <XStack flex={1} alignItems='center' justifyContent='flex-end' gap={8}>
                    <YStack width={8} height={8} borderRadius={4} backgroundColor='#F59E0B' />
                    <Text fontSize={12.5} fontWeight='800' color='$amberBrand'>{unverified} pending</Text>
                </XStack>
            </XStack>
            </YStack>
        </Button>
        </>
    );
}
