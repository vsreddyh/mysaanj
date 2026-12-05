import { View, Text, TouchableOpacity } from 'react-native';
import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
export default function PatientCard({ patientinfo, navigation, initialInfo }) {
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
    useEffect(() => {
        // When the list screen already fetched this card for search
        // filtering, reuse it instead of issuing a second GET per card.
        if (initialInfo) {
            settotinfo(initialInfo);
            const f = new Date(initialInfo.DOB);
            if (!Number.isNaN(f.getTime())) {
                setage(new Date().getFullYear() - f.getFullYear());
            }
            return;
        }
        let cancelled = false;
        async function x() {
            try {
                const response = await api.get(
                    `/en/getpatientcard?id=${patientinfo}`
                );
                if (cancelled) {
                    return;
                }
                settotinfo(response.data);
                const f = new Date(response.data.DOB);
                setage(new Date().getFullYear() - f.getFullYear());
            } catch (error) {
                console.log(error);
                if (!cancelled) {
                    setLoadError(true);
                }
            }
        }
        x();
        return () => {
            cancelled = true;
        };
    }, [patientinfo, initialInfo]);
    if (loadError) {
        return (
            <View className='flex justify-around mt-2 items-center bg-zinc-300 rounded-3xl w-[85%] h-fit py-4'>
                <Text className='text-xs'>Failed to load patient.</Text>
            </View>
        );
    }
    return (
        totinfo && (
            <TouchableOpacity
                className='flex justify-around mt-2 items-center bg-zinc-300 rounded-3xl w-[85%] h-fit'
                onPress={() =>
                    navigation.navigate('Patient', { info: totinfo })
                }
            >
                <View className='flex-row w-[95%] h-fit ml-7 mt-2 mb-1'>
                    <Text className='text-xs'>Name:- {totinfo.name}</Text>
                </View>
                <View className='flex-row w-[95%] h-fit justify-around mt-1 mb-1'>
                    <Text className='text-xs'>Age:- {age}</Text>
                    <Text className='text-xs'>Gender:- {totinfo.gender}</Text>
                    <Text className='text-xs'>
                        Blood Group:- {totinfo.bloodGroup}
                    </Text>
                </View>
                <View className='flex-row w-[95%] h-fit justify-around mt-1 mb-2'>
                    <Text className='text-xs text-green-600'>
                        Verified Reports:-{(totinfo.verifiedreports || []).length}
                    </Text>
                    <Text className='text-xs text-red-600'>
                        Unverified Reports:-{(totinfo.unverifiedreports || []).length}
                    </Text>
                </View>
            </TouchableOpacity>
        )
    );
}
