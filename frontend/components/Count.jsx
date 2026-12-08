import { YStack, XStack, Text } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';

export default function Count({ count }) {
    const items = [
        { icon: 'people', value: count?.pcount ?? '—', label: 'Residents', bg: '$brandSoft', fg: '#1D4ED8' },
        { icon: 'document-text', value: count?.rcount ?? '—', label: 'Reports', bg: '#EDE9FE', fg: '#6D28D9' },
        { icon: 'medkit', value: count?.dcount ?? '—', label: 'Doctors', bg: '$tealSoft', fg: '#0F766E' },
        { icon: 'heart', value: count?.ccount ?? '—', label: 'Caretakers', bg: '#FCE7F3', fg: '#BE185D' },
    ];
    return (
        <XStack flexWrap='wrap' justifyContent='space-between'>
            {items.map((it) => (
                <YStack
                    key={it.label}
                    backgroundColor='white'
                    borderColor='$line'
                    borderWidth={1}
                    borderRadius={20}
                    padding={16}
                    marginBottom={12}
                    width='48%'
                >
                    <YStack
                        width={40}
                        height={40}
                        alignItems='center'
                        justifyContent='center'
                        borderRadius={12}
                        marginBottom={12}
                        backgroundColor={it.bg}
                    >
                        <Ionicons name={it.icon} size={20} color={it.fg} />
                    </YStack>
                    <Text fontSize={26} fontWeight='800' color='$ink'>
                        {it.value}
                    </Text>
                    <Text fontSize={12.5} fontWeight='600' color='$muted' marginTop={2}>
                        {it.label}
                    </Text>
                </YStack>
            ))}
        </XStack>
    );
}
