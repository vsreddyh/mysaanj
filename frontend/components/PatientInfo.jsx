import { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    Image,
    ScrollView,
    TouchableOpacity,
    TextInput,
    RefreshControl,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import ReportCard from './ReportCard';
import { showMessage } from './feedback';
import { api } from '../api/client';
export default function PatientInfo({ navigation, info, ready }) {
    const [data, setdata] = useState(info);
    const [date, setdate] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshFailed, setRefreshFailed] = useState(false);
    const [editingField, setEditingField] = useState(null);
    const [draftValue, setDraftValue] = useState('');
    const [saving, setSaving] = useState(false);
    const isFocused = useIsFocused();

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => {
            setRefreshing(false);
        }, 2000);
    }, []);
    useEffect(() => {
        if (!ready) {
            return;
        }
        async function function1() {
            if (!info) {
                return;
            }
            try {
                const response = await api.get(
                    `/en/getpatient?id=${info._id}`
                );
                setdata(response.data);
                setRefreshFailed(false);
                const x = new Date();
                const y = new Date(response.data.DOB);
                setdate(x.getFullYear() - y.getFullYear());
            } catch (error) {
                console.error(error);
                setRefreshFailed(true);
            }
        }
        function1();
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
        if (!data?._id || editingField === null) {
            return;
        }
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
            showMessage(
                'Could not save. Try again.'
            );
        } finally {
            setSaving(false);
        }
    };

    const renderEditableSection = (label, field) => (
        <View>
            <View className='w-[75%] flex-row mt-4 justify-between'>
                <Text className='text-lg'>{label}:-</Text>
                <TouchableOpacity
                    onPress={() => startEditing(field)}
                    accessibilityRole='button'
                    accessibilityLabel={`Edit ${label}`}
                >
                    <Image source={require('../assets/edit.png')} />
                </TouchableOpacity>
            </View>
            {editingField === field ? (
                <View className='w-[75%] mt-2 rounded-2xl bg-zinc-200 p-2'>
                    <TextInput
                        className='w-full min-h-[60px] text-base text-black'
                        multiline={true}
                        value={draftValue}
                        onChangeText={setDraftValue}
                        placeholder={`Enter ${label.toLowerCase()}`}
                        accessibilityLabel={`${label} input`}
                    />
                    <View className='flex-row justify-end mt-2'>
                        <TouchableOpacity
                            onPress={cancelEditing}
                            disabled={saving}
                            accessibilityRole='button'
                            accessibilityLabel='Cancel editing'
                            className='px-4 py-2'
                        >
                            <Text className='text-base'>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={saveEditing}
                            disabled={saving}
                            accessibilityRole='button'
                            accessibilityLabel={`Save ${label}`}
                            className='px-4 py-2'
                        >
                            <Text className='text-base font-bold text-blue-700'>
                                {saving ? 'Saving…' : 'Save'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View className='flex w-[75%] ml-8'>
                    <Text className='text-base'>
                        {(data[field] || '').trim() ? data[field] : '—'}
                    </Text>
                </View>
            )}
        </View>
    );
    return (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            className='w-screen pl-2'
        >
            {refreshFailed && (
                <View className='w-[75%] mt-2 p-2 bg-red-100 rounded-lg'>
                    <Text className='text-red-700'>
                        Could not refresh patient data. Showing last known
                        info.
                    </Text>
                </View>
            )}
            <View className='w-full ml-5 mt-2'>
                <TouchableOpacity
                    onPress={() => navigation.navigate('Caretaker')}
                >
                    <Image source={require('../assets/leftarrow.png')} />
                </TouchableOpacity>
            </View>
            <View className='w-[75%] flex'>
                <Text className='text-base'>Name:-</Text>
                <Text className='text-xl'>{data.name}</Text>
            </View>
            <View className='w-[75%] flex-row mt-4 justify-between'>
                <Text className='text-lg'>Age:- {date}</Text>
                <Text className='text-lg'>Blood Group:- {data.bloodGroup}</Text>
            </View>
            <View className='w-[75%] flex-row mt-4 justify-between'>
                <Text className='text-lg'>Weight:-{data.weight}Kg</Text>
                <Text className='text-lg'>Gender:- {data.gender}</Text>
            </View>
            <View className='w-[75%] flex-row mt-4 justify-between items-center'>
                <Text className='text-lg'>Phone:-{data.phone}</Text>
            </View>
            {renderEditableSection('Known Health Conditions', 'chronics')}
            {renderEditableSection('Current Medications', 'Medications')}
            <View className='flex w-[75%] mt-6'>
                <Text className='text-lg'>Unverified Reports</Text>
                {data.unverifiedreports &&
                data.unverifiedreports.length !== 0 ? (
                    <View className='w-full'>
                        {data.unverifiedreports.map((reportid, index) => (
                            <ReportCard
                                key={index}
                                reportid={reportid}
                                navigation={navigation}
                            />
                        ))}
                    </View>
                ) : (
                    <View className='w-full flex justify-center h-20 border items-center'>
                        <Text>None</Text>
                    </View>
                )}
            </View>
            <View className='flex w-[75%] mb-6'>
                <Text className='text-lg'>Verified Reports</Text>
                {data.verifiedreports && data.verifiedreports.length !== 0 ? (
                    <View className='w-full'>
                        {data.verifiedreports.map((reportid, index) => (
                            <ReportCard
                                key={index}
                                reportid={reportid}
                                navigation={navigation}
                            />
                        ))}
                    </View>
                ) : (
                    <View className='w-full flex justify-center h-20 border items-center'>
                        <Text>None</Text>
                    </View>
                )}
            </View>
        </ScrollView>
    );
}
