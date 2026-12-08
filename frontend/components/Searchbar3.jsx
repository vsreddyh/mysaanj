import { YStack, XStack, Text, Button } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function Searchbar3({ drawer, navigation, info }) {
    const insets = useSafeAreaInsets();
    return (
        <YStack backgroundColor='$ink' borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingHorizontal={20} paddingBottom={20} paddingTop={insets.top + 12}>
            <XStack alignItems='center'>
                <Button
                    circular
                    size='$4'
                    backgroundColor='rgba(255,255,255,0.12)'
                    pressStyle={{ opacity: 0.7 }}
                    onPress={() => drawer.current?.openDrawer()}
                    accessibilityRole='button'
                    accessibilityLabel='Open menu'
                    icon={<Ionicons name='menu' size={20} color='#fff' />}
                />
                <YStack flex={1} marginLeft={12} marginRight={8}>
                    <Text color='white' fontSize={19} fontWeight='800' numberOfLines={1}>
                        {info?.name || 'Resident'}
                    </Text>
                    <Text color='#94A3B8' fontSize={12.5}>Profile & reports</Text>
                </YStack>
                <Button
                    borderRadius={999}
                    backgroundColor='$brand'
                    paddingHorizontal={16}
                    paddingVertical={10}
                    pressStyle={{ opacity: 0.85 }}
                    onPress={() => navigation.navigate('NewReport', { info })}
                    accessibilityRole='button'
                    accessibilityLabel='Add report'
                    icon={<Ionicons name='document-attach' size={16} color='#fff' />}
                >
                    <Text color='white' fontSize={13} fontWeight='800'>Report</Text>
                </Button>
            </XStack>
        </YStack>
    );
}
