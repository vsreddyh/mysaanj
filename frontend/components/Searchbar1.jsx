import { YStack, XStack, Text, Button, Input } from 'tamagui';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { showMessage } from './feedback';

export function HeaderIconBtn({ onPress, icon, label, bg = 'rgba(255,255,255,0.12)', fg = '#fff' }) {
    return (
        <Button
            circular
            size='$4'
            backgroundColor={bg}
            pressStyle={{ opacity: 0.7 }}
            onPress={onPress}
            accessibilityRole='button'
            accessibilityLabel={label}
            icon={<Ionicons name={icon} size={20} color={fg} />}
        />
    );
}

export function SearchPill({ value, onChange, placeholder, onSubmit, label }) {
    const submit = () => {
        onSubmit?.(value ?? '');
        Keyboard.dismiss();
    };
    return (
        <XStack
            flex={1}
            alignItems='center'
            borderRadius={999}
            backgroundColor='white'
            paddingLeft={14}
            paddingRight={6}
            paddingVertical={8}
            minHeight={48}
            marginRight={10}
            gap={8}
        >
            <Ionicons name='search' size={17} color='#94A3B8' />
            <Input backgroundColor='transparent' borderWidth={0}
                flex={1}
                minHeight={32}
                fontSize={15}
                lineHeight={20}
                color='$ink'
                paddingVertical={6}
                textAlignVertical='center'
                includeFontPadding={false}
                placeholder={placeholder}
                value={value ?? ''}
                onChangeText={onChange}
                onSubmitEditing={submit}
                returnKeyType='search'
                accessibilityLabel={label}
            />
            {Boolean((value || '').length) && (
                <Button
                    onPress={() => onChange?.('')}
                    padding={8}
                    backgroundColor='transparent'
                    pressStyle={{ opacity: 0.7 }}
                    accessibilityRole='button'
                    accessibilityLabel='Clear search'
                >
                    <Ionicons name='close' size={15} color='#64748B' />
                </Button>
            )}
        </XStack>
    );
}

export default function Searchbar1({ drawer, navigation, query, onQueryChange, onSearchSubmit, title = 'Residents', subtitle = 'Your old-age home' }) {
    const insets = useSafeAreaInsets();
    const showNotificationsUnavailable = () => {
        showMessage('Notifications are not available in this version.');
    };
    return (
        <YStack backgroundColor='$ink' borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingHorizontal={20} paddingBottom={20} paddingTop={insets.top + 12}>
            <XStack alignItems='center'>
                <HeaderIconBtn icon='menu' label='Open menu' onPress={() => drawer.current?.openDrawer()} />
                <YStack flex={1} marginLeft={10}>
                    <SearchPill value={query} onChange={onQueryChange} onSubmit={onSearchSubmit} placeholder='Search residents…' label='Search patients' />
                </YStack>
                <Button
                    circular
                    size='$4'
                    backgroundColor='rgba(255,255,255,0.12)'
                    pressStyle={{ opacity: 0.7 }}
                    onPress={showNotificationsUnavailable}
                    accessibilityRole='button'
                    accessibilityLabel='Notifications'
                    icon={<Ionicons name='notifications-outline' size={20} color='#fff' />}
                />
                <Button
                    circular
                    size='$4'
                    backgroundColor='$brand'
                    pressStyle={{ opacity: 0.8 }}
                    marginLeft={8}
                    onPress={() => navigation.navigate('CreatePatient')}
                    accessibilityRole='button'
                    accessibilityLabel='Add patient'
                    icon={<Ionicons name='add' size={22} color='#fff' />}
                />
            </XStack>
            <YStack marginTop={12}>
                <Text color='white' fontSize={20} fontWeight='800'>{title}</Text>
                <Text color='#94A3B8' fontSize={12.5} marginTop={2}>{subtitle}</Text>
            </YStack>
        </YStack>
    );
}
