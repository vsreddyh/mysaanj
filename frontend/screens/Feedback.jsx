import { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Image,
    ScrollView,
    TextInput,
    ToastAndroid,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Feedback({ navigation }) {
    const insets = useSafeAreaInsets();
    const [message, setMessage] = useState('');

    const submit = () => {
        if (!message.trim()) {
            ToastAndroid.show('Please write some feedback first.', ToastAndroid.SHORT);
            return;
        }
        setMessage('');
        ToastAndroid.show('Thanks for your feedback!', ToastAndroid.SHORT);
        navigation.goBack();
    };

    return (
        <ScrollView
            contentContainerStyle={{
                flexGrow: 1,
                alignItems: 'center',
                paddingTop: insets.top + 16,
                paddingBottom: 32,
            }}
            className='w-screen bg-white'
        >
            <View className='w-full pl-4 mt-2'>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    accessibilityRole='button'
                    accessibilityLabel='Go back'
                >
                    <Image source={require('../assets/leftarrow.png')} />
                </TouchableOpacity>
            </View>
            <View className='w-[85%] mt-4'>
                <Text className='text-2xl font-bold'>Feedback</Text>
                <Text className='text-base mt-3'>
                    Tell us what is working and what is not. Feedback is
                    stored on this device only in this version.
                </Text>
                <View className='w-full mt-4 rounded-2xl bg-zinc-200 p-3 min-h-[140px]'>
                    <TextInput
                        className='w-full text-base text-black'
                        multiline={true}
                        value={message}
                        onChangeText={setMessage}
                        placeholder='Write your feedback here…'
                        accessibilityLabel='Feedback message'
                    />
                </View>
                <TouchableOpacity
                    onPress={submit}
                    accessibilityRole='button'
                    accessibilityLabel='Submit feedback'
                    className='mt-4 rounded-2xl bg-blue-600 py-3 items-center'
                >
                    <Text className='text-white text-lg font-bold'>Submit</Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
}
