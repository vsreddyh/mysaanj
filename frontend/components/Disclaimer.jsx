import { YStack, XStack, Text } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';

export const DISCLAIMER_TEXT =
    'AI-generated analysis for assistance only. Doctor verification required.';

export default function Disclaimer({ text }) {
    return (
        <XStack
            width='100%'
            marginTop={16}
            padding={16}
            borderRadius={16}
            backgroundColor='#FFFBEB'
            borderColor='#FDE68A'
            borderWidth={1}
            gap={12}
        >
            <YStack
                width={36}
                height={36}
                minWidth={36}
                alignItems='center'
                justifyContent='center'
                borderRadius={18}
                backgroundColor='$amberSoft'
            >
                <Ionicons name='warning' size={18} color='#B45309' />
            </YStack>
            <YStack flex={1}>
                <Text fontSize={11} fontWeight='800' letterSpacing={1} textTransform='uppercase' color='$amberBrand'>
                    Clinical disclaimer
                </Text>
                <Text fontSize={13} color='#92400E' fontWeight='600' marginTop={4}>
                    {text || DISCLAIMER_TEXT}
                </Text>
            </YStack>
        </XStack>
    );
}
