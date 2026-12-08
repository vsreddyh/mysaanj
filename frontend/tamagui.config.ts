import { createTamagui } from 'tamagui'
import { defaultConfig } from '@tamagui/config/v6'
import { createAnimations } from '@tamagui/animations-reanimated'

const animations = createAnimations({
    fast: { damping: 20, mass: 1.2, stiffness: 250 },
    medium: { damping: 10, mass: 0.9, stiffness: 100 },
    slow: { damping: 20, stiffness: 60 },
    bouncy: { damping: 9, mass: 0.9, stiffness: 150 },
    lazy: { damping: 18, stiffness: 50 },
})

// Brand palette for Saanjh Sahayak, added on top of the default
// (Tailwind-scale) tokens so screens can use semantic names like $brand.
export const config = createTamagui({
    ...defaultConfig,
    animations,
    defaultTheme: 'light',
    tokens: {
        ...defaultConfig.tokens,
        color: {
            ...defaultConfig.tokens.color,
            brand: '#1D4ED8',
            brandDark: '#1E40AF',
            brandSoft: '#DBEAFE',
            ink: '#0F172A',
            inkSoft: '#334155',
            muted: '#64748B',
            faint: '#94A3B8',
            line: '#E2E8F0',
            canvas: '#F1F5F9',
            tealBrand: '#0F766E',
            tealSoft: '#CCFBF1',
            amberBrand: '#B45309',
            amberSoft: '#FEF3C7',
            danger: '#DC2626',
            dangerSoft: '#FEE2E2',
            okBrand: '#15803D',
            okSoft: '#DCFCE7',
        },
    },
})

export default config
