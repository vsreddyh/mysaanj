import { YStack, XStack, Text, Button, Card as TCard, Spinner, Avatar as TAvatar, Separator } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';

export function Card({ children, padded = 16, ...rest }) {
    return (
        <TCard
            elevate
            bordered
            borderColor='$line'
            backgroundColor='white'
            borderRadius={20}
            padding={padded}
            {...rest}
        >
            {children}
        </TCard>
    );
}

export function SectionLabel({ children }) {
    return (
        <Text
            fontSize={11}
            fontWeight='800'
            letterSpacing={1.5}
            textTransform='uppercase'
            color='$muted'
        >
            {children}
        </Text>
    );
}

export function FieldLabel({ children }) {
    return (
        <Text
            fontSize={12}
            fontWeight='800'
            letterSpacing={1}
            textTransform='uppercase'
            color='$muted'
            marginBottom={8}
        >
            {children}
        </Text>
    );
}

export function PrimaryButton({ label, onPress, disabled, icon, color = '$brand', ...rest }) {
    return (
        <Button
            onPress={onPress}
            disabled={disabled}
            backgroundColor={disabled ? '$faint' : color}
            color='white'
            fontWeight='800'
            fontSize={16}
            borderRadius={16}
            paddingVertical={14}
            pressStyle={{ opacity: 0.85, scale: 0.98 }}
            animation='fast'
            icon={icon ? <Ionicons name={icon} size={18} color='#fff' /> : undefined}
            {...rest}
        >
            {label}
        </Button>
    );
}

export function GhostButton({ label, onPress, ...rest }) {
    return (
        <Button
            onPress={onPress}
            backgroundColor='white'
            borderColor='$line'
            borderWidth={1}
            color='$brand'
            fontWeight='800'
            fontSize={15}
            borderRadius={16}
            paddingVertical={12}
            pressStyle={{ opacity: 0.7 }}
            {...rest}
        >
            {label}
        </Button>
    );
}

export function ErrorBox({ message }) {
    if (!message) return null;
    return (
        <XStack
            alignItems='center'
            backgroundColor='$dangerSoft'
            borderColor='#FECACA'
            borderWidth={1}
            borderRadius={14}
            paddingHorizontal={14}
            paddingVertical={12}
            gap={10}
        >
            <Ionicons name='alert-circle' size={18} color='#DC2626' />
            <Text flex={1} fontSize={13.5} fontWeight='600' color='#B91C1C'>
                {message}
            </Text>
        </XStack>
    );
}

const bannerTones = {
    blue: { bg: '$brandSoft', border: '#BFDBFE', fg: '#1E40AF', icon: '#1D4ED8' },
    amber: { bg: '$amberSoft', border: '#FDE68A', fg: '#92400E', icon: '#D97706' },
    green: { bg: '$okSoft', border: '#BBF7D0', fg: '#166534', icon: '#16A34A' },
    red: { bg: '$dangerSoft', border: '#FECACA', fg: '#991B1B', icon: '#DC2626' },
    slate: { bg: '$canvas', border: '$line', fg: '#475569', icon: '$muted' },
};

export function InfoBanner({ icon = 'information-circle', message, tone = 'blue' }) {
    const t = bannerTones[tone] || bannerTones.blue;
    return (
        <XStack
            alignItems='flex-start'
            backgroundColor={t.bg}
            borderColor={t.border}
            borderWidth={1}
            borderRadius={14}
            paddingHorizontal={14}
            paddingVertical={12}
            gap={10}
        >
            <Ionicons name={icon} size={18} color={t.icon} />
            <Text flex={1} fontSize={13} fontWeight='600' color={t.fg}>
                {message}
            </Text>
        </XStack>
    );
}

