import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { api } from '../api/client';

const ENDPOINT = {
    Caretaker: '/en/signupcaretaker',
    Doctor: '/en/signupdoctor',
};

export default function Signup({ navigation, route }) {
    const { role } = route.params ?? {};
    const [name, setName] = useState('');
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
            await api.post(ENDPOINT[role], { name, email, password });
            navigation.replace(role);
        } catch (err) {
            console.error(err);
            if (err?.response?.status === 409) {
                setError('Email already registered. Log in instead.');
            } else if (err?.response?.status === 400) {
                setError(
                    'Name, valid email and password (min 8 chars) required.'
                );
            } else {
                setError('Signup failed. Try again.');
            }
        }
    }

    return (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} className='px-8'>
            <Text className='text-2xl font-medium mb-8 text-center'>
                {role} Signup
            </Text>
            <TextInput
                className='w-full h-12 bg-zinc-300 rounded-2xl pl-4 mb-4'
                placeholder='Name'
                value={name}
                onChangeText={(text) => {
                    setName(text);
                    setError(null);
                }}
            />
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
                placeholder='Password (min 8 chars)'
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
                <Text className='text-white text-lg'>Sign up</Text>
            </TouchableOpacity>
            <TouchableOpacity
                className='mt-4 items-center'
                onPress={() => navigation.navigate('Login', { role })}
            >
                <Text className='text-blue-600'>
                    Have an account? Log in as {role}
                </Text>
            </TouchableOpacity>
        </ScrollView>
    );
}
