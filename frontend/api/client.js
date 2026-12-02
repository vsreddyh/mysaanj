import axios from 'axios';
import Constants from 'expo-constants';

// Single place that knows where the backend lives. Override per machine in
// app.json > expo.extra.apiBaseUrl; the localhost default only reaches a
// backend on the same host from the iOS simulator or web. From an Android
// emulator use http://10.0.2.2:3000 (host loopback) or your LAN IP; from a
// physical device use your machine's LAN IP, e.g. "http://192.168.1.5:3000".
const apiBaseUrl =
    Constants.expoConfig?.extra?.apiBaseUrl ?? 'http://localhost:3000';

export const api = axios.create({
    baseURL: apiBaseUrl,
    // Session cookie auth: must send cookies on web / cross-origin.
    withCredentials: true,
});
