import { useEffect, useState } from 'react';
import {
    View,
    Text,
    Image,
    ScrollView,
    TouchableOpacity,
    TextInput,
    TouchableWithoutFeedback,
} from 'react-native';
import ReportCard from '../components/ReportCard.jsx';
import Disclaimer from '../components/Disclaimer';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
export default function ReviewReport({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Doctor');
    // Edge-to-edge (Android 15+): the system nav bar covers the bottom of
    // the screen. Bottom inset padding both lifts the content and makes it
    // scrollable, so SUBMIT can be scrolled above the nav bar.
    const insets = useSafeAreaInsets();
    const { data } = route.params ?? {};
    const [patient, setpatient] = useState(true);
    const [DOB, setDOB] = useState(null);
    const [reportdata, setreportdata] = useState(null);
    const [showprecautions, setshowprecautions] = useState(true);
    const [showpossiblediseases, setshowpossiblediseases] = useState(true);
    const [note, setnote] = useState('');
    const [showwarning, setshowwarnig] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    const [loadError, setLoadError] = useState(null);
    // Return to the list the doctor came from. navigate('Doctor') would push
    // a duplicate list on top of DReport, so BACK lands back on the
    // just-reviewed report (#50). A deep link can open DReport with nothing
    // below it, where goBack() is a silent no-op - fall back to replacing
    // with the list so the user is never stranded.
    const goBackToDoctorList = () => {
        if (navigation.canGoBack()) {
            navigation.goBack();
        } else {
            navigation.replace('Doctor');
        }
    };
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
                const response1 = await api.get(
                    `/en/getreport?id=${data._id}`
                );
                console.log(response1.data);
                setreportdata(response1.data);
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
    async function review() {
        setshowwarnig(false);
        setSubmitError(null);
        if (note.trim() === '') {
            setshowwarnig(true);
            return;
        }
        try {
            const response = await api.post(
                `/en/reviewreport`,
                { id: reportdata._id, note: note }
            );
            if (response.data === 'reviewed') {
                goBackToDoctorList();
            } else {
                console.log('review failed', response.data);
                setSubmitError('Could not submit the review. Try again.');
            }
        } catch (error) {
            console.error(error);
            setSubmitError('Could not submit the review. Try again.');
        }
    }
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
    if (!ready) {
        return null;
    }
    return (
        patient &&
        reportdata && (
            <ScrollView
                contentContainerStyle={{
                    flexGrow: 1,
                    alignItems: 'center',
                    paddingBottom: insets.bottom + 24,
                }}
                // The note field opens the keyboard; without this the first
                // SUBMIT tap only dismisses the keyboard and never submits.
                keyboardShouldPersistTaps='handled'
                className='w-screen pl-2'
            >
                <View className='w-full ml-5 mt-2'>
                    <TouchableOpacity onPress={goBackToDoctorList}>
                        <Image source={require('../assets/leftarrow.png')} />
                    </TouchableOpacity>
                </View>
                <View className='w-[75%] flex'>
                    <Text className='text-base'>Name:-</Text>
                    <Text className='text-xl'>{reportdata.patient}</Text>
                </View>
                <View className='w-[75%] flex-row mt-4 justify-between'>
                    <Text className='text-lg'>Age:- {DOB}</Text>
                    <Text className='text-lg'>
                        Blood Group:- {patient.bloodGroup}
                    </Text>
                </View>
                <View className='w-[75%] flex-row mt-4 justify-between'>
                    <Text className='text-lg'>Weight:-{patient.weight}Kg</Text>
                    <Text className='text-lg  font-medium'>
                        Gender:- {patient.gender}
                    </Text>
                </View>
                <View className='w-[75%] mt-4'>
                    <Text className='text-lg'>
                        Severity (experimental AI estimate):- {reportdata.severity}
                    </Text>
                </View>
                <Disclaimer text={reportdata.disclaimer} />
                <TouchableOpacity className="h-20 flex justify-center items-center bg-zinc-300 w-[80%] rounded-2xl" onPress={()=>navigation.navigate('Pdf',{fileId:reportdata.file})}>
                    <Text>Click here to view the Medical Report</Text>
                </TouchableOpacity>
                <View className='w-full mt-4 ml-24'>
                    <Text className='text-xl font-medium'>Summary</Text>
                </View>
                {reportdata && (
                    <View className='w-[75%] mt-3 px-2'>
                        <Text className='text-base'>{reportdata.summary}</Text>
                    </View>
                )}
                <View className='w-full flex-row items-center justify-around mt-4'>
                    <Text className='text-xl font-medium'>Precautions</Text>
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
                        {(reportdata.precautions || []).map((precaution, index) => (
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
                        {(reportdata.possibleDiseases || []).map((disease, index) => (
                            <Text key={index} className='text-base'>
                                {disease}
                            </Text>
                        ))}
                    </View>
                )}
                <View className='w-full mt-4 ml-24'>
                    <Text className='text-xl font-medium'>Doctor's Note</Text>
                </View>
                <View className='h-60 border border-black w-72'>
                    <TextInput
                        className='pl-2'
                        placeholder='Enter your review here'
                        onChangeText={(text) => {
                            setnote(text);
                            setshowwarnig(false);
                            setSubmitError(null);
                        }}
                    />
                </View>
                {showwarning && (
                    <Text className='text-red-500 font-bold'>
                        You must write review
                    </Text>
                )}
                {submitError && (
                    <Text className='text-red-500 font-bold'>
                        {submitError}
                    </Text>
                )}
                <TouchableWithoutFeedback onPress={review}>
                    <Text className='bg-blue-600 p-2 mt-3 ml-52 h-10 mb-3 text-white text-xl'>
                        SUBMIT
                    </Text>
                </TouchableWithoutFeedback>
            </ScrollView>
        )
    );
}
