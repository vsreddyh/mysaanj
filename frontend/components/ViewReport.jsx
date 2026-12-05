import { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity } from 'react-native';
import ReportCard from './ReportCard';
import Disclaimer from './Disclaimer';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
export default function ViewReport({ navigation, route }) {
    const ready = useRequireSession(navigation);
    const { data } = route.params ?? {};
    const [patient, setpatient] = useState(null);
    const [DOB, setDOB] = useState(null);
    const [showprecautions, setshowprecautions] = useState(false);
    const [showprescription, setprescription] = useState(false);
    const [showpossiblediseases, setshowpossiblediseases] = useState(false);
    const [loadError, setLoadError] = useState(null);
    useEffect(() => {
        if (!ready) {
            return;
        }
        async function f1() {
            if (!data) {
                setLoadError('No report selected.');
                return;
            }
            try {
                const response = await api.get(
                    `/en/getpatient?id=${data.patientId}`
                );
                setpatient(response.data);
                const D = new Date();
                const C = new Date(response.data.DOB);
                setDOB(D.getFullYear() - C.getFullYear());
            } catch (error) {
                console.error(error);
                setLoadError('Failed to load the report. Try again.');
            }
        }
        f1();
    }, [ready, data]);
    if (!ready) {
        return null;
    }
    if (loadError) {
        return (
            <View className='flex-1 items-center justify-center'>
                <Text>{loadError}</Text>
                <TouchableOpacity onPress={() => navigation.replace('Home')}>
                    <Text className='text-blue-600 mt-2'>Go home</Text>
                </TouchableOpacity>
            </View>
        );
    }
    return (
        patient &&
        data && (
            <ScrollView
                contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
                className='w-screen pl-2'
            >
                <View className='w-full ml-5 mt-2'>
                    <TouchableOpacity
                        onPress={() =>
                            navigation.navigate('Patient', { info: patient })
                        }
                    >
                        <Image source={require('../assets/leftarrow.png')} />
                    </TouchableOpacity>
                </View>
                <View className='w-[75%] flex'>
                    <Text className='text-base'>Name:-</Text>
                    <Text className='text-xl'>{data.patient}</Text>
                </View>
                <View className='w-[75%] flex-row mt-4 justify-between'>
                    <Text className='text-lg'>Age:- {DOB}</Text>
                    <Text className='text-lg'>
                        Blood Group:- {patient.bloodGroup}
                    </Text>
                </View>
                <View className='w-[75%] flex-row mt-4 justify-between'>
                    <Text className='text-lg'>Weight:-{patient.weight}Kg</Text>
                    <Text className='text-lg'>Gender:- {patient.gender}</Text>
                </View>
                <View className='w-[75%] mt-4'>
                    <Text className='text-lg'>
                        Severity (experimental AI estimate):- {data.severity}
                    </Text>
                </View>
                <Disclaimer text={data.disclaimer} />
                <TouchableOpacity className="h-20 flex justify-center items-center bg-zinc-300 w-[80%] rounded-2xl" onPress={()=>navigation.navigate('Pdf',{fileId:data.file})}>
                    <Text>Click here to view the Medical Report</Text>
                </TouchableOpacity>
                <View className='w-full mt-4 ml-24'>
                    <Text className='text-xl font-medium'>Summary</Text>
                </View>
                {data && (
                    <View className='w-[75%] mt-3 px-2'>
                        <Text className='text-base'>{data.summary}</Text>
                    </View>
                )}
                <View className='w-full flex-row items-center justify-around mt-4'>
                    <Text className='text-xl'>Precautions</Text>
                    <TouchableOpacity
                        className='h-fit w-fit'
                        onPress={() => setshowprecautions(!showprecautions)}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        accessibilityRole='button'
                        accessibilityLabel='Toggle precautions'
                    >
                        <Image
                            source={
                                showprecautions
                                    ? require('../assets/b_arrow_up.png')
                                    : require('../assets/b_arrow_down.png')
                            }
                        />
                    </TouchableOpacity>
                </View>
                {showprecautions && (
                    <View className='w-[75%] mt-3 px-2'>
                        {(data.precautions || []).map((precaution, index) => (
                            <Text key={index} className='text-base'>
                                {precaution}
                            </Text>
                        ))}
                    </View>
                )}
                <View className='w-full flex-row items-center justify-around mt-4'>
                    <Text className='text-xl font-medium'>
                        Possible Diseases
                    </Text>
                    <TouchableOpacity
                        className='h-fit w-fit'
                        onPress={() =>
                            setshowpossiblediseases(!showpossiblediseases)
                        }
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        accessibilityRole='button'
                        accessibilityLabel='Toggle possible diseases'
                    >
                        <Image
                            source={
                                showpossiblediseases
                                    ? require('../assets/b_arrow_up.png')
                                    : require('../assets/b_arrow_down.png')
                            }
                        />
                    </TouchableOpacity>
                </View>
                {showpossiblediseases && (
                    <View className='w-[75%] mt-3 px-2'>
                        {(data.possibleDiseases || []).map((disease, index) => (
                            <Text key={index} className='text-base'>
                                {disease}
                            </Text>
                        ))}
                    </View>
                )}
                {data.doctorNotes && (
                    <>
                        <View className='w-full flex-row items-center justify-around mt-4'>
                            <Text className='text-xl'>Prescription</Text>
                            <TouchableOpacity
                                className='h-fit w-fit'
                                onPress={() =>
                                    setprescription(!showprescription)
                                }
                                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                                accessibilityRole='button'
                                accessibilityLabel='Toggle prescription'
                            >
                                <Image
                                    source={
                                        showprescription
                                            ? require('../assets/b_arrow_up.png')
                                            : require('../assets/b_arrow_down.png')
                                    }
                                />
                            </TouchableOpacity>
                        </View>
                        {showprescription && (
                            <View className='w-[75%] mt-3 px-2'>
                                <Text className='text-base'>
                                    {data.doctorNotes}
                                </Text>
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        )
    );
}
