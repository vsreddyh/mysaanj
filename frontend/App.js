import { BackHandler, Alert, StatusBar } from 'react-native';
import Home from './screens/Home';
import { useEffect, useRef } from 'react';
import DiagonalRender from './screens/DiagonalRender';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TamaguiProvider } from 'tamagui';
import config from './tamagui.config';
import Caretaker from './screens/Caretaker';
import CreatePatient from './screens/CreatePatient';
import Patient from './screens/Patient';
import NewReport from './screens/addReport';
import Report from './screens/Report';
import Doctor from './screens/Doctor';
import ReviewReport from './screens/ReviewReport';
import Login from './screens/Login';
import Signup from './screens/Signup';
import About from './screens/About';
import Feedback from './screens/Feedback';
import PDF from './components/Pdf';
// Module scope: creating the navigator inside App would make a new
// component type on every re-render and could reset navigation state.
const Stack = createNativeStackNavigator();
export default function App() {
    const navigationRef = useRef(null);
    const linking = {
        prefixes: ['mysaanj://', 'exp://', 'http://localhost:8081'],
        config: {
            screens: {
                SplashScreen: '',
                Home: '/home',
                Login: '/login',
                Signup: '/signup',
                Caretaker: '/caretaker',
                CreatePatient: '/createpatient',
                Patient: '/patient',
                NewReport: '/newreport',
                Report: '/report',
                Doctor: '/doctor',
                DReport: '/dreport',
                About: '/about',
                Feedback: '/feedback',
                Pdf: '/pdf',
            },
        },
    };
    useEffect(() => {
        const dialogOpen = { current: false };
        const backAction = () => {
            // Deep in the stack, let React Navigation pop the screen.
            // Only at the root (nothing to go back to) offer to exit.
            if (navigationRef.current?.canGoBack()) {
                return false;
            }
            // While the exit-confirm dialog is open, let a second BACK
            // dismiss it (standard Android behavior) instead of stacking
            // another alert on top.
            if (dialogOpen.current) {
                return false;
            }
            dialogOpen.current = true;
            Alert.alert('Hold on!', 'Are you sure you want to exit the app?', [
                {
                    text: 'Cancel',
                    onPress: () => {
                        dialogOpen.current = false;
                    },
                    style: 'cancel',
                },
                {
                    text: 'YES',
                    onPress: () => {
                        dialogOpen.current = false;
                        BackHandler.exitApp();
                    },
                },
            ], {
                cancelable: true,
                onDismiss: () => {
                    dialogOpen.current = false;
                },
            });
            return true;
        };

        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            backAction
        );

        return () => backHandler.remove();
    }, []);
    return (
        <TamaguiProvider config={config} defaultTheme='light'>
        <SafeAreaProvider>
            <NavigationContainer ref={navigationRef} linking={linking}>
            {/* Global status-bar style: every screen's top is dark
            (navy/teal headers), so icons stay white/light everywhere.
            Do NOT add per-screen dark StatusBars. If a light-top screen
            is ever introduced, give just that screen its own
            expo-status-bar with style='dark'. */}
        <StatusBar barStyle='light-content' />
            <Stack.Navigator
                screenOptions={{
                    headerShown: false,
                    animation: 'slide_from_right',
                    contentStyle: { backgroundColor: '#F1F5F9' },
                }}
            >
                <Stack.Screen
                    name='SplashScreen'
                    component={DiagonalRender}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Home'
                    component={Home}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Login'
                    component={Login}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Signup'
                    component={Signup}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Caretaker'
                    component={Caretaker}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='CreatePatient'
                    component={CreatePatient}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Patient'
                    component={Patient}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='NewReport'
                    component={NewReport}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen
                    name='Doctor'
                    component={Doctor}
                    options={{ animation: 'none' }}
                />
                <Stack.Screen name='Report' component={Report} />
                <Stack.Screen name='DReport' component={ReviewReport} />
                <Stack.Screen name='About' component={About} />
                <Stack.Screen name='Feedback' component={Feedback} />
                <Stack.Screen name='Pdf' component={PDF} />
            </Stack.Navigator>
            </NavigationContainer>
        </SafeAreaProvider>
        </TamaguiProvider>
    );
}
