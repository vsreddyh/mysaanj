import { YStack, XStack, Text, Button, ScrollView } from 'tamagui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../components/ui';

export default function About({ navigation }) {
    const insets = useSafeAreaInsets();
    const steps = [
        { icon: 'person-add-outline', color: '#1D4ED8', bg: '$brandSoft', title: 'Caretakers add residents', desc: 'Create a profile with age, conditions and medications.' },
        { icon: 'cloud-upload-outline', color: '#6D28D9', bg: '#EDE9FE', title: 'Upload lab PDFs', desc: 'AI extracts parameters and drafts a summary, precautions and severity.' },
        { icon: 'medkit-outline', color: '#0F766E', bg: '$tealSoft', title: 'Doctors verify', desc: 'A doctor reviews the analysis and leaves a signed verification note.' },
    ];
    return (
        <YStack flex={1} backgroundColor='$canvas'>
            <YStack backgroundColor='$ink' paddingHorizontal={20} paddingBottom={24} borderBottomLeftRadius={28} borderBottomRightRadius={28} paddingTop={insets.top + 10}>
                <XStack alignItems='center' gap={12}>
                    <Button
                        circular
                        size='$4'
                        backgroundColor='rgba(255,255,255,0.12)'
                        pressStyle={{ opacity: 0.7 }}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel='Go back'
                        icon={<Ionicons name='arrow-back' size={20} color='#fff' />}
                    />
                    <Text color='white' fontSize={19} fontWeight='800'>About us</Text>
                </XStack>
            </YStack>
            <ScrollView flex={1} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
                <YStack paddingHorizontal={20} paddingTop={20}>
                    <Card padding={20}>
                        <YStack width={56} height={56} alignItems='center' justifyContent='center' borderRadius={16} backgroundColor='$brandSoft'>
                            <Ionicons name='heart' size={28} color='#1D4ED8' />
                        </YStack>
                        <Text fontSize={20} fontWeight='800' color='$ink' marginTop={16}>
                            Care continuity for India's old-age homes.
                        </Text>
                        <Text fontSize={14} color='#475569' marginTop={10}>
                            MySaanj keeps patient records and lab reports in one place so
                            caretakers and doctors can coordinate care without lost
                            paperwork or repeated tests.
                        </Text>
                    </Card>

                    <Card padding={20} marginTop={12}>
                        <Text fontSize={12} fontWeight='800' letterSpacing={1.5} textTransform='uppercase' color='$muted'>
                            How it works
                        </Text>
                        {steps.map((s) => (
                            <XStack key={s.title} marginTop={16} gap={12}>
                                <YStack width={44} height={44} alignItems='center' justifyContent='center' borderRadius={12} backgroundColor={s.bg}>
                                    <Ionicons name={s.icon} size={20} color={s.color} />
                                </YStack>
                                <YStack flex={1}>
                                    <Text fontSize={14.5} fontWeight='800' color='$ink'>{s.title}</Text>
                                    <Text fontSize={13} color='$muted' marginTop={2}>{s.desc}</Text>
                                </YStack>
                            </XStack>
                        ))}
                    </Card>

                    <XStack marginTop={12} borderRadius={20} backgroundColor='#FFFBEB' borderColor='#FDE68A' borderWidth={1} padding={16} gap={10}>
                        <Ionicons name='warning' size={19} color='#B45309' style={{ marginTop: 1 }} />
                        <Text flex={1} fontSize={12.5} color='#92400E' fontWeight='600'>
                            AI-generated analysis is assistive only. Every report needs
                            doctor verification before clinical use.
                        </Text>
                    </XStack>
                </YStack>
            </ScrollView>
        </YStack>
    );
}
