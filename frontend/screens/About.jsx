import { View, Text, TouchableOpacity, Image, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function About({ navigation }) {
    const insets = useSafeAreaInsets();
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
                <Text className='text-2xl font-bold'>About us</Text>
                <Text className='text-base mt-3'>
                    MySaanj helps old-age homes keep patient records and
                    health reports in one place so caretakers and doctors can
                    coordinate care.
                </Text>
                <Text className='text-base mt-3'>
                    Caretakers add patients and upload reports. Doctors review
                    the AI-assisted analysis and leave verification notes.
                    AI-generated analysis is for assistance only — doctor
                    verification is required.
                </Text>
            </View>
        </ScrollView>
    );
}
