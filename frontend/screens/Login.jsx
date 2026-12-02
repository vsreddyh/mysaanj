import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { api } from '../api/client';

const ENDPOINT = {
    Caretaker: '/en/logincaretaker',
    Doctor: '/en/logindoctor',
};

export default function Login({ navigation, route }) {
    const { role } = route.params ?? {};
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);

    if (role !== 'Caretaker' && role !== 'Doctor') {
        return (
            <View className='flex-1 items-center justify-center'>
                <Text>Unknown role.</Text>
                <TouchableOpacity onPress={() => navigation.replace('Home')}>
                    <Text className='text-blue-600 mt-2'>Go home</Text>
                </TouchableOpacity>
            </View>
        );
    }

    async function submit() {
        setError(null);
        try {
            await api.post(ENDPOINT[role], { email, password });
            navigation.replace(role);
        } catch (err) {
            console.error(err);
            if (err?.response?.status === 401) {
                setError('Invalid email or password.');
            } else {
                setError('Login failed. Try again.');
            }
        }
    }

    return (
        <View className='flex-1 items-center justify-center px-8'>
            <Text className='text-2xl font-medium mb-8'>{role} Login</Text>
            <TextInput
                className='w-full h-12 bg-zinc-300 rounded-2xl pl-4 mb-4'
                placeholder='Email'
                autoCapitalize='none'
                keyboardType='email-address'
                value={email}
                onChangeText={(text) => {
                    setEmail(text);
                    setError(null);
                }}
            />
            <TextInput
                className='w-full h-12 bg-zinc-300 rounded-2xl pl-4 mb-4'
                placeholder='Password'
                secureTextEntry
                value={password}
                onChangeText={(text) => {
                    setPassword(text);
                    setError(null);
                }}
            />
            {error && <Text className='text-red-500 mb-4'>{error}</Text>}
            <TouchableOpacity
                className='w-full h-12 bg-blue-600 rounded-2xl items-center justify-center'
                onPress={submit}
            >
                <Text className='text-white text-lg'>Login</Text>
            </TouchableOpacity>
            <TouchableOpacity
                className='mt-4'
                onPress={() => navigation.navigate('Signup', { role })}
            >
                <Text className='text-blue-600'>
                    No account? Sign up as {role}
                </Text>
            </TouchableOpacity>
        </View>
    );
}
