import React, { useEffect, useState } from 'react';
import {
    StyleSheet,
    Dimensions,
    View,
    Text,
    TouchableOpacity,
    Image,
} from 'react-native';
import Pdf from 'react-native-pdf';
import { api } from '../api/client';
import { encode as btoa } from 'base-64';
import { useRequireSession } from '../api/useRequireSession';
import { BarIndicator } from 'react-native-indicators';
export default function PDF({ navigation, route }) {
    const ready = useRequireSession(navigation);
    const { fileId } = route.params ?? {};
    const [pdf, setpdf] = useState(null);
    const [loadError, setLoadError] = useState(null);
    useEffect(() => {
        if (!ready) {
            return;
        }
        async function f1() {
            if (!fileId) {
                setLoadError('No report selected.');
                return;
            }
            try {
                const response = await api.get(
                    `/en/getpdf?id=${fileId}`,
                    { responseType: 'arraybuffer' }
                );
                console.log(response.data);
                const arrayBufferToBase64 = (buffer) => {
                    let binary = '';
                    const bytes = new Uint8Array(buffer);
                    for (let i = 0; i < bytes.byteLength; i++) {
                        binary += String.fromCharCode(bytes[i]);
                    }
                    // Hermes has no global btoa; base-64 is pure JS.
                    return `data:application/pdf;base64,${btoa(binary)}`;
                };
                const x = arrayBufferToBase64(response.data);
                setpdf(x);
            } catch (error) {
                console.log(error);
                setLoadError('Failed to load the PDF. Try again.');
            }
        }
        f1();
    }, [ready, fileId]);
    if (!ready) {
        return null;
    }
    const source = { uri: pdf, cache: true };
    console.log(fileId);
    return (
        <View style={styles.container}>
            <View>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Image source={require('../assets/leftarrow.png')} />
                </TouchableOpacity>
            </View>
            {pdf ? (
            <Pdf
                source={source}
                trustAllCerts={false}
                onLoadComplete={(numberOfPages, filePath) => {
                    console.log(`Number of pages: ${numberOfPages}`);
                }}
                onPageChanged={(page, numberOfPages) => {
                    console.log(`Current page: ${page}`);
                }}
                onError={(error) => {
                    console.log(error);
                    setLoadError('Failed to load the PDF. Try again.');
                }}
                onPressLink={(uri) => {
                    console.log(`Link pressed: ${uri}`);
                }}
                style={styles.pdf}
            />
            ) : loadError ? (
                <View className='items-center mt-4'>
                    <Text>{loadError}</Text>
                    <TouchableOpacity onPress={() => navigation.replace('Home')}>
                        <Text className='text-blue-600 mt-2'>Go home</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <BarIndicator size={80} count={7} color='rgb(0,102,255)' />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        alignItems: 'center',
        marginTop: 25,
    },
    pdf: {
        flex: 1,
        width: Dimensions.get('window').width,
        height: Dimensions.get('window').height,
    },
});
