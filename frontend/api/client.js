import axios from 'axios';
import Constants from 'expo-constants';

// Single place that knows where the backend lives. Override per machine in
// app.json > expo.extra.apiBaseUrl (e.g. your LAN IP for device testing);
// localhost is only reachable from an emulator on the same host.
const apiBaseUrl =
    Constants.expoConfig?.extra?.apiBaseUrl ?? 'http://localhost:3000';

export const api = axios.create({
    baseURL: apiBaseUrl,
});
