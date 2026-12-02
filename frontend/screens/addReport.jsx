import {
    View,
    Text,
    Image,
    TouchableOpacity,
    ToastAndroid,
} from 'react-native';
import { WaveIndicator } from 'react-native-indicators';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from '../api/client';
import { useRequireSession } from '../api/useRequireSession';
import { useEffect, useState } from 'react';
export default function NewReport({ navigation, route }) {
    const ready = useRequireSession(navigation, 'Caretaker');
    const { info } = route.params ?? {};
    const [id, setid] = useState(info?._id);
    const [name, setname] = useState(info?.name);
    const [base64, setbase64] = useState(null);
    const [loading, setloading] = useState(false);
    useEffect(() => {
        setid(info?._id);
        setname(info?.name);
    }, [info]);

    const convertFileToBase64 = async (uri) => {
        if (!uri) {
            throw new Error('Invalid file URI provided');
        }

        console.log(uri);

        try {
            // Define the local path where you want to copy the file
            const fileName = uri.split('/').pop(); // Extracts the file name from the URI
            const destUri = `${FileSystem.documentDirectory}${fileName}`;

            // Copy the file from the content URI to the app's local file system
            await FileSystem.copyAsync({
                from: uri,
                to: destUri,
            });

            // Read the file and convert it to Base64
            const base64String = await FileSystem.readAsStringAsync(destUri, {
                encoding: FileSystem.EncodingType.Base64,
            });

            return base64String;
        } catch (error) {
            console.error('Error converting file to Base64:', error);
        }
    };

    const pickDocument = async () => {
        const options = {
            type: 'application/pdf',
            copyToCacheDirectory: false,
        };

        let result;
        try {
            result = await DocumentPicker.getDocumentAsync(options);
            console.log(result);
        } catch (err) {
            console.error('Error picking document:', err);
            ToastAndroid.showWithGravity(
                'Could not open the document picker',
                ToastAndroid.SHORT,
                ToastAndroid.CENTER
            );
            return;
        }

        if (result.canceled === false) {
            const uri = result.assets[0].uri;
            try {
                const base64String = await convertFileToBase64(uri);
                if (!base64String) {
                    throw new Error('Empty conversion result');
                }
                setbase64(base64String);
            } catch (err) {
                console.error('Error converting file to Base64:', err);
                ToastAndroid.showWithGravity(
                    'Could not read the file. Try again',
                    ToastAndroid.SHORT,
                    ToastAndroid.CENTER
                );
            }
        }
    };
    const submitreport = async () => {
        if (!id) {
            ToastAndroid.showWithGravity(
                'No patient selected',
                ToastAndroid.SHORT,
                ToastAndroid.CENTER
            );
            return;
        }
        setloading(true);
        try {
            const response = await api.post(
                '/en/upload',
                {
                    file: base64,
                    filename: 'Report',
                    patientId: id,
                    name: name,
                }
            );
            setloading(false);
            if (response.data?.data === true) {
                navigation.navigate('Patient', { info: info });
            } else {
                setbase64(null);
                ToastAndroid.showWithGravity(
                    'Invalid File.Try again',
                    ToastAndroid.SHORT,
                    ToastAndroid.CENTER
                );
            }
        } catch (error) {
            console.error(error);
            setloading(false);
            ToastAndroid.showWithGravity(
                'Upload failed. Try again',
                ToastAndroid.SHORT,
                ToastAndroid.CENTER
            );
        }
    };
    if (!ready) {
        return null;
    }
    if (!info) {
        return (
            <View className='flex-1 items-center justify-center'>
                <Text>No patient selected.</Text>
                <TouchableOpacity onPress={() => navigation.replace('Home')}>
                    <Text className='text-blue-600 mt-2'>Go home</Text>
                </TouchableOpacity>
            </View>
        );
    }
    return (
        <View className='flex h-screen w-screen px-7 py-6'>
            <TouchableOpacity
                className='w-fit h-fit'
                onPress={() => navigation.navigate('Patient', { info: info })}
            >
                <Image source={require('../assets/leftarrow.png')} />
            </TouchableOpacity>
            <View className='flex items-center'>
                {loading ? (
                    <View className='h-56 flex items-center'>
                        {/* <BarIndicator /> */}
                        <WaveIndicator size={180} color='rgb(0,102,255)' />
                        <Text className='w-[80%]'>
                            Please wait while we upload your report
                        </Text>
                    </View>
                ) : (
                    <>
                        <Text className='mt-10 '>
                            {base64 ? 'Click Submit' : 'Add your Report here'}
                        </Text>
                        <TouchableOpacity
                            className='w-[90%] h-36 bg-zinc-300 flex items-center justify-center'
                            onPress={pickDocument}
                        >
                            <Image
                                source={
                                    base64
                                        ? require('../assets/tick.png')
                                        : require('../assets/upload.png')
                                }
                                className='h-20 w-20'
                            />
                            <Text className='text-white text-2xl font-bold'>
                                {base64 ? 'File selected' : 'Click here'}
                            </Text>
                        </TouchableOpacity>
                        {base64 && (
                            <TouchableOpacity
                                className='bg-blue-600 mt-12 w-16 h-8 flex items-center justify-center'
                                onPress={submitreport}
                            >
                                <Text className='text-white text-lg'>
                                    Submit
                                </Text>
                            </TouchableOpacity>
                        )}
                    </>
                )}
            </View>
        </View>
    );
}
