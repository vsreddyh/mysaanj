import { YStack, XStack, Text } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { showMessage } from './feedback';
import { HeaderIconBtn, SearchPill } from './Searchbar1';

export default function Searchbar4({ drawer, navigation, setaddkey, query, onQueryChange, onSearchSubmit }) {
    const insets = useSafeAreaInsets();
    const showNotificationsUnavailable = () => {
        showMessage('Notifications are not available in this version.');
    };
    return (
        <YStack backgroundColor='$tealBrand' borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingHorizontal={20} paddingBottom={20} paddingTop={insets.top + 12}>
            <XStack alignItems='center'>
                <HeaderIconBtn icon='menu' label='Open menu' onPress={() => drawer.current?.openDrawer()} bg='rgba(255,255,255,0.15)' />
                <YStack flex={1} marginLeft={10}>
                    <SearchPill value={query} onChange={onQueryChange} onSubmit={onSearchSubmit} placeholder='Search patient, home…' label='Search reports' />
                </YStack>
                <XStack
                    width={44}
                    height={44}
                    alignItems='center'
                    justifyContent='center'
                    borderRadius={22}
                    backgroundColor='rgba(255,255,255,0.15)'
                    press={{ opacity: 0.7 }}
                    onPress={showNotificationsUnavailable}
                >
                    <Ionicons name='notifications-outline' size={20} color='#fff' />
                </XStack>
                <XStack
                    width={44}
                    height={44}
                    alignItems='center'
                    justifyContent='center'
                    borderRadius={22}
                    backgroundColor='white'
                    marginLeft={8}
                    press={{ opacity: 0.85 }}
                    onPress={() => setaddkey(true)}
                    accessibilityLabel='Add old age home key'
                >
                    <Ionicons name='key-outline' size={20} color='#0F766E' />
                </XStack>
            </XStack>
            <YStack marginTop={12}>
                <Text color='white' fontSize={20} fontWeight='800'>Review queue</Text>
                <Text color='rgba(255,255,255,0.7)' fontSize={12.5} marginTop={2}>Unverified reports awaiting your note</Text>
            </YStack>
        </YStack>
    );
}
