import React, { useRef, useEffect } from 'react';
import { Animated, Dimensions } from 'react-native';
import { YStack, Text } from 'tamagui';
import { StatusBar } from 'expo-status-bar';
import { api } from '../api/client';

const { width, height } = Dimensions.get('window');

function DiagonalRender({ navigation }) {
    let usrdata = { type: 'Home' };
    const positionY = useRef(new Animated.Value(0)).current;
    const scaleValue = useRef(new Animated.Value(0)).current;
    const fadeValue = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        async function find() {
            try {
                const response = await api.get('/en/checksession');
                if (response.data && response.data.type !== 'Home') {
                    usrdata = response.data;
                }
            } catch (error) {
                console.error(error);
            }
        }
        const zoomIn = Animated.sequence([
            Animated.parallel([
                Animated.timing(scaleValue, { toValue: 1, duration: 800, useNativeDriver: true }),
                Animated.timing(fadeValue, { toValue: 1, duration: 800, useNativeDriver: true }),
            ]),
            Animated.delay(500),
            Animated.parallel([
                Animated.timing(scaleValue, { toValue: 0.5, duration: 700, useNativeDriver: true }),
                Animated.timing(positionY, { toValue: -0.76 * height, duration: 700, useNativeDriver: true }),
            ]),
        ]);
        async function start() {
            await find();
            zoomIn.start(() => navigation.replace(usrdata.type));
        }
        start();
    }, []);

    return (
        <YStack flex={1} alignItems='center' justifyContent='center' backgroundColor='$ink' width={width} minHeight={height}>
            <StatusBar style='light' />
            <Animated.Image
                source={require('../assets/loader.png')}
                style={{
                    width: '62%',
                    height: '32%',
                    resizeMode: 'contain',
                    opacity: fadeValue,
                    transform: [{ scale: scaleValue }, { translateY: positionY }],
                }}
            />
            <Animated.View style={{ opacity: fadeValue, alignItems: 'center', marginTop: 8 }}>
                <Text color='white' fontSize={24} fontWeight='800' letterSpacing={-0.5}>
                    Saanjh Sahayak
                </Text>
                <Text color='#94A3B8' fontSize={13} fontWeight='600' marginTop={4} letterSpacing={2}>
                    EVENING CARE · CLINICAL SUPPORT
                </Text>
                <YStack flexDirection='row' alignItems='center' marginTop={20} gap={8}>
                    <YStack width={6} height={6} borderRadius={3} backgroundColor='$brand' />
                    <YStack width={6} height={6} borderRadius={3} backgroundColor='$tealBrand' />
                    <YStack width={6} height={6} borderRadius={3} backgroundColor='#FCD34D' />
                </YStack>
            </Animated.View>
        </YStack>
    );
}

export default DiagonalRender;
