import { useEffect, useState } from 'react';
import { YStack, XStack, Text, Input, Button } from 'tamagui';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import { showMessage } from './feedback';
import { Card } from './ui';

function Label({ children }) {
    return (
        <Text fontSize={12} fontWeight='800' letterSpacing={1} textTransform='uppercase' color='$muted' marginBottom={8}>
            {children}
        </Text>
    );
}

export default function PatientForm({ setinfo, save, setsave, info, setok }) {
    const [date, setDate] = useState(new Date());
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!save) return;
        const trimmedName = (info.name || '').trim();
        if (trimmedName.length <= 3) {
            showMessage('Name should be longer than 3 characters.');
            setsave(false);
            return;
        }
        const ageYears = new Date().getFullYear() - new Date(info.DOB).getFullYear();
        if (!(ageYears > 40)) {
            showMessage('Resident age should be above 40 years.');
            setsave(false);
            return;
        }
        if (info.chronics == null) {
            setinfo((prev) => ({ ...prev, chronics: 'None' }));
        }
        if (info.Medications == null) {
            setinfo((prev) => ({ ...prev, Medications: 'None' }));
        }
        if (info.weight && !isNaN(info.weight) && parseInt(info.weight, 10) > 15) {
            setok(true);
        } else {
            showMessage('Weight should be a number greater than 15 kg.');
            setsave(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [save]);

    const formatDate = (d) => {
        const dt = new Date(d);
        const day = String(dt.getDate()).padStart(2, '0');
        const month = String(dt.getMonth() + 1).padStart(2, '0');
        const year = dt.getFullYear();
        return `${day}/${month}/${year}`;
    };

    return (
        <YStack width='100%' alignItems='center' marginTop={8} paddingBottom={32}>
            <Card width='92%' marginTop={16} padding={20}>
                <Label>Full name</Label>
                <XStack alignItems='center' borderRadius={14} borderColor='$line' borderWidth={1} backgroundColor='#F8FAFC' paddingHorizontal={14} marginBottom={20} gap={10}>
                    <Ionicons name='person-outline' size={18} color='#94A3B8' />
                    <Input backgroundColor='transparent' borderWidth={0} flex={1} paddingVertical={13} fontSize={15} color='$ink' placeholder='e.g. Ramesh Gupta' value={info.name} onChangeText={(text) => setinfo((prev) => ({ ...prev, name: text }))} />
                </XStack>

                <XStack justifyContent='space-between' gap={12}>
                    <YStack flex={1}>
                        <Label>Date of birth</Label>
                        <Button
                            flexDirection='row'
                            alignItems='center'
                            justifyContent='space-between'
                            borderRadius={14}
                            borderColor='$line'
                            borderWidth={1}
                            backgroundColor='#F8FAFC'
                            paddingHorizontal={14}
                            paddingVertical={13}
                            pressStyle={{ opacity: 0.8 }}
                            onPress={() => setOpen(true)}
                        >
                            <Text fontSize={14.5} color='$ink' fontWeight='600'>
                                {formatDate(info.DOB)}
                            </Text>
                            <Ionicons name='calendar-outline' size={18} color='#1D4ED8' />
                            {open && (
                                <DateTimePicker
                                    mode='date'
                                    display='calendar'
                                    value={date}
                                    maximumDate={new Date()}
                                    onChange={(event, selectedDate) => {
                                        setOpen(false);
                                        if (!selectedDate) return;
                                        setDate(selectedDate);
                                        setinfo((prev) => ({ ...prev, DOB: selectedDate }));
                                    }}
                                />
                            )}
                        </Button>
                    </YStack>
                    <YStack flex={1}>
                        <Label>Gender</Label>
                        <YStack borderRadius={14} borderColor='$line' borderWidth={1} backgroundColor='#F8FAFC' height={52} justifyContent='center' overflow='hidden'>
                            <Picker
                                selectedValue={info.gender}
                                onValueChange={(itemValue) => setinfo((prev) => ({ ...prev, gender: itemValue }))}
                            >
                                <Picker.Item label='Male' value='M' />
                                <Picker.Item label='Female' value='F' />
                            </Picker>
                        </YStack>
                    </YStack>
                </XStack>

                <XStack justifyContent='space-between' gap={12} marginTop={20}>
                    <YStack flex={1}>
                        <Label>Blood group</Label>
                        <YStack borderRadius={14} borderColor='$line' borderWidth={1} backgroundColor='#F8FAFC' height={52} justifyContent='center' overflow='hidden'>
                            <Picker
                                selectedValue={info.bloodGroup}
                                onValueChange={(itemValue) => setinfo((prev) => ({ ...prev, bloodGroup: itemValue }))}
                            >
                                <Picker.Item label='AB+' value='AB+' />
                                <Picker.Item label='AB-' value='AB-' />
                                <Picker.Item label='A+' value='A+' />
                                <Picker.Item label='A-' value='A-' />
                                <Picker.Item label='B+' value='B+' />
                                <Picker.Item label='B-' value='B-' />
                                <Picker.Item label='O+' value='O+' />
                                <Picker.Item label='O-' value='O-' />
                            </Picker>
                        </YStack>
                    </YStack>
                    <YStack flex={1}>
                        <Label>Weight (kg)</Label>
                        <XStack alignItems='center' borderRadius={14} borderColor='$line' borderWidth={1} backgroundColor='#F8FAFC' paddingHorizontal={14} height={52} gap={8}>
                            <Input backgroundColor='transparent' borderWidth={0} flex={1} fontSize={15} color='$ink' placeholder='e.g. 68' keyboardType='numeric' value={info.weight} onChangeText={(text) => setinfo((prev) => ({ ...prev, weight: text }))} />
                            <Text fontSize={13} fontWeight='800' color='$faint'>kg</Text>
                        </XStack>
                    </YStack>
                </XStack>
            </Card>

            <Card width='92%' marginTop={12} padding={20}>
                <XStack alignItems='center' marginBottom={8} gap={10}>
                    <YStack width={36} height={36} alignItems='center' justifyContent='center' borderRadius={12} backgroundColor='#EFF6FF'>
                        <Ionicons name='fitness-outline' size={17} color='#1D4ED8' />
                    </YStack>
                    <Text fontSize={14.5} fontWeight='800' color='$ink'>Chronic conditions</Text>
                </XStack>
                <YStack borderRadius={14} backgroundColor='#F8FAFC' borderColor='$line' borderWidth={1} padding={12} minHeight={96}>
                    <Input backgroundColor='transparent' borderWidth={0} multiline fontSize={14} color='$ink' minHeight={72} placeholder='e.g. Diabetes, Hypertension, Asthma…' value={info.chronics} onChangeText={(text) => setinfo((prev) => ({ ...prev, chronics: text }))} />
                </YStack>

                <XStack alignItems='center' marginBottom={8} marginTop={20} gap={10}>
                    <YStack width={36} height={36} alignItems='center' justifyContent='center' borderRadius={12} backgroundColor='$okSoft'>
                        <Ionicons name='medkit-outline' size={17} color='#15803D' />
                    </YStack>
                    <Text fontSize={14.5} fontWeight='800' color='$ink'>Current medications</Text>
                </XStack>
                <YStack borderRadius={14} backgroundColor='#F8FAFC' borderColor='$line' borderWidth={1} padding={12} minHeight={96}>
                    <Input backgroundColor='transparent' borderWidth={0} multiline fontSize={14} color='$ink' minHeight={72} placeholder='e.g. Metformin 500mg, morning…' value={info.Medications} onChangeText={(text) => setinfo((prev) => ({ ...prev, Medications: text }))} />
                </YStack>
            </Card>

            <XStack width='92%' marginTop={12} borderRadius={14} backgroundColor='#EFF6FF' borderColor='#BFDBFE' borderWidth={1} paddingHorizontal={16} paddingVertical={14} gap={8}>
                <Ionicons name='information-circle' size={18} color='#1D4ED8' style={{ marginTop: 1 }} />
                <Text flex={1} fontSize={12.5} color='#1E40AF' fontWeight='600'>
                    This home cares for seniors — residents must be older than 40. Double-check the birth date.
                </Text>
            </XStack>
        </YStack>
    );
}
