import { Alert, Platform, ToastAndroid } from 'react-native';

// Cross-platform user feedback: ToastAndroid only exists on Android, so on
// iOS (and web) fall back to an alert. Keeps header/bell/form taps from
// going silent on non-Android platforms.
export function showMessage(message) {
    if (Platform.OS === 'android') {
        ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
        Alert.alert('', message);
    }
}
