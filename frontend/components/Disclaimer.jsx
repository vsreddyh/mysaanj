import { View, Text } from 'react-native';

export const DISCLAIMER_TEXT =
    'AI-generated analysis for assistance only. Doctor verification required.';

export default function Disclaimer({ text }) {
    return (
        <View className='w-[75%] mt-4 p-2 bg-amber-100 rounded-lg border border-amber-400'>
            <Text className='text-sm text-amber-900'>
                {text || DISCLAIMER_TEXT}
            </Text>
        </View>
    );
}