export function LoadingView({ message = 'Loading…' }) {
    return (
        <YStack flex={1} alignItems='center' justifyContent='center' padding={32} backgroundColor='$canvas'>
            <YStack
                width={64}
                height={64}
                alignItems='center'
                justifyContent='center'
                borderRadius={32}
                backgroundColor='white'
                borderColor='$line'
                borderWidth={1}
            >
                <Spinner size='large' color='$brand' />
            </YStack>
            <Text marginTop={16} fontSize={15} fontWeight='600' color='$muted' textAlign='center'>
                {message}
            </Text>
        </YStack>
    );
}

export function EmptyView({ icon = 'folder-open-outline', title, subtitle }) {
    return (
        <YStack alignItems='center' justifyContent='center' paddingHorizontal={32} paddingVertical={40}>
            <YStack
                width={72}
                height={72}
                alignItems='center'
                justifyContent='center'
                borderRadius={36}
                backgroundColor='white'
                borderColor='$line'
                borderWidth={1}
            >
                <Ionicons name={icon} size={32} color='#94A3B8' />
            </YStack>
            <Text marginTop={14} fontSize={17} fontWeight='800' color='$ink' textAlign='center'>
                {title}
            </Text>
            {subtitle ? (
                <Text marginTop={6} fontSize={14} color='$muted' textAlign='center'>
                    {subtitle}
                </Text>
            ) : null}
        </YStack>
    );
}

const avatarTones = {
    blue: { bg: '$brandSoft', fg: '#1D4ED8' },
    teal: { bg: '$tealSoft', fg: '#0F766E' },
    violet: { bg: '#EDE9FE', fg: '#6D28D9' },
    amber: { bg: '$amberSoft', fg: '#B45309' },
};

export function Avatar({ name = '?', size = 52, tone = 'blue' }) {
    const t = avatarTones[tone] || avatarTones.blue;
    const initial = String(name || '?').trim().charAt(0).toUpperCase() || '?';
    return (
        <TAvatar circular size={size}>
            <TAvatar.Fallback backgroundColor={t.bg} alignItems='center' justifyContent='center'>
                <Text color={t.fg} fontSize={size * 0.42} fontWeight='800'>
                    {initial}
                </Text>
            </TAvatar.Fallback>
        </TAvatar>
    );
}

const severityTone = (severity) => {
    const s = Number(severity);
    if (Number.isNaN(s)) return { bg: '$canvas', fg: '#475569', label: 'Unknown' };
    if (s >= 8) return { bg: '$dangerSoft', fg: '#B91C1C', label: 'Critical' };
    if (s >= 5) return { bg: '$amberSoft', fg: '#B45309', label: 'Moderate' };
    return { bg: '$okSoft', fg: '#15803D', label: 'Stable' };
};

export function SeverityBadge({ value, compact = false }) {
    const tone = severityTone(value);
    return (
        <XStack
            alignItems='center'
            backgroundColor={tone.bg}
            borderRadius={999}
            paddingHorizontal={12}
            paddingVertical={compact ? 4 : 7}
            gap={6}
        >
            <YStack width={7} height={7} borderRadius={4} backgroundColor={tone.fg} />
            <Text color={tone.fg} fontWeight='800' fontSize={compact ? 12 : 13}>
                {value} · {tone.label}
            </Text>
        </XStack>
    );
}

const chipTones = {
    slate: { bg: '$canvas', fg: '#475569' },
    blue: { bg: '$brandSoft', fg: '#1E40AF' },
    teal: { bg: '$tealSoft', fg: '#0F766E' },
    amber: { bg: '$amberSoft', fg: '#92400E' },
};

export function Chip({ icon, label, tone = 'slate' }) {
    const t = chipTones[tone] || chipTones.slate;
    return (
        <XStack
            alignItems='center'
            backgroundColor={t.bg}
            borderRadius={999}
            paddingHorizontal={12}
            paddingVertical={7}
            marginRight={8}
            marginBottom={8}
            gap={5}
        >
            {icon ? <Ionicons name={icon} size={13} color={t.fg} /> : null}
            <Text color={t.fg} fontSize={12.5} fontWeight='700'>
                {label}
            </Text>
        </XStack>
    );
}

export { Separator };
